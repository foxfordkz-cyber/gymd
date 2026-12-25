import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync, existsSync } from 'node:fs'
import { transformSync } from 'rolldown/utils'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { mealOf } from '../src/plateFoods.js'
import { mealDraft } from '../src/nutrition.js'
import { assessment } from '../src/weight.js'

// Load the real JSX with Vite's transformer. No CSS or browser required.
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === 'react-dom/client' && ctx.parentURL.endsWith('/main.jsx'))
      return {
        shortCircuit: true,
        url: 'data:text/javascript,export const createRoot=()=>({render(){}})',
      }
    if (spec.startsWith('./') && !/\.\w+$/.test(spec)) {
      const file = new URL(spec + '.js', ctx.parentURL)
      spec += existsSync(file) ? '.js' : '.jsx'
    }
    return next(spec, ctx)
  },
  load(url, ctx, next) {
    if (url.endsWith('.css')) return { shortCircuit: true, format: 'module', source: '' }
    if (!url.endsWith('.jsx')) return next(url, ctx)
    const entry = url.endsWith('/main.jsx')
    const { code } = transformSync(
      url,
      readFileSync(new URL(url), 'utf8') + (entry ? '\nexport {Dashboard}' : ''),
      { define: { 'import.meta.env.PROD': 'false' } },
    )
    return { shortCircuit: true, format: 'module', source: code }
  },
})
globalThis.document = { getElementById: () => null }
globalThis.location = { hash: '' }
globalThis.window = new EventTarget()
const { Dashboard } = await import('../src/main.jsx')
// The browser gets these screens after the day is drawn.
await (await import('../src/later.jsx')).fetchLater()
delete globalThis.location
delete globalThis.window
delete globalThis.document
const { WeightDrag, SleepDrag, StepsDrag, read } = await import('../src/Drag.jsx')
const { Money } = await import('../src/Shelf.jsx')
const { default: Progress } = await import('../src/Progress.jsx')
const { Session } = await import('../src/Training.jsx')
const { Lift } = await import('../src/Lift.jsx')
const { default: Editor } = await import('../src/Editor.jsx')
const { default: Setup } = await import('../src/Setup.jsx')
const { default: OnTheWay } = await import('../src/OnTheWay.jsx')
const date = '2027-01-01'
const render = (component, props) =>
  renderToStaticMarkup(React.createElement(component, props)).replaceAll('\u00a0', ' ')
const text = (component, props) =>
  render(component, props)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')

function slider(component, props) {
  let result
  const slide = React.Children.toArray(
    component({ ...props, set: (n) => (result = n) }).props.children,
  ).find((c) => c.props?.label)
  const [minus, input, plus] = slide.type(slide.props).props.children
  return {
    input: input.props,
    plus: () => {
      plus.props.onClick()
      return result
    },
    minus: () => {
      minus.props.onClick()
      return result
    },
  }
}

test('slider preview does not accept a number prefix rejected by the exact field', () => {
  assert.equal(read('68,5'), 68.5)
  for (const bad of ['', '1e', '6,2,4', '-2', '12 кг']) assert.equal(read(bad), null)
})

test('weight buttons move by one tenth from a typed weight outside the usual range', () => {
  const last = { kg: 70, date }
  const drag = slider(WeightDrag, { kg: '80,3', last })
  assert.equal(drag.minus(), 80.2)
  assert.equal(drag.plus(), 80.4)
  assert.equal(drag.input.value, 803)
})

test('a slider cannot produce a negative weight or more than 1000 kg', () => {
  for (const kg of [3, 999]) {
    const { input } = slider(WeightDrag, { kg, last: { kg, date } })
    assert.ok(input.min > 0 && input.max <= 10000)
  }
})

test('a long night and a long walk do not shrink on plus', () => {
  assert.deepEqual(slider(SleepDrag, { h: 16, m: 0 }).plus(), { h: 16, m: 15 })
  assert.equal(slider(StepsDrag, { count: 25123 }).plus(), 25623)
})
test('steps respect the 200000 ceiling even for a large goal', () => {
  assert.equal(slider(StepsDrag, { count: 200000, goal: 200000 }).plus(), 200000)
})
test('the accessible sleep slider announces its starting time before typing', () => {
  const { input } = slider(SleepDrag, { h: '', m: '', usual: 450 })
  assert.equal(input.value, 450)
  assert.match(input['aria-valuetext'], /7\sч\s30/)
})

test('receipt lines and total display the same tenths as the prices', () => {
  const items = ['Рис', 'Яйцо'].map((name) => ({ type: 'meals', name, date, price: 10.4 }))
  const seen = text(Money, { date, today: date, items, budget: 21 })
  assert.match(seen, /10,4 ₸/)
  assert.match(seen, /20,8 ₸/)
  assert.match(seen, /0,2 ₸/)
})

const holds = [
  {
    type: 'workouts',
    id: '1',
    date: '2026-12-31',
    name: 'Планка',
    setsData: [{ kg: 0, reps: 40, done: true }],
  },
]
test('the day and progress show a plank in seconds', () => {
  for (const seen of [
    text(Session, { entries: holds, partOf: () => null }),
    text(Progress, { date, today: date, items: holds, types: ['workouts'], goals: {} }),
  ]) {
    assert.match(seen, /40 сек/)
    assert.doesNotMatch(seen, /40 повт|0 × 40/)
  }
})
test('a timed plan also uses seconds for the previous set and its accessible target', (t) => {
  globalThis.matchMedia = () => ({ matches: false })
  t.after(() => {
    delete globalThis.matchMedia
  })
  const name = 'Стульчик'
  const html = render(Lift, {
    items: [{ ...holds[0], name }],
    date,
    name,
    aim: { sec: true, sets: 1, reps: 35 },
    rest: {},
    pending: { rows: [] },
  })
  assert.match(html, /ориентир 40 сек/)
  assert.doesNotMatch(html, /40 повт/)
})
test('weight averages keep tenths above 100 kg', () => {
  const items = [
    { type: 'weight', date, kg: 102.2 },
    { type: 'weight', date: '2026-12-31', kg: 102.6 },
  ]
  assert.match(
    text(Progress, { date, today: date, items, types: ['weight'], goals: {} }),
    /Среднее по дням с записями 102,4/,
  )
})

test('a usual plate whose energy matches macros still opens in the builder', () => {
  const initial = mealDraft({ name: 'Мой рис', meal: 'Обед', ...mealOf([{ id: 169757, grams: 10 }]) })
  const html = render(Editor, { initial, date, type: 'meals', recent: [] })
  assert.match(html, /На тарелке/)
})

test('a small plate of rice can be reused as a plate too', () => {
  const initial = mealDraft({ name: 'Гарнир', meal: 'Обед', ...mealOf([{ id: 169757, grams: 25 }]) })
  assert.ok(render(Editor, { initial, date, type: 'meals', recent: [] }).includes('На тарелке'))
})
test('progress labels the record and chart for planks and custom timed holds', () => {
  for (const name of ['Планка', 'Стульчик']) {
    const goals = { week: [{ name: 'Дома', lifts: [{ name, sec: true }] }] }
    const seen = text(Progress, {
      date,
      today: date,
      items: [{ ...holds[0], name }],
      types: ['workouts'],
      goals,
    })
    assert.match(seen, /40 сек/)
    assert.doesNotMatch(seen, /40 повт/)
  }
})
test('500 more steps preserves the exact remainder of a long walk', () => {
  assert.equal(slider(StepsDrag, { count: 25123 }).plus(), 25623)
})
test('weights outside the usual window still step by tenths in both directions', () => {
  for (const kg of [53.2, 64.7, 70, 73.1, 85.8]) {
    const drag = slider(WeightDrag, { kg, last: { kg: 70, date } })
    assert.equal(drag.plus(), (kg * 10 + 1) / 10)
    assert.equal(drag.minus(), (kg * 10 - 1) / 10)
  }
})

const { createRoot } = await import('react-dom/client')
const { default: Together } = await import('../src/Together.jsx')
const { useRest } = await import('../src/Rest.jsx')

// Mount only the hooks. The returned React tree can be inspected without a layout engine.
async function mount(t, run) {
  const document = (globalThis.document = new EventTarget())
  globalThis.window = document.defaultView = { HTMLIFrameElement: class {}, scrollTo() {} }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const root = createRoot(
    Object.assign(new EventTarget(), { nodeType: 1, tagName: 'DIV', ownerDocument: document }),
  )
  let value
  function Probe() {
    value = run()
    return null
  }
  t.after(async () => {
    await React.act(async () => root.unmount())
    delete globalThis.document
    delete globalThis.window
    delete globalThis.IS_REACT_ACT_ENVIRONMENT
  })
  const refresh = () => React.act(async () => root.render(React.createElement(Probe)))
  await refresh()
  return Object.assign(() => value, { refresh })
}

const together = (api) =>
  Together({
    me: { id: '1', name: 'А' },
    people: [{ id: '2', name: 'Б', types: ['workouts'] }],
    items: [],
    goal: 3,
    today: date,
    api,
  })
const resume = () => document.dispatchEvent(new Event('visibilitychange'))
test('revoking only workouts hides Together even while meals are still shared', async (t) => {
  let types = ['workouts', 'meals']
  const read = await mount(t, () => together(async () => ({ types, entries: [] })))
  assert.match(renderToStaticMarkup(read()), /Вместе/)
  types = ['meals']
  await React.act(async () => {
    resume()
  })
  assert.equal(renderToStaticMarkup(read()), '')
})
test('a late history response cannot restore revoked access', async (t) => {
  const old = Promise.withResolvers()
  let calls = 0
  const read = await mount(t, () =>
    together(() => (++calls === 1 ? old.promise : Promise.reject(new Error('403')))),
  )
  await React.act(async () => {
    resume()
  })
  await React.act(async () => {
    old.resolve({ types: ['workouts'], entries: holds })
  })
  assert.equal(renderToStaticMarkup(read()), '')
})
test('setting back the phone clock cannot add an hour of rest', async (t) => {
  let wall = 1800000000000
  t.mock.method(Date, 'now', () => wall)
  const read = await mount(t, useRest)
  await React.act(async () => {
    read().start(null, 90)
  })
  wall -= 3600000
  await React.act(async () => {
    resume()
  })
  assert.ok(read().left <= 90 && read().left > 0, String(read().left))
})

function find(node, match) {
  if (!React.isValidElement(node)) return
  if (match(node.props)) return node
  for (const child of React.Children.toArray(node.props.children)) {
    const hit = find(child, match)
    if (hit) return hit
  }
}
test('a visible dashboard follows midnight and a clock change without switching tabs', async (t) => {
  const before = process.env.TZ
  process.env.TZ = 'Asia/Almaty'
  t.after(() => {
    if (before) process.env.TZ = before
    else delete process.env.TZ
  })
  // The phone clock can move independently of the browser interval.
  t.mock.timers.enable({ apis: ['setInterval'] })
  const NativeDate = Date
  let wall = Date.parse('2026-12-31T23:59:59+05:00')
  globalThis.Date = class extends NativeDate {
    constructor(...args) {
      super(...(args.length ? args : [wall]))
    }
    static now() {
      return wall
    }
  }
  t.after(() => {
    globalThis.Date = NativeDate
  })
  const { sandbox } = await import('../src/api.js')
  const session = sandbox()
  const read = await mount(t, () => Dashboard({ session }))
  const shown = () => renderToStaticMarkup(find(read(), (p) => p.className === 'date'))
  assert.match(shown(), /31 декабря/)
  wall += 61000
  await React.act(async () => {
    t.mock.timers.tick(61000)
  })
  assert.match(shown(), /1 января/)
  wall = Date.parse('2026-12-31T21:00:00+05:00')
  await React.act(async () => {
    t.mock.timers.tick(61000)
  })
  assert.match(shown(), /31 декабря/)
})
test('rolling the phone clock back does not lock a completed set', async (t) => {
  let time = 1800000000000,
    elapsed = 10000
  t.mock.method(performance, 'now', () => elapsed)
  t.mock.method(Date, 'now', () => time)
  let saved
  const props = {
    pending: { rows: [] },
    items: [],
    date,
    name: 'Отжимания',
    aim: { sets: 1, reps: 10 },
    guard: {},
    rest: {},
    store: (entry) => (saved = entry),
    api: async (_, body) => ({ entry: { ...body, id: '1' } }),
  }
  const read = await mount(t, () => Lift(props))
  const tap = () =>
    React.act(async () => {
      await find(read(), (p) => p.className === 'tick').props.onClick()
    })
  await tap()
  assert.equal(saved.setsData[0].done, true)
  elapsed += 3000
  time -= 3600000
  await tap()
  assert.equal(saved.setsData[0].done, false)
})
// What the first set holds after one tap, without any typing.
async function firstTick(t, props) {
  let saved
  const all = {
    pending: { rows: [], box: { resolve: (id) => id } },
    items: [],
    date,
    guard: {},
    rest: {},
    store: (entry) => (saved = entry),
    api: async (_, body) => ({ entry: { ...body, id: '1' } }),
    ...props,
  }
  const view = await mount(t, () => Lift(all))
  await React.act(async () => {
    await find(view(), (p) => p.className === 'tick').props.onClick()
  })
  const { kg, reps, done } = saved.setsData[0]
  assert.equal(done, true)
  return { kg, reps }
}
test('a warm-up set of the plan stands above the sets and is saved as one, without a rest', async (t) => {
  let saved
  const started = []
  const props = {
    pending: { rows: [] },
    items: [
      { id: 'old', type: 'workouts', date: '2026-12-25', name: 'Жим лёжа', kg: 60, sets: 2, reps: 8 },
    ],
    date,
    name: 'Жим лёжа',
    aim: { sets: 2, reps: 8, kg: 60, note: '2 разминочных подхода, RIR 2' },
    guard: {},
    reload: () => {},
    rest: { start: (next) => started.push(next) },
    store: (entry) => (saved = entry),
    api: async (_, body) => ({ entry: { ...body, id: '1' } }),
  }
  const read = await mount(t, () => Lift(props))
  const page = () => renderToStaticMarkup(read()).replace(/<[^>]+>/g, ' ')
  assert.match(page(), /сил осталось ещё на 2 повтора/)
  assert.match(page(), /Разминочный подход готов/)
  const tap = () =>
    React.act(async () => {
      await find(read(), (p) => p.className === 'done').props.onClick()
    })
  await tap()
  await tap()
  assert.match(page(), /Подход\s+1\s+готов/)
  assert.deepEqual(
    saved.setsData.map((s) => [!!s.warm, s.done]),
    [
      [true, true],
      [true, true],
      [false, false],
      [false, false],
    ],
  )
  // Lighter than the working weight and growing towards it.
  const [first, second] = saved.setsData
  assert.ok(first.kg < second.kg && second.kg < 60, JSON.stringify(saved.setsData))
  assert.deepEqual(started, [])
})
test('in a superset the button leads to the other exercise, the rest comes after both', async (t) => {
  const started = []
  const went = []
  const props = {
    pending: { rows: [] },
    items: [],
    date: new Date().toLocaleDateString('sv'),
    name: 'Отжимания',
    aim: { sets: 2, reps: 10 },
    guard: {},
    rest: { start: (next) => started.push(next.label + ' ' + next.text) },
    store: () => {},
    api: async (_, body) => ({ entry: { ...body, id: '1' } }),
    turnTo: (name) => went.push(name),
    pair: [
      { name: 'Отжимания', sets: 2, done: 0 },
      { name: 'Скручивания', sets: 2, done: 0 },
    ],
  }
  const read = await mount(t, () => Lift(props))
  const tap = () =>
    React.act(async () => {
      await find(read(), (p) => p.className === 'done').props.onClick()
    })
  await tap()
  // The other one has done nothing yet: straight on, without a pause.
  assert.deepEqual([went, started], [['Скручивания'], []])
  const other = renderToStaticMarkup(find(read(), (p) => p.className === 'onward primary'))
  assert.match(other, /Дальше подход 1<small>Скручивания/)
  // The other one has had its turn, and one more: now there is a pause before it is due again.
  props.pair[1].done = 1
  await read.refresh()
  await tap()
  assert.equal(went.length, 2)
})
test('explicitly unloaded squats start at zero kg', async (t) => {
  globalThis.matchMedia = () => ({ matches: false })
  t.after(() => {
    delete globalThis.matchMedia
  })
  const name = 'Приседания без веса'
  const html = render(Lift, {
    name,
    items: [],
    date,
    aim: { name, sets: 3, reps: 12 },
    rest: {},
    pending: { rows: [] },
  })
  assert.doesNotMatch(html, /Вес, кг/)
  assert.match(html, /aria-label="Ввести повторы"><strong>12</)
  assert.deepEqual(await firstTick(t, { name, aim: { name, sets: 3, reps: 12 } }), { kg: 0, reps: 12 })
})

const { default: Builder } = await import('../src/Builder.jsx')
const { default: Suggest } = await import('../src/Suggest.jsx')

test('zero grams are absent from the preview but the field stays editable', () => {
  const items = [
    { id: 173424, grams: '50' },
    { id: 173944, grams: '' },
  ]
  const html = render(Builder, { items, recent: [] })
  assert.equal(html.match(/class="served"/g)?.length, 1)
  assert.match(html, /Банан, граммы/)
})

test('a meal cannot claim the calorie and protein goals before they are met', (t) => {
  t.mock.method(Date.prototype, 'getHours', () => 22)
  const meals = [{ type: 'meals', date, meal: 'Ужин', name: 'Рис', kcal: 1840, protein: 70 }]
  const seen = text(Suggest, { meals, history: [], goals: { kcal: 2000, protein: 100 } })
  assert.match(seen, /Творог/)
  assert.doesNotMatch(seen, /норма набрана|Белок на сегодня закрыт/)
})

// Written before curd, rye bread and manty got their new values.
test('a meal from before a correction of the table keeps its numbers', async (t) => {
  const old = {
    ...{ id: 'old', type: 'meals', date, meal: 'Завтрак', name: 'Творог' },
    ...{
      grams: 150,
      kcal: 121.5,
      protein: 15.6,
      fat: 3.4,
      carbs: 7.1,
      parts: [{ id: 172182, grams: 150 }],
    },
  }
  assert.notEqual(mealOf(old.parts).kcal, old.kcal)
  let saved
  const view = await mount(t, () =>
    Editor({ type: 'meals', date, initial: old, onSave: (e) => (saved = e) }),
  )
  await React.act(async () => {
    await view().props.onSubmit({ preventDefault() {} })
  })
  for (const key of ['name', 'grams', 'kcal', 'protein', 'fat', 'carbs'])
    assert.equal(saved[key], old[key], key)
})

test('clearing the plate and starting over does not reuse a handwritten name', async (t) => {
  const initial = { name: 'Банан после зала', meal: 'Обед', ...mealOf([{ id: 173944, grams: 118 }]) }
  let saved
  const view = await mount(t, () => Editor({ type: 'meals', date, initial, onSave: (e) => (saved = e) }))
  const change = (fn) =>
    React.act(async () => {
      find(view(), (p) => p.byHand).props.change(fn)
    })
  await change(() => [])
  await change(() => [{ id: 173424, grams: 50 }])
  await React.act(async () => {
    await view().props.onSubmit({ preventDefault() {} })
  })
  assert.equal(saved.name, 'Яйцо')
})
test('switching from the plate to manual editing keeps the actual ingredients', async (t) => {
  const initial = {
    name: 'Мой завтрак',
    meal: 'Завтрак',
    ...mealOf([
      { id: 173944, grams: 118 },
      { id: 173424, grams: 50 },
    ]),
  }
  let saved
  const view = await mount(t, () => Editor({ type: 'meals', date, initial, onSave: (e) => (saved = e) }))
  await React.act(async () => {
    find(view(), (p) => p.byHand).props.change((rows) => rows.slice(1))
  })
  await React.act(async () => {
    find(view(), (p) => Array.isArray(p.children) && p.children.includes('Вручную')).props.onClick()
  })
  await React.act(async () => {
    await view().props.onSubmit({ preventDefault() {} })
  })
  assert.deepEqual(saved.parts, [{ id: 173424, grams: 50 }])
  assert.equal(saved.name, initial.name)
})

test('a scan from the builder gives the manual form a label and saves separate portion totals', async (t) => {
  let saved
  const view = await mount(t, () =>
    Editor({ type: 'meals', date, plate: true, onSave: (e) => (saved = e) }),
  )
  const product = {
    code: '96385074',
    name: 'Йогурт',
    kcal: 94,
    protein: 5,
    fat: 2,
    carbs: 14,
    grams: 150,
  }
  await React.act(async () => find(view(), (p) => p.byHand).props.scan())
  await React.act(async () =>
    view().props.pick(product, { code: product.code, source: 'Open Food Facts' }),
  )
  assert.match(renderToStaticMarkup(view()), /Open Food Facts/)
  const portion = () => find(view(), (p) => p.fieldWeight).props
  assert.equal(portion().basis, 100)
  await React.act(async () => portion().fieldWeight('125,5'))
  await React.act(async () => view().props.onSubmit({ preventDefault() {} }))
  assert.deepEqual(saved.pack, { ...product, grams: 125.5 })
  assert.equal(saved.grams, 125.5)
  assert.equal(saved.kcal, 117.97)
  assert.equal(saved.protein, 6.275)
  assert.equal(saved.code, undefined)
})

test('the manual fallback takes the unknown food name even after choosing a food', async (t) => {
  const view = await mount(t, () => Editor({ type: 'meals', date, plate: true }))
  const builder = () => find(view(), (p) => p.byHand)
  await React.act(async () => {
    builder().props.change(() => [{ id: 173424, grams: 50 }])
  })
  await React.act(async () => {
    builder().props.byHand('Хачапури')
  })
  assert.equal(find(view(), (p) => p.name === 'name').props.value, 'Хачапури')
})
test('manual editing after removing the last food cannot save the original plate', async (t) => {
  const initial = { name: 'Банан', meal: 'Обед', ...mealOf([{ id: 173944, grams: 118 }]) }
  let saved
  const view = await mount(t, () => Editor({ type: 'meals', date, initial, onSave: (e) => (saved = e) }))
  await React.act(async () => {
    find(view(), (p) => p.byHand).props.change(() => [])
  })
  await React.act(async () => {
    find(view(), (p) => Array.isArray(p.children) && p.children.includes('Вручную')).props.onClick()
  })
  await React.act(async () => {
    await view().props.onSubmit({ preventDefault() {} })
  })
  assert.equal(saved, undefined)
})
test('switching back to the plate after manual renaming keeps the typed name', async (t) => {
  const initial = { name: 'Банан', meal: 'Обед', ...mealOf([{ id: 173944, grams: 118 }]) }
  let saved
  const view = await mount(t, () => Editor({ type: 'meals', date, initial, onSave: (e) => (saved = e) }))
  const tab = (label) =>
    React.act(async () => {
      find(view(), (p) => Array.isArray(p.children) && p.children.includes(label)).props.onClick()
    })
  await tab('Вручную')
  await React.act(async () => {
    find(view(), (p) => p.name === 'name').props.onChange({ target: { value: 'Мой перекус' } })
  })
  await tab('Собрать')
  await React.act(async () => {
    await view().props.onSubmit({ preventDefault() {} })
  })
  assert.equal(saved.name, 'Мой перекус')
})

test('the selected point stays valid when a first weighted day replaces the reps chart', async (t) => {
  // A plank is judged by its time, with a weight as well. Push-ups change from repetitions to kilograms.
  const own = { ...holds[0], name: 'Отжимания' }
  let items = [own, { ...own, date }]
  const props = { date, today: date, types: ['workouts'], goals: {} }
  const view = await mount(t, () => {
    const strength = find(Progress({ ...props, items }), (p) => p.choose && p.name)
    return strength.type(strength.props)
  })
  const chart = () => find(view(), (p) => p.points)
  await React.act(async () => {
    chart().props.select(1)
  })
  items = [...items, { ...own, date, setsData: [{ kg: 5, reps: 20, done: true }] }]
  await view.refresh()
  assert.match(renderToStaticMarkup(view()), /5 кг/)
})

test('all timed controls announce seconds instead of repetitions', (t) => {
  globalThis.matchMedia = () => ({ matches: false })
  t.after(() => {
    delete globalThis.matchMedia
  })
  const name = 'Стульчик'
  const html = render(Lift, {
    items: [],
    date,
    name,
    aim: { sec: true, sets: 1, reps: 35 },
    rest: {},
    pending: { rows: [] },
  })
  assert.doesNotMatch(html.match(/aria-label="[^"]+"/g).join(' '), /повтор/i)
})
test('a home lunge in the built-in plan can be ticked without typing a weight', async (t) => {
  const { suggest, assign } = await import('../src/schedule.js')
  const { sandbox } = await import('../src/api.js')
  const session = sandbox()
  session.me.goals = { week: assign(suggest('home', 1), [0, 1, 2, 3, 4, 5, 6]) }
  const view = await mount(t, () => Dashboard({ session }))
  const aim = find(view(), (p) => p.aim && p.entries && p.queue)?.props.aim('Выпады')
  assert.ok(aim)
  globalThis.matchMedia = () => ({ matches: false })
  t.after(() => {
    delete globalThis.matchMedia
  })
  const html = render(Lift, { name: 'Выпады', items: [], date, aim, rest: {}, pending: { rows: [] } })
  assert.doesNotMatch(html, /Вес, кг/)
  assert.equal(aim.home, true)
})
test('a home lunge is saved with zero kilograms after one tap', async (t) => {
  const aim = { name: 'Выпады', sets: 3, reps: 12, home: true }
  assert.deepEqual(await firstTick(t, { name: 'Выпады', aim }), { kg: 0, reps: 12 })
})

// The own weight: the big number is what grows, the kilograms stay out of the way.
const pullups = (sets, day = '2026-12-31') => ({
  type: 'workouts',
  id: day,
  date: day,
  name: 'Подтягивания',
  setsData: sets.map(([kg, reps]) => ({ kg, reps, done: true })),
})
const liftScreen = (t, props) => {
  globalThis.matchMedia = () => ({ matches: false })
  t.after(() => {
    delete globalThis.matchMedia
  })
  return render(Lift, { items: [], date, rest: {}, pending: { rows: [] }, ...props })
}
test('without a weight the repetitions or the time take the big place', (t) => {
  const own = liftScreen(t, { name: 'Подтягивания', items: [pullups([[0, 8]])] })
  assert.match(own, /aria-label="Ввести повторы"><strong>8</)
  assert.match(own, /Добавить вес/)
  assert.doesNotMatch(own, /Кг<|Вес, кг|Ввести вес|0 × 8/)
  const plank = liftScreen(t, { name: 'Планка' })
  assert.match(plank, /aria-label="Ввести время"><strong>40</)
  assert.match(plank, /Добавить вес/)
  assert.doesNotMatch(plank, /Кг<|Вес, кг/)
})
test('a weight of this training or of the last one brings the kilograms back', (t) => {
  const name = 'Подтягивания'
  const last = liftScreen(t, { name, items: [pullups([[10, 6]])] })
  const now = liftScreen(t, { name, initial: pullups([[5, 6]], date) })
  for (const html of [last, now]) {
    assert.match(html, /Кг</)
    assert.match(html, /aria-label="Ввести вес"/)
    assert.doesNotMatch(html, /Добавить вес/)
  }
  // A barbell, dumbbells and a machine never lose their weight.
  for (const other of ['Приседания', 'Жим гантелей сидя', 'Жим ногами', 'Прогулка фермера']) {
    const html = liftScreen(t, { name: other })
    assert.match(html, /Кг</, other)
    assert.doesNotMatch(html, /Добавить вес/, other)
  }
})

test('the owner sees seven days of Claude as piles, one coin is the same money in each', async () => {
  const { piles } = await import('../src/ClaudeCost.jsx')
  const coins = (...costs) =>
    piles(
      costs.map((cost, i) => ({ date: '2026-12-' + (20 + i), cost })),
      '2026-12-24',
    ).map((d) => d.coins)
  assert.deepEqual(coins(0.01, 0, 0.034, 0.08, 0.002), [0, 0, 1, 0, 4, 8, 1])
  assert.deepEqual(coins(0.3, 0.06), [0, 0, 6, 2, 0, 0, 0])
  assert.deepEqual(
    piles([], '2026-12-24').map((d) => d.coins),
    Array(7).fill(0),
  )
})

// A goal with a date: she wants 63 kg by the first of May.
const dated = {
  week: [
    { name: 'А', lifts: [] },
    null,
    { name: 'Б', lifts: [] },
    null,
    { name: 'В', lifts: [] },
    null,
    null,
  ],
  about: { sex: 'f', born: 2005, height: 160, aim: 'lose' },
  ...{ weight: 63, until: '2027-05-01', pace: 0.5745, weightSince: '2026-12-24', kcal: 1530 },
}
test('the word about the doctor stands outside the fold of the norm', () => {
  const props = { goals: dated, kg: 70, today: '2026-12-24', only: 'norm', save: async () => {} }
  const says = /При болезни, беременности и приёме лекарств норму подбирает врач\./g
  const html = render(Setup, props)
  assert.match(html, /<details class="fold way-norm">/)
  assert.equal(html.replace(/<details.*?<\/details>/gs, '').match(says)?.length, 1)
  assert.equal(html.match(says).length, 1)
  // Without a date there is no fold, and it is said once as well.
  const free = render(Setup, { ...props, goals: { ...dated, until: null, pace: 0.5 } })
  assert.equal(free.match(says)?.length, 1)
})
test('the page of the goal has a word and a button for the day itself and for the goal reached', () => {
  const page = (on, kg, goals = dated) => {
    const items = kg
      ? [0, 1, 2, 3, 4, 5].map((n) => ({
          ...{ id: 'w' + n, type: 'weight', kg },
          date: new Date(Date.parse(on) - (5 - n) * 864e5).toISOString().slice(0, 10),
        }))
      : [{ id: 'w', type: 'weight', kg: 66, date: '2027-04-01' }]
    const a = assessment(items, goals, on)
    return text(OnTheWay, { items, goals, today: on, a, save: async () => {}, edit() {} })
  }
  const day = page('2027-05-01', 64.1)
  assert.match(day, /Сегодня день цели\. Осталось 1,1 кг, путь можно продолжить\./)
  assert.match(day, /Перенести на/)
  assert.doesNotMatch(day, /позади/)
  assert.match(page('2027-05-01'), /Взвесься, и увидишь, где ты\. .*Выбрать новую дату/)
  assert.match(page('2027-05-02', 64.1), /1 мая уже позади, а путь продолжается\./)
  assert.match(page('2027-05-01', 62.5), /Сегодня день цели, и она достигнута\..*Выбрать новую цель/)
  // The norm is still the one of the way, so the page leads to a new goal.
  assert.match(page('2027-04-20', 62.5), /Цель достигнута\..*Выбрать новую цель/)
  const kept = { ...dated, weight: 70, pace: 0, about: { ...dated.about, aim: 'keep' } }
  assert.match(page('2027-05-01', 70, kept), /Сегодня последний день срока\. Вес можно держать дальше\./)
})
