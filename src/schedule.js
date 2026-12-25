import { byId, findExercise, groups, plannedInSeconds, tires } from './catalog.js'
import { days, lasting, local, monday, shift } from './day.js'
import { overDay, overWeekday } from './course.js'
import { eased } from './easier.js'
import { trainingDays } from './gym.js'
import { exercises, partAmount } from './parts.js'

export const dayNames = [
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
  'Воскресенье',
]
export const shortDays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const on = [
  'в понедельник',
  'во вторник',
  'в среду',
  'в четверг',
  'в пятницу',
  'в субботу',
  'в воскресенье',
]
const since = [
  'с понедельника',
  'со вторника',
  'со среды',
  'с четверга',
  'с пятницы',
  'с субботы',
  'с воскресенья',
]

export const MAX_LIFTS = 30
// How much a plan asks for: its own words, or "3 × 8", "3 × 40 сек". Cardio has minutes, "20 мин".
export const amount = (lift) =>
  lift.part
    ? partAmount(lift)
    : (lift.volume || `${lift.sets} × ${plannedInSeconds(lift) ? lasting(lift.reps) : lift.reps}`) +
      (lift.kg ? `, ${String(lift.kg).replace('.', ',')} кг` : '')

// "12–10–8" gives every set its own number. "3 × 8–10" is a range for all of them.
export function repsBySet({ sets, volume = '', sec }) {
  // "3 × 10, 42,5 кг" is no set of 10, one of 42 and one of 5.
  const count = volume.replace(/\d+(?:[.,]\d+)?(?:\s*[-–—/]\s*\d+(?:[.,]\d+)?)*\s*(?:кг|kg|%)/gi, '')
  const words = /^(?:\d+\s*×\s*)?(\d{1,3}(?:\s*[-–—/,]\s*\d{1,3}){2,})(?!\d)/.exec(count)
  const scale = sec && /\d\s*(?:мин|min)/i.test(volume) ? 60 : 1
  const counts = words ? words[1].match(/\d+/g).map((n) => n * scale) : []
  return counts.length === sets ? counts : []
}

// Monday is 0.
export const weekday = (date) => (local(date).getDay() + 6) % 7
export const onDay = (date, today) => (date === shift(today, 1) ? 'завтра' : on[weekday(date)])
export const sinceDay = (date) => since[weekday(date)]
export const dayList = (list) =>
  list.length === 7 ? 'каждый день' : list.map((d) => shortDays[d].toLowerCase()).join(', ')

// Programs for a whole week. A lift is [exercise, sets, repetitions or seconds].
export const routines = [
  {
    id: 'full',
    name: 'Всё тело',
    note: 'Каждая тренировка нагружает все крупные мышцы. Подходит, если ходишь 1–3 раза в неделю.',
    days: [
      {
        name: 'Всё тело А',
        list: [
          ['squat', 3, 8],
          ['bench', 3, 8],
          ['cablerow', 3, 10],
          ['curl', 2, 12],
          ['crunch', 3, 15],
        ],
      },
      {
        name: 'Всё тело Б',
        list: [
          ['rdl', 3, 10],
          ['dbpress', 3, 10],
          ['pulldown', 3, 10],
          ['legpress', 3, 12],
          ['calf', 3, 15],
        ],
      },
      {
        name: 'Всё тело В',
        list: [
          ['lunge', 3, 10],
          ['incline', 3, 10],
          ['row', 3, 10],
          ['lateral', 3, 12],
          ['pushdown', 3, 12],
        ],
      },
    ],
  },
  {
    id: 'split',
    name: 'Верх и низ',
    note: 'Два дня на верх, два на ноги. Подходит для 4–5 тренировок в неделю.',
    days: [
      {
        name: 'Верх А',
        list: [
          ['bench', 4, 8],
          ['row', 4, 8],
          ['dbpress', 3, 10],
          ['pulldown', 3, 10],
          ['curl', 3, 12],
          ['pushdown', 3, 12],
        ],
      },
      {
        name: 'Низ А',
        list: [
          ['squat', 4, 8],
          ['rdl', 3, 10],
          ['legcurl', 3, 12],
          ['calf', 4, 15],
          ['crunch', 3, 15],
        ],
      },
      {
        name: 'Верх Б',
        list: [
          ['incline', 4, 10],
          ['cablerow', 4, 10],
          ['lateral', 3, 12],
          ['pulldown', 3, 12],
          ['dips', 3, 8],
          ['curl', 3, 12],
        ],
      },
      {
        name: 'Низ Б',
        list: [
          ['legpress', 4, 10],
          ['lunge', 3, 10],
          ['thrust', 3, 10],
          ['legext', 3, 12],
          ['calf', 4, 15],
        ],
      },
    ],
  },
  {
    id: 'ppl',
    name: 'Жим, тяга, ноги',
    note: 'Грудь и плечи, потом спина, потом ноги. Для 3 или 6 тренировок в неделю.',
    days: [
      {
        name: 'Жим',
        list: [
          ['bench', 4, 8],
          ['ohp', 3, 8],
          ['incline', 3, 10],
          ['lateral', 3, 12],
          ['pushdown', 3, 12],
        ],
      },
      {
        name: 'Тяга',
        list: [
          ['pulldown', 4, 10],
          ['row', 3, 8],
          ['cablerow', 3, 10],
          ['curl', 3, 12],
        ],
      },
      {
        name: 'Ноги',
        list: [
          ['squat', 4, 8],
          ['rdl', 3, 10],
          ['legpress', 3, 12],
          ['legcurl', 3, 12],
          ['calf', 4, 15],
        ],
      },
    ],
  },
  {
    id: 'home',
    name: 'Дома',
    note: 'Без зала, со своим весом. Нужен коврик, для второй тренировки ещё турник.',
    days: [
      {
        name: 'Дома А',
        list: [
          ['pushup', 4, 10],
          ['lunge', 3, 12],
          ['crunch', 3, 15],
        ],
      },
      {
        name: 'Дома Б',
        list: [
          ['pullup', 3, 6],
          ['thrust', 3, 15],
          ['crunch', 3, 15],
        ],
      },
    ],
  },
].map((routine) => ({
  ...routine,
  days: routine.days.map(({ name, list }) => ({
    name,
    lifts: list.map(([id, sets, reps]) => ({
      name: byId(id).name,
      sets,
      reps,
      ...(byId(id).timed && { sec: true }),
    })),
  })),
}))

export const suggest = (place, count) =>
  routines.find(
    ({ id }) => id === (place === 'home' ? 'home' : count < 4 ? 'full' : count < 6 ? 'split' : 'ppl'),
  )

// Puts the trainings of a program on the chosen weekdays in order, over and over.
export function assign(routine, chosen) {
  const week = Array(7).fill(null)
  ;[...chosen].sort().forEach((d, i) => (week[d] = routine.days[i % routine.days.length]))
  return week
}

const taken = (week) => (week ?? []).flatMap((day, i) => (day ? [i] : []))
export const plannedDays = (goals) => taken(goals.week)
// "вт «Ноги», чт «Верх»": the trainings that stand on these days.
export const trainingsOn = (week, days) =>
  days
    .filter((d) => week?.[d])
    .map((d) => `${shortDays[d].toLowerCase()} «${week[d].name}»`)
    .join(', ')

// The free weekday with the longest rest before and after it. The week goes round.
export function farFrom(busy) {
  const rest = (day) => Math.min(...busy.map((d) => Math.min((d - day + 7) % 7, (day - d + 7) % 7)))
  const free = [0, 1, 2, 3, 4, 5, 6].filter((d) => !busy.includes(d))
  return free.reduce((best, d) => (best === undefined || rest(d) > rest(best) ? d : best), undefined)
}

// The part of the goals that a new week changes. Moving trainings to other weekdays starts the
// count again, otherwise a day added today would look like one missed on Monday.
// Every weekday that another plan would change, and what stands there now. A training that disappears counts too.
const daySaid = (day) =>
  day
    ? JSON.stringify([
        day.name,
        ...day.lifts.map((l) => [l.name, l.sets, l.reps, !!l.sec, l.minutes ?? 0]),
      ])
    : ''
export function planChange(old, week) {
  const now = old ?? []
  return {
    changed: week.flatMap((day, i) => (daySaid(day) === daySaid(now[i]) ? [] : [i])),
    was: week.map((_, i) => now[i]?.name ?? null),
  }
}

export function weekPatch(goals, week, today) {
  const chosen = taken(week)
  const moved = chosen.join() !== plannedDays(goals).join()
  if (!chosen.length) return { week: null, weekSince: null }
  return { week, weekSince: moved ? today : (goals.weekSince ?? today), perWeek: chosen.length }
}

// A training that was put off as a whole is neither missed nor done: nobody asks for it on this day.
export const isPutOff = (goals, date) => !!goals.putOff?.[date]?.all
// The training of a date: the week that the plan has come to, and over it a lighter one while the person rests.
export const plannedOn = (goals, date) => {
  if (!goals.week || date < (goals.weekSince ?? '') || isPutOff(goals, date)) return null
  const day = goals.week[weekday(date)]
  return eased(goals.ease, date, goals.course ? overDay(goals.course, date, day) : day)
}

// Which of the given days still owe their planned training. A training on a free day covers the
// earliest missed one before it, `moved` tells on what date that one was made up.
export function owed(goals, trained, dates) {
  const due = dates.filter((d) => plannedOn(goals, d))
  const left = due.filter((d) => !trained.has(d))
  const moved = new Map()
  for (const extra of dates.filter((d) => trained.has(d) && !due.includes(d))) {
    const at = left.findIndex((d) => d < extra)
    if (at >= 0) moved.set(left.splice(at, 1)[0], extra)
  }
  return { left, moved }
}

// What a day holds, which training of this week is still owed and when the next one comes.
export function agenda(goals, items, date, today) {
  if (!plannedDays(goals).length) return null
  const before = days(monday(date), 7).filter((d) => d < date && d >= (goals.weekSince ?? ''))
  const { left } = owed(goals, trainingDays(items), before)
  const day = plannedOn(goals, date)
  const late = date === today && !day && left[0]
  const ahead = days(shift(date, 1), 7).find((d) => plannedOn(goals, d))
  return {
    day,
    missed: late ? { date: late, day: plannedOn(goals, late) } : null,
    next: ahead ? { date: ahead, day: plannedOn(goals, ahead) } : null,
  }
}

// The days of the plan with the numbers that a plan by weeks has for them now.
export const weekNow = ({ week, course }) =>
  (week ?? []).map((day, i) => (course ? overWeekday(course, i, day) : day))
// Sets and repetitions planned for an exercise: on that day first, then anywhere in the week.
export function aimOf(goals, date, same) {
  const all = [plannedOn(goals, date), ...weekNow(goals)].filter(Boolean)
  return all.flatMap((day) => day.lifts).find((lift) => same(lift.name)) ?? null
}

// How many sets every muscle group gets in a week. Help from other exercises is only marked.
export function balance(week) {
  const muscles = {}
  const rows = Object.entries(groups).map(([id, [name]]) => ({ id, name, sets: 0, help: false }))
  for (const lift of exercises(taken(week).flatMap((i) => week[i].lifts))) {
    const item = findExercise(lift.name)
    if (!item) continue
    for (const m of tires(item) ? item.main : []) muscles[m] = 'main'
    for (const m of [...item.main, ...item.help]) muscles[m] ??= 'help'
    for (const row of rows) {
      const own = groups[row.id][1]
      const direct = item.main.some((m) => own.includes(m))
      if (direct && tires(item)) row.sets += lift.sets
      else if (direct || item.help.some((m) => own.includes(m))) row.help = true
    }
  }
  return { muscles, rows }
}

// Weekly habits of a day. A mark in the diary replaces the habit it came from.
export function habitsOn(habits, tasks, date) {
  return (habits ?? [])
    .filter((h) => date >= h.since && h.days.includes(weekday(date)))
    .filter((h) => !tasks.some((t) => t.habit === h.id))
    .map((h) => ({ type: 'tasks', date, name: h.name, done: false, habit: h.id }))
}

// The same habit on the same date always gets the same id, so two devices cannot tick it twice.
export const habitKey = (habit, date) => habit.slice(0, 24) + '0000' + date.replaceAll('-', '')
