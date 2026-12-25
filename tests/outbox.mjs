import test from 'node:test'
import assert from 'node:assert/strict'
import { outbox, overlay, storageError } from '../src/outbox.js'

const date = '2026-12-31'
const lift = { date, type: 'workouts', name: 'Присед', setsData: [{ kg: 50, reps: 8, done: true }] }
const task = { date, type: 'tasks', name: 'Плавание', done: true }
const fail = (status) => Object.assign(Error('Не принято'), { status })

function phone() {
  const files = new Map()
  const storage = {
    getItem: (key) => files.get(key) ?? null,
    setItem: (key, value) => files.set(key, value),
    removeItem: (key) => files.delete(key),
  }
  const calls = []
  const state = {
    online: false,
    send: (path, body, method) => {
      if (method === 'DELETE') return { ok: true }
      const { previous, clientId, ...fields } = body
      return { entry: { ...fields, id: previous?.id ?? crypto.randomUUID() } }
    },
    tab: (owner = 'a') =>
      outbox({
        owner,
        storage: () => storage,
        lock: (key, fn) => navigator.locks.request(key, fn),
        online: () => state.online,
        send: async (...args) => {
          calls.push(structuredClone(args))
          return state.send(...args)
        },
        change: () => {},
        saved: () => {},
      }),
    storage,
    files,
    calls,
  }
  return state
}

test('a mark of a set waits on the phone with its set, also the word that there is none', async () => {
  const p = phone(),
    box = p.tab()
  const prior = { ...lift, id: crypto.randomUUID() }
  const marked = (feel, more) => ({ ...lift, setsData: [{ ...lift.setsData[0], feel, ...more }] })
  const hard = await box.write(marked('hard'), prior)
  assert.equal(overlay([prior], p.tab().read())[0].setsData[0].feel, 'hard')
  await box.write(marked('failed', { aim: 12 }), hard.entry)
  p.online = true
  await p.tab().flush()
  // One request with the last word, compared with the record that the server knows.
  assert.equal(p.calls.length, 1)
  assert.deepEqual(p.calls[0][1].setsData, marked('failed', { aim: 12 }).setsData)
  assert.deepEqual(p.calls[0][1].previous.setsData, prior.setsData)
  p.online = false
  await p.tab().write(marked(null), { ...marked('hard'), id: prior.id })
  p.online = true
  await p.tab().flush()
  assert.equal(p.calls[1][1].setsData[0].feel, null)
})

test('offline edits keep the first comparison, original date and FIFO order across midnight and reload', async () => {
  const p = phone(),
    box = p.tab()
  const prior = { ...lift, id: crypto.randomUUID() }
  const next = await box.write({ ...lift, note: '2' }, prior)
  await box.write({ ...task, date: '2027-01-01' })
  await box.write({ ...lift, note: '3' }, next.entry)
  const other = p.tab()
  const shown = overlay([prior], other.read())
  assert.equal(shown.length, 2)
  assert.equal(shown[0].note, '3')
  assert.ok(shown[0].pending)
  p.online = true
  await other.flush()
  assert.deepEqual(
    p.calls.map(([path, b, m]) => [path, b.date, m]),
    [
      ['entries/' + prior.id, date, 'PUT'],
      ['entries', '2027-01-01', 'POST'],
    ],
  )
  assert.deepEqual(p.calls[0][1].previous, prior)
  assert.equal(p.calls[0][1].pending, undefined)
  assert.equal(p.files.size, 0)
})

test('two tabs flush the same queue once and only for the same account', async () => {
  const p = phone(),
    a = p.tab(),
    b = p.tab('b')
  await Promise.all([a.write(lift), p.tab().write(task)])
  assert.deepEqual(b.read(), [])
  await b.write({ ...task, name: 'Другое' })
  p.online = true
  await Promise.all([a.flush(), p.tab().flush()])
  assert.deepEqual(
    p.calls.map(([, e]) => e.name),
    [lift.name, task.name],
  )
  assert.equal(b.read().length, 1)
  assert.equal(a.read().length, 0)
  assert.equal(await b.logout((n) => n === 0), false)
  assert.equal(b.read().length, 1)
  assert.equal(await b.logout((n) => n === 1), true)
  assert.equal(p.files.size, 0)
})

test('lost POST response then edit: replay the identical request before PUT against the receipt', async () => {
  const p = phone(),
    box = p.tab()
  const stored = { ...lift, id: crypto.randomUUID(), sets: 1 }
  p.online = true
  p.send = () => {
    throw Error('lost reply')
  }
  const { entry } = await box.write(lift)
  const other = p.tab()
  p.online = false
  const edited = await other.write({ ...lift, note: 'ещё' }, entry)
  assert.equal(edited.entry.id, entry.id)
  p.online = true
  p.send = (path, body, method) => ({
    entry: method === 'POST' ? stored : { ...stored, note: body.note },
  })
  await other.flush()
  assert.deepEqual(p.calls[0], p.calls[1])
  assert.ok(p.calls[0][1].clientId)
  assert.deepEqual(p.calls[2], [
    'entries/' + stored.id,
    { ...lift, note: 'ещё', previous: stored },
    'PUT',
  ])
  assert.equal(p.files.size, 0)
  await other.write({ ...lift, note: '4' }, edited.entry)
  assert.equal(p.calls[3][0], 'entries/' + stored.id)
  assert.equal(p.calls[3][1].previous.id, stored.id)
})

test('an unsent creation can be edited and cancelled, stale editors cannot resurrect it', async () => {
  const p = phone(),
    box = p.tab()
  const { entry } = await box.write(task)
  const edit = await box.write({ ...task, done: false }, entry)
  await assert.rejects(box.write(task, entry), /другой вкладке/)
  await box.write(edit.entry, edit.entry, true)
  await assert.rejects(box.write(task, entry), /другой вкладке/)
  p.online = true
  await box.flush()
  assert.equal(p.calls.length, 0)
  assert.equal(p.files.size, 0)
})

test('after an uncertain POST, delete the identified record, accepting a lost DELETE reply', async () => {
  const p = phone(),
    box = p.tab()
  const stored = { ...task, id: crypto.randomUUID() }
  p.online = true
  p.send = () => {
    throw Error('lost')
  }
  const { entry } = await box.write(task)
  p.online = false
  await box.write(entry, entry, true)
  assert.deepEqual(overlay([], box.read()), [])
  p.online = true
  p.send = () => {
    if (p.calls.length === 2) return { entry: stored }
    throw Error('lost')
  }
  await box.flush()
  assert.deepEqual(p.calls[2], ['entries/' + stored.id, { previous: stored }, 'DELETE'])
  p.send = () => {
    throw fail(404)
  }
  await p.tab().flush()
  assert.deepEqual(p.calls[2], p.calls[3])
  assert.equal(p.files.size, 0)
})

test('a conflict pauses the queue until the user chooses which version to keep', async () => {
  const p = phone(),
    box = p.tab()
  const previous = { ...task, id: crypto.randomUUID(), done: false }
  await box.write(task, previous)
  await box.write(lift)
  const send = p.send
  p.send = () => {
    throw fail(409)
  }
  p.online = true
  await box.flush()
  await p.tab().flush()
  assert.equal(p.calls.length, 1)
  const [blocked] = box.read()
  assert.equal(blocked.error.status, 409)
  assert.equal(overlay([previous], box.read())[0].done, true)
  p.send = send
  const current = { ...previous, name: 'Другое' }
  await box.decide(blocked.version, 'replace', current)
  assert.deepEqual(p.calls[1][1].previous, current)
  assert.equal(p.calls[2][1].name, lift.name)
  assert.equal(p.files.size, 0)
})

test('400 stays visible after restart and is corrected or explicitly discarded', async () => {
  const p = phone(),
    box = p.tab()
  p.online = true
  const send = p.send
  p.send = () => {
    throw fail(400)
  }
  const { entry } = await box.write(task)
  assert.equal(p.tab().read()[0].error.status, 400)
  p.send = send
  await box.write({ ...task, name: 'Исправлено' }, entry)
  assert.equal(p.calls[1][1].name, 'Исправлено')
  assert.equal(p.files.size, 0)
  p.online = false
  await box.write(lift)
  await box.decide(box.read()[0].version, 'discard')
  assert.equal(p.files.size, 0)
})

test('401 stops replay, another user sees nothing, sign-in resumes the same request', async () => {
  const p = phone(),
    box = p.tab()
  await box.write(task)
  const send = p.send
  p.online = true
  p.send = () => {
    throw fail(401)
  }
  await box.flush()
  assert.equal(box.read().length, 1)
  p.send = send
  await p.tab('b').flush()
  assert.equal(p.calls.length, 1)
  await p.tab().flush()
  assert.deepEqual(p.calls[0], p.calls[1])
  assert.equal(p.files.size, 0)
})

test('full, blocked and damaged storage never fake a successful save or replace earlier rows', async () => {
  const p = phone(),
    box = p.tab()
  await box.write(task)
  const first = p.files.get(box.key)
  p.storage.setItem = () => {
    throw Error('full')
  }
  await assert.rejects(box.write(lift), { message: storageError })
  assert.equal(p.files.get(box.key), first)
  p.storage.getItem = () => {
    throw Error('blocked')
  }
  await assert.rejects(box.write(lift), { message: storageError })
  p.storage.getItem = () => '{'
  await assert.rejects(box.write(lift), { message: storageError })
  assert.equal(p.files.get(box.key), first)
  assert.equal(p.calls.length, 0)
})

test('water without history adds to the server total only once, even on a lost answer', async () => {
  const p = phone(),
    box = p.tab()
  for (const ml of [250, 500]) await box.write({ date, type: 'water', ml }, null, false, 250)
  assert.equal(box.read().length, 1)
  assert.equal(overlay([], box.read())[0].ml, 500)
  p.online = true
  p.send = (path) => {
    if (path === 'water') throw Error('lost')
    return { entries: [{ type: 'water', ml: 750 }] }
  }
  await box.flush()
  assert.deepEqual(p.calls[1], ['water', { date, ml: 1250 }, 'PUT'])
  p.send = () => ({ entry: { type: 'water', id: 'water-' + date, date, ml: 1250 } })
  await p.tab().flush()
  assert.deepEqual(p.calls[2], p.calls[1])
  assert.equal(p.files.size, 0)
})

test('answers without a network are put together and sent once, the stored ones stay on the page', async () => {
  const p = phone(),
    box = p.tab()
  const id = 'feeling-' + date
  const stored = { id, type: 'feeling', date, morning: 'soso' }
  await box.write({ date, type: 'feeling', after: 'hard' }, undefined, false, undefined)
  await box.write({ date, type: 'feeling', pain: 'knee' }, undefined, false, undefined)
  await box.write({ date, type: 'feeling', after: null }, undefined, false, undefined)
  assert.equal(box.read().length, 1)
  const { pending, ...shown } = overlay([stored], box.read())[0]
  assert.ok(pending)
  assert.deepEqual(shown, { ...stored, after: null, pain: 'knee' })
  p.online = true
  p.send = (path, body) => {
    if (p.calls.length === 1) throw Error('lost')
    return { entry: { ...stored, pain: body.pain } }
  }
  await box.flush()
  await p.tab().flush()
  const call = ['feeling', { date, after: null, pain: 'knee' }, 'PUT']
  assert.deepEqual(p.calls, [call, call])
  assert.equal(p.files.size, 0)
})

test('what was put off without a network survives a reload and arrives once, the last choice of the day', async () => {
  const p = phone(),
    box = p.tab()
  const tap = (day) => box.write({ date, type: 'putoff', ...day }, undefined, false, undefined)
  await tap({ later: ['Присед'] })
  await tap({ off: ['Присед'], later: ['Планка'] })
  await tap({ later: ['Планка'] })
  // A new page reads one row with the last word, and it is no record of the day.
  const again = p.tab()
  assert.deepEqual(
    again.read().map((r) => r.body),
    [{ date, type: 'putoff', later: ['Планка'] }],
  )
  assert.deepEqual(overlay([], again.read()), [])
  p.online = true
  p.send = (path, body) => {
    if (p.calls.length === 1) throw Error('lost')
    return { entry: { id: 'putoff-' + date, type: path, ...body } }
  }
  await again.flush()
  await Promise.all([again.flush(), p.tab().flush()])
  // The lost answer repeats the same request, and the whole state of a day may arrive twice.
  const call = ['putoff', { date, later: ['Планка'] }, 'PUT']
  assert.deepEqual(p.calls, [call, call])
  assert.equal(p.files.size, 0)
})

const food = (name, kcal) => ({
  date,
  type: 'meals',
  meal: 'Обед',
  name,
  kcal,
  clientId: crypto.randomUUID(),
})
test('a whole day of food stands in the queue at once, travels in order and is taken back at once', async () => {
  const p = phone(),
    box = p.tab()
  const foods = [food('Борщ', 230), food('Банан', 107), food('Банан', 107)]
  const shown = await box.several(foods.map((entry) => ({ entry })))
  assert.equal(p.calls.length, 0)
  assert.equal(overlay([], box.read()).length, 3)
  assert.equal(new Set(shown.map(({ id }) => id)).size, 3)
  p.online = true
  await box.flush()
  assert.deepEqual(
    p.calls.map(([, body]) => body.name),
    ['Борщ', 'Банан', 'Банан'],
  )
  assert.equal(box.read().length, 0)
  // The page still knows them under their temporary ids.
  const back = shown.map(({ pending, ...prior }) => ({ entry: prior, prior, gone: true }))
  await box.several(back)
  await box.flush()
  const gone = p.calls.slice(3)
  assert.deepEqual(
    gone.map(([, , method]) => method),
    ['DELETE', 'DELETE', 'DELETE'],
  )
  for (const [path, { previous }] of gone) assert.equal(path, 'entries/' + previous.id)
})

test('a batch that cannot be kept leaves nothing behind, unsent food disappears without the network', async () => {
  const p = phone(),
    box = p.tab()
  const setItem = p.storage.setItem
  p.storage.setItem = () => {
    throw Error('full')
  }
  await assert.rejects(box.several([{ entry: food('Борщ', 230) }, { entry: food('Чай', 2) }]), {
    message: storageError,
  })
  p.storage.setItem = setItem
  assert.equal(box.read().length, 0)
  const shown = await box.several([{ entry: food('Борщ', 230) }, { entry: food('Чай', 2) }])
  await box.several(shown.map((prior) => ({ entry: prior, prior, gone: true })))
  assert.equal(box.read().length, 0)
  p.online = true
  await box.flush()
  assert.equal(p.calls.length, 0)
})
