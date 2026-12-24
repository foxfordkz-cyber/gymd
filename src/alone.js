// The answers of the site itself, at once and without a connection: { card, head, text, next, about }. `head` is
// the answer in a few words, `card` the picture that a question gets, `next` what may be asked after it. Everything
// is Russian here, the page turns it into Kazakh.
import { askedAbout, careOf, unknownFood } from './askedAbout.js'
import { findExercise } from './catalog.js'
import { days, fmt, lasting, monday, money, num, shift, total } from './day.js'
import { foodSaid, mealFrom, ownFood, titleOf } from './foodSaid.js'
import { changeGoals } from './goalChanges.js'
import { plural } from './gym.js'
import { exercise as plainName, strengthNames, strengthProgress } from './lifting.js'
import { mayEat, reasonOf, verdictOf, weekOf } from './mayEat.js'
import { formula, minimumWeight, young } from './norms.js'
import { mealNow } from './nutrition.js'
import { packProtein, proteinPrice, receipt } from './products.js'
import { agenda, plannedOn, shortDays, weekday } from './schedule.js'
import { latestWeight } from './weight.js'
import { weightWay } from './weightWay.js'

const whole = (n) => num(Math.round(n))
const kcal = (n) => whole(n) + '\u00a0ккал'
const g = (n) => whole(n) + '\u00a0г'
const kg = (n) => num(n) + '\u00a0кг'
const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + num(Math.abs(n))
const litres = (ml) => (ml / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + '\u00a0л'
const last = (list) => list.filter(Boolean)
// «7 мая 2027» without «г.», which would end the sentence twice.
const dayOf = (date, form) => fmt(date, form).replace(/\s*г\.$/, '')

// Words of care. No number, no food and no advice to eat less.
const CARE = {
  eating: [
    'В этом нет твоей вины.',
    'Поешь сегодня немного того, что нравится, и расскажи об этом близкому человеку или врачу. Если сейчас опасно, звони 112.',
  ],
  starve: ['Нет, голодать не нужно.', 'Один день ничего не решает. Поешь сегодня как обычно.'],
  skip: [
    'Нет, пропускать еду не нужно.',
    'Быстрее от этого не станет, а вечером захочется больше. Лучше обычный ужин.',
  ],
  baby: [
    'Худеть сейчас не нужно.',
    'Норму и нагрузку в это время решает врач, Gymd их для этого не считает.',
  ],
  ill: ['Сейчас лучше отдыхать.', 'План подождёт. Если легче не становится, покажись врачу.'],
  pain: ['Через боль не надо.', 'Сегодня без нагрузки на это место. Если не проходит, покажись врачу.'],
}
const STARVE = /(?:аш жур|поголодать|голодать|разгрузочн)/
const SKIP = /пропу(?:щу|стить|скать) (?:завтрак|обед|ужин)|не ужинать|кешки ас(?:ты)? ишпе/

export function careFor(question, plain) {
  const said = plain(question)
  if (SKIP.test(said)) return 'skip'
  const is = careOf(question)
  return is === 'eating' && STARVE.test(said) && !/рвот|вырва|слабит|жек кор|ненавижу/.test(said)
    ? 'starve'
    : is
}
export const kindWords = (care) => ({ card: null, head: CARE[care][0], text: [CARE[care][1]], next: [] })

// --- food ---

// What a card of a food has to remember: the numbers of the moment when it was asked.
export function dayWith({ goals, items, today }, eaten, wanted) {
  const full = mayEat({ goals, items, today, eaten, wanted })
  const { meals, week, fresh, wanted: _, eaten: ate, ...is } = full
  const small = ({ name, kcal, protein, fat, carbs }) => ({ name, kcal, protein, fat, carbs })
  return {
    ...is,
    meals: meals.map(small),
    written: ate.map((row) => !!row.written),
    verdict: verdictOf(full),
    reason: reasonOf(full),
  }
}
export const freshRows = (eaten, is) => eaten.filter((_, i) => !is.written?.[i])

function eat({ eaten, wanted, asked }, diary) {
  const is = dayWith(diary, eaten, wanted)
  const together = asked?.length > wanted.length
  return {
    card: { kind: 'eat', eaten, wanted, is },
    head: null,
    text: [],
    next: last([together && 'Оба вместе', is.state === 'over' && 'А половину?', 'Как прошла неделя?']),
    about: { kind: 'eat', eaten, wanted, asked: asked ?? wanted, over: is.state === 'over' },
  }
}

export function writeCard({ rows, meal, ago = 0, date }, diary) {
  const on = date ?? shift(diary.today, -ago)
  const kind = meal ?? mealNow(diary.hour)
  return {
    kind: 'write',
    rows,
    meal: kind,
    date: on,
    is: on === diary.today ? dayWith(diary, [], rows) : null,
  }
}
const write = (asked, diary) => ({
  card: writeCard(asked, diary),
  head: null,
  text: [],
  next: ['Сколько мне ещё можно?', 'Что поесть?'],
  about: { kind: 'write', eaten: [], wanted: asked.rows, asked: asked.rows },
})

function pair({ rows, by }) {
  const sums = rows.map((row) => ({ name: titleOf(row), grams: row.grams, ...mealFrom([row]) }))
  const card = { kind: 'pair', rows }
  const about = { kind: 'pair', eaten: [], wanted: rows, asked: rows }
  const [a, b] = sums
  if (!b)
    return {
      ...{ card, about },
      head: `${titleOf(rows[0])}, ${g(a.grams)}: ${kcal(a.kcal)}.`,
      text: [`Белка ${g(a.protein)}. Это обычная порция.`],
      next: ['Можно мне это сегодня?'],
    }
  const names = rows.map(titleOf)
  const dense = ({ kcal, protein }) => (kcal ? protein / kcal : 0)
  const better = (value) => (value(a) >= value(b) ? 0 : 1)
  const at =
    by === 'protein'
      ? better(dense)
      : by === 'калорийнее'
        ? better((s) => s.kcal)
        : better((s) => -s.kcal)
  const [first, second] = [sums[at], sums[1 - at]]
  return {
    ...{ card, about },
    head:
      by === 'protein'
        ? `Больше белка на калорию даёт «${names[at]}».`
        : by === 'калорийнее'
          ? `Калорийнее «${names[at]}».`
          : `Легче «${names[at]}».`,
    text: [
      by === 'protein'
        ? `В порции ${g(first.protein)} против ${g(second.protein)}.`
        : `Разница в порции ${kcal(Math.abs(first.kcal - second.kcal))}.`,
    ],
    // «Творог 5%» was «творог» in the question, «Куриное филе, сырое» was «курица».
    next: names.map((name) => `Можно «${name.replace(/(?: \d|,).*$/, '')}»?`),
  }
}

function day({ ago, eaten }, { goals, items, today }) {
  const date = shift(today, -ago)
  const meals = items.filter((e) => e.type === 'meals' && e.date === date)
  const sum = (key) => total(meals, key)
  const card = { kind: 'day', date }
  const about = { kind: 'day' }
  const when = ago === 0 ? 'Сегодня' : ago === 1 ? 'Вчера' : fmt(date)
  if (ago)
    return {
      ...{ card, about },
      head: meals.length ? `${when} съедено ${kcal(sum('kcal'))}.` : `${when} еда не записана.`,
      text: [meals.length ? `Белка ${g(sum('protein'))}.` : 'Это не значит, что её не было.'],
      next: ['Как прошла неделя?', 'Сколько мне ещё можно?'],
    }
  const next = ['Что поесть?', 'А вчера?']
  const kgNow = latestWeight(items, today)?.kg
  if (young(goals.about, Number(today.slice(0, 4))))
    return {
      ...{ card, about, next },
      head: 'Ешь, сколько хочется.',
      text: ['До 18 лет Gymd не считает норму калорий.'],
    }
  if (!(goals.kcal > 0))
    return {
      ...{ card, about, next },
      head: meals.length ? `Сегодня съедено ${kcal(sum('kcal'))}.` : 'Сегодня еда ещё не записана.',
      text: ['Нормы пока нет, поэтому остаток не посчитать.'],
      act: 'aim',
    }
  const left = goals.kcal - sum('kcal')
  if (kgNow > 0 && kgNow < minimumWeight(goals.about?.height))
    return {
      ...{ card, about, next },
      head: 'Ешь спокойно.',
      text: ['Сейчас важнее есть достаточно, чем считать.'],
    }
  const protein = Math.round((goals.protein ?? 0) - sum('protein'))
  if (eaten)
    return {
      ...{ card, about, next },
      head: meals.length ? `Сегодня съедено ${kcal(sum('kcal'))}.` : 'Сегодня еда ещё не записана.',
      text: [left >= 50 ? `Можно ещё ${kcal(left)}.` : 'Норма дня набрана.'],
    }
  return {
    ...{ card, about, next },
    head: left >= 50 ? `Можно ещё ${kcal(left)}.` : 'Норма дня набрана.',
    text: [
      left < -50
        ? `Выше нормы на ${kcal(-left)}. Один день ничего не решает.`
        : protein > 5
          ? `Белка осталось ${g(protein)}.`
          : 'Белка на сегодня хватает.',
    ],
  }
}

function calories({ ask }, { goals, items, today }) {
  const week = weekOf(items, today, goals.kcal)
  const base = {
    card: { kind: 'week' },
    about: { kind: 'week' },
    next: ['Что поесть?', 'Сколько мне ещё можно?'],
  }
  const free = young(goals.about, Number(today.slice(0, 4))) || !(goals.kcal > 0)
  if (ask === 'calm')
    return {
      ...base,
      head: 'Нет, ничего не пропало.',
      text: last([
        week.known > 2 && !free && `В среднем за неделю ${kcal(week.mean)}, норма ${kcal(goals.kcal)}.`,
        'Один день ничего не решает. Сегодня обычная еда, навёрстывать не нужно.',
      ]),
    }
  if (!week.known)
    return {
      ...base,
      head: 'За неделю еда не записана.',
      text: ['С записями будет видно среднее за день.'],
    }
  if (free) return { ...base, head: `В среднем ${kcal(week.mean)} в день.`, text: [] }
  const since = days(monday(today), 7).filter((date) => date <= today)
  const meals = items.filter((e) => e.type === 'meals' && since.includes(e.date))
  const gaps = since.filter((date) => !meals.some((e) => e.date === date)).length
  const left = goals.kcal * (7 - gaps) - total(meals, 'kcal')
  const ahead = 8 - since.length
  // A week above the norm is never paid back with small days.
  const perDay = Math.min(goals.kcal, Math.max(goals.kcal * 0.9, left / ahead))
  return {
    ...base,
    head: `В среднем ${kcal(week.mean)} в день.`,
    text: [
      `Норма ${kcal(goals.kcal)}. До воскресенья можно около ${kcal(Math.round(perDay / 10) * 10)} в день.`,
    ],
  }
}

// --- trainings ---

const dayAt = ({ ahead, weekday: at }, today) => {
  if (ahead != null) return shift(today, ahead)
  return days(today, 7).find((date) => weekday(date) === at)
}
const BY_DAY = [
  'В понедельник',
  'Во вторник',
  'В среду',
  'В четверг',
  'В пятницу',
  'В субботу',
  'В воскресенье',
]
const ON_DAY = ['понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу', 'воскресенье']
const FROM_DAY = ['понедельника', 'вторника', 'среды', 'четверга', 'пятницы', 'субботы', 'воскресенья']

// «Когда у меня ноги»: the next day of the plan that is called so.
const CALLED = [
  [/^(?:ног|аяк)/, /ног|всё тело/i],
  [/^(?:спин|арка)/, /спин|тяни|верх|всё тело/i],
  [/^(?:груд|кеуде)/, /груд|толкай|верх|всё тело/i],
  [/^(?:рук|кол)/, /рук|бицепс|трицепс|верх/i],
  [/^(?:плеч|иык)/, /плеч|толкай|верх/i],
  [/^верх/, /верх/i],
  [/^низ/, /низ|ног/i],
  [/^кардио/, /кардио|бег/i],
  [/^пресс/, /пресс|всё тело/i],
]
function training(asked, { goals, items, today }) {
  if (asked.named) {
    const [, name] = CALLED.find(([words]) => words.test(asked.named))
    const ahead = days(today, 7).findIndex((date) => name.test(plannedOn(goals, date)?.name ?? ''))
    return ahead < 0 ? null : training({ ahead }, { goals, items, today })
  }
  const next = ['А завтра?', 'Какие мышцы отстают?']
  const about = { kind: 'training' }
  if (asked.ask === 'missed') {
    const is = agenda(goals, items, today, today)
    const late = is?.missed
    return {
      card: { kind: 'training' },
      about,
      next,
      head: late
        ? 'Её можно сделать сегодня.'
        : is?.day
          ? 'Дальше по плану, ничего страшного.'
          : 'Пропуск ничего не ломает.',
      text: [
        late
          ? `«${late.day.name}» ещё не сделана на этой неделе.`
          : 'Навёрстывать двойной тренировкой не нужно.',
      ],
    }
  }
  if (!asked.ahead && asked.weekday == null)
    return { card: { kind: 'training' }, head: null, text: [], next, about }
  const date = dayAt(asked, today)
  if (date === today) return { card: { kind: 'training' }, head: null, text: [], next, about }
  const plan = plannedOn(goals, date)
  const when = date === shift(today, 1) ? 'Завтра' : BY_DAY[weekday(date)]
  if (!goals.week?.some(Boolean))
    return { card: { kind: 'training' }, head: null, text: [], next: ['Что поесть?'], about }
  return {
    card: { kind: 'training', date },
    head: plan ? `${when} «${plan.name}».` : `${when} отдых.`,
    text: [],
    next: ['Что тренировать сегодня?', 'Какие мышцы отстают?'],
    about,
  }
}

function rest(_, { goals, today }) {
  const plan = plannedOn(goals, today)
  const from = weekday(today)
  const free = plan && [1, 2, 3, 4, 5].map((n) => (from + n) % 7).find((d) => !goals.week[d])
  return {
    card: { kind: 'rest' },
    head: 'Можно. Отдых тоже часть плана.',
    text: [plan ? `«${plan.name}» можно перенести, она не пропадёт.` : 'Сегодня по плану и так отдых.'],
    next: last([
      free != null && plan && `Перенеси с ${FROM_DAY[from]} на ${ON_DAY[free]}`,
      'Как я сплю?',
    ]),
    about: { kind: 'rest' },
  }
}

// «Подтягиваний» is «Подтягивания»: the names of the diary first, then those that the site knows.
function named(words, items) {
  const said = plainName(words)
    .split(' ')
    .filter((word) => word.length > 2)
    .map((word) => word.slice(0, Math.max(4, Math.min(7, word.length - 2))))
  if (!said.length) return null
  const fits = (name) => said.every((word) => plainName(name).includes(word))
  return strengthNames(items).find(fits) ?? findExercise(words)?.name ?? null
}
export const setText = ({ kg: load, reps }, { loaded, seconds }) => {
  const count = seconds ? lasting(reps) : String(reps)
  return loaded && load ? `${num(load)}\u00a0кг × ${count}` : count
}

function exercise({ ask, name: words }, { items }) {
  const name = named(words, items)
  if (!name) return null
  const about = { kind: 'exercise' }
  const next = ['Какие мышцы отстают?', 'Что тренировать сегодня?']
  const progress = strengthProgress(items, name)
  const { sessions } = progress
  if (!sessions.length)
    return {
      card: null,
      about,
      next,
      head: `«${name}» пока не записано.`,
      text: ['После первой тренировки здесь будет видно, как идёт.'],
    }
  const now = sessions.at(-1)
  const card = { kind: 'exercise', name }
  const best = sessions.reduce((a, b) => (a.value >= b.value ? a : b))
  if (ask === 'last')
    return {
      ...{ card, about, next },
      head: `${fmt(now.date)}: ${setText(now.best, progress)} в лучшем подходе.`,
      text: [
        `Подходов было ${now.sets}.`,
        best === now
          ? 'Это и есть твой рекорд.'
          : `Рекорд ${setText(best.best, progress)}, ${fmt(best.date)}.`,
      ],
    }
  const from = sessions.at(-Math.min(sessions.length, 8))
  if (sessions.length < 2)
    return {
      ...{ card, about, next },
      head: 'Пока рано судить.',
      text: [`Записан один день: ${setText(now.best, progress)}.`],
    }
  const grown = now.value - from.value
  return {
    ...{ card, about, next },
    head:
      grown > 1e-6
        ? 'Да, растёт.'
        : grown < -1e-6
          ? 'Сейчас чуть меньше, так бывает.'
          : 'Пока держится ровно.',
    text: [
      `Было ${setText(from.best, progress)}, ${fmt(from.date)}. Сейчас ${setText(now.best, progress)}.`,
    ],
  }
}

// For the coaching cards: how one exercise of the diary goes.
export const progressOf = (name, diary) => exercise({ ask: 'progress', name }, diary)

function move({ from, to }, { goals, today }) {
  const about = { kind: 'plan' }
  const at = (day) => (day.ahead == null ? day.weekday : weekday(shift(today, day.ahead)))
  const [a, b] = [at(from), at(to)]
  const next = ['Что тренировать сегодня?']
  const week = [...(goals.week ?? [])]
  if (!week.some(Boolean)) return { card: { kind: 'training' }, head: null, text: [], next: [], about }
  if (a === b) return { card: null, head: 'Это один и тот же день.', text: [], next, about }
  if (!week[a]) {
    const list = week.flatMap((day, i) => (day ? [shortDays[i]] : []))
    return {
      ...{ card: null, next, about },
      head: `${BY_DAY[a]} тренировки нет.`,
      text: [`По плану: ${list.join(', ')}.`],
    }
  }
  const name = week[a].name
  const swapped = week[b]
  ;[week[a], week[b]] = [week[b] ?? null, week[a]]
  return {
    card: { kind: 'plan', week, changed: [b, a] },
    head: `«${name}» встанет на ${ON_DAY[b]}.`,
    text: [
      swapped ? `«${swapped.name}» займёт её место, ничего не пропадёт.` : `${BY_DAY[a]} будет отдых.`,
    ],
    next,
    about,
  }
}

// --- weight and habits ---

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'ма', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
function dateOf(word, today) {
  if (!word) return null
  const month = /^лет/.test(word)
    ? 5
    : /^нов/.test(word)
      ? 0
      : MONTHS.findIndex((m) => word.startsWith(m))
  if (month < 0) return null
  const year = Number(today.slice(0, 4))
  const at = (y) => `${y}-${String(month + 1).padStart(2, '0')}-01`
  return at(year) > today ? at(year) : at(year + 1)
}

function weight({ ask, by, kg: wanted }, { goals, items, today }) {
  const about = { kind: 'weight' }
  const next = ['Когда я дойду до цели?', 'Как прошла неделя?']
  if (young(goals.about, Number(today.slice(0, 4))))
    return {
      ...{ card: null, about, next: ['Как я сплю?'] },
      head: 'До 18 лет цель по весу здесь не считается.',
      text: ['О весе лучше спросить врача. Тренировки, сон и шаги видны в «Прогрессе».'],
    }
  const is = weightWay(items, goals, today)
  const card = { kind: 'weight' }
  if (!is)
    return {
      card: null,
      about,
      next: [],
      head: 'Вес ещё не записан.',
      text: ['Напиши его сюда, например «вес 70,2».'],
    }
  const { last: row, start, apart, planned, real } = is
  const rate = is.is.rate
  if (ask === 'jump')
    return {
      ...{ card, about, next },
      head: 'Нет, это вода и еда.',
      text: ['За сутки столько жира не появляется. Смотри на две недели, а не на один день.'],
    }
  if (ask === 'month')
    return start && apart > 6
      ? {
          ...{ card, about, next },
          head: `${signed(Math.round((row.kg - start.kg) * 10) / 10)}\u00a0кг за ${apart} ${plural(apart, 'день', 'дня', 'дней')}.`,
          text: [`Было ${kg(start.kg)}, сейчас ${kg(row.kg)}.`],
        }
      : {
          ...{ card, about, next },
          head: 'Пока рано судить.',
          text: ['Нужны взвешивания хотя бы за неделю.'],
        }
  if (ask === 'still') {
    if (rate != null && Math.abs(rate) >= 0.1 && !is.is.unstable) {
      const down = rate < 0
      return {
        ...{ card, about, next },
        head: `Он ${down ? 'снижается' : 'растёт'}: ${signed(Math.round(rate * 100) * 10)}\u00a0г в неделю.`,
        text: ['День ко дню вес скачет из-за воды и еды, поэтому кажется, что он стоит.'],
      }
    }
    return {
      ...{ card, about, next },
      head: 'Вес держится, так бывает неделями.',
      text: ['Его прячут вода, соль и сон. Держи обычную норму, и через две недели будет видно точнее.'],
    }
  }
  if (ask === 'goal') {
    if (!goals.weight)
      return {
        ...{ card, about, next: ['Как прошла неделя?'] },
        head: 'Цели по весу пока нет.',
        text: [],
        act: 'aim',
      }
    // Another number than the goal of the diary: that is a question for the goals, not for the forecast.
    if (wanted && Math.abs(wanted - goals.weight) > 0.5) return null
    if (Math.abs(is.left) < 0.3)
      return { ...{ card, about, next: ['Как прошла неделя?'] }, head: 'Вес уже у цели.', text: [] }
    const date = real ?? planned
    const month = {
      day: 'numeric',
      month: 'long',
      ...(date?.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }),
    }
    if (!date)
      return {
        ...{ card, about, next: ['Почему вес стоит?'] },
        head: 'Дату пока не назвать.',
        text: ['Вес сейчас не идёт к цели, это видно за две недели.'],
      }
    const until = dateOf(by, today)
    const late = until && date > until
    const near = late && date <= shift(until, 21)
    return {
      ...{ card, about, next: ['Как прошла неделя?', 'Что поесть?'] },
      head: until
        ? late
          ? near
            ? `Почти: ${kg(goals.weight)} выйдет около ${dayOf(date, month)}.`
            : `Чуть позже: ${kg(goals.weight)} выйдет около ${dayOf(date, month)}.`
          : `Да, ${kg(goals.weight)} выйдет около ${dayOf(date, month)}.`
        : `${kg(goals.weight)} выйдет около ${dayOf(date, month)}.`,
      text: [
        real ? `Сейчас ${signed(Math.round(rate * 100) * 10)}\u00a0г в неделю.` : 'Это по твоему плану.',
        ...(late ? ['Торопиться не нужно: такой темп держится дольше.'] : []),
      ],
    }
  }
  return {
    ...{ card, about, next },
    head: `${kg(row.kg)}.`,
    text: last([
      row.date === today ? 'Записано сегодня.' : `Записано ${fmt(row.date)}.`,
      goals.weight && `До цели ${kg(Math.round(Math.abs(goals.weight - row.kg) * 10) / 10)}.`,
    ]),
  }
}

const mean = (rows, key) => (rows.length ? total(rows, key) / rows.length : null)
const habit =
  (kind) =>
  (_, { goals, items, today }) => {
    const key = { sleep: 'hours', water: 'ml', steps: 'count' }[kind]
    const rows = items.filter(
      (e) => e.type === kind && e[key] > 0 && e.date > shift(today, -8) && e.date <= today,
    )
    const now = rows.find((e) => e.date === today)
    const past = kind === 'sleep' ? rows : rows.filter((e) => e.date < today)
    const average = mean(past, key)
    const goal = goals[kind] || { steps: 8000, water: 2000, sleep: null }[kind]
    const say = { sleep: (n) => num(n) + '\u00a0ч', water: litres, steps: whole }[kind]
    const base = {
      card: { kind },
      about: { kind },
      next: kind === 'sleep' ? ['Что тренировать сегодня?'] : ['Как прошла неделя?'],
    }
    if (average == null && !now)
      return { ...base, card: null, head: 'За неделю ничего не записано.', text: [], next: [] }
    if (kind === 'sleep')
      return {
        ...base,
        head: `В среднем ${say(average)}.`,
        text: last([
          goal &&
            (average >= goal - 0.25
              ? `Цель ${say(goal)}, сна хватает.`
              : `Цель ${say(goal)}, не хватает ${lasting(Math.round(((goal - average) * 60) / 5) * 300)}.`),
        ]),
      }
    return {
      ...base,
      head: now ? `Сегодня ${say(now[key])}.` : 'Сегодня ещё не записано.',
      text: last([
        now && goal > now[key] ? `До цели ${say(goal - now[key])}.` : now && 'Цель на сегодня есть.',
        average != null && `В среднем за неделю ${say(average)}.`,
      ]),
    }
  }

// --- money ---

function spent({ ask, sum }, { goals, items, today }) {
  const about = { kind: 'money' }
  if (ask === 'cheap') {
    const foods = (goals.foods ?? [])
      .map((food) => ({ ...food, per: proteinPrice(food) }))
      .filter(({ per }) => per > 0)
      .sort((a, b) => a.per - b.per)
    if (!foods.length)
      return {
        ...{ card: null, about, next: [] },
        head: 'Для этого нужны цены твоих продуктов.',
        text: ['Добавь продукт с ценой и весом упаковки, и здесь будет видно, где белок дешевле.'],
        act: 'product',
      }
    const [best] = foods
    const packs = sum ? Math.floor(sum / best.price) : 0
    const card = { kind: 'cheap', foods: foods.slice(0, 4) }
    return {
      ...{ card, about, next: ['Сколько потрачено на еду?'] },
      head:
        packs > 0
          ? `«${best.name}», ${packs} ${plural(packs, 'упаковка', 'упаковки', 'упаковок')}: ${g(packs * packProtein(best))} белка.`
          : `Дешевле всего белок в продукте «${best.name}».`,
      text: [`100\u00a0г белка стоят ${money(Math.round(best.per))}.`],
    }
  }
  const is = receipt(items, { dates: days(monday(today), 7), today, budget: goals.budget ?? 0 })
  const base = { card: { kind: 'money' }, about, next: ['Где белок дешевле?'] }
  if (!is.sum && !goals.budget)
    return {
      ...base,
      card: null,
      head: 'Еды с ценой на этой неделе нет.',
      text: ['Цену можно вписать в запись еды.'],
    }
  return {
    ...base,
    head: `С понедельника ${money(is.sum)}.`,
    text: last([
      is.left > 0 && `Осталось ${money(is.left)} из ${money(goals.budget)}.`,
      is.left < 0 && `Это на ${money(-is.left)} больше бюджета.`,
    ]),
  }
}

// --- what waits for a tap ---

export const GOAL = {
  weight: ['Вес', kg, 30, 300],
  pace: ['Темп', (n) => num(n) + '\u00a0% в неделю', 0.1, 0.7],
  kcal: ['Калории', kcal, 500, 8000],
  protein: ['Белок', g, 20, 400],
  water: ['Вода', litres, 250, 8000],
  steps: ['Шаги', whole, 500, 60000],
  sleep: ['Сон', (n) => num(n) + '\u00a0ч', 4, 14],
  perWeek: ['Тренировок в неделю', whole, 1, 7],
  budget: ['Бюджет недели', money, 100, 10000000],
}
function goal({ patch }, { goals, items, today }) {
  const about = { kind: 'goal' }
  const [key] = Object.keys(patch)
  const [, say, least, most] = GOAL[key]
  const value = patch[key]
  const base = { card: null, about, next: [] }
  if (young(goals.about, Number(today.slice(0, 4))) && ['weight', 'kcal'].includes(key))
    return {
      ...base,
      head: 'До 18 лет эта цель здесь не ставится.',
      text: ['О весе и питании лучше спросить врача.'],
    }
  const healthy = goals.about?.height ? Math.ceil(minimumWeight(goals.about.height) * 10) / 10 : null
  if (key === 'weight' && healthy && value < healthy)
    return {
      ...base,
      head: `${say(value)} мало для твоего роста.`,
      text: [`Здоровый вес начинается с ${kg(healthy)}. Цель ниже Gymd не ставит.`],
      next: ['Когда я дойду до цели?'],
    }
  if (key === 'kcal') {
    const lowest = formula(goals, latestWeight(items, today)?.kg, today).least
    if (value < Math.max(lowest ?? 0, 1200))
      return {
        ...base,
        head: `${kcal(value)} слишком мало.`,
        text: last([
          goals.kcal && `Твоя норма ${kcal(goals.kcal)}.`,
          'На такой еде не хватает сил и белка, поэтому ниже Gymd не ставит.',
        ]),
        next: ['Что поесть?'],
      }
  }
  if (!(value >= least && value <= most))
    return {
      ...base,
      head: 'Такое число не подходит.',
      text: [`Можно от ${say(least)} до ${say(most)}.`],
    }
  try {
    changeGoals(goals, { ...goals, ...patch }, patch, items, today)
  } catch (error) {
    return { ...base, head: 'Так поставить не получится.', text: [error.message], act: 'aim' }
  }
  return { ...base, card: { kind: 'goal', patch }, head: null, text: [] }
}

const note = ({ note: kind, value }) => ({
  card: { kind: 'note', note: kind, value },
  head: null,
  text: [],
  next: [],
  about: { kind: 'note' },
})

const only =
  (kind, next = []) =>
  () => ({ card: { kind }, head: null, text: [], next, about: { kind } })
const MAKE = {
  ...{ eat, write, pair, day, calories, training, rest, exercise, move, weight, goal, note },
  ...{ sleep: habit('sleep'), water: habit('water'), steps: habit('steps'), money: spent },
  idea: ({ meal }) => ({ ...only('idea', ['Сколько мне ещё можно?'])(), card: { kind: 'idea', meal } }),
  week: only('coach', ['Какие мышцы отстают?', 'Чего мне не хватает?']),
  muscles: only('muscles', ['Что тренировать сегодня?']),
  vitamins: only('vitamins', ['Что поесть?']),
  other: () => ({
    card: null,
    head: 'Здесь виден только твой дневник.',
    text: ['Чужие записи в ответы не попадают.'],
    next: ['Как прошла неделя?'],
    about: { kind: 'other' },
  }),
}

// The answer to a question of the diary, or null: then it is one for Claude.
export function alone(question, diary, before = null) {
  const own = ownFood(diary.goals, diary.items, diary.today)
  const asked = askedAbout(question, (text) => foodSaid(text, own), before)
  return asked ? MAKE[asked.kind](asked, diary) : null
}

// When nobody else can answer: a food that the site does not know is named, everything else says so.
export function unsure(question, diary, before = null) {
  const own = ownFood(diary.goals, diary.items, diary.today)
  const food = unknownFood(question, (text) => foodSaid(text, own), before)
  const names = food?.rest.map(({ name, text }) => name || text) ?? []
  // A long rest is no name of a food, the sentence was about something else.
  return names.length && names.every((name) => name.split(' ').length < 4) ? names : null
}
