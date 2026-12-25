// Answers about the goal of the weight and its date. What may be set is decided where the goal page decides it:
// deadline.js for the date, norms.js for the food. Nothing is changed here, a card waits for the tap.
import { num, shift } from './day.js'
import { LAST, between, dayName, inWords, plan, wayOf } from './deadline.js'
import { changeGoals } from './goalChanges.js'
import { dateOf } from './goalWords.js'
import { bodyOf, daysTo, formula, minimumWeight, norm, paces, young } from './norms.js'
import { doctor } from './normFacts.js'
import { standing } from './standing.js'
import { assessment, latestWeight } from './weight.js'

const FOOD = ['kcal', 'protein', 'fat', 'carbs']
const kilos = (n) => num(n) + '\u00a0кг'
const tenth = (n) => Math.round(n * 10) / 10
const paceText = (kg, aim, pace) => {
  const words = inWords(kg, aim, pace)
  return words && `Около ${num(words.grams)} г в неделю, ${words.mood}.`
}

// The change of the goals as the page of the goal would save it: the weight, its date, the pace that leads there
// and the food for this pace. A norm that the diary or the person has corrected stays when only the date moves.
export function goalPatch(goals, kg, today, { weight, until, pace }) {
  const aim = wayOf(kg, weight)
  const same = weight === goals.weight
  const is = norm({ ...bodyOf(goals, kg, today), aim, pace })
  const before = formula(goals, kg, today)
  const own = goals.kcal && (goals.review?.accepted || Math.abs(goals.kcal - before.kcal) > 60)
  const food = same && own ? {} : Object.fromEntries(FOOD.map((key) => [key, is[key]]))
  return {
    patch: {
      ...(!same && { weight }),
      ...(until !== undefined && { until }),
      pace,
      ...(FOOD.some((key) => key in food && food[key] !== goals[key]) && food),
    },
    limited: is.limited,
  }
}

// What a wish means: { patch, way, limited } when it can stand, { way, patch } of the nearest one that can,
// or { why } when nothing can be counted. `until` null is a goal without a date.
export function wish(goals, items, today, { weight, until }) {
  const kg = latestWeight(items, today)?.kg
  if (young(goals.about, Number(today.slice(0, 4)))) return { why: 'young' }
  if (!kg) return { why: 'kg' }
  const body = bodyOf(goals, kg, today)
  const { reason, least } = norm(body)
  if (reason) return { why: 'about' }
  const healthy = Math.ceil(minimumWeight(body.height) * 10) / 10
  if (weight < healthy) return { why: 'light', healthy }
  if (weight > 300) return { why: 'number' }
  if (!until) {
    const pace = paces[wayOf(kg, weight)][1] ?? 0
    const made = goalPatch(goals, kg, today, { weight, pace, ...(goals.until && { until: null }) })
    const days = pace && !made.limited ? daysTo(kg, weight, wayOf(kg, weight), pace) : null
    return { kg, ok: true, until: null, eta: days && shift(today, days), ...made }
  }
  const days = between(today, until)
  if (days < 7 || days > LAST) return { why: days < 7 ? 'near' : 'far' }
  const way = plan(body, weight, today, until)
  if (way.ok) {
    const { patch, limited } = goalPatch(goals, kg, today, { weight, until, pace: way.pace })
    return { ...{ kg, ok: true, way, until, weight }, patch, limited }
  }
  // The day stays wrong, so the goal gets the first day that is right.
  const other = way.date && plan(body, weight, today, way.date)
  return {
    ...{
      kg,
      ok: false,
      way,
      until: way.date,
      weight,
      least: Math.max(least, norm({ ...body, aim: way.aim }).least),
    },
    patch: other?.ok
      ? goalPatch(goals, kg, today, { weight, until: way.date, pace: other.pace }).patch
      : null,
  }
}

// A change of the weight, its date or its pace, and not one single number like the steps.
export const isWay = (patch) => 'weight' in patch || 'until' in patch

const about = { kind: 'way' }
const say = (head, text = [], more = {}) => ({
  ...{ card: null, head, text: text.filter(Boolean), next: [], about },
  ...more,
})
const NO = {
  young: () => say('До 18 лет эта цель здесь не ставится.', ['О весе и питании лучше спросить врача.']),
  kg: () => say('Вес ещё не записан.', ['Напиши его сюда, например «вес 70,2».']),
  about: () => say('Для цели нужны рост, возраст и пол.', [], { act: 'aim' }),
  light: ({ weight }, { healthy }) =>
    say(
      `${kilos(weight)} мало для твоего роста.`,
      [`Здоровый вес начинается с ${kilos(healthy)}. Цель ниже Gymd не ставит.`],
      { next: ['Когда я дойду до цели?'] },
    ),
  number: () => say('Такое число не подходит.', [`Можно от ${kilos(30)} до ${kilos(300)}.`]),
  near: () => say('До этого дня меньше недели.', ['Выбери дату подальше, тогда видно путь.']),
  far: () => say('Так далеко план не считается.', ['Можно выбрать дату в пределах трёх лет.']),
}

// The card of a change, checked by the rules that save it.
function offer(diary, patch, head, text, next = []) {
  const { goals, items, today } = diary
  try {
    changeGoals(goals, { ...goals, ...patch }, patch, items, today)
  } catch (error) {
    return say('Так поставить не получится.', [error.message], { act: 'aim' })
  }
  return say(head, text, { card: { kind: 'goal', patch }, next })
}

const tooFast = ({ way, least }, day) =>
  way.low ? `К ${day} норма стала бы ниже ${num(least)} ккал.` : `К ${day} вышло бы слишком быстро.`

function set({ weight, until }, diary, head = null) {
  const { goals, items, today } = diary
  if (weight === goals.weight && (until ?? null) === (goals.until ?? null))
    return say('Эта цель уже стоит.', [], { card: { kind: 'weight' }, next: ['Когда я дойду до цели?'] })
  const is = wish(goals, items, today, { weight, until })
  if (is.why) return NO[is.why]({ weight }, is)
  if (is.ok) {
    const { aim, pace } = is.way ?? { aim: wayOf(is.kg, weight), pace: is.patch.pace }
    return offer(diary, is.patch, head, [
      aim === 'keep' ? 'Это твой вес сейчас, его остаётся держать.' : paceText(is.kg, aim, pace),
      !until && is.eta && `${kilos(weight)} выйдет около ${dayName(is.eta, today)}.`,
      !until && is.limited && 'При наименьшей норме цель выйдет позже, и это нормально.',
    ])
  }
  const day = dayName(until, today)
  const { way } = is
  const next = way.weight ? [`Поставь цель ${num(way.weight)} кг к ${day}`] : []
  if (is.patch) return offer(diary, is.patch, tooFast(is, day), ['Ближайший спокойный путь:'], next)
  return say(tooFast(is, day), [!next.length && 'Сейчас лучше держать вес.'], { next })
}

// --- «успею?» ---

function reach({ weight, until }, diary, forecast) {
  const { goals, items, today } = diary
  const goal = weight ?? goals.weight
  if (!goal) return say('Цели по весу пока нет.', [], { act: 'aim', next: ['Как прошла неделя?'] })
  const dated = goals.until && goal === goals.weight && (!until || until === goals.until)
  if (!dated) {
    // The pace of the diary knows better than a plan that nobody has made yet.
    if (!goals.until && goal === goals.weight) return forecast(until)
    if (!until) return set({ weight: goal, until }, diary)
    const is = wish(goals, items, today, { weight: goal, until })
    if (is.why) return NO[is.why]({ weight: goal }, is)
    if (is.ok) {
      const day = dayName(until, today)
      const keep = is.way.aim === 'keep'
      return set(
        { weight: goal, until },
        diary,
        keep ? 'Да, можно.' : `Да, можно: ${num(goal)} кг к ${day}.`,
      )
    }
    // The goal has a day that works already, so nothing else is offered.
    if (goals.until > today && goal === goals.weight)
      return say(tooFast(is, dayName(until, today)), [`Цель стоит на ${dayName(goals.until, today)}.`], {
        card: { kind: 'weight' },
      })
    return set({ weight: goal, until }, diary)
  }
  const a = assessment(items, goals, today)
  if (young(goals.about, Number(today.slice(0, 4)))) return NO.young()
  const at = standing(items, goals, today, a)
  if (!at) return NO[a.last ? 'about' : 'kg']()
  const { state, off, aim, need, offer: other } = at
  const card = { kind: 'weight' }
  const next = ['Как прошла неделя?', 'Что поесть?']
  const day = dayName(goals.until, today)
  const slow = aim === 'lose' ? off > 0 : off < 0
  if (a.fast != null) return say('Вес уходит слишком быстро.', [doctor], { card })
  const moved = (head, text) =>
    offer(diary, { until: other.until, pace: other.pace }, head, [text], next.slice(0, 1))
  if (state === 'none')
    return say('Пока рано судить.', [`Не хватает взвешиваний: ${need}.`], { card, next })
  if (state === 'there')
    // The check of the norm asks on its own page when it has something to change.
    return a.proposal
      ? say('Цель достигнута.', ['Дальше остаётся держать вес.'], { card, next })
      : say('Цель достигнута.', ['Чтобы держать вес, выбери новую цель: норма пересчитается.'], {
          ...{ card, act: 'aim' },
        })
  if (state === 'today' && !at.kg)
    return say('Сегодня день цели.', ['Взвесься, и увидишь, где ты.'], { card })
  if (aim === 'keep' && ['today', 'over'].includes(state))
    return say('Срок прошёл.', ['Вес можно держать дальше.'], { card, act: 'aim' })
  if (state === 'over' || state === 'today') {
    const head =
      state === 'today'
        ? `Сегодня день цели. Осталось ${num(Math.abs(at.kg - goal))} кг.`
        : `${day} уже позади, а путь продолжается.`
    return other
      ? moved(head, `По нынешнему темпу выйдет к ${dayName(other.until, today)}.`)
      : say(head, [], { card, act: 'aim' })
  }
  if (state === 'out') return say('Вес три недели держится в стороне от цели.', [], { card, act: 'aim' })
  if (aim === 'keep') return say('Вес держится.', [], { card, next })
  if (state === 'floor') {
    const text = 'При наименьшей норме цель выйдет позже, и это нормально.'
    return other
      ? moved(`Скорее к ${dayName(other.until, today)}.`, text)
      : say('Чуть позже.', [text], { card, next })
  }
  if (state === 'behind' && other)
    return moved(
      `Скорее к ${dayName(other.until, today)}.`,
      'Три недели вес идёт медленнее плана, это не страшно.',
    )
  if (state === 'ahead' && other)
    return moved(
      `Да, и даже раньше: к ${dayName(other.until, today)}.`,
      'Три недели впереди плана, цель может быть раньше.',
    )
  const yes = `Да, ${num(goal)} кг будет к ${day}.`
  if (state === 'on') return say(yes, ['Всё идёт по плану.'], { card, next })
  return say(
    slow ? `Похоже, да: ${num(goal)} кг к ${day}.` : yes,
    [
      slow
        ? 'Чуть позади плана. Неделя ничего не решает.'
        : 'Чуть впереди плана. Неделя ничего не решает.',
    ],
    { card, next },
  )
}

// The answer to what goalWords.js has read, or null for a day that does not exist. `forecast` tells the day at the
// pace of the diary.
export function goalAnswer({ ask, when, weight, change, back }, diary, forecast) {
  const { goals, items, today } = diary
  const kg = latestWeight(items, today)?.kg
  const goal = weight ?? (change && kg ? tenth(kg + change) : null)
  if (change && !kg) return NO.kg()
  // «На месяц позже» counts from the date of the goal.
  const step = when?.moves && ask === 'date'
  if (step && !goals.until) return NO_DATE()
  const from = step ? goals.until : today
  const turned = back && when?.ahead ? { ahead: [-when.ahead[0], when.ahead[1]] } : when
  const until = turned && dateOf(turned, today, from)
  if (when && !until) return null
  if (ask === 'reach') return reach({ weight: goal, until }, diary, forecast)
  if (ask === 'drop') {
    if (!goals.until) return NO_DATE()
    return set({ weight: goals.weight, until: null }, diary, 'Цель без даты.')
  }
  if (ask === 'date') {
    if (!goals.weight) return say('Цели по весу пока нет.', [], { act: 'aim' })
    return set({ weight: goals.weight, until }, diary)
  }
  // Another weight keeps the date of the goal, when there is one.
  return set({ weight: goal, until: until ?? (goals.until > today ? goals.until : null) }, diary)
}
const NO_DATE = () =>
  say('У цели пока нет даты.', ['Напиши, например, «цель к 1 мая».'], { card: { kind: 'weight' } })
