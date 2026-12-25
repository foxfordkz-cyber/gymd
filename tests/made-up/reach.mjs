// Can a coaching card come at all? For one card a made-up diary is built that fits it (diaryFor.mjs), and then the
// app itself is asked: the task of the week, else the helper. tests/reach.mjs and tools/cards.mjs read this.
import { answerCards, careAnswer } from '../../src/cardAnswer.js'
import { allCards, files } from '../../src/cardFiles.js'
import { careTopic } from '../../src/cardTopics.js'
import { offers } from '../../src/cardWeek.js'
import { answerNow } from '../../src/coachNow.js'
import { DOCTOR_CARDS, pickAll } from '../../src/pickCard.js'
import { signalsOf } from '../../src/signals.js'
import { diaryFor } from './diaryFor.mjs'

const HOUR = 12
function stands(card, how) {
  const { items, goals, today } = diaryFor(card, how)
  const list = pickAll(allCards, signalsOf(items, goals, today, { cards: allCards }), undefined, true)
  const at = list.findIndex((row) => row.card === card)
  if (at < 0) return false
  // The cards before it were put away with «Другая».
  const own = goals.cards.past
  const before = list.slice(0, at).filter((row) => !own.some(({ id }) => id === row.card.id))
  const past = [...own, ...before.map((row) => ({ id: row.card.id, date: today, how: 'no' }))]
  const saved = { ...goals, cards: { on: [], past } }
  const told = answerNow({ items, goals: saved, today, hour: HOUR })
  const found = offers({ items, saved, today, files, told, kept: null })
  if (DOCTOR_CARDS.includes(card.id)) return found.advice === card && found.order.includes('doctor')
  const slot = files.training.includes(card) ? 'training' : 'food'
  return found[slot]?.card === card && found.order.includes(slot)
}
// On the page of the day: with a quiet coach, or while he speaks about something else.
export const comesInWeek = (card) => stands(card) || stands(card, { busy: true })

// What a person can ask to get the cards that no diary opens: a question and the cards behind it.
export const QUESTIONS = {
  'сколько отдыхать между подходами': ['training-rest-ninety', 'training-rest-three-minutes'],
  'отжимания не растут': ['training-stall-two-weeks'],
  'есть только 15 минут на тренировку': ['training-minimum', 'training-warm-up-five'],
  'на тренировку всего 25 минут': ['training-pairs', 'training-week-density'],
  'гантели стали лёгкими, тяжелее нет': ['training-one-leg', 'training-light-dumbbells'],
  'как научиться подтягиваться': ['training-pullup-hang', 'training-pullup-lowering'],
  'как научиться упражнению на брусьях': ['training-dip-support', 'training-dip-lowering'],
  'хочу больше отжиматься': ['training-push-up-fifteen-to-thirty'],
  'как стать сильнее': ['training-daily-strength'],
  'хочу проверить максимум': ['training-warm-up-test', 'training-test-young'],
  'вес уходит слишком быстро': ['food-fall-too-fast', 'food-fall-fast-at-norm'],
  'месячных нет уже три месяца': ['recovery-missed-periods'],
  'месячные обильные, слабость': ['recovery-heavy-periods'],
  'вес перед месячными вырос': ['recovery-cycle-weight'],
  'первые дни месячных, тренироваться тяжело': ['recovery-cycle-first-days'],
  'месячные, болит живот': ['recovery-period-pain'],
  'температура, можно на тренировку?': ['recovery-fever'],
  'простуда, можно тренироваться?': ['recovery-light-cold'],
  'как вернуться к тренировкам после болезни': ['recovery-after-illness'],
  'экзамены, не до тренировок': ['recovery-exam-weeks'],
  'мышцы болят после тренировки': ['recovery-sore-muscles'],
  'ем много вечером': ['food-evening-hunger', 'food-evening-snack'],
  'не ем мясо, где взять белок': ['food-protein-no-meat'],
  'как лучше спать': ['recovery-last-coffee', 'recovery-sleep-regular', 'recovery-late-training'],
  'хожу голодный весь день': ['food-hungry-at-norm'],
  'ем в столовой каждый день': ['food-eating-out'],
  'завтра той, как есть': ['food-feast'],
  'готовим ужин вместе с женой, как делить': ['food-one-dinner'],
  'как нам тренироваться вдвоём': ['recovery-train-together'],
  'интервалы или ровное кардио': ['recovery-intervals-or-steady'],
  'тело как деревянное, нужна растяжка': ['recovery-stretch-lasting'],
  'что есть перед тренировкой': ['food-food-around-training'],
  'кофе перед тренировкой': ['food-caffeine-training'],
  'стоит ли пить креатин': ['food-creatine'],
}
export const questionFor = (card) =>
  Object.keys(QUESTIONS).find((question) => QUESTIONS[question].includes(card.id)) ?? null
export function comesFromQuestion(card, question = questionFor(card)) {
  if (!question) return false
  const { items, goals: saved, today } = diaryFor(card)
  const diary = { items, saved, today, cards: allCards }
  const care = careTopic(question)
  if (care && careAnswer(care, diary)?.card === card) return true
  const told = answerNow({ items, goals: saved, today, hour: HOUR })
  return !!answerCards(question, { ...diary, told })?.cards.some((row) => row.card === card)
}
