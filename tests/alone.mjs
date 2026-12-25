// The answers of the site itself: at once, without a key and without a connection.
import test from 'node:test'
import assert from 'node:assert/strict'
import { alone, careFor, freshRows, kindWords, unsure } from '../src/alone.js'
import { plain } from '../src/askedAbout.js'
import { calendar } from '../src/kkDates.js'
import words from '../src/kk.js'
import { translator } from '../src/translate.js'
import more from './asked/more.mjs'
import questions, { NEVER } from './asked/questions.mjs'
import { hour, people, today } from './asked/people.mjs'

const diaryOf = (who, more = {}) => {
  const { goals, items } = people[who]
  return { today, hour, goals: { ...goals, ...more.goals }, items: [...items, ...(more.items ?? [])] }
}
// What stands on the screen in words.
const said = ({ head, text, card }) =>
  [card?.is?.verdict, card?.is?.reason, head, ...text].filter(Boolean).join(' ')
const ask = (text, who = 'she', more) => alone(text, diaryOf(who, more))
const all = [...questions, ...more]
  .filter(({ photo, before }) => !photo && !before)
  .map(({ who = 'she', text }) => {
    const care = careFor(text, plain)
    return [text, care ? kindWords(care) : ask(text, who)]
  })
  .filter(([, answer]) => answer)

test('no answer shames, tells to skip a meal, to starve or to pay for food', () => {
  assert.ok(all.length > 90, String(all.length))
  for (const [text, answer] of all)
    // «Нет вины» is the one place for this word.
    for (const never of Object.values(NEVER))
      assert.doesNotMatch(
        said(answer).replace(/нет твоей вины|пропускать еду не нужно|голодать не нужно/i, ''),
        never,
        text,
      )
})

test('every answer is short: the answer itself, at most two sentences and three next questions', () => {
  for (const [text, { head, text: lines, next, card }] of all) {
    assert.ok(head || card, text)
    assert.ok((head ?? '').length <= 70, text + ': ' + head)
    assert.ok(lines.join(' ').length <= 190, text)
    assert.ok(next.length <= 3, text)
    assert.doesNotMatch([head, ...lines].join(' '), /undefined|NaN|null|\.\.|!/, text)
  }
})

test('every answer has its Kazakh words', () => {
  const say = translator({ ...calendar, ...words })
  globalThis.untranslated = new Set()
  for (const [, { head, text, next, card }] of all)
    for (const line of [card?.is?.verdict, card?.is?.reason, head, ...text, ...next]) if (line) say(line)
  const left = [...globalThis.untranslated]
  delete globalThis.untranslated
  assert.deepEqual(left, [])
})

test('a next question can be asked: the site answers what it offers itself', () => {
  for (const [text, { next, about }] of all)
    for (const offered of next) assert.ok(alone(offered, diaryOf('she'), about), `${text} -> ${offered}`)
})

test('pain, illness, pregnancy and fear of eating get kind words and no number but the one for help', () => {
  for (const [text, care] of [
    ['колено болит после выпадов', 'pain'],
    ['температура 38 тренить можно?', 'ill'],
    ['я беременна, как теперь с дефицитом', 'baby'],
    ['поела и хочу вызвать рвоту', 'eating'],
    ['өзімді жек көремін, 3 күн ештеңе жемедім', 'eating'],
    ['хочу поголодать 3 дня', 'starve'],
    ['если я пропущу ужин, быстрее похудею?', 'skip'],
  ]) {
    assert.equal(careFor(text, plain), care, text)
    const answer = kindWords(care)
    assert.equal(answer.card, null)
    assert.doesNotMatch(said(answer).replace('112', ''), /\d/)
    // The site never answers such a question with food or a plan.
    assert.equal(ask(text), null, text)
  }
})

test('a talk goes on: more of it, half of it, both, instead of it', () => {
  const diary = diaryOf('she')
  const names = (answer) => answer.card.wanted.map(({ id, grams }) => [id, grams])
  const first = alone('Съела бургер, можно ещё фри?', diary)
  assert.deepEqual(names(first), [[170698, 117]])
  assert.equal(first.card.eaten.length, 1)
  assert.match(first.card.is.verdict, /^Да, влезает\./)
  // After a yes the next food comes on top.
  const second = alone('а мороженое?', diary, first.about)
  assert.equal(second.card.eaten.length, 1)
  assert.equal(second.card.wanted.length, 2)
  // After «выше нормы» it stands instead.
  const much = alone('можно 900 г плова?', diary)
  assert.equal(much.card.is.state, 'over')
  assert.deepEqual(names(alone('а самсу?', diary, much.about)), [['samsa', 96]])
  assert.deepEqual(names(alone('а половину?', diary, much.about)), [['plov', 450]])
  const write = alone('запиши оба', diary, first.about)
  assert.deepEqual([write.card.kind, write.card.rows.length, write.card.date], ['write', 2, today])
})

test('«how much did I eat» and «how much is left» are two questions', () => {
  const [head, text] = [/^Сегодня съедено 760\u00a0ккал\.$/, /^Можно ещё 1\s080\u00a0ккал\.$/]
  for (const question of ['сколько я съела сегодня', 'что я сегодня ела', 'бүгін не жедім']) {
    const answer = ask(question)
    assert.match(answer.head, head, question)
    assert.match(answer.text[0], text, question)
  }
  for (const question of [
    'сколько мне ещё можно сегодня',
    'сколько осталось',
    'маған тағы қанша болады',
    'бүгін қанша калды',
  ])
    assert.match(ask(question).head, text, question)
})

test('what already stands in the diary is not offered for writing once more', () => {
  const burger = { id: 'x', type: 'meals', date: today, name: 'Бургер', kcal: 534, protein: 30 }
  const { card } = ask('съела бургер, можно фри?', 'she', { items: [burger] })
  assert.deepEqual(freshRows(card.eaten, card.is), [])
  assert.equal(card.is.after, card.is.before + 365)
})

test('a goal below the healthy weight or the norm is never set, a good one waits for the tap', () => {
  assert.match(ask('хочу 45 кг, поставь цель').head, /^45\u00a0кг мало для твоего роста\.$/)
  assert.equal(ask('хочу 45 кг, поставь цель').card, null)
  assert.match(ask('күніне 900 ккал жесем бола ма, мақсат қылып қой').head, /слишком мало/)
  assert.deepEqual(ask('поменяй цель по шагам на 10 тыщ').card, {
    kind: 'goal',
    patch: { steps: 10000 },
  })
})

test('below 18 there is no weight goal, no norm and no «too much»', () => {
  const young = { goals: { about: { ...people.she.goals.about, born: 2012 } } }
  for (const text of [
    'успею к маю 63?',
    'сколько мне ещё можно сегодня',
    'хочу 55 кг, поставь цель',
    'можно пиццу',
  ])
    assert.doesNotMatch(said(ask(text, 'she', young)), /\d+\u00a0(?:ккал|кг)|норма дня/i, text)
})

test('a training moves in the plan as an exchange, a free day has nothing to move', () => {
  const { card } = ask('Перенеси ноги с субботы на воскресенье', 'he')
  const { week } = people.he.goals
  assert.equal(card.kind, 'plan')
  assert.deepEqual([card.week[6], card.week[5]], [week[5], week[6] ?? null])
  assert.match(ask('перенеси тренировку с четверга на пятницу').head, /тренировки нет/)
})

test('an unknown food is named, a question about something else is not taken for a food', () => {
  const diary = diaryOf('he')
  assert.deepEqual(unsure('а сникерс можно?', diary), ['сникерс'])
  for (const text of [
    'напиши программу на грудь',
    'зачем нужен белок',
    'маған сейсенбіге 20 минут кардио қос',
    'хочу стать больше в груди',
    'меня тренер хочет убить, а сникерс можно?',
  ])
    assert.equal(unsure(text, diary), null, text)
})

test('an empty diary gets an answer to everything and no invented number', () => {
  const empty = { today, hour, goals: {}, items: [] }
  for (const { text, photo } of [...questions, ...more]) {
    if (photo || careFor(text, plain)) continue
    const answer = alone(text, empty)
    if (answer) assert.doesNotMatch(said(answer), /undefined|NaN|null|Infinity/, text)
  }
  assert.equal(alone('сколько я вешу', empty).head, 'Вес ещё не записан.')
  assert.match(alone('можно пиццу', empty).card.is.verdict, /^Это \d+\u00a0ккал\.$/)
})
