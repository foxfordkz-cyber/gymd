// What the review of the plan by weeks found: exercises that ended without a word, a week of rest that never
// ended, and what stays in the week when the plan goes.
import assert from 'node:assert/strict'
import test from 'node:test'
import { findExercise } from '../src/catalog.js'
import { leftOver, linesIn, onCourse, weekLog } from '../src/course.js'
import { growOn, ownWeek, putCourse, stateOf, suggestDays } from '../src/coursePlan.js'
import { everyWeek, newsOf } from '../src/courseTalk.js'
import { readCourse } from '../src/courseText.js'
import { shift } from '../src/day.js'
import words from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { paceLine } from '../src/guideSteps.js'
import { exercise, fromPlan, ofWeek, setsNow, targets } from '../src/lifting.js'
import { aimOf, plannedOn, repsBySet, weekPatch } from '../src/schedule.js'
import { translator } from '../src/translate.js'
import { readWeek } from '../src/weekText.js'
import { goals as checked } from '../server/shared.js'
import { weeksReview } from './plans/weeksReview.mjs'
import { scoreWeeks } from './plans/weeksScore.mjs'

const today = '2026-12-21' // Monday
for (const plan of weeksReview)
  test('a week that names only its changes keeps the rest: ' + plan.id, () =>
    assert.deepEqual(scoreWeeks([plan], { readCourse, findExercise, exercise }).wrong, []),
  )

const linesOf = (text) => readCourse(text, today).kinds.map((kind) => kind.lines)
const names = (kind, n) => linesIn(kind, n).map((l) => l.name)
const put = (goals, text, on = today, own = {}) => {
  const read = readCourse(text, on)
  const days = own.days ?? suggestDays(read, goals)
  return { ...goals, ...putCourse(goals, read, { weeks: read.weeks, ...own, days }, on) }
}
const live = (goals, items, on) => onCourse(goals, weekLog(goals, items, on), on)
const trained = (date) => ({ type: 'workouts', date, name: 'Приседания', sets: 3, reps: 10 })

test('phases with other exercises take the place of the old ones, a smaller change does not', () => {
  const [swapped] = readCourse(
    'Неделя 1–2\nПриседания 3х10\nЖим лёжа 3х10\nНеделя 3–4\nВыпады 3х12\nОтжимания 3х12',
    today,
  ).kinds
  assert.deepEqual(names(swapped, 2), ['Приседания', 'Жим лёжа'])
  assert.deepEqual(names(swapped, 3), ['Выпады', 'Отжимания'])
  const [changed] = readCourse(
    'Неделя 1\nПриседания 3х10\nЖим лёжа 3х10\nТяга блока 3х10\nПланка 3х30 сек\nНеделя 2\nПриседания 4х10',
    today,
  ).kinds
  assert.equal(names(changed, 2).length, 4)
  assert.equal(linesIn(changed, 2).find((l) => l.name === 'Приседания').sets, 4)
  assert.equal(linesIn(changed, 2).find((l) => l.name === 'Жим лёжа').sets, 3)
})

test('a new weight stands in its week, and a change that has no place is shown', () => {
  const plan = 'Неделя 1\nЖим ногами 3х12 50 кг\nПриседания 3х10\nНеделя 2\nТо же, жим ногами 55 кг\n'
  const [lines] = linesOf(plan + 'Неделя 3\nДобавь по одному подходу в приседаниях')
  const leg = (n) => lines.find((l) => l.from <= n && l.to >= n && l.lift.name === 'Жим ногами').lift
  assert.match(leg(1).volume, /50 кг/)
  assert.match(leg(2).volume, /55 кг/)
  assert.match(leg(3).volume, /55 кг/)
  const { skipped } = readCourse(plan + 'Неделя 3\nДобавь по одному подходу в приседаниях', today)
  assert.deepEqual(skipped, ['Неделя 3: Добавь по одному подходу в приседаниях'])
})

test('a treadmill of the warm-up that gets longer is still one treadmill', () => {
  const [lines] = linesOf(
    'Неделя 1\nРазминка: дорожка 20 минут, 6 км/ч, наклон 5%\nПриседания 3х10\nНеделя 2\nДорожка 25 минут',
  )
  const second = lines.filter((l) => l.to >= 2 && l.lift.part)
  assert.equal(second.length, 1)
  assert.equal(second[0].lift.minutes, 25)
  assert.deepEqual(second[0].lift.stages, [{ sec: 1500, kmh: [6], up: [5] }])
})

test('nobody runs uphill because the walk of the week before had an incline', () => {
  const [lines] = linesOf(
    'Неделя 1\nДорожка 20 минут, 6 км/ч, наклон 5%\nНеделя 2\nДорожка 10 минут, 9 км/ч',
  )
  assert.equal(lines.at(-1).lift.stages[0].up, undefined)
})

test('the words of a treadmill line and a long list of advice are not lost', () => {
  const read = readCourse(
    'Неделя 1: дорожка 20 минут, 6 км/ч, пульс до 130\nНеделя 2: дорожка 25 минут, 6 км/ч\n\n' +
      Array.from(
        { length: 12 },
        (_, i) => `Совет номер ${i} про сон, воду и спокойный шаг вечером.`,
      ).join('\n\n'),
    today,
  )
  assert.match(read.kinds[0].lines[0].lift.note, /Пульс до 130/)
  const all = [read.note, ...read.unread].join(' ')
  for (let i = 0; i < 12; i++) assert.match(all, new RegExp(`номер ${i} `))
  assert.ok(read.note.length <= 500)
})

const threeWeeks =
  'Неделя 1\nПонедельник\nПриседания 3х10\nЖим ногами 3х12\nЧетверг\nЖим лёжа 3х10\n' +
  'Неделя 2: отдых\nНеделя 3\nПонедельник\nПриседания 4х10\nЖим ногами 4х12\nЧетверг\nЖим лёжа 4х10'
test('a week of rest has no trainings, and it is over after seven days', () => {
  const goals = put({}, threeWeeks)
  const items = [trained('2026-12-21'), trained('2026-12-24')]
  const second = live(goals, items, '2026-12-28')
  assert.equal(second.course.log.at(-1).week, 2)
  assert.equal(plannedOn(second, '2026-12-28'), null)
  assert.equal(stateOf(second, items, '2026-12-28').end, '2027-01-10')
  const third = live(goals, items, '2027-01-04')
  assert.deepEqual(third.course.log.at(-1), { from: '2027-01-04', week: 3 })
  assert.equal(plannedOn(third, '2027-01-04').lifts[0].sets, 4)
})

test('the screen tells every week, also what ends and what rests', () => {
  const { course } = put({}, threeWeeks)
  assert.deepEqual(newsOf(course, 2), ['Неделя отдыха'])
  assert.deepEqual(
    everyWeek(course).map(({ week }) => week),
    [2, 3],
  )
  const swap = put(
    {},
    'Неделя 1\nПриседания 3х10\nПланка 3х30 сек\nНеделя 2\nВыпады 3х10\nЖим лёжа 3х10',
  )
  const [{ lines }] = everyWeek(swap.course)
  assert.ok(lines.includes('Уходит: Приседания') && lines.includes('Уходит: Планка'), lines.join())
  const kk = translator({ ...calendar, ...words })
  assert.equal(kk('Уходит: Приседания'), 'Алынады: Отырып-тұру')
})

const mine = {
  week: [
    {
      name: 'Ноги',
      lifts: [
        { name: 'Приседания', sets: 5, reps: 5 },
        { name: 'Выпады', sets: 3, reps: 8 },
      ],
    },
    null,
    null,
    null,
    null,
    { name: 'Футбол', lifts: [] },
    null,
  ],
  weekSince: '2026-12-01',
  perWeek: 2,
}
const first = 'Неделя 1\nПриседания 3х10\nЖим ногами 3х12\nНеделя 2\nПриседания 4х10\nЖим ногами 4х12'
const next = 'Неделя 1\nЖим лёжа 3х10\nТяга блока 3х12\nНеделя 2\nЖим лёжа 4х10\nТяга блока 4х12'
test('the exercises of a plan leave the week with it, those from before stay, also with the same name', () => {
  const goals = put(mine, first, today, { days: [[0, 3]] })
  assert.deepEqual(
    goals.week[0].lifts.map((l) => l.name),
    ['Приседания', 'Выпады', 'Жим ногами'],
  )
  assert.equal(goals.week[3].name, 'Тренировка')
  assert.deepEqual(ownWeek(goals.week), mine.week)
  // The server keeps the marks, and moving or editing the days does not lose them.
  const saved = checked({ kcal: 2000, protein: 100, ...goals })
  assert.deepEqual(ownWeek(saved.week), mine.week)
  assert.deepEqual(ownWeek(weekPatch(goals, goals.week, today).week), mine.week)
  // Without marks, as in a plan of the first day, nothing is taken away.
  const plain = goals.week.map(
    (day) => day && { name: day.name, lifts: day.lifts.map(({ course, ...l }) => l) },
  )
  assert.deepEqual(ownWeek(plain), plain)
  assert.equal(ownWeek(null), null)
})

test('a second plan by weeks takes the place of the first one', () => {
  const one = put(mine, first, today, { days: [[0, 3]] })
  const two = put(one, next, '2027-01-04', { days: [[0]] })
  assert.deepEqual(
    two.week[0].lifts.map((l) => l.name),
    ['Приседания', 'Выпады', 'Жим лёжа', 'Тяга блока'],
  )
  assert.equal(two.week[3], null)
  assert.deepEqual(two.week[5], mine.week[5])
  assert.equal(two.course.week, 1)
  // The own numbers are back, the first plan does not count on.
  const now = live(two, [], '2027-01-04')
  assert.deepEqual(plannedOn(now, '2027-01-04').lifts[0], mine.week[0].lifts[0])
})

test('a pasted ordinary week ends the plan by weeks on the days that it takes', () => {
  const { course, week } = put(mine, first, today, { days: [[0, 3]] })
  const other = { name: 'Верх', lifts: [{ name: 'Приседания', sets: 2, reps: 20 }] }
  const both = leftOver(course, week, [other, null, null, other, null, null, null])
  assert.equal(both, null)
  const one = leftOver(course, week, [week[0], other, null, other, null, null, null])
  assert.deepEqual(one.kinds[0].days, [0])
})

// What the screen of the exercise asks for on a day, and a person who does exactly that.
function asked(goals, items, date, careful = false) {
  const lift = plannedOn(live(goals, items, date), date).lifts.find((l) => !l.part)
  const sets = lift.leads ? setsNow(items, date, lift.name, lift, careful) : lift.sets
  const usual = targets(items, date, lift.name, sets, !lift.sec, careful)
  const guide = ofWeek(
    fromPlan(usual, items, date, lift.name, lift, careful),
    ...[lift, repsBySet(lift), careful],
  )
  return guide.map(({ suggestion }) => suggestion?.reps ?? lift.reps)
}
function follow(goals, dates, feel) {
  let items = []
  const seen = []
  for (const date of dates) {
    const reps = asked(goals, items, date)
    seen.push(reps.join(' '))
    const setsData = reps.map((n) => ({ kg: 20, reps: n, done: true, ...(feel && { feel }) }))
    items = [...items, { type: 'workouts', date, name: 'Приседания', setsData }]
  }
  return { seen, items }
}
const mondays = (n) => Array.from({ length: n }, (_, i) => shift(today, 7 * i))
const oneDay = { days: [[0]] }

test('the week says how much to do: nothing raises it once more, a lighter week is lighter', () => {
  const plan =
    'Неделя 1-3\nПриседания 3х10\nНеделя 4\nПриседания 3х12\nНеделя 5\nПриседания 2х8\nНеделя 6\nПриседания 4х10'
  const goals = put({}, plan, today, oneDay)
  const weeks = ['10 10 10', '10 10 10', '10 10 10', '12 12 12', '8 8', '10 10 10 10']
  assert.deepEqual(follow(goals, mondays(6)).seen, weeks)
  // Easy marks do not add to a week that adds by itself.
  assert.deepEqual(follow(goals, mondays(6), 'easy').seen, weeks)
  // What was hard is not asked for with more.
  assert.equal(follow(goals, mondays(4), 'hard').seen[3], '10 10 10')
})

test('while the body asks for rest the week brings neither more sets nor more repetitions', () => {
  const goals = put({}, 'Неделя 1\nПриседания 3х10\nНеделя 2\nПриседания 4х12', today, oneDay)
  const { items } = follow(goals, mondays(1))
  assert.deepEqual(asked(goals, items, '2026-12-28'), [12, 12, 12, 12])
  assert.deepEqual(asked(goals, items, '2026-12-28', true), [10, 10, 10])
  // Also after two weeks without a training, and when a light week was between.
  assert.equal(setsNow(items, '2027-01-18', 'Приседания', { sets: 4 }, true), 3)
  const light = { type: 'workouts', date: '2026-12-28', name: 'Приседания' }
  const two = [1, 2].map(() => ({ kg: 20, reps: 12, done: true }))
  assert.equal(
    setsNow([...items, { ...light, setsData: two }], '2027-01-04', 'Приседания', { sets: 3 }, true),
    2,
  )
  assert.equal(setsNow(items, '2027-01-18', 'Приседания', { sets: 4 }, false), 4)
})

test('an exercise that the plan leaves alone grows as always, and not without an end', () => {
  const goals = put(
    {},
    'Неделя 1\nПриседания 3х10\nДорожка 20 минут\nНеделя 2-19\nДорожка 25 минут',
    today,
    oneDay,
  )
  const { seen } = follow(goals, mondays(19))
  assert.equal(seen[2], '11 11 11')
  assert.equal(seen.at(-1), '12 12 12')
})

test('the weight that stood in the plan before is not asked for with more repetitions', () => {
  const heavy = { week: [{ name: 'Ноги', lifts: [{ name: 'Приседания', sets: 4, reps: 6, kg: 62.5 }] }] }
  heavy.week.push(...Array(6).fill(null))
  const more = put(heavy, 'Неделя 1\nПриседания 3х12\nНеделя 2\nПриседания 3х12', today, oneDay)
  assert.equal(plannedOn(live(more, [], today), today).lifts[0].kg, undefined)
  const less = put(heavy, 'Неделя 1\nПриседания 3х5\nНеделя 2\nПриседания 3х5', today, oneDay)
  assert.equal(plannedOn(live(less, [], today), today).lifts[0].kg, 62.5)
})

test('on a day without a training an exercise has the numbers of this week too', () => {
  const goals = put({}, 'Неделя 1\nПриседания 3х10\nНеделя 2\nПриседания 4х12', today, oneDay)
  const now = live(goals, [trained(today)], '2026-12-30')
  const { sets, reps } = aimOf(now, '2026-12-30', (name) => name === 'Приседания')
  assert.deepEqual([sets, reps], [4, 12])
})

test('a weight behind the repetitions is no set of its own', () => {
  const by = (sets, volume) => repsBySet({ sets, volume })
  assert.deepEqual(by(3, '3 × 10, 42,5 кг'), [])
  assert.deepEqual(by(3, '3 × 8–10, 42,5 кг'), [])
  assert.deepEqual(by(3, '3 × 10, 20/25/30 кг'), [])
  assert.deepEqual(by(3, '12–10–8, 42,5 кг'), [12, 10, 8])
  assert.deepEqual(by(3, '12, 10, 8'), [12, 10, 8])
})

test('what was not understood is shown and never turned into an exercise', () => {
  const plan = 'Неделя 1\nПриседания 3х10\nЖим лёжа 3х10\nНеделя 2\n'
  for (const line of ['Увеличить на 1 подход', 'Барлығы 1 жиын артық', 'Increase by 2 sets']) {
    const read = readCourse(plan + line, today)
    const all = read.kinds.flatMap((kind) => kind.lines.map((l) => l.lift.name))
    assert.deepEqual([...new Set(all)], ['Приседания', 'Жим лёжа'], line)
    assert.deepEqual(read.skipped, ['Неделя 2: ' + line])
  }
})

test('an exercise in a cell that names no number is not lost without a word', () => {
  const read = readCourse(
    '| Неделя | Дорожка | Силовая |\n|---|---|---|\n| 1 | 15 мин, 5 км/ч | присед, планка |\n| 2 | 20 мин, 5 км/ч | присед, планка |',
    today,
  )
  assert.match([...read.skipped, ...read.unread].join(' '), /присед, планка/)
})

test('"+2,5 кг" is what to add and not the weight of the exercise', () => {
  const [lift] = readWeek('Присед в Смите — 3×12 (+2,5 кг)').days[0].lifts
  assert.equal(lift.volume, undefined)
  assert.equal(lift.note, '+2,5 кг')
  assert.match(readWeek('Присед в Смите — 3×12 (40 кг)').days[0].lifts[0].volume, /40 кг/)
})

test('a new incline keeps the speed, also after a week without the treadmill', () => {
  const [lines] = linesOf(
    'Неделя 1\nПриседания 3х10\nДорожка 20 минут, 5 км/ч, наклон 3%\nНеделя 2\nДорожка 25 минут, наклон 4%\nНеделя 3\nПриседания 2х10, без дорожки\nНеделя 4\nДорожка 30 минут, наклон 5%',
  )
  const pace = (n) => lines.find((l) => l.from <= n && l.to >= n && l.lift.part)?.lift.stages
  assert.deepEqual(pace(2), [{ sec: 1500, kmh: [5], up: [4] }])
  assert.equal(pace(3), undefined)
  assert.deepEqual(pace(4), [{ sec: 1800, kmh: [5], up: [5] }])
})

test('minutes and weekdays that found no place are shown', () => {
  const plan = 'Неделя 1\nПн: приседания 3х10, дорожка 15 мин\nНеделя 2\n'
  for (const line of ['Дорожка 20 мин, на выходных 45 мин', 'Приседания 3х12 (в четверг полегче)']) {
    const { skipped, unread } = readCourse(plan + line, today)
    assert.match([...skipped, ...unread].join(' | '), /45 мин|четверг/, line)
  }
  assert.deepEqual(readCourse(plan + 'Пн: приседания 3х12, дорожка 20 мин', today).skipped, [])
})

test('two days in the line of a week are two trainings', () => {
  const { kinds } = readCourse(
    'Неделя 1: Пн: присед 3х10. Чт: тяга блока 3х10, дорожка 20 мин.\nНеделя 2: Пн: присед 3х12. Чт: тяга блока 3х12, дорожка 25 мин.',
    today,
  )
  assert.deepEqual(
    kinds.map((kind) => kind.days),
    [[0], [3]],
  )
  assert.deepEqual(names(kinds[0], 2), ['Присед'])
  assert.deepEqual(names(kinds[1], 2), ['Тяга блока', 'Беговая дорожка'])
})

test('a treadmill with an incline and no speed can be saved and led through', () => {
  const goals = put(
    {},
    'Неделя 1\nДорожка 20 мин, наклон 4%\nНеделя 2\nДорожка 25 мин, наклон 5%',
    today,
    {
      days: [[0]],
    },
  )
  assert.deepEqual(checked({ course: goals.course }).course, goals.course)
  const [walk] = plannedOn(live(goals, [], today), today).lifts
  assert.deepEqual(walk.stages, [{ sec: 1200, up: [4] }])
  assert.match(paceLine(walk.stages[0]), /4/)
})

test('a week that is a little harder has an end, also after a year of them', () => {
  const plan = (now) =>
    `Неделя 1\nПриседания 3х10\nПланка 3х30 сек\nНеделя 2\nПриседания 3х${now}\nПланка 3х60 сек`
  const grown = (now) => {
    let { course } = put({}, plan(now), today, oneDay)
    for (let n = 0; n < 40; n++) course = growOn({ ...course, log: null }, today)
    return linesIn(course.kinds[0], course.weeks).map((lift) => lift.reps)
  }
  assert.deepEqual(grown(12), [20, 120])
  // The plan asks for more by itself.
  assert.deepEqual(grown(25), [25, 120])
})

test('a treadmill that had no incline before gets none from the week before', () => {
  const walk = (text) => linesOf(text)[0].at(-1).lift.stages[0]
  const first = 'Неделя 1\nДорожка 15 мин, 5 км/ч'
  const second = '\nНеделя 2\nДорожка 20 мин, 5,5 км/ч, наклон 3%\nНеделя 3\nДорожка 15 мин, 5 км/ч'
  assert.deepEqual(walk(first + second), { sec: 900, kmh: [5] })
  // Where every week had one, the incline goes on.
  assert.deepEqual(walk(first + ', наклон 2%' + second), { sec: 900, kmh: [5], up: [3] })
})

test('the squats at home are not those with the barbell, and the day says where it is', () => {
  const { kinds } = readCourse(
    'Недели 1–2\nПонедельник (зал): приседания 3×10 40 кг\nЧетверг (дома): приседания 3×15\n' +
      'Недели 3–4\nПонедельник (зал): приседания 4×8 45 кг\nЧетверг (дома): приседания 3×20',
    today,
  )
  assert.deepEqual(
    kinds.map((kind) => kind.name),
    ['', 'Дома'],
  )
  assert.deepEqual(names(kinds[0], 3), ['Приседания'])
  assert.deepEqual(names(kinds[1], 3), ['Приседания без веса'])
  assert.equal(linesIn(kinds[1], 3)[0].reps, 20)
})

test('advice that names an exercise is no exercise, a list in one line is several', () => {
  const sets = '\n\nНедели 1–2: 3×10\nНедели 3–4: 3×12\n\n'
  const list = '- Приседания с гантелью\n- Жим гантелей лёжа\n- Тяга верхнего блока'
  const tips = 'Советы:\n- Следи за коленями в приседаниях\n- Разомни плечи перед жимом'
  const read = (text) => {
    const { kinds, note, skipped } = readCourse(text, today)
    return [names(kinds[0], 3), [note, ...skipped].join(' ')]
  }
  const own = ['Приседания с гантелью', 'Жим гантелей лёжа', 'Тяга верхнего блока']
  const [found, rest] = read('Упражнения:\n' + list + sets + tips + '\nГлавное — техника приседаний')
  assert.deepEqual(found, own)
  assert.match(rest, /Следи за коленями.*Разомни плечи.*техника приседаний/)
  const line = 'Приседания, жим гантелей, тяга блока' + sets + 'Вместо жима можно отжимания'
  assert.deepEqual(read(line)[0], ['Приседания', 'Жим гантелей', 'Тяга блока'])
  assert.match(read(line)[1], /Вместо жима можно отжимания/)
})
