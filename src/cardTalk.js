// The answer of the coaching cards in the conversation, without Claude and also without a network: once the
// file with the cards was here, it stays on the phone.
import { alone, progressOf } from './alone.js'
import { BODY, answerCards, careAnswer, shownCard } from './cardAnswer.js'
import { loadCards } from './cardLoad.js'
import { cardTopics, careTopic } from './cardTopics.js'
import { answerNow } from './coachNow.js'

// { card, head, text, next, about, more } or null: then somebody else has to answer.
export async function cardTalk(question, { items, goals, today, hour, id, noGoal }) {
  const asked = cardTopics(question)
  if (!asked) return null
  const { allCards } = await loadCards()
  const told = answerNow({ items, goals, today, id, hour })
  const found = answerCards(question, { items, saved: goals, today, cards: allCards, told, noGoal })
  const empty = { card: null, head: null, text: [], next: [], about: { kind: 'tasks' } }
  const step = {
    ...empty,
    head: 'Про это сейчас говорит тренер.',
    text: [told.step?.text].filter(Boolean),
  }
  // Who belongs to a doctor gets no number of the weight beside it either.
  if (found.doctor)
    return {
      ...empty,
      head: 'Про еду и вес сейчас лучше спросить врача.',
      text: ['Он учтёт то, чего дневник не видит.'],
      ...(found.advice && {
        card: shownCard({ cards: [{ card: found.advice, open: [], facts: [] }] }),
      }),
    }
  // Whether the weight or the lift really stands still is said first, with the numbers of the diary.
  const diary = { items, goals, today, hour }
  const first = asked.topics.some((topic) => BODY.includes(topic))
    ? alone('почему вес стоит', diary)
    : asked.topics.includes('stall') && found.about
      ? progressOf(found.about, diary)
      : null
  if (found.cards.length)
    return first ? { ...first, more: shownCard(found) } : { ...empty, card: shownCard(found) }
  if (found.coach) return first ? { ...first, text: [...first.text, ...step.text] } : step
  if (found.rest)
    return {
      ...empty,
      head: 'Сейчас важнее отдых, новой нагрузки пока не надо.',
      text: [told?.step?.text].filter(Boolean),
    }
  if (found.early)
    return {
      ...empty,
      head: 'Для этого пока рано.',
      text: ['Такие задания рассчитаны на тех, кто тренируется от 12 недель. Начни с основ.'],
      next: ['Что тренировать сегодня?'],
    }
  return first
}

// Under the words of care stands the checked card, when there is one for exactly this and for this person.
export async function careTalk(question, { items, goals, today }) {
  const topic = careTopic(question)
  if (!topic) return null
  const { allCards } = await loadCards()
  const found = careAnswer(topic, { items, saved: goals, today, cards: allCards })
  return found && { more: shownCard({ cards: [found] }) }
}
