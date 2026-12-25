// One pending replacement per diary entry, in order of first save. Keep the
// original comparison value even if several more sets are ticked before sync.
const daily = ['weight', 'sleep', 'water']
// These have a route of their own and one row a day, the server puts the parts together.
const ownRoute = ['water', 'feeling', 'putoff']
const local = (id) => id.startsWith('local:')
export const storageError =
  'Не удалось сохранить на телефоне. Проверь свободное место и доступ к хранилищу.'
const stale = 'Запись изменилась в другой вкладке. Открой её заново.'

function clean({ pending, clientId, previous, id, ...entry }) {
  return entry
}

function preview({ body: { pack, ...entry }, id, version }) {
  return { ...entry, id, pending: version }
}

export function overlay(entries, rows) {
  if (!rows.length) return entries
  // Only the answers of today wait here, those of the server stay.
  const answers = new Map(entries.filter((e) => e.type === 'feeling').map((e) => [e.id, e]))
  const result = entries.filter(
    (e) =>
      !rows.some(
        (r) =>
          r.id === e.id || (daily.includes(e.type) && r.body.type === e.type && r.body.date === e.date),
      ),
  )
  // What was put off belongs to the goals, see `withWaiting` in putOff.js.
  for (const row of rows)
    if (!row.deleted && row.body.type !== 'putoff')
      result.push({ ...answers.get(row.id), ...preview(row) })
  return result.sort((a, b) => a.date.localeCompare(b.date))
}

export function outbox({ owner, storage, lock, online, send, change, saved }) {
  const key = 'gymd-outbox-' + owner
  // An editor can stay open while its temporary id becomes a server id.
  const aliases = new Map()
  // What the server has made of a record that this page knows under its temporary id.
  const arrived = new Map()
  const resolve = (id) => aliases.get(id) ?? id
  function read() {
    try {
      const rows = JSON.parse(storage().getItem(key) ?? '[]')
      if (
        Array.isArray(rows) &&
        rows.every(
          (r) =>
            r.version &&
            r.id &&
            r.body?.date &&
            (ownRoute.includes(r.body.type) ||
              r.previous?.id === r.id ||
              (r.clientId && r.id === 'local:' + r.clientId)),
        )
      )
        return rows
    } catch {}
    throw Error(storageError)
  }
  function commit(rows) {
    try {
      if (rows.length) storage().setItem(key, JSON.stringify(rows))
      else storage().removeItem(key)
    } catch {
      throw Error(storageError)
    }
    change(rows.map((row) => ({ ...row })))
  }
  // Hold the Web Lock for one bounded request at a time. Always re-read
  // under the lock, including after another tab finished sending a row.
  const exclusive = (fn) => lock(key, async () => fn(read()))
  async function deliver(rows) {
    const row = rows[0]
    if (!row || row.error || !online()) return
    let entry
    const deleting = row.deleted && !row.first
    try {
      const body = row.first ?? row.body
      if (row.delta != null) {
        // After a cold offline launch only the glasses added here are known.
        const { entries } = await send('day?date=' + body.date)
        const base = entries.find((e) => e.type === 'water')?.ml ?? 0
        body.ml = Math.min(20000, base + row.delta)
        delete row.delta
      }
      // A crash after fetch but before acknowledgement must retry the exact
      // payload. Until this point a new record can simply be edited or removed.
      if (!row.tried) {
        row.tried = true
        commit(rows)
      }
      if (body.type === 'water') {
        entry = (await send('water', { date: body.date, ml: body.ml }, 'PUT')).entry
      } else if (ownRoute.includes(body.type)) {
        const { type, ...answers } = body
        entry = (await send(type, answers, 'PUT')).entry
      } else if (deleting) {
        const result = await send('entries/' + row.id, { previous: row.previous }, 'DELETE')
        if (!result.ok) throw Error('Нет подтверждения удаления.')
      } else if (row.previous) {
        entry = (await send('entries/' + row.id, { ...body, previous: row.previous }, 'PUT')).entry
      } else {
        entry = (await send('entries', { ...body, clientId: row.clientId }, 'POST')).entry
      }
      if (!deleting && !entry?.id) throw Error('Нет подтверждения записи.')
    } catch (e) {
      if (!e.status || e.status < 400 || e.status === 401 || e.status === 429 || e.status >= 500)
        return { failure: e }
      if (!(deleting && e.status === 404)) {
        row.error = { status: e.status, message: e.message }
        if (e.status === 400 && !row.first) row.tried = false
        commit(rows)
        return { failure: e }
      }
    }
    if (entry && local(row.id)) {
      aliases.set(row.id, entry.id)
      arrived.set(row.id, entry)
    }
    if (row.first) {
      // An edit/delete followed a lost reply. Now we know the exact base for
      // the PUT, including the real id and any server-derived fields.
      rows[0] = {
        id: entry.id,
        previous: entry,
        body: row.body,
        deleted: row.deleted,
        version: row.version,
      }
    } else rows.shift()
    commit(rows)
    saved(row.id, entry ?? row.previous, !entry, entry && (row.first ?? row.body).pack)
    return { entry, more: !!row.first }
  }

  async function flush() {
    while (online()) {
      const result = await exclusive(deliver)
      if (!result || result.failure) return
    }
  }

  // One change takes its place among the rows. Null when a record that was never sent is gone again.
  function put(rows, input, prior, deleted, delta) {
    const body = clean(input)
    const clientId = input.clientId ?? crypto.randomUUID()
    const own = ownRoute.includes(body.type)
    const id = own ? body.type + '-' + body.date : resolve(prior?.id ?? 'local:' + clientId)
    const old = rows.find(
      (r) =>
        r.id === id ||
        (daily.includes(body.type) && r.body.type === body.type && r.body.date === body.date),
    )
    if (old && prior?.pending !== old.version && !own) throw Error(stale)
    if (!old && prior && local(id)) throw Error(stale)
    if (deleted && old && !old.tried && !old.previous) {
      rows.splice(rows.indexOf(old), 1)
      return null
    }
    const base = prior && (arrived.get(prior.id) ?? prior)
    const row = old ?? { id, clientId, previous: base && { ...clean(base), id }, tried: false }
    if (!old) rows.push(row)
    if (row.tried && !row.first) row.first = row.body
    if (row.error?.status === 400 && !row.first) delete row.error
    if (delta != null && (!old || row.delta != null)) row.delta = body.ml
    row.body = body.type === 'feeling' ? { ...row.body, ...body } : body
    row.version = crypto.randomUUID()
    row.deleted = deleted
    return row
  }

  // All changes of one tap wait in the queue together, or none of them. `flush` sends them.
  function several(list) {
    return exclusive((rows) => {
      const now = list.map(({ entry, prior = null, gone = false }) => put(rows, entry, prior, gone))
      commit(rows)
      return now.map((row) => row && preview(row))
    })
  }

  function write(input, prior, deleted = false, delta) {
    return exclusive(async (rows) => {
      const row = put(rows, input, prior, deleted, delta)
      if (!row) {
        commit(rows)
        return {}
      }
      const immediate = rows[0] === row && !row.error && online()
      if (immediate && row.delta == null) row.tried = true
      commit(rows)
      const pending = { entry: preview(row) }
      if (!immediate) return pending
      let result = await deliver(rows)
      if (result?.more) result = await deliver(rows)
      if (result?.failure || !result) return { ...pending, failure: result?.failure }
      return { entry: result.entry }
    })
  }

  async function decide(version, action, base) {
    await exclusive((rows) => {
      const row = rows.find((r) => r.version === version)
      if (!row) throw Error(stale)
      if (action === 'discard') rows.splice(rows.indexOf(row), 1)
      else {
        if (base) {
          if (row.id !== base.id) throw Error(stale)
          row.previous = base
          delete row.first
          row.tried = false
        }
        delete row.error
      }
      commit(rows)
    })
    await flush()
  }
  return {
    key,
    read,
    write,
    several,
    flush,
    decide,
    resolve,
    aliases,
    logout: (fn) =>
      exclusive(async (rows) => {
        if (await fn(rows.length)) {
          commit([])
          return true
        }
        return false
      }),
  }
}
