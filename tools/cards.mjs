// Which coaching cards nobody can get today, and which one question to the person would open the most.
//   node tools/cards.mjs            the lists
//   node tools/cards.mjs people     the tasks of the seven made-up people of the coach
import { ASKED, SUBJECT_CARDS } from '../src/cardAnswer.js'
import { allCards, files } from '../src/cardFiles.js'
import { offers } from '../src/cardWeek.js'
import { UNKNOWN } from '../src/signals.js'
import { PLACES } from '../src/wellbeing.js'

// What keeps a card out of the task of the week: a condition that no diary can fulfil.
const never = ({ signal, op, value }) =>
  UNKNOWN.includes(signal) ||
  // Known only after a card about this skill was taken from an answer of the helper.
  signal === 'wants' ||
  // Two weights of one exercise prove that the person has a heavier one, nothing proves the opposite.
  (signal === 'heavier' && value === 'no') ||
  (signal === 'flag' && ![value].flat().some((flag) => ['under18', 'lowWeight'].includes(flag))) ||
  (signal === 'pain' && op !== '!=' && ![value].flat().some((place) => place in PLACES))
const lacks = (card) => [...new Set(card.when.filter(never).map(({ signal }) => signal))]
// The question itself says these, and what stands in ASKED is said together with the card.
const SAID = ['wants', 'said', 'minutesToday', 'peopleTogether']
const answered = (card) =>
  SUBJECT_CARDS.includes(card.id) &&
  lacks(card).every((signal) => SAID.includes(signal) || signal in ASKED)

export const silent = allCards.filter((card) => lacks(card).length)
export const lost = silent.filter((card) => !answered(card))
export const questions = Object.entries(
  silent.reduce((all, card) => {
    const signals = lacks(card)
    if (signals.length === 1) (all[signals[0]] ??= []).push(card.id)
    return all
  }, {}),
).sort((a, b) => b[1].length - a[1].length)

if (process.argv[2] === 'people') {
  const { diaryOf, people, told } = await import('../tests/made-up/eightWeeks.mjs')
  for (const [id, person] of Object.entries(people)) {
    const all = { items: diaryOf(person), saved: person.goals, files, told: told(person), kept: null }
    const { training, food } = offers({ ...all, today: '2026-12-21' })
    const say = (offer) =>
      offer ? offer.card.ru.title + (offer.lift ? ` (${offer.lift})` : '') : 'нет, сначала боль'
    console.log(`| ${id} | ${say(training)} | ${say(food)} |`)
  }
} else if (process.argv[1]?.endsWith('cards.mjs')) {
  console.log(`${allCards.length} cards. Not in the task of the week: ${silent.length}.`)
  console.log(
    `Of these the helper answers with ${silent.length - lost.length}. Nowhere: ${lost.length}.`,
  )
  for (const card of lost) console.log(`  ${card.id}: ${lacks(card).join(', ')}`)
  console.log('One more thing known opens for the task of the week:')
  for (const [signal, ids] of questions) console.log(`  ${signal}: ${ids.length}  ${ids.join(' ')}`)
}
