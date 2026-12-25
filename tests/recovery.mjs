import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { coach, readWeek } from '../src/coach.js'
import { shift } from '../src/day.js'
import { eased, loads } from '../src/easier.js'
import { fromPlan, targets } from '../src/lifting.js'
import { restAnswer } from '../src/offers.js'
import { agenda, aimOf, amount, plannedOn, weekPatch } from '../src/schedule.js'
import { endEase, sameWeek, takeBack, undoable } from '../src/undo.js'
import { canUndo } from '../src/weight.js'
import { PLACES, painNow, tiredNow } from '../src/wellbeing.js'
import { calendar } from '../src/kkDates.js'
import words from '../src/kk.js'
import { translator } from '../src/translate.js'
import { changeGoals } from '../src/goalChanges.js'
import { goals as checkedGoals } from '../server/shared.js'
import { WEEKS, diaryOf, eightWeeks, gains, loses, people, table, told } from './made-up/eightWeeks.mjs'
import { diary, entry, he, lift, start, steady, today } from './made-up/summer.mjs'

const plain = (text) => text?.replaceAll('\u00a0', ' ')
const felt = (date, answers) => entry('feeling', date, answers)
const tuesday = '2026-12-15',
  thursday = '2026-12-17',
  saturday = '2026-12-19'
const answer = (person, on) => {
  const { step, verdict, ...rest } = told(person, on)
  return { ...rest, step, verdict: plain(verdict), text: plain(step.text) }
}

// SIX PEOPLE AND A SEVENTH

test('gain without enough food: the food, with the number before and after', () => {
  const a = answer(people.hungry)
  assert.equal(a.topic, 'food')
  assert.match(a.verdict, /^Вес не растёт: еды в среднем на 4\d\d ккал меньше нормы\.$/)
  assert.equal(a.step.kind, 'habit')
  assert.match(a.step.habit.name, /^Ещё порция: Овсянка с яйцами, /)
  const { of, from, to, goal } = a.step.turn
  assert.equal(of, 'kcal')
  assert.ok(from < goal * 0.9 && to > goal * 0.9 && to <= goal * 1.1, `${from} ${to} ${goal}`)
})

test('gain with enough food and the same load: more weight, fewer repetitions, more sets', () => {
  const a = answer(people.same)
  assert.equal(a.topic, 'strength')
  assert.equal(a.verdict, '«Жим лёжа»: 60 кг × 8 уже 8 недель, пора менять нагрузку.')
  const { from, to } = a.step.turn
  assert.deepEqual([from.sets, from.reps, from.kg], [4, 8, 60])
  assert.deepEqual([to.sets, to.reps, to.kg], [5, 6, 62.5])
  // The plan is changed on both days and only for this exercise, the server keeps the weight.
  const saved = checkedGoals({ ...gains, ...weekPatch(gains, a.step.week, today) }).week
  const bench = saved.flatMap((day) => day?.lifts ?? []).filter((l) => l.name === 'Жим лёжа')
  assert.deepEqual(
    bench.map(({ sets, reps, kg }) => [sets, reps, kg]),
    [
      [5, 6, 62.5],
      [5, 6, 62.5],
    ],
  )
  const others = (week) => week.flatMap((day) => day?.lifts ?? []).filter((l) => l.name !== 'Жим лёжа')
  assert.deepEqual(others(saved), others(checkedGoals(gains).week))
  assert.equal(amount(bench[0]), '5 × 6, 62,5 кг')
})

test('gain with bad sleep: the sleep comes before the load', () => {
  const a = answer(people.sleepless)
  assert.equal(a.topic, 'sleep')
  assert.equal(a.verdict, 'Результаты стоят, а сна в среднем 5 ч 48 мин за ночь.')
  assert.equal(a.step.habit.name, 'Лечь на 30 минут раньше')
  assert.ok(a.step.turn.to > a.step.turn.from)
})

test('a loss that works: praised for the strength, nothing to change, no growth promised', () => {
  const a = answer(people.losing)
  assert.equal(a.good, true)
  assert.match(a.verdict, /сила на месте/)
  assert.doesNotMatch(a.verdict + a.text, /раст[иёеу]|мышц/)
  assert.equal(a.step.kind, 'train')
  assert.equal(a.step.turn, undefined)
})

test('a loss that is too fast: food up to the norm', () => {
  // 1200 kcal are so little that a doctor should know, tests/coachWeight.mjs follows that week by week.
  const least = answer(people.fast)
  assert.deepEqual([least.topic, least.calm, least.signs], ['little', true, []])
  const a = answer(line(people.fast, { food: [1400, 90] }))
  assert.equal(a.topic, 'fast')
  assert.match(a.verdict, /^Вес уходит слишком быстро/)
  assert.deepEqual([a.step.kind, a.step.turn.of], ['habit', 'kcal'])
  assert.ok(a.step.turn.to <= loses.kcal * 1.05)
})

test('pain in the shoulder: a pause for it, although the results grow', () => {
  const a = answer(people.shoulder)
  assert.equal(a.topic, 'pain')
  assert.equal(a.verdict, 'Плечо болит, а в плане недели 7 упражнений на плечо.')
  assert.equal(a.note, undefined)
  assert.deepEqual(a.signs, [])
  assert.deepEqual(a.step.ease, { since: today, until: '2026-12-27', places: ['shoulder'] })
  const under = { ...gains, ease: a.step.ease }
  assert.deepEqual(
    plannedOn(under, shift(today, 1)).lifts.map((l) => l.name),
    ['Приседания', 'Скручивания'],
  )
})

test('everything goes well: no offer at all', () => {
  const a = answer(people.good)
  assert.equal(a.good, true)
  assert.match(a.verdict, /^Тренировки по плану, белка хватает и вес растёт спокойно/)
  assert.equal(a.step.kind, 'train')
  assert.equal(a.step.turn, undefined)
})

// THE ORDER OF THE REASONS

const line = (person, change) => ({
  ...person,
  weeks: person.weeks.map((week, n) => ({
    ...week,
    ...(typeof change === 'function' ? change(n) : change),
  })),
})
const hungry = { food: [2150, 130], kg: 74 }
const badly = { sleep: 5.5 }

test('too few trainings come before food, food before sleep, sleep before the load', () => {
  const lazy = answer(line(people.same, { ...hungry, ...badly, train: [1] }))
  assert.equal(lazy.topic, 'training')
  assert.equal(lazy.verdict, 'Вес не растёт: за 4 недели 4 из 12 тренировок.')
  assert.equal(answer(line(people.same, { ...hungry, ...badly })).topic, 'food')
  assert.equal(answer(line(people.same, badly)).topic, 'sleep')
  assert.equal(answer(people.same).topic, 'strength')
})

test('protein is a reason of its own, the portion says how much it gives', () => {
  const a = answer(line(people.same, { food: [2620, 80] }))
  assert.equal(a.topic, 'protein')
  assert.equal(a.verdict, 'Результаты стоят: белка 80 г в день вместо 135.')
  assert.deepEqual([a.step.turn.of, a.step.turn.from], ['protein', 80])
})

test('enough food and a weight that stands: the check of the norm raises it', () => {
  const a = answer(line(people.same, { kg: 74 }))
  assert.equal(a.topic, 'weight')
  assert.match(a.verdict, /^Еда по норме, а вес почти не растёт: .+ в неделю вместо \+180 г\.$/)
  assert.equal(a.step.kind, 'norm')
  const { from, to } = a.step.turn
  assert.ok(to > from && to - from <= 150)
})

test('fewer days: two that happen, the muscles keep their exercises', () => {
  const a = answer(line(people.same, (n) => ({ train: n % 2 ? [1, 5] : [1] })))
  assert.equal(a.topic, 'training')
  const { from, to } = a.step.turn
  assert.deepEqual(
    [from, to],
    [
      [1, 3, 5],
      [1, 5],
    ],
  )
  const names = (week) => new Set(week.flatMap((day) => day?.lifts ?? []).map((l) => l.name))
  assert.deepEqual([...names(a.step.week)].sort(), [...names(gains.week)].sort())
  assert.ok(checkedGoals({ ...gains, week: a.step.week }).week)
})

test('a weekday that alone falls out is moved, the others stay', () => {
  const a = answer(line(people.same, { train: [1, 5] }))
  assert.equal(a.topic, 'training')
  // Eight of twelve is less than seven of ten, and all four misses are Thursdays.
  assert.equal(a.verdict, 'Результаты стоят: за 4 недели 8 из 12 тренировок.')
  assert.equal(a.step.turn.to.length, 3)
  assert.ok(!a.step.turn.to.includes(3))
})

test('a diary younger than six weeks is not judged by it', () => {
  const items = diaryOf(people.same)
  const young = items.filter((e) => e.date >= shift(start, -28))
  assert.equal(readWeek(young, gains, start, today).long, null)
  assert.ok(readWeek(items, gains, start, today).long)
  assert.ok(
    readWeek(
      items.filter((e) => e.date >= shift(start, -35)),
      gains,
      start,
      today,
    ).long,
  )
})

// THE LOAD

test('the new weight never asks for more than the best set allows', () => {
  const at = (kg) => {
    const items = diaryOf(people.same).map((e) =>
      e.name === 'Жим лёжа' ? { ...e, setsData: e.setsData.map((s) => ({ ...s, kg })) } : e,
    )
    return coach(items, gains, start, today).step.turn
  }
  // With an empty bar the smallest plates are already too much: another movement for the same muscle,
  // the press with dumbbells is in the plan already.
  const { to } = at(20)
  assert.deepEqual([to.name, to.sets, to.reps, to.kg], ['Сведения рук в тренажёре', 4, 8, undefined])
  for (const kg of [40, 60, 100, 140]) {
    const turn = at(kg)
    assert.equal(turn.from.name, 'Жим лёжа')
    assert.ok(turn.to.kg > kg)
    assert.ok(turn.to.kg * (1 + turn.to.reps / 30) <= kg * (1 + 8 / 30) + 1e-9, turn.to.kg)
    assert.ok(turn.to.reps >= 5 && turn.to.sets <= 5)
  }
})

test('without weights the movement gets harder', () => {
  const home = {
    ...he,
    weightSince: shift(start, -49),
    weekSince: shift(start, -49),
    week: [null, ...Array(6).fill(null)].map((_, i) =>
      [1, 3, 5].includes(i)
        ? {
            name: 'Дома',
            lifts: [
              lift('Отжимания', 4, 10),
              lift('Скручивания', 4, 15),
              lift('Выпады без веса', 4, 12),
            ],
          }
        : null,
    ),
  }
  const items = eightWeeks(home, people.same.weeks)
  const { step, topic } = coach(items, home, start, today)
  assert.equal(topic, 'strength')
  assert.equal(step.turn.from.name, 'Отжимания')
  assert.deepEqual(
    [step.turn.to.name, step.turn.to.sets, step.turn.to.reps],
    ['Неравномерные отжимания', 5, 6],
  )
})

test('who cannot finish the plan gets another exercise for the same muscle', () => {
  const items = diaryOf(people.same).map((e) =>
    e.setsData && e.name === 'Жим лёжа'
      ? { ...e, setsData: e.setsData.map((s, i) => ({ ...s, done: i < 2 })) }
      : e,
  )
  const { step } = coach(items, gains, start, today)
  assert.equal(step.turn.from.name, 'Жим лёжа')
  assert.notEqual(step.turn.to.name, 'Жим лёжа')
  assert.deepEqual([step.turn.to.sets, step.turn.to.reps], [4, 8])
  assert.match(plain(step.text), /мышцы те же/)
})

test('the weight of the plan stands in the fields until it was lifted once', () => {
  const items = diaryOf(people.same)
  const plan = lift('Жим лёжа', 5, 6, { kg: 62.5 })
  const guide = (rows, date) => fromPlan(targets(rows, date, plan.name, 5), rows, date, plan.name, plan)
  assert.deepEqual(guide(items, today)[0].suggestion, { kg: 62.5, reps: 6 })
  assert.deepEqual(guide(items, today)[0].prior.kg, 60)
  assert.equal(guide(items, today)[4].suggestion, null)
  const done = [
    ...items,
    entry('workouts', '2026-12-22', { name: plan.name, setsData: [{ kg: 62.5, reps: 5, done: true }] }),
  ]
  assert.deepEqual(guide(done, '2026-12-26')[0].suggestion, { kg: 62.5, reps: 5 })
  assert.deepEqual(
    fromPlan(targets(items, today, plan.name), items, today, plan.name, null),
    targets(items, today, plan.name),
  )
})

// REST BEFORE PROGRESS

const tired = [
  felt(tuesday, { after: 'hard' }),
  felt('2026-12-16', { morning: 'empty' }),
  felt('2026-12-18', { morning: 'empty' }),
]

test('three tired answers in a row bring a lighter week before anything else', () => {
  const items = [...diaryOf(people.same), ...tired]
  const a = coach(items, gains, start, today)
  assert.equal(a.topic, 'tired')
  assert.equal(plain(a.verdict), 'Уже 3 ответа подряд «тяжело» или «сил нет».')
  assert.deepEqual(a.step.ease, { since: today, until: '2026-12-27', light: true })
  // 18 + 15 + 18 sets in the plan. Half of them, exercise by exercise, are 10 + 8 + 10.
  assert.deepEqual([a.step.turn.from, a.step.turn.to], [51, 28])
  const slept = coach(
    [...diaryOf(people.sleepless).filter((e) => e.type !== 'feeling'), ...tired],
    gains,
    start,
    today,
  )
  assert.match(plain(slept.verdict), /подряд «тяжело» или «сил нет», а сна 5 ч 48 мин за ночь\.$/)
})

test('one hard week of trainings is no tiredness, a good answer ends the row, old ones do not count', () => {
  const says = (...rows) => tiredNow(rows, null, today)
  assert.equal(says(...[tuesday, thursday, saturday].map((d) => felt(d, { after: 'hard' }))), null)
  assert.ok(says(...tired))
  assert.equal(says(...tired, felt(saturday, { after: 'right' })), null)
  assert.equal(says(...tired, felt(saturday, { morning: 'soso' })), null)
  // A skipped question is no answer.
  assert.ok(says(...tired, felt(saturday, { morning: 'skip' })))
  assert.equal(tiredNow(tired, null, shift(today, 8)), null)
})

test('while the body asks for rest no step makes the plan heavier', () => {
  const say = (items, goals = gains) => coach(items, goals, start, today)
  // The same diary offers more work as soon as the answers are gone.
  assert.equal(say(diaryOf(people.same)).step.raises, true)
  const ease = { since: '2026-12-20', until: '2026-12-26', light: true }
  for (const person of [people.same, people.good, people.sleepless]) {
    const a = say(diaryOf(person), { ...gains, ease })
    assert.ok(!a.step.raises, a.verdict)
  }
  const five = diary(he, steady)
  assert.equal(coach(five, he, start, today).step.raises, true)
  assert.ok(!coach(five, { ...he, ease }, start, today).step.raises)
})

test('the few sets of a lighter week are not called too few', () => {
  const thin = people.good.weeks.map((w, n) => (n === WEEKS - 1 ? { ...w, train: [1] } : w))
  const items = eightWeeks(gains, thin)
  const ease = { since: start, until: shift(start, 6), light: true }
  assert.notEqual(coach(items, { ...gains, ease }, start, today).topic, 'muscle')
})

test('pain that comes back names the number and the doctor, a long one sends there', () => {
  const says = (...dates) =>
    restAnswer({ items: dates.map((d) => felt(d, { pain: 'knee' })), goals: gains, today })
  assert.equal(says(saturday).note, undefined)
  const twice = says(thursday, saturday)
  assert.equal(
    plain(twice.verdict),
    'Колено болит, уже 2 раза за 4 недели, а в плане недели 3 упражнения на колено.',
  )
  assert.equal(twice.note, 'Если за две недели не пройдёт или станет хуже, покажи врачу.')
  assert.match(says('2026-12-03', thursday, saturday).note, /с ней пора к врачу/)
  // Another place is another pain.
  const other = restAnswer({
    items: [felt(thursday, { pain: 'knee' }), felt(saturday, { pain: 'neck' })],
    goals: gains,
    today,
  })
  assert.deepEqual([other.place, other.note], ['neck', undefined])
})

test('a place that the plan does not load, and no plan at all, need no change', () => {
  const says = (goals, pain) => restAnswer({ items: [felt(saturday, { pain })], goals, today })
  const upper = {
    ...gains,
    week: gains.week.map((day) => day && { ...day, lifts: day.lifts.slice(0, 1) }),
  }
  assert.equal(
    says({ ...upper, week: [null, upper.week[1], ...Array(5).fill(null)] }, 'ankle').step.kind,
    'rest',
  )
  const none = says({ ...gains, week: null }, 'shoulder')
  assert.equal(none.step.kind, 'rest')
  assert.equal(none.step.button, undefined)
  assert.match(none.step.text, /без упражнений на плечо/)
})

test('an answer that was dealt with does not ask again, a new one does', () => {
  const pain = [felt(thursday, { pain: 'shoulder' })]
  const ease = { since: '2026-12-18', until: '2026-12-24', places: ['shoulder'] }
  assert.ok(painNow(pain, null, today))
  assert.equal(painNow(pain, ease, today), null)
  // Taken back at once: the same answer stays quiet.
  assert.equal(painNow(pain, endEase(ease, '2026-12-18'), today), null)
  assert.ok(painNow([...pain, felt('2026-12-20', { pain: 'shoulder' })], ease, today).again)
  assert.equal(painNow(pain, null, shift(today, 3)), null)
  assert.equal(tiredNow(tired, { since: '2026-12-18', until: '2026-12-24', light: true }, today), null)
})

test('after eighteen and before: the limits of today stay', () => {
  const young = { ...gains, about: { ...gains.about, born: 2011 } }
  const a = coach(diaryOf(people.same), young, start, today)
  assert.equal(a.aim, 'young')
  // The movement may change, a weight is not raised.
  assert.equal(a.step.turn?.to.kg, undefined)
  for (const person of [people.hungry, people.same, people.fast])
    assert.ok(!['norm', 'about'].includes(coach(diaryOf(person), young, start, today).step.kind))
  const rest = coach(diaryOf(people.shoulder), young, start, today)
  assert.equal(rest.topic, 'pain')
  // Low weight: nothing asks to eat less or to lose.
  const thin = eightWeeks(
    gains,
    people.same.weeks.map((w) => ({ ...w, kg: w.kg - 18 })),
  )
  const low = coach(thin, { ...gains, weight: 60, about: { ...gains.about, aim: 'gain' } }, start, today)
  assert.doesNotMatch(low.verdict + low.step.text, /Опусти|меньше есть/)
})

test('losing weight never gets a heavier plan as a reason for progress', () => {
  for (const kg of [66, 65]) {
    const a = answer(line(people.losing, (n) => ({ kg: kg - (kg === 65 ? 0.33 * n : 0) })))
    assert.ok(!a.step.raises, a.verdict)
    assert.doesNotMatch(a.verdict + a.text, /для роста/)
  }
})

// THE OVERLAY

const plan = { week: gains.week, weekSince: '2026-10-26', perWeek: 3 }
test('a lighter week halves the sets between two dates and leaves the plan alone', () => {
  const before = JSON.stringify(plan.week)
  const goals = { ...plan, ease: { since: '2026-12-22', until: '2026-12-28', light: true } }
  const sets = (date) => plannedOn(goals, date).lifts.map((l) => l.sets)
  assert.deepEqual(sets('2026-12-22'), [2, 2, 2, 2, 2])
  assert.deepEqual(sets('2026-12-29'), [4, 4, 4, 3, 3])
  assert.deepEqual(sets('2026-12-15'), [4, 4, 4, 3, 3])
  assert.equal(JSON.stringify(plan.week), before)
  assert.equal(aimOf(goals, '2026-12-22', (n) => n === 'Жим лёжа').sets, 2)
  assert.equal(agenda(goals, [], '2026-12-22', '2026-12-22').day.lifts[0].sets, 2)
  // The page compares objects, so the same day is the same one.
  assert.equal(plannedOn(goals, '2026-12-22'), plannedOn({ ...goals }, '2026-12-22'))
})

test('the words of a plan follow, a warm-up and cardio stay', () => {
  const day = {
    name: 'Верх',
    lifts: [
      { name: 'Разминка', sets: 1, reps: 1, part: 'warm', minutes: 10 },
      lift('Жим лёжа', 4, 8, { volume: '4 × 8–10' }),
      lift('Подтягивания', 3, 8, { volume: '12–10–8' }),
      lift('Выпады', 3, 10, { volume: 'по 10 на ногу' }),
      { name: 'Кардио', sets: 1, reps: 1, part: 'cardio', minutes: 20 },
    ],
  }
  const light = eased({ since: today, until: today, light: true }, today, day)
  assert.deepEqual(
    light.lifts.map(amount),
    ['10 мин', '2 × 8–10', '12–10', 'по 10 на ногу', '20 мин'].map((s, i) =>
      i === 0 || i === 4 ? amount(day.lifts[i]) : s,
    ),
  )
  assert.deepEqual(light.lifts[4], day.lifts[4])
})

test('a pause takes away what loads the place, a day without the rest is free', () => {
  const push = { name: 'Толкай', lifts: [lift('Жим лёжа', 4, 8), lift('Планка', 3, 40, { sec: true })] }
  const on = (day, ...places) => eased({ since: today, until: today, places }, today, day)
  assert.equal(on(push, 'shoulder'), null)
  assert.equal(on(push, 'knee').lifts.length, 2)
  const run = { name: 'Кардио', lifts: [{ name: 'Бег', sets: 1, reps: 1, part: 'cardio', minutes: 20 }] }
  assert.equal(on(run, 'knee'), null)
  assert.equal(on(run, 'shoulder').lifts.length, 1)
  assert.equal(on({ name: 'Футбол', lifts: [] }, 'ankle'), null)
  assert.ok(on({ name: 'Футбол', lifts: [] }, 'elbow'))
  assert.ok(loads('Становая тяга', 'back') && !loads('Разгибания ног', 'back'))
  assert.ok(!loads('Планка', 'knee') && !loads('Упражнение без имени', 'knee'))
})

// ONE TAP BACK

test('every offer can be taken back, a plan changed since then is left alone', async () => {
  const sent = []
  const hands = {
    saveWeek: (...args) => sent.push(['week', ...args]),
    saveGoals: (patch) => sent.push(['goals', patch]),
  }
  const { week } = told(people.same).step
  const undo = { kind: 'week', week: gains.week, since: gains.weekSince, now: week }
  // The server drops empty fields and orders the others.
  const saved = checkedGoals({ ...gains, week })
  assert.equal(undoable(undo, saved, today), true)
  assert.equal(undoable(undo, gains, today), false)
  await takeBack(undo, saved, today, hands)
  assert.deepEqual(sent.pop(), ['week', gains.week, gains.weekSince])
  assert.ok(sameWeek(checkedGoals(gains).week, gains.week))

  const habit = { id: 'a', name: 'Лечь на 30 минут раньше' }
  const goals = { habits: [habit, { id: 'b' }] }
  assert.equal(undoable({ kind: 'habit', id: 'a' }, goals, today), true)
  await takeBack({ kind: 'habit', id: 'a' }, goals, today, hands)
  assert.deepEqual(sent.pop(), ['goals', { habits: [{ id: 'b' }] }])
  assert.equal(undoable({ kind: 'habit', id: 'c' }, goals, today), false)

  const ease = { since: today, until: '2026-12-27', light: true }
  await takeBack({ kind: 'ease' }, { ease }, today, hands)
  const back = sent.pop()[1].ease
  assert.deepEqual(back, { ...ease, until: '2026-12-20' })
  assert.equal(plannedOn({ ...plan, ease: back }, today + ''), plan.week[0])
  assert.deepEqual(plannedOn({ ...plan, ease: back }, '2026-12-22'), plan.week[1])
})

test('a norm comes back with its protein, fat and carbohydrates, for a week', () => {
  const items = diaryOf(line(people.same, { kg: 74 }))
  const { decision, turn } = coach(items, gains, start, today).step
  const next = changeGoals(gains, gains, { decision }, items, today)
  assert.equal(next.kcal, turn.to)
  assert.equal(canUndo(next, today), true)
  const back = changeGoals(next, next, { decision: { undo: true } }, items, today)
  for (const key of ['kcal', 'protein', 'fat', 'carbs', 'weightSince', 'weight', 'pace'])
    assert.equal(back[key], gains[key], key)
  assert.equal(back.review.accepted, false)
  const again = { decision: { undo: true } }
  assert.throws(() => changeGoals(back, back, again, items, today), /уже не вернуть/)
  assert.equal(canUndo(next, shift(today, 7)), false)
  assert.equal(canUndo({ ...next, kcal: 2500 }, today), false)
  // A decision from before this change has nothing to go back to.
  const { before, ...old } = next.review
  assert.equal(canUndo({ ...next, review: old }, today), false)
  // Never below the minimum of today.
  const low = { ...next, review: { ...next.review, before: { ...before, kcal: 900 } } }
  assert.throws(() => changeGoals(low, low, again, items, today), /уже не вернуть/)
})

test('a pause after a training of today begins tomorrow and can be taken back at once', () => {
  const items = [
    entry('workouts', today, { name: 'Жим лёжа', setsData: [{ kg: 60, reps: 8, done: true }] }),
    felt(today, { pain: 'shoulder' }),
  ]
  const { ease } = restAnswer({ items, goals: gains, today }).step
  assert.deepEqual(ease, { since: shift(today, 1), until: shift(today, 7), places: ['shoulder'] })
  const goals = { ...gains, ease }
  assert.equal(undoable({ kind: 'ease' }, goals, today), true)
  assert.equal(plannedOn(goals, today), gains.week[0])
  assert.equal(restAnswer({ items, goals, today }), null)
  const back = { ...gains, ease: endEase(ease, today) }
  assert.equal(undoable({ kind: 'ease' }, back, today), false)
  assert.deepEqual(plannedOn(back, shift(today, 1)), gains.week[1])
  assert.equal(restAnswer({ items, goals: back, today }), null)
})

// IN KAZAKH

test('every sentence of the seven people and of rest is whole in Kazakh', () => {
  const say = translator({ ...calendar, ...words })
  const russian = globalThis.untranslated
  globalThis.untranslated = new Set()
  const none = { ...gains, week: null }
  const answers = [
    ...Object.values(people).map((person) => told(person)),
    ...[{ food: [2620, 80] }, { kg: 74 }, { train: [1] }, { ...hungry, train: [1, 5] }].map((change) =>
      told(line(people.same, change)),
    ),
    ...Object.keys(PLACES).flatMap((pain) =>
      [
        [[saturday], gains],
        [[thursday, saturday], gains],
        [['2026-12-03', saturday], gains],
        [[saturday], none],
        [[thursday, saturday], none],
      ].map(([dates, goals]) =>
        restAnswer({ items: dates.map((d) => felt(d, { pain })), goals, today }),
      ),
    ),
    ...[gains, none].map((goals) => restAnswer({ items: tired, goals, today })),
  ]
  const lines = answers.flatMap(({ verdict, note, step }) =>
    [verdict, note, step.text, step.button, step.habit?.name].filter(Boolean).map(say),
  )
  assert.deepEqual([...globalThis.untranslated], [])
  globalThis.untranslated = russian
  for (const text of lines) assert.doesNotMatch(text, /^[а-яёәғқңөұүһі]|болит|недел|подход/, text)
})

test('docs/coach.md holds the table that the code prints', () => {
  const doc = readFileSync(new URL('../docs/coach.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
  assert.ok(doc.includes(table()), 'node tests/made-up/eightWeeks.mjs')
})
