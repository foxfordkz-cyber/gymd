// Where each coaching card comes from: the task of the week, a question to the helper, or nowhere. The app itself
// is asked, with a made-up diary for each card (tests/made-up/reach.mjs).
//   node tools/cards.mjs            the counts and the cards behind a question
//   node tools/cards.mjs people     the tasks of the seven made-up people of the coach
import { allCards, files } from '../src/cardFiles.js'
import { offers } from '../src/cardWeek.js'

if (process.argv[2] === 'people') {
  const { diaryOf, people, told } = await import('../tests/made-up/eightWeeks.mjs')
  for (const [id, person] of Object.entries(people)) {
    const all = { items: diaryOf(person), saved: person.goals, files, told: told(person), kept: null }
    const { order, pain, training, food } = offers({ ...all, today: '2026-12-21' })
    // In the order in which the page shows them: the first at once, the next only on request.
    const say = (slot) => {
      if (slot === 'pain') return `вопрос о силе боли (${pain.place})`
      const { card, lift } = { training, food }[slot]
      return card.ru.title + (lift ? ` (${lift})` : '')
    }
    console.log(`| ${id} | ${order.map(say).join(' | ')} |`)
  }
} else {
  const { QUESTIONS, comesFromQuestion, comesInWeek } = await import('../tests/made-up/reach.mjs')
  const asked = allCards.filter((card) => !comesInWeek(card))
  const never = asked.filter((card) => !comesFromQuestion(card))
  console.log(`${allCards.length} cards. The task of the week: ${allCards.length - asked.length}.`)
  console.log(`Only behind a question: ${asked.length - never.length}. Nowhere: ${never.length}.`)
  for (const { id } of never) console.log(`  ${id}`)
  for (const [question, ids] of Object.entries(QUESTIONS))
    console.log(`  «${question}»: ${ids.join(', ')}`)
}
