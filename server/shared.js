// API validation: entries contain totals for one serving, never per-100 g values.
import { isTimed } from '../src/catalog.js'
import { HEALTH } from '../src/health.js'
import { LONGEST } from '../src/day.js'
import { setMark } from '../src/feel.js'
import { MAX_PARTS, PARTS, exercises } from '../src/parts.js'
import { MAX_LIFTS } from '../src/schedule.js'
import { maxPacks, packKey, validPack } from '../src/barcode.js'
import { LONGEST_FAST } from '../src/ramadan.js'
import { KINDS, TIMES } from '../src/reminders.js'
import { AFTER, LEVELS, MORNING, PLACES, SKIP } from '../src/wellbeing.js'

export const TYPES = ['meals', 'workouts', 'sleep', 'weight', 'steps']
export const DAY = 86400000

export class UserError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

export function requireValue(ok, message, status) {
  if (!ok) throw new UserError(message, status)
}

export const json = (value, status = 200, headers) => Response.json(value, { status, headers })

export function text(value, max, required = true) {
  if (!required && value == null) return ''
  requireValue(
    typeof value === 'string' &&
      value.trim().length <= max &&
      (!required || value.trim()) &&
      !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value),
    `Проверьте текстовое поле. Максимум ${max} символов.`,
  )
  return value.trim()
}

export function dateKey(value) {
  const valid =
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  requireValue(valid, 'Проверьте дату.')
  return value
}

function number(value, max, { optional = false, positive = false, integer = false } = {}) {
  if (optional && (value == null || value === '')) return null
  requireValue(
    Number.isFinite(value) &&
      value >= 0 &&
      value <= max &&
      (!positive || value > 0) &&
      (!integer || Number.isInteger(value)),
    `Проверьте число. Допустимый максимум — ${max}.`,
  )
  return value
}

function macros(v, optional) {
  return {
    kcal: number(v.kcal, 30000, { optional }),
    protein: number(v.protein, 5000, { optional }),
    fat: number(v.fat, 5000, { optional }),
    carbs: number(v.carbs, 5000, { optional }),
  }
}

// What a meal is made of: a food of src/foodTable.js by its number or a dish of src/micro.js by its key.
function mealParts(rows) {
  requireValue(
    Array.isArray(rows) && rows.length > 0 && rows.length <= 12,
    'В одном блюде может быть до 12 продуктов.',
  )
  return rows.map((row) => {
    const id = row?.id
    requireValue(
      typeof id === 'string' ? /^[a-z]{2,20}$/.test(id) : Number.isInteger(id) && id >= 0 && id < 1e8,
      'Проверьте состав блюда.',
    )
    return { id, grams: number(row.grams, 10000, { positive: true }) }
  })
}

// Products a member buys: the price and weight of a pack, nutrition for 100 g.
function foods(rows) {
  if (rows == null) return []
  requireValue(Array.isArray(rows) && rows.length <= 30, 'Можно сохранить до 30 продуктов.')
  return rows.map((row) => {
    const food = {
      name: text(row?.name, 60),
      price: number(row.price, 10_000_000, { optional: true }),
      grams: number(row.grams, 100000, { optional: true, positive: true }),
      piece: number(row.piece, 1000, { optional: true, positive: true }),
      protein: number(row.protein, 100, { positive: true }),
      fat: number(row.fat, 100),
      carbs: number(row.carbs, 100),
    }
    requireValue(food.protein + food.fat + food.carbs <= 100.5, 'Проверьте БЖУ на 100 г продукта.')
    return food
  })
}

export function checkedPack(row) {
  requireValue(validPack(row), 'Проверь штрихкод, название, вес и данные на 100 г.')
  const { code, name, said, kcal, protein, fat, carbs, grams } = row
  return {
    ...(code !== undefined && { code }),
    name: name.trim(),
    ...(said !== undefined && { said: said.trim() }),
    ...{ kcal, protein, fat, carbs, grams },
  }
}

// The labels that came with a meal: one, or a list when a sentence named several new products.
export function checkedPacks(rows) {
  const list = [rows].flat()
  requireValue(list.length > 0 && list.length <= 12, 'В одном блюде может быть до 12 продуктов.')
  return list.map(checkedPack)
}

function packs(rows) {
  if (rows == null) return []
  requireValue(Array.isArray(rows) && rows.length <= maxPacks, 'Можно сохранить до 200 упаковок.')
  const list = rows.map(checkedPack)
  requireValue(new Set(list.map(packKey)).size === list.length, 'Штрихкоды повторяются.')
  return list
}

function part(lift) {
  requireValue(Object.hasOwn(PARTS, lift.part), 'Проверьте часть тренировки.')
  const minutes = number(lift.minutes, 1440, { optional: true, positive: true })
  return { part: lift.part, ...(minutes && { minutes }) }
}

// Seven weekdays, Monday first. A day without a training is null. A day without exercises is
// something else at a set time, for example football.
function week(rows) {
  if (rows == null) return null
  requireValue(Array.isArray(rows) && rows.length === 7, 'Проверьте план недели.')
  return rows.map((day) => {
    if (day == null) return null
    const { lifts } = day
    requireValue(
      Array.isArray(lifts) &&
        lifts.length <= MAX_LIFTS + MAX_PARTS &&
        exercises(lifts.filter(Boolean)).length <= MAX_LIFTS,
      `В тренировке может быть до ${MAX_LIFTS} упражнений.`,
    )
    return {
      name: text(day.name, 40),
      lifts: lifts.map((lift) => ({
        name: text(lift?.name, 120),
        sets: number(lift.sets, 20, { positive: true, integer: true }),
        // Seconds instead of repetitions: twenty minutes on a treadmill are 1200.
        reps: number(lift.reps, lift.sec === true || isTimed(lift.name) ? LONGEST : 1000, {
          positive: true,
          integer: true,
        }),
        ...(lift.sec === true && { sec: true }),
        // The weight to begin with, when the coach raised it.
        ...(lift.kg != null && { kg: number(lift.kg, 1000, { positive: true }) }),
        // The words of the plan and its advice.
        ...(lift.volume && { volume: text(lift.volume, 60) }),
        ...(lift.note && { note: text(lift.note, lift.part ? 500 : 240) }),
        // A warm-up, cardio or a cool-down is counted in minutes.
        ...(lift.part != null && part(lift)),
      })),
    }
  })
}

const uuid = (value) => {
  requireValue(typeof value === 'string' && /^[a-f0-9-]{36}$/.test(value), 'Проверьте идентификатор.')
  return value
}

// Things to do on the same weekdays every week.
function habits(rows) {
  if (rows == null) return []
  requireValue(Array.isArray(rows) && rows.length <= 20, 'Можно повторять до 20 дел.')
  return rows.map((row) => {
    const days = row?.days
    requireValue(
      Array.isArray(days) &&
        days.length > 0 &&
        days.every((d) => Number.isInteger(d) && d >= 0 && d < 7),
      'Выберите дни недели.',
    )
    return {
      id: uuid(row.id),
      name: text(row.name, 120),
      days: [...new Set(days)].sort(),
      since: dateKey(row.since),
    }
  })
}

const oneOf = (value, list) => {
  requireValue(value == null || list.includes(value), 'Проверьте поле с выбором.')
  return value ?? null
}

// What the daily norm is counted from.
function about(v) {
  if (v == null) return null
  return {
    sex: oneOf(v.sex, ['m', 'f']),
    born: number(v.born, 2100, { optional: true, positive: true, integer: true }),
    height: number(v.height, 260, { optional: true, positive: true }),
    aim: oneOf(v.aim, ['lose', 'keep', 'gain']),
  }
}

// Which reminders a person wants and when. The phones that may show them are in the table `devices`.
const reminders = (rows) =>
  Object.fromEntries(
    KINDS.map((kind) => {
      const { on, at } = rows[kind] ?? {}
      requireValue(typeof on === 'boolean' && TIMES.includes(at), 'Проверь напоминания.')
      return [kind, { on, at }]
    }),
  )

// A lighter week or a pause for a place that hurts. It lies over the plan, the plan itself stays.
function ease(v) {
  const places = v.places ?? []
  requireValue(
    Array.isArray(places) && places.every((id) => Object.hasOwn(PLACES, id)),
    'Проверьте место, которое болит.',
  )
  return {
    since: dateKey(v.since),
    until: dateKey(v.until),
    ...(v.light === true && { light: true }),
    ...(places.length && { places: [...new Set(places)] }),
  }
}

// What a person said about the health: `has` may be empty, that is an answer too. `skip` is «I do not want to
// answer» and holds nothing else. Which cards it closes: src/health.js.
function health(v) {
  const wrong = 'Проверь ответ о здоровье.'
  const date = dateKey(v.date)
  if (v.skip === true) return { skip: true, date }
  requireValue(Array.isArray(v.has) && v.has.every((key) => Object.hasOwn(HEALTH, key)), wrong)
  return { has: Object.keys(HEALTH).filter((key) => v.has.includes(key)), date }
}

// Ramadan has a last day, so that nobody has to remember to switch it off.
function fasting(v) {
  const [since, until] = [dateKey(v.since), dateKey(v.until)]
  requireValue(
    since <= until && Date.parse(until) - Date.parse(since) <= LONGEST_FAST * DAY,
    'Последний день Оразы должен быть не дальше 40 дней.',
  )
  return { since, until, ...(v.off === true && { off: true }) }
}

// The tasks of the week that were taken, and the ones that are over. Only ids, dates and the exercise:
// the words of a card never come from the page.
const CARD = /^[a-z0-9]+(-[a-z0-9]+){1,7}$/
const HOW = ['worked', 'not', 'no']
function cards({ on = [], past = [] }) {
  const wrong = 'Проверьте задачу недели.'
  requireValue(Array.isArray(on) && on.length <= 2 && Array.isArray(past) && past.length <= 60, wrong)
  const id = (row) => {
    requireValue(typeof row?.id === 'string' && row.id.length <= 60 && CARD.test(row.id), wrong)
    return row.id
  }
  return {
    on: on.map((row) => {
      const { ticks = [] } = row
      requireValue(Array.isArray(ticks) && ticks.length <= 40, wrong)
      return {
        id: id(row),
        since: dateKey(row.since),
        ...(row.name == null ? {} : { name: text(row.name, 120) }),
        // The number before the task, for example the steps of a day.
        ...(row.from == null ? {} : { from: number(row.from, 200000) }),
        ...(ticks.length && { ticks: [...new Set(ticks.map(dateKey))] }),
      }
    }),
    past: past.map((row) => {
      requireValue(HOW.includes(row?.how), wrong)
      return { id: id(row), date: dateKey(row.date), how: row.how }
    }),
  }
}

export function goals(v) {
  return {
    ...macros(v, true),
    sleep: number(v.sleep, 24, { optional: true, positive: true }),
    weight: number(v.weight, 1000, { optional: true, positive: true }),
    // The day of the goal. Only when given: goals without a date keep their shape.
    ...(v.until == null ? {} : { until: dateKey(v.until) }),
    // Trainings a week.
    perWeek: number(v.perWeek, 7, { optional: true, positive: true, integer: true }),
    // Money for food a week, in tenge.
    budget: number(v.budget, 10_000_000, { optional: true, positive: true }),
    foods: foods(v.foods),
    packs: packs(v.packs),
    water: number(v.water, 20000, { optional: true, positive: true, integer: true }),
    steps: number(v.steps, 200000, { optional: true, positive: true, integer: true }),
    week: week(v.week),
    // Days before this one were not planned yet, so they never count as missed.
    weekSince: v.weekSince == null ? null : dateKey(v.weekSince),
    habits: habits(v.habits),
    about: about(v.about),
    goal: text(v.goal, 500, false),
    ...(v.reminders == null ? {} : { reminders: reminders(v.reminders) }),
    ...(v.ease == null ? {} : { ease: ease(v.ease) }),
    ...(v.cards == null ? {} : { cards: cards(v.cards) }),
    ...(v.health == null ? {} : { health: health(v.health) }),
    ...(v.fasting == null ? {} : { fasting: fasting(v.fasting) }),
  }
}

function strengthSets(rows) {
  requireValue(
    Array.isArray(rows) && rows.length >= 1 && rows.length <= 20,
    'Укажите от 1 до 20 подходов.',
  )
  const setsData = rows.map((row) => {
    requireValue(typeof row?.done === 'boolean', 'Проверьте статус подхода.')
    const { feel, aim } = row
    requireValue((feel == null && aim == null) || setMark(row), 'Проверьте отметку подхода.')
    return {
      kg: !row.done && row.kg === null ? null : number(row.kg, 5000),
      reps:
        !row.done && row.reps === null
          ? null
          : number(row.reps, 10000, { positive: true, integer: true }),
      done: row.done,
      // How hard it was, if the person said it. Records without a mark keep their exact text.
      ...(feel && { feel, ...(aim != null && { aim }) }),
    }
  })
  const completed = setsData.filter((row) => row.done)
  const [first] = completed
  const same = first && completed.every((row) => row.kg === first.kg && row.reps === first.reps)
  return {
    setsData,
    sets: completed.length,
    reps: same ? first.reps : null,
    kg: same ? first.kg : null,
  }
}

const MEASURES = ['waist', 'chest', 'hips', 'arm', 'leg', 'neck']

// Weight in kg and tape measures in cm. Only what was given is stored.
function body(v) {
  const data = {}
  for (const key of ['kg', ...MEASURES]) {
    const value = number(v[key], key === 'kg' ? 1000 : 400, { optional: true, positive: true })
    if (value !== null) data[key] = value
  }
  requireValue(Object.keys(data).length, 'Укажите вес или хотя бы один замер.')
  return data
}

export function waterData(v) {
  return { date: dateKey(v.date), ml: number(v.ml, 20000, { integer: true }) }
}

const FEELINGS = {
  // The marks of the sets may have answered already, SKIP takes that answer back.
  after: [...Object.keys(AFTER), SKIP],
  // A skipped question is an answer too: another phone must not ask again.
  morning: [...Object.keys(MORNING), SKIP],
  pain: Object.keys(PLACES),
  painLevel: LEVELS,
}
// Only the answers of this request. `null` takes one back.
export function feelingData(v) {
  const data = {}
  for (const [key, list] of Object.entries(FEELINGS)) {
    if (v[key] === undefined) continue
    requireValue(v[key] === null || list.includes(v[key]), 'Проверьте ответ о самочувствии.')
    data[key] = v[key]
  }
  requireValue(Object.keys(data).length, 'Выберите ответ.')
  return { date: dateKey(v.date), data }
}

export function entryData(v) {
  switch (v.type) {
    case 'tasks':
      requireValue(v.done === undefined || typeof v.done === 'boolean', 'Проверьте статус задачи.')
      return {
        name: text(v.name, 240),
        done: v.done ?? false,
        // The weekly habit this mark belongs to.
        ...(v.habit == null ? {} : { habit: uuid(v.habit) }),
      }
    case 'meals':
      return {
        name: text(v.name, 120),
        meal: text(v.meal, 40, false),
        grams: number(v.grams, 10000, { optional: true, positive: true }),
        ...macros(v, false),
        // Only when given: an older meal without it must stay equal to its stored copy.
        ...(v.price == null ? {} : { price: number(v.price, 10_000_000) }),
        ...(v.parts == null ? {} : { parts: mealParts(v.parts) }),
      }
    case 'workouts':
      return {
        name: text(v.name, 120),
        minutes: number(v.minutes, 1440, { optional: true, positive: true }),
        ...(v.setsData === undefined
          ? {
              sets: number(v.sets, 10000, { optional: true, positive: true, integer: true }),
              reps: number(v.reps, 10000, { optional: true, positive: true, integer: true }),
              kg: number(v.kg, 5000, { optional: true }),
            }
          : strengthSets(v.setsData)),
        note: text(v.note, 500, false),
        // Whether `reps` are seconds. Older records do not say it and stay equal to their stored copy.
        ...(typeof v.sec === 'boolean' ? { sec: v.sec } : {}),
      }
    case 'sleep':
      return { hours: number(v.hours, 24, { positive: true }) }
    case 'weight':
      return body(v)
    default:
      throw new UserError('Неизвестный тип записи.')
  }
}

// Do not buffer arbitrary upload sizes before checking length. /ai handles its own body.
export async function readBody(request, limit = 16384) {
  const tooLong = 'Запрос слишком большой.'
  requireValue(Number(request.headers.get('content-length')) <= limit, tooLong, 413)
  const reader = request.body?.getReader()
  if (!reader && request.method === 'DELETE') return {}
  requireValue(reader, 'Ожидается JSON.')
  const decoder = new TextDecoder()
  let bytes = 0
  let content = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > limit) {
      await reader.cancel()
      throw new UserError(tooLong, 413)
    }
    content += decoder.decode(value, { stream: true })
  }
  content += decoder.decode()
  if (!content && request.method === 'DELETE') return {}
  try {
    const obj = JSON.parse(content)
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj
  } catch {
    // The raw body can contain credentials. Never echo malformed JSON.
  }
  throw new UserError('Ожидается объект JSON.')
}
