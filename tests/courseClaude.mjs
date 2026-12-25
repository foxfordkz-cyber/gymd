// What the tools of Claude say about a plan by weeks: the same week and the same numbers as the phone.
import assert from 'node:assert/strict'
import test from 'node:test'
import { onCourse, weekLog } from '../src/course.js'
import { putCourse, suggestDays } from '../src/coursePlan.js'
import { readCourse } from '../src/courseText.js'
import { shift } from '../src/day.js'
import { plannedOn } from '../src/schedule.js'
import { reader, run } from '../server/chatTools.js'
import { inWeek } from '../server/courseWeek.js'
import { goals as checked } from '../server/shared.js'
import { base } from './made-up/base.mjs'
import { diaryOf as diaryFor, gains, people } from './made-up/eightWeeks.mjs'
import { today as now } from './made-up/summer.mjs'
import { weeksShown } from './plans/weeksShown.mjs'

const first = '2026-12-07' // Monday
const lift = (name) => ({ name, sets: 4, reps: 10 })
const week = [
  { name: 'Верх', lifts: [lift('Жим лёжа')] },
  null,
  { name: 'Ноги', lifts: [lift('Приседания')] },
  null,
  { name: 'Всё тело', lifts: [lift('Тяга верхнего блока')] },
  null,
  null,
]
const read = readCourse(weeksShown.find((p) => p.id === 'ru-three-days').text, first)
const plain = { week, weekSince: first, perWeek: 3 }
const goals = checked({
  ...plain,
  ...putCourse(plain, read, { weeks: read.weeks, days: suggestDays(read, plain) }, first),
})
const trained = (...days) =>
  days.map((d, i) => ({
    id: 't' + i,
    type: 'workouts',
    date: shift(first, d),
    name: 'Приседания',
    kg: 40,
  }))
const diaryOf = (t, today, { items = [], saved = goals } = {}) => {
  const { DB, person } = base(t)
  person('she', { goals: saved, items })
  return inWeek({ ...reader(DB, 'she', { goals: saved, today }), hour: 12 })
}

test('Claude gets the week that the phone shows, also after a missed one', async (t) => {
  // All of the first week, nothing in the second, now the third week of the calendar.
  const items = trained(0, 2, 4)
  const today = shift(first, 14)
  const phone = onCourse(goals, weekLog(goals, items, today), today)
  assert.equal(phone.course.log.at(-1).week, 2)
  const diary = await diaryOf(t, today, { items })
  assert.deepEqual(diary.goals, phone)
  assert.deepEqual(plannedOn(diary.goals, today), plannedOn(phone, today))
  const { text } = await run('plan', {}, diary)
  assert.ok(text.includes(`неделя 2 из ${goals.course.weeks}`), text)
  assert.match(text, /меньше половины тренировок/)
  assert.match(text, /эти числа меняются сами/)
})

test('a pause for a sore place or a day before the start does not confuse the count', async (t) => {
  const pain = [{ type: 'feeling', date: shift(first, 2), pain: 'knee' }]
  const today = shift(first, 7)
  const items = [...trained(0, 2, 4), ...pain]
  const diary = await diaryOf(t, today, { items })
  assert.deepEqual(diary.goals.course.log, weekLog(goals, items, today))
  const early = await diaryOf(t, shift(first, -2))
  assert.match((await run('plan', {}, early)).text, new RegExp('план по неделям начнётся ' + first))
})

test('a day offered with the treadmill of the plan does not get a second one', async (t) => {
  const diary = await diaryOf(t, first)
  const at = goals.course.kinds.find((kind) => kind.lines.some((l) => l.lift.part)).days[0]
  const { name, minutes } = plannedOn(diary.goals, shift(first, at)).lifts.find((l) => l.part)
  const { card } = await run(
    'offer_week',
    {
      days: [
        {
          weekday: at,
          name: 'Ноги',
          lifts: [
            { name: 'Выпады', sets: 3, reps: 12 },
            { name, minutes },
          ],
        },
      ],
    },
    diary,
  )
  assert.deepEqual(
    card.week[at].lifts.map((l) => l.name),
    ['Выпады'],
  )
  const next = { ...diary.goals, week: card.week }
  assert.equal(plannedOn(next, shift(first, at)).lifts.filter((l) => l.name === name).length, 1)
})

test('without a plan by weeks nothing more is read and nothing is said about one', async (t) => {
  const { DB, person } = base(t)
  person('she', { goals: plain })
  const diary = { ...reader(DB, 'she', { goals: plain, today: first }), hour: 12 }
  assert.equal(await inWeek(diary), diary)
  assert.doesNotMatch((await run('plan', {}, diary)).text, /по неделям/)
})

test('an exercise with quotes in its name still belongs to the plan by weeks', async () => {
  const quoted = (value) => JSON.parse(JSON.stringify(value).replaceAll('Жим лёжа', 'Жим «лёжа»'))
  const items = quoted(diaryFor(people.same))
  const step = async (goals) => {
    const { text } = await run('coach', {}, { goals, today: now, hour: 12, items: async () => items })
    return text.split('\n').find((line) => line.startsWith('шаг: '))
  }
  const plan = quoted(gains)
  assert.match(await step(plan), /Жим лёжа/)
  const own = plan.week[1].lifts.find((l) => l.name === 'Жим «лёжа»')
  const kinds = [{ name: 'А', days: [1, 5], lines: [{ from: 1, to: 52, lift: own }] }]
  const course = { since: plan.weekSince, week: 1, weeks: 52, kinds }
  assert.doesNotMatch(await step({ ...plan, course }), /Жим лёжа/)
})

test('days that hold only the treadmill of the plan count as trainings', async (t) => {
  const walk = { name: 'Беговая дорожка', sets: 1, reps: 1, part: 'cardio', minutes: 15 }
  const saved = checked({
    week: [{ name: 'Дорожка', lifts: [] }, null, { name: 'Дорожка', lifts: [] }, null, null, null, null],
    ...{ weekSince: first, perWeek: 2 },
    course: {
      ...{ since: first, week: 1, weeks: 2 },
      kinds: [{ name: 'А', days: [0, 2], lines: [{ from: 1, to: 2, lift: walk }] }],
    },
  })
  const { text } = await run('plan', {}, await diaryOf(t, first, { saved }))
  assert.match(text, /план на неделю, тренировок 2:/)
})
