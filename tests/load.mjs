// The numbers of the next training, with made-up people who live with them for weeks.
import assert from 'node:assert/strict'
import test from 'node:test'
import { catalog, findExercise, isTimed } from '../src/catalog.js'
import { shift } from '../src/day.js'
import { harderForm } from '../src/forms.js'
import words from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { nextKg, nextSets, rangeOf } from '../src/ladder.js'
import { outgrown, putForm, tooMuch } from '../src/offers.js'
import { translator } from '../src/translate.js'

const START = '2026-01-05'
const day = (n) => shift(START, n)
const plan = (name, sets, reps, more) => ({ name, sets, reps, ...more })
const row = (date, name, ...sets) => ({
  type: 'workouts',
  date,
  name,
  setsData: sets.map(([kg, reps, feel = null, aim = null]) => ({ kg, reps, done: reps > 0, feel, aim })),
})
const three = (date, name, kg, reps, feel) => row(date, name, ...Array(3).fill([kg, reps, feel]))
const ask = (items, date, lift, more) =>
  nextSets(items, date, lift.name, lift.sets, !lift.sec, lift, more)
const numbers = (rows) => rows.map(({ suggestion: s }) => `${s.kg}×${s.reps}`).join(' ')

// Somebody follows the grey numbers. `can(kg, n)` is how many repetitions are possible in training n,
// `feel(n)` the mark of a set that went well. Without marks a short set is only a short set.
function live(lift, { first, can, feel, times = 30, every = 3, more = {}, extra = [] }) {
  let items = [...extra]
  const seen = []
  for (let n = 0; n < times; n++) {
    const date = day(n * every)
    const guide = n ? ask(items, date, lift, more) : null
    const asked = Array.from(
      { length: lift.sets },
      (_, i) => guide?.[i].suggestion ?? { kg: first, reps: lift.reps },
    )
    seen.push({ date, asked, by: guide?.[0].by, reason: guide?.[0].reason, prior: guide?.[0].prior })
    const sets = asked.map(({ kg, reps }) => {
      const did = Math.min(reps, can(kg, n))
      if (!feel) return [kg, did]
      return did < reps ? [kg, did || null, 'failed', reps] : [kg, did, feel(n)]
    })
    items = [...items, { ...row(date, lift.name, ...sets), ...(lift.sec && { sec: true }) }]
  }
  return { items, seen, last: seen.at(-1).asked[0] }
}
const strong = (one) => (kg) => (kg > one ? 0 : Math.floor(30 * (one / kg - 1)))
const bench = plan('Жим лёжа', 3, 8)

// 1. THE WEIGHT

test('repetitions grow, then the weight goes up one step and they begin at the lower end', () => {
  const { seen } = live(bench, { first: 60, can: strong(200), times: 5 })
  assert.deepEqual(
    seen.map(({ asked }) => `${asked[0].kg}×${asked[0].reps}`),
    ['60×8', '60×9', '60×10', '62.5×8', '62.5×9'],
  )
  assert.equal(seen[3].reason, 'Все подходы вышли, поэтому вес больше, а повторов меньше.')
})

test('people get stronger with marks and without them', () => {
  for (const feel of [undefined, () => 'right', () => 'easy']) {
    const { last } = live(bench, { first: 60, can: (kg, n) => strong(80 + n)(kg), feel })
    assert.ok(last.kg >= 70, `${feel?.()} ${last.kg}`)
  }
  // Easy sets bring the weight at once, sets that were right two repetitions.
  const next = (feel) => numbers(ask([three(day(0), bench.name, 60, 8, feel)], day(3), bench))
  assert.equal(next('easy'), '62.5×8 62.5×8 62.5×8')
  assert.equal(next('right'), '60×10 60×10 60×10')
  assert.equal(next(null), '60×9 60×9 60×9')
  assert.equal(next('hard'), '60×8 60×8 60×8')
})

test('the next weight exists in a gym and fits the exercise and the diary', () => {
  assert.equal(nextKg('Жим лёжа', 60), 62.5)
  assert.equal(nextKg('Приседания', 60), 62.5)
  assert.equal(nextKg('Приседания', 100), 105)
  assert.equal(nextKg('Тяга верхнего блока', 40), 45)
  assert.equal(nextKg('Тяга верхнего блока', 40, [35, 40, 42.5]), 42.5)
  assert.equal(nextKg('Сгибания на бицепс', 4), 6)
  assert.equal(nextKg('Сгибания на бицепс', 4, [5, 8]), 5)
  assert.equal(nextKg('Сгибания на бицепс', 7), 8)
  assert.equal(nextKg('Сгибания на бицепс', 10, [7.5]), 12.5)
  assert.equal(nextKg('Подтягивания', 10), 12.5)
})

test('a jump of one half has a wider range and begins lower', () => {
  assert.deepEqual(rangeOf(60, 62.5, 8), { start: 8, high: 10 })
  const curls = rangeOf(4, 6, 12)
  assert.ok(curls.high >= 18 && curls.start < 12, JSON.stringify(curls))
  const lift = plan('Сгибания на бицепс', 3, 12)
  const { seen, last } = live(lift, {
    first: 4,
    can: (kg, n) => strong(7 + n * 0.15)(kg),
    feel: () => 'right',
  })
  assert.ok(last.kg > 4, String(last.kg))
  assert.ok(seen.every(({ asked }) => asked.every(({ reps }) => reps <= 20)))
})

test('the first training with a new weight may be shorter, that is no failure', () => {
  const items = [
    three(day(0), bench.name, 60, 10),
    row(day(3), bench.name, [62.5, 7, 'failed', 8], [62.5, 6, 'failed', 8], [62.5, 5, 'failed', 8]),
  ]
  const [set] = ask(items, day(6), bench)
  assert.equal(set.by, 'new')
  assert.equal(numbers(ask(items, day(6), bench)), '62.5×7 62.5×6 62.5×5')
  assert.doesNotMatch(set.reason, /вышло не всё/i)
  // The second one does not make a failure of it for the card of the week either.
  const again = [...items, row(day(6), bench.name, [62.5, 7], [62.5, 6], [62.5, 4, 'failed', 5])]
  const goals = { week: [{ name: 'День', lifts: [bench] }, ...Array(6).fill(null)] }
  const facts = { goals, items: again, known: again, today: day(6), end: day(6) }
  assert.equal(tooMuch(facts), null)
  // Far too heavy: the old weight comes back.
  const heavy = [items[0], row(day(3), bench.name, ...Array(3).fill([62.5, 2, 'failed', 8]))]
  assert.equal(numbers(ask(heavy, day(6), bench)), '60×10 60×10 60×10')
})

test('a weight that was offered and not taken comes back every fourth training', () => {
  let items = []
  const offers = []
  for (let n = 0; n < 13; n++) {
    const guide = n ? ask(items, day(n * 3), bench) : null
    if (guide?.[0].by === 'kg') offers.push(n)
    items = [
      ...items,
      three(day(n * 3), bench.name, 60, guide ? Math.max(10, guide[0].suggestion.reps) : 10),
    ]
  }
  assert.deepEqual(offers, [1, 5, 9])
})

test('a range in the words of the plan is kept', () => {
  const lift = plan(bench.name, 3, 12, { volume: '3 × 8–12' })
  const { seen } = live(lift, { first: 60, can: strong(200), times: 7 })
  const next = (reps) => numbers(ask([three(day(0), bench.name, 60, reps)], day(3), lift))
  assert.equal(next(8), '60×9 60×9 60×9')
  assert.equal(next(11), '60×12 60×12 60×12')
  assert.equal(next(12), '62.5×8 62.5×8 62.5×8')
  assert.ok(seen.every(({ asked }) => asked[0].reps <= 12))
})

test('sets of a pyramid keep their distance, a warm-up set stays', () => {
  const lift = plan(bench.name, 3, 12, { volume: '12–10–8' })
  const items = [row(day(0), bench.name, [60, 12], [60, 10], [60, 8])]
  assert.equal(numbers(ask(items, day(3), lift)), '60×13 60×11 60×9')
  const warm = [row(day(0), bench.name, [20, 10], [60, 10], [60, 10])]
  assert.equal(numbers(ask(warm, day(3), bench)), '20×10 62.5×8 62.5×8')
})

// THE EMPTY BAR

test('a barbell never gets lighter than its empty bar, dumbbells are offered', () => {
  const fails = [0, 3].map((n) => row(day(n), bench.name, ...Array(3).fill([20, 3, 'failed', 8])))
  const goals = { week: [{ name: 'День', lifts: [bench] }, ...Array(6).fill(null)] }
  const guide = ask(fails, day(6), bench)
  assert.equal(numbers(guide), '20×2 20×2 20×2')
  assert.equal(guide[0].reason, 'Легче пустого грифа не бывает. Попробуй «Жим гантелей лёжа».')
  const { step } = tooMuch({ goals, items: fails, known: fails, today: day(3), end: day(3) })
  assert.equal(step.week[0].lifts[0].name, 'Жим гантелей лёжа')
  assert.equal(step.week[0].lifts[0].kg, undefined)
  // Who trains with a lighter bar keeps it.
  const light = [0, 3].map((n) => row(day(n), bench.name, ...Array(3).fill([15, 3, 'failed', 8])))
  assert.ok(ask(light, day(6), bench).every(({ suggestion }) => suggestion.kg === 15))
})

// 2. «ТЯЖЕЛО»

test('who always taps «Тяжело» and does everything does not stand still', () => {
  const { seen, last } = live(bench, { first: 60, can: strong(200), feel: () => 'hard', times: 12 })
  assert.deepEqual(
    seen.slice(0, 4).map(({ asked }) => asked[0].reps),
    [8, 8, 8, 9],
  )
  assert.match(seen[3].reason, /несколько раз подряд/)
  assert.ok(last.kg > 60 || last.reps > 9, JSON.stringify(last))
  // Every step is a small one.
  for (let n = 1; n < seen.length; n++) {
    const [a, b] = [seen[n - 1].asked[0], seen[n].asked[0]]
    assert.ok(b.kg > a.kg || b.reps - a.reps <= 1)
  }
})

// 3. BODY WEIGHT

const goalsOf = (...lifts) => ({ week: [{ name: 'День', lifts }, ...Array(6).fill(null)] })

test('push-ups that end at one repetition lead to the knees, then to a high surface', () => {
  const lift = plan('Отжимания', 3, 10)
  // One of one counts as done, there is no mark at all.
  const items = [three(day(0), lift.name, 0, 1), three(day(3), lift.name, 0, 1)]
  const [set] = ask(items, day(6), lift)
  assert.match(set.reason, /По плану 10, а вышло 1.*«Отжимания с колен»/)
  assert.deepEqual(set.form, { name: 'Отжимания с колен' })
  const facts = (list, goals) => ({ goals, items: list, known: list, today: day(6), end: day(6) })
  const { step } = tooMuch(facts(items, goalsOf(lift)))
  assert.deepEqual([step.name, step.week[0].lifts[0].reps], ['Отжимания с колен', 10])
  const knees = plan('Отжимания с колен', 3, 10)
  const few = [three(day(0), knees.name, 0, 2), three(day(3), knees.name, 0, 2)]
  assert.equal(tooMuch(facts(few, goalsOf(knees))).step.name, 'Отжимания от опоры')
})

test('three clean sets of fifteen bring a harder form, not longer sets', () => {
  const lift = plan('Отжимания', 3, 10)
  const { seen, items } = live(lift, { can: () => 40, first: 0, times: 12 })
  assert.equal(Math.max(...seen.flatMap(({ asked }) => asked.map((s) => s.reps))), 15)
  assert.deepEqual(seen.at(-1).by, 'form')
  const end = seen.at(-1).date
  const facts = (goals) => ({ goals, items, known: items, today: end, end })
  assert.equal(outgrown(facts(goalsOf(lift))).name, 'Неравномерные отжимания')
  // The harder one is in the plan already: the same movement, slowly.
  const both = goalsOf(lift, plan('Неравномерные отжимания', 3, 6))
  const slow = outgrown(facts(both)).week[0].lifts[0]
  assert.deepEqual([slow.name, slow.sets, slow.reps], ['Отжимания медленно', 4, 6])
  assert.equal(slow.note, 'Опускайся 3 секунды')
  const pull = plan('Подтягивания', 3, 8)
  const pulls = live(pull, { can: () => 40, first: 0, times: 12 })
  assert.equal(pulls.seen.at(-1).asked[0].reps, 15)
  assert.match(pulls.seen.at(-1).reason, /«Подтягивания медленно»/)
})

test('every harder form is an exercise the site can draw and count', () => {
  for (const { name, load } of catalog.filter((item) => item.load === 'body')) {
    const next = harderForm(name)
    if (!next) continue
    assert.ok(findExercise(next), next)
    assert.equal(isTimed(next), false, next)
    assert.ok(load)
  }
})

test('two people without weights live twelve weeks', () => {
  // The strong one has pull-ups, the beginner cannot do the plan. `able` is the strength in repetitions.
  const lives = (lifts, able) => {
    let goals = goalsOf(...lifts)
    let items = []
    const names = new Set()
    for (let n = 0; n < 36; n++) {
      const date = day(Math.floor((n * 7) / 3))
      const taken = goals.week[0].lifts.map((l) => l.name)
      for (const lift of goals.week[0].lifts) {
        names.add(lift.name)
        const guide = ask(items, date, lift, { taken })
        const reps = guide.map(({ suggestion }) =>
          Math.min(suggestion?.reps ?? lift.reps, able(lift.name, n)),
        )
        items = [...items, row(date, lift.name, ...reps.map((r) => [0, r]))]
        const { form } = guide[0]
        const step = form && putForm(goals, lift.name, form)
        if (step) goals = { ...goals, week: step.week }
      }
    }
    return { names: [...names], lifts: goals.week[0].lifts }
  }
  const slow = (name, reps) => Math.floor(/медленно/.test(name) ? reps * 0.65 : reps)
  const his = lives([plan('Подтягивания', 4, 8), plan('Отжимания', 4, 12)], (name, n) =>
    slow(name, { pullup: 14, pushup: 30, uneven: 14 }[findExercise(name).id] + n / 6),
  )
  assert.ok(his.names.includes('Подтягивания медленно'), his.names.join())
  assert.ok(his.names.includes('Неравномерные отжимания'), his.names.join())
  const first = lives([plan('Отжимания', 3, 10), plan('Подтягивания', 3, 5)], (name, n) =>
    /с колен/.test(name)
      ? 8 + n / 3
      : { pushup: 1 + n / 5, aussie: 6 + n / 3, pullup: 1 }[findExercise(name).id] | 0,
  )
  assert.ok(first.names.includes('Отжимания с колен'), first.names.join())
  assert.ok(first.names.includes('Австралийские подтягивания'), first.names.join())
})

test('the form comes into the plan with a tap and nothing else changes', () => {
  const goals = goalsOf(plan('Отжимания', 3, 15), plan('Планка', 3, 40, { sec: true }))
  const before = structuredClone(goals)
  const { week, volume } = putForm(goals, 'Отжимания', { name: 'Неравномерные отжимания', harder: true })
  assert.deepEqual(goals, before)
  assert.equal(volume, '4\u00a0×\u00a08')
  assert.equal(week[0].lifts[0].name, 'Неравномерные отжимания')
  assert.deepEqual(week[0].lifts[1], before.week[0].lifts[1])
  assert.equal(putForm({ ...goals, week }, 'Отжимания', { name: 'Отжимания с колен' }), null)
})

// 4. AFTER PAIN

const squat = plan('Приседания', 3, 8)
const hurts = (date, pain = 'knee') => ({ type: 'feeling', date, pain })

test('after pain about half, then step by step up to the old weight', () => {
  const before = three(day(0), squat.name, 60, 8)
  let items = [before, hurts(day(0))]
  const kilos = []
  for (let n = 0; n < 7; n++) {
    const guide = ask(items, day(8 + n * 3), squat)
    kilos.push(guide[0].suggestion.kg)
    items = [
      ...items,
      three(day(8 + n * 3), squat.name, guide[0].suggestion.kg, guide[0].suggestion.reps),
    ]
  }
  assert.deepEqual(kilos.slice(0, 5), [30, 40, 47.5, 52.5, 60])
  assert.ok(kilos[5] === 60 && kilos[6] >= 60)
  assert.match(ask([before, hurts(day(0))], day(8), squat)[0].reason, /половины веса/)
})

test('it hurts again: back to half, and a place that stayed well is not touched', () => {
  const items = [
    three(day(0), squat.name, 60, 8),
    hurts(day(0)),
    three(day(8), squat.name, 30, 8),
    three(day(11), squat.name, 40, 8),
    hurts(day(11)),
  ]
  assert.equal(ask(items, day(14), squat)[0].suggestion.kg, 30)
  // Pain on two days: two good trainings on every step.
  const next = [...items, three(day(20), squat.name, 30, 8)]
  assert.equal(ask(next, day(23), squat)[0].suggestion.kg, 30)
  assert.equal(ask([...next, three(day(23), squat.name, 30, 8)], day(26), squat)[0].suggestion.kg, 40)
  const press = [three(day(0), bench.name, 60, 8), hurts(day(0))]
  assert.notEqual(ask(press, day(8), bench)[0].by, 'pain')
})

test('the way back after pain waits for a good day too', () => {
  const items = [three(day(0), squat.name, 60, 8), hurts(day(0)), three(day(8), squat.name, 30, 8)]
  const kg = (extra, more) => ask([...items, ...extra], day(11), squat, more)[0].suggestion.kg
  assert.equal(kg([]), 40)
  assert.equal(kg([{ type: 'sleep', date: day(11), hours: 5 }]), 30)
  assert.equal(kg([{ type: 'feeling', date: day(11), morning: 'empty' }]), 30)
  assert.equal(kg([], { careful: true }), 30)
  // The training that broke off is no measure for the way back.
  const broken = [
    three(day(-3), squat.name, 60, 8),
    row(day(0), squat.name, [60, 3, 'failed', 8], [60, null, 'failed', 8]),
    hurts(day(0)),
  ]
  assert.equal(numbers(ask(broken, day(8), { ...squat, sets: 1 })), '30×8')
})

test('after pain without a weight the repetitions are halved, a bar stays a bar', () => {
  const lift = plan('Приседания без веса', 3, 20)
  const items = [three(day(0), lift.name, 0, 20), hurts(day(0))]
  assert.equal(numbers(ask(items, day(8), lift)), '0×10 0×10 0×10')
  const light = [three(day(0), squat.name, 25, 8), hurts(day(0))]
  const [{ suggestion }] = ask(light, day(8), squat)
  assert.equal(suggestion.kg, 20)
  assert.ok(suggestion.reps < 8)
})

// NEVER

test('nothing more after a short night, an empty morning, a pause, a failed set or while resting', () => {
  const ready = three(day(0), bench.name, 60, 10, 'easy')
  const same = (extra, date, more) => {
    const guide = ask([ready, ...extra], date, bench, more)
    assert.equal(numbers(guide), '60×10 60×10 60×10', JSON.stringify(extra))
    assert.ok(guide[0].reason)
  }
  assert.equal(ask([ready], day(3), bench)[0].suggestion.kg, 62.5)
  same([{ type: 'sleep', date: day(3), hours: 5.5 }], day(3))
  same([{ type: 'feeling', date: day(3), morning: 'empty' }], day(3))
  same([], day(20))
  same([], day(3), { careful: true })
  const failed = [ready, row(day(3), bench.name, [60, 10], [60, 10], [60, 7, 'failed', 10])]
  assert.ok(ask(failed, day(6), bench).every(({ suggestion: s }) => s.kg <= 60 && s.reps <= 10))
  // Every nine days is a rhythm and no pause.
  const rare = [0, 9, 18].map((n) => three(day(n), bench.name, 60, 8))
  assert.equal(numbers(ask(rare, day(27), bench)), '60×9 60×9 60×9')
})

test('under eighteen the weight is not raised, nothing in the diary or the plan changes', () => {
  const { seen } = live(bench, { first: 30, can: () => 40, more: { young: true } })
  assert.ok(seen.every(({ asked }) => asked.every(({ kg, reps }) => kg === 30 && reps <= 15)))
  const items = [three(day(0), bench.name, 60, 10), hurts(day(0), 'shoulder')]
  const copy = structuredClone([items, bench])
  ask(items, day(8), bench)
  assert.deepEqual([items, bench], copy)
})

test('every exercise of the site moves for somebody who does everything, by weights that exist', () => {
  for (const { name, load, timed, cardio, aim } of catalog) {
    if (cardio) continue
    const lift = plan(name, 3, aim?.[1] ?? 10, timed ? { sec: true } : undefined)
    const first = load === 'body' ? 0 : load === 'barbell' ? 40 : 10
    const { seen } = live(lift, { first, can: () => 1000, times: 40 })
    const kilos = seen.map(({ asked }) => asked[0].kg)
    for (const [n, kg] of kilos.entries()) {
      assert.ok(n === 0 || kg >= kilos[n - 1], name)
      assert.equal(load === 'dumbbell' ? kg % 2 : kg % 2.5, 0, `${name} ${kg}`)
    }
    if (first && !timed) assert.ok(kilos.at(-1) > first, name)
    const reps = seen.map(({ asked }) => asked[0].reps)
    if (!timed) assert.ok(Math.max(...reps) <= Math.max(30, lift.reps), `${name} ${Math.max(...reps)}`)
  }
})

// 5. WHAT THE REVIEW HAS FOUND

test('a typing error is no load, not after pain and not without it', () => {
  const lift = plan(bench.name, 3, 10)
  const items = [
    three(day(0), lift.name, 20, 10),
    row(day(3), lift.name, [20, 10], [200, 10], [20, 10]),
    hurts(day(3), 'shoulder'),
  ]
  const kilos = []
  for (let n = 9; n <= 24; n += 3) {
    const rows = ask(items, day(n), lift)
    kilos.push(...rows.map((r) => r.suggestion.kg))
    items.push(row(day(n), lift.name, ...rows.map(({ suggestion: s }) => [s.kg, s.reps])))
  }
  assert.ok(Math.max(...kilos) <= 22.5, kilos.join(' '))
  // The bar cannot get lighter, so the sentence names the repetitions.
  const [half] = ask(items.slice(0, 3), day(9), lift)
  assert.deepEqual(half.suggestion, { kg: 20, reps: 5 })
  assert.match(half.reason, /с половины повторов/)
  // Without pain: the numbers of the usual training, the reason, and the diary still says 200.
  const [, second] = ask(items.slice(0, 2), day(6), lift)
  assert.deepEqual([second.suggestion, second.prior.kg], [{ kg: 20, reps: 11 }, 200])
  assert.match(second.reason, /похожа на опечатку/)
  // All sets, the very first training, pounds typed as kilos, and a hundred push-ups instead of ten.
  const next = (list, name = lift.name) => {
    const rows = list.map((sets, i) => row(day(i * 3), name, ...sets))
    return numbers(ask(rows, day(list.length * 3), plan(name, 3, 10)))
  }
  const same = (kg, reps = 10) => Array(3).fill([kg, reps])
  assert.equal(next([same(20), same(200)]), '20×11 20×11 20×11')
  assert.equal(next([same(20), same(20), same(45)]), '20×11 20×11 20×11')
  assert.equal(
    next([
      [
        [20, 10],
        [200, 10],
        [20, 10],
      ],
    ]),
    '20×11 20×11 20×11',
  )
  assert.equal(
    next(
      [
        same(0),
        [
          [0, 10],
          [0, 100],
          [0, 10],
        ],
      ],
      'Отжимания',
    ),
    '0×11 0×11 0×11',
  )
  // Who really lifts more is believed: a second training, or a second time, or a ramp up to a heavy set.
  assert.equal(next([same(20), same(50)]), '50×11 50×11 50×11')
  assert.equal(next([same(20), same(20), same(50), same(50)]), '50×11 50×11 50×11')
  const ramp = [
    [20, 10],
    [60, 5],
    [100, 3],
  ]
  assert.ok(
    ask([row(day(0), lift.name, ...ramp), row(day(3), lift.name, ...ramp)], day(6), lift)[2].suggestion
      .kg >= 100,
  )
})

test('the neck, the wrists and the trunk do not climb as if the whole body was lifted', () => {
  const weeks = (name, kg, feel) => {
    const lift = plan(name, 3, 15)
    const extra = [{ type: 'weight', date: day(0), kg: 60 }]
    const mark = feel && (() => feel)
    const { seen } = live(lift, {
      first: kg,
      can: () => 1000,
      feel: mark,
      times: 24,
      every: 7 / 3,
      extra,
    })
    return seen.map(({ asked }) => asked[0])
  }
  const last = (...about) => weeks(...about).at(-1).kg
  for (const feel of [undefined, 'right', 'easy']) {
    assert.equal(last('Подъём головы лёжа', 2.5, feel), 2.5)
    // One step only from the top of a wide range, two repetitions earlier when every set was easy.
    const sets = weeks('Скручивания', 5, feel)
    for (const [i, { kg }] of sets.entries()) {
      const old = sets[i - 1] ?? sets[i]
      if (kg === old.kg) continue
      assert.equal(kg - old.kg, 2.5)
      const { high } = rangeOf(old.kg, kg, 15)
      assert.ok(high >= 17 && old.reps >= high - (feel === 'easy' ? 2 : 0), `${old.kg}×${old.reps}`)
    }
    // The review found 22.5 kg after eight weeks.
    assert.ok(sets.at(-1).kg <= (feel === 'easy' ? 17.5 : 15), String(sets.at(-1).kg))
  }
  // A name of the person for the neck is no exercise of the site and gets no weight either.
  assert.equal(last('Сгибание шеи с диском', 5), 5)
  // With a belt on the bar the body counts: the range stays short.
  const belt = plan('Подтягивания', 3, 6)
  const items = [three(day(0), belt.name, 5, 8, 'right'), { type: 'weight', date: day(0), kg: 70 }]
  assert.equal(ask(items, day(3), belt)[0].suggestion.kg, 7.5)
})

test('after a long break less weight and step by step back, more slowly after two months', () => {
  const old = [0, 3, 6].map((n) => three(day(n), squat.name, 100, 8))
  const first = (gap) => ask(old, day(6 + gap), squat)[0]
  assert.deepEqual(
    [20, 30, 120, 365].map((gap) => first(gap).suggestion.kg),
    [100, 80, 50, 50],
  )
  assert.equal(first(30).reason, 'Перерыв был долгим, поэтому вес меньше прошлого.')
  const back = (gap, times) => {
    const items = [...old]
    return Array.from({ length: times }, (_, i) => {
      const date = day(6 + gap + i * 3)
      const rows = ask(items, date, squat)
      items.push(row(date, squat.name, ...rows.map(({ suggestion: s }) => [s.kg, s.reps])))
      return rows[0].suggestion.kg
    })
  }
  assert.deepEqual(back(30, 4), [80, 90, 100, 100])
  assert.deepEqual(back(120, 9), [50, 50, 70, 70, 80, 80, 90, 90, 100])
  // Without a weight the repetitions.
  const pushups = plan('Отжимания', 3, 12)
  const own = [0, 3].map((n) => three(day(n), pushups.name, 0, 14))
  assert.equal(numbers(ask(own, day(70), pushups)), '0×7 0×7 0×7')
  // A plan by phases: the muscles were trained by another form, so nothing was lost.
  const other = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => three(day(n * 7), 'Неравномерные отжимания', 0, 8))
  assert.equal(numbers(ask([...own, ...other], day(63), pushups)), '0×14 0×14 0×14')
  // Who trains an exercise once a month has no break.
  const monthly = [0, 30, 60].map((n) => three(day(n), squat.name, 100, 8))
  assert.equal(ask(monthly, day(90), squat)[0].suggestion.kg, 100)
})

test('two months after pain the first squat still begins at half', () => {
  const items = [three(day(0), squat.name, 100, 8), hurts(day(0), 'back')]
  const kg = (n) => ask(items, day(n), squat)[0].suggestion.kg
  assert.deepEqual([55, 57, 90].map(kg), [50, 50, 50])
  items.push(three(day(57), squat.name, 50, 8))
  assert.ok(kg(60) <= 70, String(kg(60)))
  // Away for a month on the way back: the lower one of the two counts.
  const away = [three(day(0), squat.name, 100, 8), hurts(day(0)), three(day(8), squat.name, 70, 8)]
  assert.equal(ask(away, day(40), squat)[0].suggestion.kg, 55)
})

test('after an illness the numbers wait a week, as the card says', () => {
  // Monday trained, ill from Tuesday on, the answer stands on the Monday of that week.
  const items = [three(day(0), squat.name, 100, 10), { type: 'feeling', date: day(0), missed: 'ill' }]
  const next = (n) => ask(items, day(n), squat)[0]
  assert.deepEqual(next(7).suggestion, { kg: 100, reps: 10 })
  assert.equal(next(7).reason, 'После болезни сегодня не больше прошлого раза.')
  assert.equal(ask(items.slice(0, 1), day(7), squat)[0].suggestion.kg, 105)
  items.push(three(day(11), squat.name, 100, 10))
  assert.equal(next(13).suggestion.kg, 100)
  assert.equal(next(14).suggestion.reps > 10 || next(14).suggestion.kg > 100, true)
  // A trip is no illness.
  assert.equal(ask([items[0], { ...items[1], missed: 'trip' }], day(7), squat)[0].suggestion.kg, 105)
})

test('every sentence has a Kazakh one, says «ты» and has no exclamation mark', () => {
  const say = translator({ ...calendar, ...words })
  const reasons = new Set()
  const keep = (rows) => rows.forEach(({ reason, by }) => by && reasons.add(reason))
  for (const name of ['Жим лёжа', 'Отжимания', 'Подтягивания', 'Приседания без веса', 'Планка']) {
    const lift = plan(name, 3, isTimed(name) ? 30 : 10, isTimed(name) ? { sec: true } : undefined)
    const kg = name === 'Жим лёжа' ? 20 : 0
    for (const reps of [1, 4, 10, 30, 60])
      for (const feel of ['easy', 'hard', null])
        for (const pain of [null, 'shoulder', 'knee', 'back']) {
          const items = [0, 3, 6].map((n) => ({
            ...three(day(n), name, kg, reps, feel),
            sec: !!lift.sec,
          }))
          if (pain) items.push(hurts(day(3), pain))
          keep(ask(items, day(9), lift))
          keep(ask([...items, { type: 'sleep', date: day(9), hours: 5 }], day(9), lift))
          keep(ask([...items, { type: 'feeling', date: day(7), missed: 'ill' }], day(9), lift))
          const again = { ...three(day(80), name, kg / 2, Math.ceil(reps / 2)), sec: !!lift.sec }
          for (const n of [80, 81, 88]) keep(ask(n > 80 ? [...items, again] : items, day(n), lift))
          keep(
            ask([...items, { ...three(day(8), name, kg * 9, reps * 9), sec: !!lift.sec }], day(9), lift),
          )
        }
  }
  assert.ok(reasons.size > 18, String(reasons.size))
  globalThis.untranslated = new Set()
  for (const reason of reasons) {
    assert.doesNotMatch(reason, /!|Вы |Вам |[а-я]лся|(^| )ты \S+л(а)? /)
    say(reason)
  }
  const left = [...globalThis.untranslated]
  delete globalThis.untranslated
  assert.deepEqual(left, [])
})
