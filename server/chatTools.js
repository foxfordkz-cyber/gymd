// What Claude may look at and what it may offer. Every tool counts with the functions of the site and returns
// short lines of text, so every number of an answer has its source here. A tool reads only the diary of the
// person who asks: the owner comes from the session and is no input. The tools that begin with `offer` change
// nothing. They return a card, and only the tap of the person writes.
import { catalog, findExercise, plannedInSeconds } from '../src/catalog.js'
import { coach, coachWeek, wayToSummer } from '../src/coach.js'
import { AFTER, MORNING, PLACES } from '../src/wellbeing.js'
import { LONGEST, days, lasting, monday, shift, total } from '../src/day.js'
import { foodCalled, mealFrom, numbersOf, ownFood, titleOf } from '../src/foodSaid.js'
import { changeGoals } from '../src/goalChanges.js'
import { inWords } from '../src/deadline.js'
import { FEEL, outOf, passed, setMark } from '../src/feel.js'
import { standing } from '../src/standing.js'
import { wish } from '../src/goalTalk.js'
import { trainingDays } from '../src/gym.js'
import { completedSets, lastWorkout, sameExercise, strengthProgress } from '../src/lifting.js'
import { compared, mayEat, reasonOf, restOfWeek, verdictOf, weekOf } from '../src/mayEat.js'
import { suggest } from '../src/nextMeal.js'
import { young } from '../src/norms.js'
import { mealNow, usualMeals } from '../src/nutrition.js'
import { PARTS, makePart, partNamed, withMinutes } from '../src/parts.js'
import { proteinPrice, receipt } from '../src/products.js'
import { nutrients, sources } from '../src/micro.js'
import { lacks, muscles } from '../src/questions.js'
import { agenda, amount, dayNames, planChange, plannedOn, weekPatch, weekday } from '../src/schedule.js'
import { longest, paceLine } from '../src/guideSteps.js'
import { weightWay } from '../src/weightWay.js'
import { broughtOn, courseLine, isBrought } from './courseWeek.js'
import { numbersIn } from './numbers.js'
import { dateKey, DAY, UserError, entryData, goals as checked, requireValue } from './shared.js'

const MEALS = ['Завтрак', 'Обед', 'Ужин', 'Перекус']
const n = (value) => String(Math.round(value * 10) / 10).replace('.', ',')
const whole = (value) => String(Math.round(value))
const small = (text) => text.toLowerCase()
// Names are written by people and by shops. They are data: one line, no quotes to break out of.
const clean = (name) =>
  String(name)
    .replace(/[«»<>\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
const quote = (name) => `«${clean(name).slice(0, 80)}»`
// The number in a name that Claude has made up is no number of the diary: Known does not count what stands in «».
const named = (name) => (numbersIn(name).length || clean(name) !== name ? quote(name) : name)
const foodName = (row) => (row.own ? quote(titleOf(row)) : named(titleOf(row)))
const KNOWN_LIFTS = new Set([...catalog.map((item) => item.name), ...Object.values(PARTS)])
const liftName = (name) => (KNOWN_LIFTS.has(name) ? name : quote(name))
// The words of the plan for an amount, in Russian and in English: «4 × 8, 60 кг», «3 подхода до отказа»,
// «3 sets of 10 per leg». Anything else is quoted.
const AMOUNT =
  /^(?:[\d .,:×xх*@/()\u00a0–—-]|(?:(?:подход|сет|повтор|раз|сек|мин|кажд|ног|рук|сторон|отказ|упор|макс|касан|прыж|шаг)\p{L}*|по|на|в|с|до|кг|км|м|sets?|reps?|sec|min|s|m|kg|max|amrap|to|of|failure|each|per|leg|arm|side)(?!\p{L}))+$/iu
const liftAmount = (lift) =>
  amount(!lift.volume || AMOUNT.test(lift.volume) ? lift : { ...lift, volume: quote(lift.volume) })
const macros = (sum) => `${whole(sum.kcal)} ккал, ${n(sum.protein)} г белка`
const WAITS = 'Карточка на экране, она ждёт касания. Пока ничего не изменено.'
// One answer has one card.
export const NOT_SHOWN =
  'Эта карточка не показана: на экране другая. Скажи, что это можно записать следующим сообщением.'
export const INSTEAD = 'Прежняя карточка убрана, на экране только эта.'

// --- the inputs ---

const str = { type: 'string' }
const number = { type: 'number' }
const list = (items) => ({ type: 'array', items })
const object = (properties, required = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})
const food = object(
  {
    name: { ...str, description: 'Название по-русски в именительном падеже, один продукт или блюдо' },
    grams: { ...number, description: 'Вес, если человек его назвал или он виден на фото' },
    count: { ...number, description: 'Сколько штук, стаканов или обычных порций, если вес не назван' },
    guess: {
      ...object({ kcal: number, protein: number, fat: number, carbs: number }, [
        'kcal',
        'protein',
        'fat',
        'carbs',
      ]),
      description: 'Твоя оценка на 100 г. Нужна для блюд, которых может не быть в таблице',
    },
  },
  ['name'],
)
const lift = object(
  {
    name: { ...str, description: 'Упражнение по-русски, «Разминка», «Кардио» или «Заминка»' },
    sets: number,
    reps: { ...number, description: 'Повторы или секунды' },
    seconds: { type: 'boolean', description: 'reps в секундах' },
    minutes: { ...number, description: 'Для разминки, кардио и заминки' },
  },
  ['name'],
)
const tool = (name, description, properties = {}, required) => ({
  name,
  description,
  input_schema: object(properties, required),
  eager_input_streaming: true,
})

export const TOOLS = [
  tool(
    'day',
    'Один день: приёмы пищи с составом и временем, норма, сколько осталось, вода, шаги, сон, тренировка.',
    {
      date: { ...str, description: 'ГГГГ-ММ-ДД, без даты сегодня' },
    },
  ),
  tool(
    'may_eat',
    'Можно ли съесть это ещё. Считает день после еды. eaten: что человек уже съел по его словам, wanted: о чём он спрашивает. Карточка с тарелкой и ответом появляется на экране сама. Записанное сегодня в eaten не повторяй.',
    { eaten: list(food), wanted: list(food) },
    ['wanted'],
  ),
  tool(
    'compare',
    'Калории, белок, жиры и углеводы одного или двух продуктов в обычной порции. Два блюда встают на экране рядом.',
    { foods: list(food) },
    ['foods'],
  ),
  tool(
    'idea',
    'Что съесть сейчас: готовые тарелки в граммах под остаток дня. Еду, которая ещё не записана, не учитывает. Карточка с тарелкой появляется сама.',
    {
      meal: { ...str, enum: MEALS },
    },
  ),
  tool('week', 'Семь дней еды: калории по дням, среднее, норма, сколько осталось до воскресенья.'),
  tool(
    'need',
    'Сколько витамина, минерала или клетчатки нужно взрослым в день и в каких продуктах его много. Только таблица для здоровых людей, не доза и не лечение.',
    { nutrient: { ...str, enum: nutrients.map(({ name }) => name) } },
    ['nutrient'],
  ),
  tool('usual', 'Что человек обычно ест и какие продукты покупает.'),
  tool('money', 'Траты на еду с понедельника, бюджет, цена белка в своих продуктах.'),
  tool(
    'plan',
    'План недели, тренировка сегодня и следующая, что сделано. С exercise: подходы этого упражнения по дням.',
    {
      exercise: { ...str, description: 'Название упражнения по-русски' },
    },
  ),
  tool(
    'weight',
    'Вес, темп, цель, к какой дате она выйдет (вопросы «успею ли», «план до мая»), замеры, здоровая граница.',
  ),
  tool(
    'habits',
    'Сон, вода или шаги за семь дней и цель.',
    { kind: { ...str, enum: ['sleep', 'water', 'steps'] } },
    ['kind'],
  ),
  tool(
    'coach',
    'Вывод тренера о неделе и один шаг, самочувствие за семь дней и что болит, слабые мышцы, каких витаминов и минералов не хватает в еде.',
  ),
  tool(
    'offer_food',
    'Предлагает записать еду. Только если человек просит записать.',
    {
      foods: list(food),
      meal: { ...str, enum: MEALS },
      date: { ...str, description: 'ГГГГ-ММ-ДД, до семи дней назад, без даты сегодня' },
    },
    ['foods'],
  ),
  tool(
    'offer_note',
    'Предлагает записать за сегодня воду в мл (сколько добавить), вес в кг, сон прошлой ночи в часах или шаги (сколько всего за день). За другой день не записывает.',
    { kind: { ...str, enum: ['water', 'weight', 'sleep', 'steps'] }, value: number },
    ['kind', 'value'],
  ),
  tool(
    'offer_move',
    'Предлагает перенести тренировку плана на другой день недели. Понедельник 0, воскресенье 6.',
    { from: number, to: number },
    ['from', 'to'],
  ),
  tool(
    'offer_week',
    'Предлагает новый состав дней плана. Каждый день целиком, пустой lifts и rest=true для отдыха. whole=true: это вся неделя, остальные дни станут отдыхом. Без whole остальные дни не меняются. Перечисли все упражнения дня, вес и заметки прежних сохранятся сами.',
    {
      days: list(
        object(
          {
            weekday: { ...number, description: 'Понедельник 0, воскресенье 6' },
            name: str,
            rest: { type: 'boolean' },
            order: {
              type: 'boolean',
              description: 'true, только если человек просит другой порядок упражнений',
            },
            lifts: list(lift),
          },
          ['weekday'],
        ),
      ),
      whole: { type: 'boolean' },
    },
    ['days'],
  ),
  tool('offer_goal', 'Предлагает новую цель. Передавай только то, что меняется.', {
    weight: { ...number, description: 'кг' },
    until: {
      ...str,
      description:
        'К какому дню вес, ГГГГ-ММ-ДД. Без года ближайший такой день. Пустая строка убирает дату',
    },
    pace: { ...number, description: 'процент веса в неделю' },
    kcal: number,
    protein: number,
    water: { ...number, description: 'мл в день' },
    steps: number,
    sleep: { ...number, description: 'часов' },
    perWeek: { ...number, description: 'тренировок в неделю' },
    budget: { ...number, description: 'тенге на еду в неделю' },
  }),
]
export const isOffer = (name) => name.startsWith('offer_')

// --- the diary ---

// Reads what one tool needs. `goals` are those that the site shows: without a norm that is not safe.
export function reader(db, owner, { goals, today }) {
  const known = new Map()
  return {
    goals,
    today,
    async items(back, types) {
      const key = back + types.join()
      if (!known.has(key)) known.set(key, this.read(shift(today, -back), types))
      return known.get(key)
    },
    async read(from, types) {
      const marks = types.map(() => '?').join()
      const [entries, water, steps, feelings] = await db.batch([
        db
          .prepare(
            `SELECT id,date,type,data,created FROM entries WHERE owner=? AND date BETWEEN ? AND ?
            AND type IN (${marks}) ORDER BY date,created,id`,
          )
          .bind(owner, from, today, ...types),
        db
          .prepare(
            'SELECT date,ml FROM water WHERE owner=? AND date BETWEEN ? AND ? AND ml>0 ORDER BY date',
          )
          .bind(owner, from, today),
        db
          .prepare('SELECT date,count FROM steps WHERE owner=? AND date BETWEEN ? AND ? ORDER BY date')
          .bind(owner, from, today),
        db
          .prepare('SELECT date,data FROM feelings WHERE owner=? AND date BETWEEN ? AND ? ORDER BY date')
          .bind(owner, from, today),
      ])
      return [
        ...entries.results.map(({ data, ...row }) => ({ ...JSON.parse(data), ...row })),
        ...(types.includes('water') ? water.results : []).map((row) => ({ type: 'water', ...row })),
        ...(types.includes('steps') ? steps.results : []).map((row) => ({ type: 'steps', ...row })),
        ...(types.includes('feeling') ? feelings.results : []).map(({ date, data }) => ({
          ...JSON.parse(data),
          type: 'feeling',
          date,
        })),
      ]
    },
  }
}

const FOOD = ['meals', 'weight']
const ALL = ['meals', 'workouts', 'weight', 'sleep', 'water', 'steps']

// --- foods ---

const within = (value, least, most) => Number.isFinite(value) && value >= least && value <= most

function rowsOf(foods, mine, most = 12) {
  requireValue(Array.isArray(foods) && foods.length <= most, 'Слишком много продуктов сразу.')
  const unknown = []
  const rows = foods.flatMap(({ name, grams, count, guess } = {}) => {
    requireValue(typeof name === 'string' && name.trim() && name.length <= 120, 'Назови продукт.')
    let row = foodCalled(name, mine)
    if (!row && guess) {
      const { kcal, protein, fat, carbs } = guess
      const fits =
        within(kcal, 0, 900) &&
        [protein, fat, carbs].every((part) => within(part, 0, 100)) &&
        protein + fat + carbs <= 100.5
      const safe = clean(name)
      if (fits && safe)
        row = {
          id: null,
          grams: 100,
          food: { name: safe, kcal, protein, fat, carbs },
          guess: true,
        }
    }
    if (!row) {
      unknown.push(quote(name))
      return []
    }
    const given = within(grams, 1, 5000) ? grams : within(count, 0.1, 30) ? row.grams * count : row.grams
    return [{ ...row, grams: Math.round(given * 10) / 10, ...(!grams && { usual: true }) }]
  })
  return { rows, unknown }
}
const rowLine = (row) => {
  const from = row.guess ? ', твоя оценка' : row.own ? ', из своих продуктов' : ''
  const weight = row.usual ? ', вес обычной порции' : ''
  const { kcal, protein, fat, carbs } = numbersOf(row)
  return `${foodName(row)}, ${n(row.grams)} г, ${whole(kcal)} ккал, ${n(protein)} г белка, ${n(fat)} г жиров, ${n(carbs)} г углеводов${weight}${from}`
}
const notFound = (unknown) =>
  unknown.length
    ? [`нет в таблице: ${unknown.join(', ')}. Повтори вызов с guess или спроси, что это.`]
    : []

const mineOf = async (diary) => ownFood(diary.goals, await diary.items(60, ['meals']), diary.today)

async function dayTool({ date }, diary) {
  const on = date ?? diary.today
  requireValue(/^\d{4}-\d\d-\d\d$/.test(on) && on <= diary.today, 'Этот день ещё не наступил.')
  const back = Math.round((Date.parse(diary.today) - Date.parse(on)) / DAY)
  requireValue(back <= 365, 'Видно только последний год.')
  const { goals, today } = diary
  const items = (await diary.items(back, ALL)).filter((e) => e.date === on)
  const meals = items.filter((e) => e.type === 'meals')
  const sum = Object.fromEntries(
    ['kcal', 'protein', 'fat', 'carbs'].map((key) => [key, total(meals, key)]),
  )
  const one = (type) => items.find((e) => e.type === type)
  const at = (created) => new Date(created + 5 * 3600000).toISOString().slice(11, 16)
  const planned = plannedOn(goals, on)
  const done = [...new Set(items.filter((e) => e.type === 'workouts').map((e) => e.name))]
  return {
    card: { kind: 'day', date: on },
    lines: [
      `дата: ${on}, ${small(dayNames[weekday(on)])}`,
      goals.kcal
        ? `норма: ${whole(goals.kcal)} ккал, ${whole(goals.protein ?? 0)} г белка`
        : 'нормы калорий нет',
      meals.length
        ? `съедено: ${macros(sum)}, ${n(sum.fat)} г жиров, ${n(sum.carbs)} г углеводов`
        : 'еда не записана, это не значит, что человек не ел',
      goals.kcal && on === today
        ? goals.kcal >= sum.kcal
          ? `осталось: ${whole(goals.kcal - sum.kcal)} ккал, ${whole(Math.max(0, (goals.protein ?? 0) - sum.protein))} г белка`
          : `выше нормы на ${whole(sum.kcal - goals.kcal)} ккал`
        : null,
      ...meals.map(
        (meal) =>
          `${meal.meal ? (MEALS.includes(meal.meal) ? meal.meal : quote(meal.meal)) : 'Еда'}${new Date(meal.created + 5 * 3600000).toISOString().startsWith(on) ? ' в ' + at(meal.created) : ''}: ${quote(meal.name)}, ${meal.grams ? n(meal.grams) + ' г, ' : ''}${macros(meal)}` +
          (meal.parts?.length > 1
            ? ` (${meal.parts.map((part) => `${titleOf(part)} ${n(part.grams)} г`).join(', ')})`
            : ''),
      ),
      one('water') && `вода: ${one('water').ml} мл${goals.water ? ` из ${goals.water} мл` : ''}`,
      one('steps') && `шаги: ${one('steps').count}${goals.steps ? ` из ${goals.steps}` : ''} шагов`,
      one('sleep') && `сон: ${n(one('sleep').hours)} ч`,
      planned && `по плану: ${quote(planned.name)}`,
      done.length > 0 && `тренировка записана: ${done.map(quote).join(', ')}`,
    ],
  }
}

async function eatTool({ eaten = [], wanted }, diary) {
  const mine = await mineOf(diary)
  const [ate, more] = [rowsOf(eaten, mine), rowsOf(wanted, mine)]
  const unknown = [...ate.unknown, ...more.unknown]
  if (!more.rows.length || ate.unknown.length) return { lines: notFound(unknown) }
  const is = mayEat({
    goals: diary.goals,
    items: await diary.items(62, FOOD),
    today: diary.today,
    eaten: ate.rows,
    wanted: more.rows,
  })
  const free = ['young', 'thin'].includes(is.state)
  return {
    card: { kind: 'eat', eaten: ate.rows, wanted: more.rows },
    lines: [
      ...is.eaten.map((row) => `уже съедено${row.written ? ' и записано' : ''}: ${rowLine(row)}`),
      ...is.wanted.map((row) => `спрашивает о: ${rowLine(row)}`),
      ...notFound(unknown),
      free
        ? null
        : is.goal
          ? `день после этого: ${is.after} ккал из ${whole(is.goal)} ккал, ${is.fed} г белка из ${whole(is.need ?? 0)} г`
          : 'нормы калорий нет',
      is.left != null && `останется: ${is.left} ккал`,
      is.over != null && `больше нормы на ${is.over} ккал`,
      is.less && `входит: ${is.less.map((row) => `${foodName(row)} ${n(row.grams)} г`).join(', ')}`,
      is.week.known > 0 && !free && `за неделю в среднем: ${is.week.with(is.after)} ккал`,
      `На экране уже стоит ответ: «${verdictOf(is)}» и «${reasonOf(is)}». Не повторяй их. Добавь одну фразу о том, что ещё спросили, или ничего.`,
    ],
  }
}

async function compareTool({ foods }, diary) {
  const { rows, unknown } = rowsOf(foods, await mineOf(diary), 4)
  const pair = compared(rows)
  return {
    card: rows.length ? { kind: 'pair', rows: rows.slice(0, 2) } : null,
    lines: [
      ...rows.map((row, i) => `${rowLine(row)}, ${n(pair[i].dense)} г белка на 100 ккал`),
      ...notFound(unknown),
    ],
  }
}

// The table of the site, the same for everybody of an age: nothing about the person and no dose.
const AGES = [19, 31, 51, 71]
function needTool({ nutrient }) {
  const one = nutrients.find(({ name }) => name === nutrient)
  requireValue(one, 'Такого вещества в таблице нет.')
  const amounts = ([, ...adult]) => {
    const from = adult.flatMap((amount, i) => (amount === adult[i - 1] ? [] : [i]))
    if (from.length === 1) return `${n(adult[0])} ${one.unit}`
    return from
      .map((i, k) => {
        const next = AGES[from[k + 1]]
        return `${next ? `${AGES[i]}–${next - 1} лет` : `с ${AGES[i]} года`} ${n(adult[i])} ${one.unit}`
      })
      .join(', ')
  }
  return {
    lines: [
      one.f && `${one.name}, женщинам в день: ${amounts(one.f)}`,
      one.m && `${one.name}, мужчинам в день: ${amounts(one.m)}`,
      one.most && `${one.name}, верхняя граница в день: ${amounts(one.most)}`,
      one.f &&
        `много в обычной порции: ${sources(one, { most: one.most?.[1] })
          .map(({ name, grams, amount }) => `${named(name)} ${n(grams)} г: ${n(amount)} ${one.unit}`)
          .join(', ')}`,
      'это для здоровых взрослых. Добавки, анализы и беременность: к врачу.',
    ],
  }
}

async function ideaTool({ meal }, diary) {
  const { goals, today, hour } = diary
  const items = await diary.items(62, FOOD)
  const meals = items.filter((e) => e.type === 'meals' && e.date === today)
  if (young(goals.about, Number(today.slice(0, 4))))
    return { lines: ['До 18 лет норму не считаем, тарелку человек выбирает сам.'] }
  if (!goals.kcal) return { lines: ['нормы калорий нет, поэтому тарелку не подобрать'] }
  const found = suggest({
    ...{ meals, goals },
    history: items,
    meal: MEALS.includes(meal) ? meal : mealNow(hour),
    year: Number(today.slice(0, 4)),
    many: 3,
  })
  if (!found?.ideas.length)
    return {
      card: { kind: 'day', date: today },
      lines: ['норма дня почти набрана, если голодно, подойдёт что-то лёгкое'],
    }
  return {
    card: { kind: 'idea', meal: MEALS.includes(meal) ? meal : null },
    lines: [
      `для: ${found.kind}, осталось: ${whole(found.left.kcal)} ккал, ${whole(found.left.protein)} г белка`,
      ...found.ideas.map(
        (idea) =>
          `${idea.parts.map((part) => `${foodName(part)} ${n(part.grams)} г`).join(' + ')}: ${macros(idea)}`,
      ),
      'На экране стоит первая тарелка с кнопкой «Беру», остальные по кнопке «Другое».',
    ],
  }
}

async function weekTool(_, diary) {
  const { goals, today } = diary
  const items = await diary.items(14, FOOD)
  const week = weekOf(items, today, goals.kcal)
  return {
    card: { kind: 'week' },
    lines: [
      goals.kcal ? `норма: ${whole(goals.kcal)} ккал в день` : 'нормы калорий нет',
      ...week.days.map(
        ({ date, kcal }) =>
          `${date}: ${kcal == null ? 'нет записей' : kcal + ' ккал'}${date === today ? ', день ещё идёт' : ''}`,
      ),
      week.mean != null && `в среднем ${week.mean} ккал за ${week.known} из 6 прошлых дней`,
      // Never a sum that somebody could divide: a heavy week is not paid back.
      goals.kcal &&
        `до воскресенья можно около ${whole(restOfWeek(goals, items, today))} ккал в день, навёрстывать не нужно`,
    ],
  }
}

async function usualTool(_, diary) {
  const items = await diary.items(60, ['meals'])
  const often = usualMeals(items, diary.today, mealNow(diary.hour), 8)
  return {
    lines: [
      often.length ? 'обычно ест: ' : 'повторяющихся блюд пока нет',
      ...often.map(
        ({ meal, count }) =>
          `${quote(meal.name)}, ${meal.grams ? n(meal.grams) + ' г, ' : ''}${macros(meal)}, записано ${count} раз`,
      ),
      ...(diary.goals.foods ?? []).map(
        (f) =>
          `покупает: ${quote(f.name)}, на 100 г ${n(f.protein)} г белка, ${n(f.fat)} г жиров, ${n(f.carbs)} г углеводов`,
      ),
      ...(diary.goals.packs ?? [])
        .slice(0, 15)
        .map(
          (p) => `с упаковки: ${quote(p.name)}, на 100 г ${whole(p.kcal)} ккал, ${n(p.protein)} г белка`,
        ),
    ],
  }
}

async function moneyTool(_, diary) {
  const { goals, today } = diary
  const items = await diary.items(14, ['meals'])
  const paid = receipt(items, { dates: days(monday(today), 7), today, budget: goals.budget ?? 0 })
  const foods = (goals.foods ?? [])
    .map((f) => ({ ...f, per: proteinPrice(f) }))
    .sort((a, b) => (a.per ?? Infinity) - (b.per ?? Infinity))
  return {
    card: { kind: 'money' },
    lines: [
      `потрачено с понедельника: ${whole(paid.sum)} тг`,
      goals.budget
        ? `бюджет: ${whole(goals.budget)} тг в неделю, осталось: ${whole(paid.left)} тг`
        : 'бюджета нет',
      paid.perDay && `на каждый из ${paid.ahead} дней: ${paid.perDay} тг`,
      ...paid.lines.map((line) => `${quote(line.name)}: ${whole(line.price)} тг, ${line.count} раз`),
      ...foods.map((f) =>
        f.per == null
          ? `${quote(f.name)}: цена не записана`
          : `${quote(f.name)}: упаковка ${whole(f.price)} тг за ${whole(f.grams)} г, 100 г белка стоят ${whole(f.per)} тг`,
      ),
      foods.length === 0 && 'своих продуктов с ценой нет, цен не называй',
    ],
  }
}

const liftLine = (lift) =>
  [`${liftName(lift.name)} ${liftAmount(lift)}`.trim(), lift.stages && paceLine(longest(lift.stages))]
    .filter(Boolean)
    .join(', ')
const dayLine = (day) =>
  `${quote(day.name)}${day.lifts.length ? ': ' + day.lifts.map(liftLine).join(', ') : ''}`

async function planTool({ exercise }, diary) {
  const { goals, today } = diary
  if (exercise) {
    const items = await diary.items(120, ['workouts'])
    const known = findExercise(exercise)
    const name = known?.name ?? exercise
    const { sessions, seconds, loaded } = strengthProgress(items, name)
    const rows = items.filter((e) => e.type === 'workouts' && sameExercise(e.name, name))
    const set = ({ kg, reps }) =>
      loaded ? `${n(kg)} кг × ${seconds ? lasting(reps) : reps}` : seconds ? lasting(reps) : reps
    // «8 (тяжело)», «5 из 8 (не вышло)»
    const marked = (one) => {
      const mark = setMark(one)
      const did = mark === 'failed' ? (one.kg > 0 ? `${n(one.kg)} кг × ` : '') + outOf(one) : set(one)
      return mark ? `${did} (${small(FEEL[mark])})` : did
    }
    const best = sessions.reduce((a, b) => (a && a.value >= b.value ? a : b), null)
    return {
      card: rows.length ? { kind: 'training', name } : null,
      lines: rows.length
        ? [
            `${known ? name : quote(name)}, выполненные подходы по дням:`,
            ...rows
              .slice(-8)
              .map(
                (row) =>
                  `${row.date}: ${(row.setsData?.some(setMark) ? row.setsData.filter(passed).map(marked) : completedSets(row).map(set)).join(', ') || 'подходы не отмечены'}`,
              ),
            best && `лучший подход: ${set(best.best)}, ${best.date}`,
            sessions.length > 1 && `впервые в этом окне: ${set(sessions[0].best)}, ${sessions[0].date}`,
          ]
        : [`${quote(name)} за четыре месяца не записано`],
    }
  }
  const items = await diary.items(45, ['workouts'])
  const now = agenda(goals, items, today, today)
  const last = lastWorkout(items, shift(today, 1))
  const trained = trainingDays(items)
  const week = days(monday(today), 7)
  if (!goals.week?.some(Boolean))
    return {
      card: { kind: 'training' },
      lines: [
        'плана на неделю нет',
        last && `последняя тренировка: ${last.date}, ${last.names.map(liftName).join(', ')}`,
      ],
    }
  const ahead = now.next
  const brought = goals.week.flatMap((day, i) => {
    const lifts = day ? broughtOn(goals, i) : []
    return lifts.length ? [`${small(dayNames[i])}: ${lifts.map(liftLine).join(', ')}`] : []
  })
  return {
    card: { kind: 'training' },
    lines: [
      courseLine(goals, today),
      now.day
        ? `сегодня: ${dayLine(now.day)}${trained.has(today) ? ', уже сделана' : ''}`
        : 'сегодня: отдых',
      ahead &&
        `следующая тренировка: ${ahead.date === shift(today, 1) ? 'завтра' : small(dayNames[weekday(ahead.date)])}, ${quote(ahead.day.name)}`,
      now.missed &&
        `на этой неделе не сделана: ${small(dayNames[weekday(now.missed.date)])}, ${quote(now.missed.day.name)}`,
      `план на неделю, тренировок ${goals.week.filter((day, i) => day && (day.lifts.length || broughtOn(goals, i).length)).length}:`,
      ...goals.week.flatMap((day, i) => (day ? [`${small(dayNames[i])}: ${dayLine(day)}`] : [])),
      brought.length > 0 && 'из плана по неделям на этой неделе, эти числа меняются сами:',
      ...brought,
      `на этой неделе сделано: ${week.filter((date) => trained.has(date)).length}`,
      last && `последняя тренировка: ${last.date}, ${last.names.map(liftName).join(', ')}`,
    ],
  }
}

// The date of the goal and where the person stands on the way to it.
const STANDS = {
  none: 'пока рано судить, взвешиваний мало',
  on: 'идёт по плану',
  near: 'рядом с планом, неделя ничего не решает',
  behind: 'три недели медленнее плана',
  ahead: 'три недели быстрее плана',
  floor: 'при наименьшей норме выйдет позже даты, это нормально',
  there: 'цель достигнута',
  today: 'сегодня день цели',
  over: 'дата прошла',
  out: 'вес отошёл от цели',
}
function dateLines(items, goals, today, a) {
  const at = goals.until && standing(items, goals, today, a)
  if (!at) return [goals.weight && 'даты у цели нет']
  return [
    `дата цели: ${goals.until}`,
    `место на пути: ${STANDS[at.state]}`,
    at.offer && `можно предложить дату ${at.offer.until}`,
  ]
}

async function weightTool(_, diary) {
  const { goals, today } = diary
  const items = await diary.items(120, ['weight', 'meals', 'workouts'])
  if (young(goals.about, Number(today.slice(0, 4))))
    return { lines: ['До 18 лет цели и прогноз веса сайт не считает.'] }
  const now = weightWay(items, goals, today)
  if (!now) return { lines: ['вес не записан'] }
  const { last, is, rows, start: month, apart, planned, real, least } = now
  const way = wayToSummer(items, goals, today)
  const signed = (value) => (value > 0 ? '+' : value < 0 ? '−' : '') + n(Math.abs(value))
  // Tens of grams, like the page of the goal.
  const pace = (kg) => signed(Math.round(kg * 100) * 10)
  const tape = items.filter((e) => e.type === 'weight' && e.waist)
  return {
    card: { kind: 'weight' },
    lines: [
      `последний вес: ${n(last.kg)} кг, ${last.date}`,
      goals.weight
        ? `цель: ${n(goals.weight)} кг, до неё ${n(Math.abs(goals.weight - last.kg))} кг`
        : 'цели веса нет',
      ...dateLines(items, goals, today, is),
      apart > 6 &&
        `за ${apart} ${apart % 10 === 1 && apart % 100 !== 11 ? 'день' : [2, 3, 4].includes(apart % 10) && !(apart % 100 > 11 && apart % 100 < 15) ? 'дня' : 'дней'}: ${signed(last.kg - month.kg)} кг`,
      is.rate != null
        ? `темп: ${pace(is.rate)} г в неделю, по плану ${pace(is.n.rate ?? 0)} г в неделю`
        : 'темп: пока рано судить, взвешиваний мало',
      is.unstable && 'вес сейчас скачет, это вода и еда, а не жир',
      is.rapid && 'вес уходит слишком быстро, это не хвалить, предложить есть больше',
      planned && `по плану цель около ${planned}`,
      real && `по нынешнему темпу около ${real}`,
      is.eta && `при нынешней норме около ${is.eta}`,
      goals.weight && !planned && !real && 'дату назвать пока нельзя',
      way?.low != null && `прогноз на ${way.summer}: от ${n(way.low)} до ${n(way.high)} кг`,
      goals.kcal && `норма: ${whole(goals.kcal)} ккал`,
      least && `нижняя граница здорового веса: ${n(least)} кг`,
      tape.length > 1 &&
        `талия: ${n(tape[0].waist)} см, ${tape[0].date} → ${n(tape.at(-1).waist)} см, ${tape.at(-1).date}`,
      ...rows.slice(-7).map((e) => `${e.date}: ${n(e.kg)} кг`),
    ],
  }
}

const HABIT = {
  sleep: ['сон', 'hours', 'ч', 'sleep'],
  water: ['вода', 'ml', 'мл', 'water'],
  steps: ['шаги', 'count', 'шагов', 'steps'],
}
async function habitsTool({ kind }, diary) {
  requireValue(Object.hasOwn(HABIT, kind), 'Есть сон, вода и шаги.')
  const [title, key, unit, goal] = HABIT[kind]
  const { goals, today } = diary
  const rows = (await diary.items(7, [kind])).filter((e) => e[key] > 0)
  const past = rows.filter((e) => e.date < today || kind === 'sleep').slice(-7)
  const now = rows.find((e) => e.date === today)
  const mean = past.length ? total(past, key) / past.length : null
  const shown = (value) => (kind === 'sleep' ? n(value) : whole(value))
  return {
    card: { kind },
    lines: [
      title,
      now ? `сегодня: ${shown(now[key])} ${unit}` : 'сегодня не записано',
      mean != null && `в среднем за ${past.length} дней: ${shown(mean)} ${unit}`,
      goals[goal] ? `цель: ${shown(goals[goal])} ${unit}` : 'цели нет',
      goals[goal] &&
        now &&
        goals[goal] > now[key] &&
        kind !== 'sleep' &&
        `до цели: ${shown(goals[goal] - now[key])} ${unit}`,
      ...past.map((e) => `${e.date}: ${shown(e[key])} ${unit}`),
    ],
  }
}

async function coachTool(_, diary) {
  const { goals, today, hour } = diary
  const items = await diary.items(75, [...ALL, 'feeling'])
  const start = coachWeek(today, hour)
  // The sentences of the coach put the names into «» themselves.
  const tidy = (row) => (row?.name ? { ...row, name: clean(row.name) || '?' } : row)
  const plain = {
    ...goals,
    week: goals.week?.map((day) => day && { ...tidy(day), lifts: day.lifts.map(tidy) }),
    // The coach finds the exercises of the plan by weeks by their names.
    course: goals.course && {
      ...goals.course,
      kinds: goals.course.kinds.map((kind) => ({
        ...kind,
        lines: kind.lines.map((line) => ({ ...line, lift: tidy(line.lift) })),
      })),
    },
    foods: goals.foods?.map(tidy),
    habits: goals.habits?.map(tidy),
  }
  const said = coach(items.map(tidy), plain, start, today)
  const done = days(start, 7).filter((date) => trainingDays(items).has(date)).length
  const weak = muscles(items, goals, today, hour)
  const minor = young(goals.about, Number(today.slice(0, 4)))
  const few = minor ? null : lacks(items, goals, today)
  return {
    card: { kind: 'coach' },
    lines: [
      `неделя с ${start}`,
      `вывод: ${said.verdict}`,
      ...said.signs.map((sign) => (sign.text ? `признак: ${sign.text}` : null)),
      said.step?.text && `шаг: ${said.step.text}`,
      ...items
        .filter((e) => e.type === 'feeling' && e.date > shift(today, -7))
        .map(({ date, after, morning, pain }) => {
          const felt = [
            MORNING[morning] && `утром ${small(MORNING[morning])}`,
            AFTER[after] && `после тренировки ${small(AFTER[after])}`,
            PLACES[pain] && `болит ${small(PLACES[pain].name)}`,
          ].filter(Boolean)
          return felt.length ? `самочувствие ${date}: ${felt.join(', ')}` : null
        }),
      `тренировок: ${done} из ${goals.perWeek ?? 3}`,
      weak.rows?.length > 0 &&
        `меньше всего подходов: ${weak.rows.map((row) => `${small(row.name)} ${n(row.count)} из ${row.need}${row.short ? '' : ' (этого хватает)'}`).join(', ')}`,
      few?.low?.length > 0 &&
        `не хватает: ${few.low.map(({ n: x }) => small(x.name[0]) + x.name.slice(1)).join(', ')}`,
      few?.foods?.length > 0 &&
        `с ними помогут: ${few.foods
          .slice(0, 3)
          .map((f) => `${f.name} ${n(f.grams)} г`)
          .join(', ')}`,
      few?.where?.length > 0 &&
        `много там: ${few.where
          .flatMap(({ foods }) => foods.map((f) => f.name))
          .slice(0, 4)
          .join(', ')}`,
      few?.missing && 'для витаминов мало записей еды',
    ],
  }
}

// --- the offers ---

async function offerFood({ foods, meal, date }, diary) {
  const { rows, unknown } = rowsOf(foods, await mineOf(diary))
  if (!rows.length || unknown.length) return { lines: notFound(unknown) }
  const on = date ?? diary.today
  requireValue(
    /^\d{4}-\d\d-\d\d$/.test(on) && on <= diary.today && on >= shift(diary.today, -7),
    'Записать можно за последние семь дней.',
  )
  const kind = MEALS.includes(meal) ? meal : mealNow(diary.hour)
  const made = mealFrom(rows)
  // The same check as at saving, so a card never fails at the tap.
  entryData({ type: 'meals', date: on, meal: kind, ...made })
  return {
    card: { kind: 'write', rows, meal: kind, date: on },
    lines: [`${kind}, ${on}:`, ...rows.map(rowLine), `вместе: ${macros(made)}`, WAITS],
  }
}

const NOTE = {
  water: [1, 5000, 'мл', 'вода'],
  weight: [30, 300, 'кг', 'вес'],
  sleep: [0.5, 24, 'ч', 'сон'],
  steps: [1, 100000, 'шагов', 'шаги'],
}
async function offerNote({ kind, value }) {
  requireValue(Object.hasOwn(NOTE, kind), 'Есть вода, вес, сон и шаги.')
  const [least, most, unit, title] = NOTE[kind]
  requireValue(within(value, least, most), `Проверь число: ${title} от ${least} до ${most} ${unit}.`)
  const exact = ['water', 'steps'].includes(kind) ? Math.round(value) : Math.round(value * 100) / 100
  return {
    card: { kind: 'note', note: kind, value: exact },
    lines: [`${title}: ${String(exact).replace('.', ',')} ${unit}`, WAITS],
  }
}

const isDay = (d) => Number.isInteger(d) && d >= 0 && d <= 6
// The week as the server would save it, or an error in words. Every day that will be another one is named, also a
// training that disappears.
function weekCard(diary, week) {
  const { goals, today } = diary
  requireValue(week.some(Boolean), 'В плане не останется ни одной тренировки.')
  const { changed, was } = planChange(goals.week, week)
  if (!changed.length) return { lines: ['так уже стоит в плане, менять нечего'] }
  const gone = changed.filter((i) => was[i] && !week[i])
  const lost = changed.flatMap((i) => {
    const left = week[i]?.lifts.map((lift) => small(lift.name))
    const names = left
      ? (goals.week?.[i]?.lifts ?? []).filter((lift) => !left.includes(small(lift.name)))
      : []
    return names.length
      ? [`${small(dayNames[i])}: ${names.map((lift) => liftName(lift.name)).join(', ')}`]
      : []
  })
  const patch = weekPatch(goals, week, today)
  checked({ ...goals, ...patch })
  return {
    card: { kind: 'plan', week, changed, was },
    lines: [
      ...changed.map((i) => `${small(dayNames[i])}: ${week[i] ? dayLine(week[i]) : 'отдых'}`),
      gone.length > 0 &&
        `исчезнут тренировки, скажи об этом: ${gone.map((i) => `${small(dayNames[i])}, ${quote(was[i])}`).join('; ')}`,
      lost.length > 0 && `исчезнут упражнения, скажи об этом: ${lost.join('; ')}`,
      WAITS,
    ],
  }
}

async function offerMove({ from, to }, diary) {
  const week = [...(diary.goals.week ?? [])]
  requireValue(isDay(from) && isDay(to) && from !== to, 'Назови два разных дня недели.')
  requireValue(week[from], `${dayNames[from]} свободен, переносить нечего.`)
  // The two days change places, so nothing gets lost.
  ;[week[from], week[to]] = [week[to] ?? null, week[from]]
  return weekCard(diary, week)
}

// What Claude does not name stays: the weight, the note and the words for the amount belong to the person.
function liftOf({ name, sets, reps, seconds, minutes }, old) {
  requireValue(typeof name === 'string' && name.trim() && name.length <= 120, 'Назови упражнение.')
  const said = name.trim()
  if (old?.part)
    return within(minutes, 1, 300) && minutes !== old.minutes
      ? withMinutes(old, Math.round(minutes))
      : old
  const kind = Object.keys(PARTS).find((key) => small(PARTS[key]) === small(said))
  const part = partNamed(said)
  if (kind || part)
    return makePart(kind ?? part.part, said, {
      minutes: within(minutes, 1, 300) ? Math.round(minutes) : (part?.minutes ?? 10),
    })
  const timed = old?.sec || seconds === true || plannedInSeconds({ name: said })
  const amount = {
    sets: Math.min(20, Math.max(1, Math.round(sets) || (old?.sets ?? 3))),
    reps: Math.min(
      timed ? LONGEST : 1000,
      Math.max(1, Math.round(reps) || (old?.reps ?? (timed ? 30 : 10))),
    ),
  }
  // The plan has names of its own: «Отжимания с колен» must not come back as push-ups.
  if (!old)
    return { name: findExercise(said)?.name ?? said, ...amount, ...(seconds === true && { sec: true }) }
  const { volume, ...rest } = old
  const same = amount.sets === old.sets && amount.reps === old.reps
  return { ...rest, ...amount, ...(same && volume && { volume }) }
}
// The exercises of a day that stay keep the order they had, also when Claude lists them in another one.
function inOrder(lifts, before) {
  const nameOf = (lift) => small(lift.name)
  const now = new Map(lifts.map((lift) => [nameOf(lift), lift]))
  if (now.size < lifts.length) return lifts
  const kept = before.filter((lift) => now.has(nameOf(lift))).map((lift) => now.get(nameOf(lift)))
  const stays = new Set(kept)
  return lifts.map((lift) => (stays.has(lift) ? kept.shift() : lift))
}

async function offerWeek({ days: list, whole: all }, diary) {
  requireValue(Array.isArray(list) && list.length > 0 && list.length <= 7, 'Назови дни недели.')
  requireValue(
    list.every((day) => isDay(day?.weekday)),
    'Понедельник 0, воскресенье 6.',
  )
  const old = diary.goals.week ?? Array(7).fill(null)
  const week = all === true ? Array(7).fill(null) : [...old]
  const everywhere = old.flatMap((day) => day?.lifts ?? [])
  for (const { weekday: at, name, rest, order, lifts = [] } of list) {
    requireValue(Array.isArray(lifts) && lifts.length <= 20, 'В тренировке до 20 упражнений.')
    const before = old[at]?.lifts ?? []
    const own = ({ name: said }) =>
      [...before, ...everywhere].find((lift) => small(lift.name) === small(String(said ?? '').trim()))
    // What the plan by weeks brings by itself is not written into the day once more.
    const made = lifts
      .map((lift) => liftOf(lift, own(lift)))
      .filter((lift) => before.some((l) => l.name === lift.name) || !isBrought(diary.goals, at, lift))
    week[at] =
      rest === true
        ? null
        : {
            ...old[at],
            name: (name?.trim() || (old[at]?.name ?? 'Тренировка')).slice(0, 40),
            lifts: order === true ? made : inOrder(made, before),
          }
  }
  return weekCard(diary, week)
}

const GOAL = {
  pace: ['темп', '% в неделю', 0.1, 0.7],
  kcal: ['калории', 'ккал', 500, 8000],
  protein: ['белок', 'г', 20, 400],
  water: ['вода', 'мл', 250, 8000],
  steps: ['шаги', 'шагов', 500, 60000],
  sleep: ['сон', 'ч', 4, 14],
  perWeek: ['тренировок в неделю', '', 1, 7],
  budget: ['бюджет', 'тг в неделю', 100, 10000000],
}
const REFUSED = {
  young: 'до 18 лет цель веса не ставится',
  kg: 'вес ещё не записан',
  about: 'для цели нужны рост, возраст и пол',
  light: 'Цель ниже ИМТ 18,5.',
  number: 'такое число не подходит',
  near: 'до этого дня меньше недели',
  far: 'дата дальше трёх лет',
}
// A weight and its date go together: the pace and the food follow from them, as on the page of the goal.
async function offerAim(input, diary) {
  const { weight, until } = input
  const { goals, today } = diary
  if (until) dateKey(until)
  const goal = weight ?? goals.weight
  requireValue(goal > 0, 'Сначала назови вес.')
  const items = await diary.items(62, ['weight', 'meals', 'workouts'])
  const day = until === '' ? null : (until ?? (goals.until > today ? goals.until : null))
  const is = wish(goals, items, today, { weight: goal, until: day })
  if (is.why)
    return {
      lines: [
        `нельзя поставить: ${REFUSED[is.why]}`,
        is.healthy && `нижняя граница здорового веса: ${n(is.healthy)} кг`,
      ],
    }
  const { patch, way } = is
  const said = way && inWords(is.kg, way.aim, way.ok ? way.pace : patch?.pace)
  const refused = way &&
    !way.ok && [
      `к ${day} нельзя: ${way.low ? `норма стала бы ниже ${whole(is.least)} ккал` : 'слишком быстро'}`,
      way.weight && `к ${day} возможно ${n(way.weight)} кг`,
      way.date && `${n(goal)} кг возможно к ${way.date}, эта цель на карточке`,
    ]
  if (!patch || !Object.keys(patch).length) return { lines: [...(refused || []), 'предложить нечего'] }
  try {
    changeGoals(goals, checked({ ...goals, ...patch }), patch, items, today)
  } catch (error) {
    return { lines: [`нельзя поставить: ${error.message}`] }
  }
  return {
    card: { kind: 'goal', patch },
    lines: [
      ...(refused || []),
      `цель: ${n(goal)} кг${is.until ? ` к ${is.until}` : ', без даты'}, сейчас ${n(is.kg)} кг`,
      said && `темп: около ${said.grams} г в неделю, ${said.mood}`,
      patch.kcal && `норма станет ${whole(patch.kcal)} ккал`,
      Object.keys(GOAL).some((key) => input[key] != null) && 'другие цели на этой карточке не меняются',
      WAITS,
    ],
  }
}

async function offerGoal(input, diary) {
  // Said in the talk: pregnant, breastfeeding or under 18.
  if (diary.noGoal && ['weight', 'until', 'pace', 'kcal'].some((key) => input[key] != null))
    return {
      lines: [
        'нельзя поставить: до 18 лет, при беременности и кормлении о весе и норме говорят с врачом',
      ],
    }
  if (input.weight != null || input.until != null) return offerAim(input, diary)
  const { goals, today } = diary
  const keys = Object.keys(GOAL).filter((key) => input[key] != null)
  requireValue(keys.length, 'Назови, что изменить.')
  const patch = Object.fromEntries(keys.map((key) => [key, input[key]]))
  for (const key of keys) {
    const [title, unit, least, most] = GOAL[key]
    if (!within(patch[key], least, most))
      return { lines: [`нельзя поставить: ${title} от ${n(least)} до ${n(most)} ${unit}`] }
    if (['water', 'steps', 'perWeek'].includes(key)) patch[key] = Math.round(patch[key])
  }
  const items = await diary.items(62, ['weight', 'meals', 'workouts'])
  try {
    // The rules of the site decide, the same as at saving.
    changeGoals(goals, checked({ ...goals, ...patch }), patch, items, today)
  } catch (error) {
    return {
      lines: [
        `нельзя поставить: ${error.message}`,
        goals.kcal && keys.includes('kcal') && `сейчас норма: ${whole(goals.kcal)} ккал`,
      ],
    }
  }
  return {
    card: { kind: 'goal', patch },
    lines: [
      ...keys.map((key) => {
        const [title, unit] = GOAL[key]
        const plain = (value) => String(value).replace('.', ',') + (unit ? ' ' + unit : '')
        return `${title}: ${plain(patch[key])}${goals[key] ? `, сейчас ${plain(goals[key])}` : ''}`
      }),
      WAITS,
    ],
  }
}

const RUN = {
  day: dayTool,
  may_eat: eatTool,
  compare: compareTool,
  idea: ideaTool,
  week: weekTool,
  need: needTool,
  usual: usualTool,
  money: moneyTool,
  plan: planTool,
  weight: weightTool,
  habits: habitsTool,
  coach: coachTool,
  offer_food: offerFood,
  offer_note: offerNote,
  offer_move: offerMove,
  offer_week: offerWeek,
  offer_goal: offerGoal,
}

// { text, card, failed }. A wrong input comes back as words, so Claude can put it right.
export async function run(name, input, diary) {
  try {
    requireValue(Object.hasOwn(RUN, name), 'Такого инструмента нет.')
    requireValue(
      input && typeof input === 'object' && !Array.isArray(input),
      'Проверь вход инструмента.',
    )
    const { lines, card = null } = await RUN[name](input, diary)
    return { text: lines.filter(Boolean).join('\n') || 'записей нет', card }
  } catch (error) {
    if (!(error instanceof UserError))
      return { text: 'не получилось посчитать', card: null, failed: true }
    return { text: error.message, card: null, failed: true }
  }
}

export const exerciseNames = catalog.map((item) => item.name)
