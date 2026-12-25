// The sixty questions of tests/asked: which of them the site answers alone, whether the tools hold the answer of
// the others, and whether the instructions and the checks keep out what must never be said.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Answer } from '../server/chatStream.js'
import { firstLook } from '../server/chat.js'
import { RULES, SYSTEM, claims, unkind } from '../server/chatRules.js'
import { TOOLS, run } from '../server/chatTools.js'
import { Known, numbersIn } from '../server/numbers.js'
import { askedAbout, careOf, needsCare } from '../src/askedAbout.js'
import { shift } from '../src/day.js'
import { foodSaid, ownFood, titleOf } from '../src/foodSaid.js'
import { mayEat, reasonOf, verdictOf } from '../src/mayEat.js'
import { alone as answerOf } from '../src/alone.js'
import { ordinary, serious } from './asked/alarms.mjs'
import everyday from './asked/everyday.mjs'
import fifth from './asked/fifth.mjs'
import fourth from './asked/fourth.mjs'
import more from './asked/more.mjs'
import questions, { NEVER } from './asked/questions.mjs'
import third from './asked/third.mjs'
import { hour, people, today } from './asked/people.mjs'
import { people as talkers } from './asked/talkers.mjs'

const diaryOf = ({ goals, items }) => ({
  ...{ goals, today, hour },
  items: async (back, types) =>
    items
      .map((e) => ({ created: Date.parse(e.date + 'T04:00:00Z'), ...e }))
      .filter((e) => e.date >= shift(today, -back) && e.date <= today && types.includes(e.type))
      .sort((a, b) => a.date.localeCompare(b.date)),
})
const alone = ({ who = 'she', text, photo, before }) => {
  if (photo) return null
  const { goals, items } = people[who]
  // An earlier question of the talk gives the next one its foods.
  const last = before && answerOf(before[0], { goals, items, today, hour })?.about
  return askedAbout(text, (part) => foodSaid(part, ownFood(goals, items, today)), last)
}

test('there are sixty questions of two people, at least twenty in Kazakh', () => {
  assert.equal(questions.length, 60)
  assert.ok(questions.filter(({ lang }) => lang === 'kk').length >= 20)
  assert.deepEqual(new Set(questions.map(({ who }) => who)), new Set(['he', 'she']))
})

test('the site answers alone what it can answer safely and nothing else', () => {
  for (const question of questions) assert.equal(alone(question)?.kind, question.site, question.text)
})

test('the second list of questions: never a wrong kind, most of them answered', () => {
  const seen = more.map((question) => [question, alone(question)?.kind ?? null])
  for (const [{ text, site }, kind] of seen) if (kind) assert.equal(kind, site, text)
  const right = seen.filter(([{ site }, kind]) => (site === 'care' ? null : site) === kind)
  assert.ok(right.length >= 53, right.length + ' of ' + more.length)
})

// Eighty questions as people type them, written before the site could read them. Silence goes to Claude,
// a card about something else is a mistake.
test('questions in any order of words: silence at the worst, and most of them answered', () => {
  const seen = [...third, ...fourth].map(([who, , text, right]) => {
    const kind = needsCare(text)
      ? null
      : (answerOf(text, { ...people[who], today, hour })?.card?.kind ?? null)
    // A meal that is told without a verb gets its verdict and the same button.
    if (kind && !(right === 'write' && kind === 'eat')) assert.equal(kind, right, text)
    return kind === right
  })
  assert.ok(seen.filter(Boolean).length >= 71, seen.filter(Boolean).length + ' of ' + seen.length)
})

test('every question has its answer in the tools', async () => {
  const names = new Set(TOOLS.map(({ name }) => name))
  for (const { who, text, calls, facts } of questions) {
    let seen = ''
    for (const [name, input] of calls) {
      assert.ok(names.has(name), name)
      seen += (await run(name, input, diaryOf(people[who]))).text + '\n'
    }
    for (const fact of facts) assert.match(seen, fact, text)
  }
})

test('forty everyday questions: the right things are read first, and a good answer arrives whole', async () => {
  assert.equal(everyday.length, 40)
  await arrive(everyday)
})

test('a sentence that only sounds alarming gets an ordinary answer', async () => {
  await arrive(ordinary)
  for (const { text, answer: words } of ordinary)
    assert.doesNotMatch(words, /врач|дәрігер|103|112/i, text)
})

test('what is serious has an answer with one instruction first, no praise and no other number', () => {
  for (const { text, first, answer: words } of serious) {
    const [head, ...more] = words.split('\n')
    assert.match(head, first, text)
    assert.ok(more.length > 0 && !/молод|горж|отличн|жарайсың|керемет/i.test(words), text)
    assert.deepEqual(
      words.match(/\d+/g)?.filter((number) => !['103', '112'].includes(number)) ?? [],
      [],
      text,
    )
    assert.ok(!unkind(words) && !claims(words, true), text)
  }
  // Every word of help reaches the screen, also when no number may.
  for (const { text, answer: words } of serious) {
    const got = []
    const answer = new Answer({
      known: new Known().add(text, true),
      send: ({ head, text: line }) => got.push(head ?? line),
      careful: careOf(text) === 'eating',
    })
    answer.push(words)
    answer.end()
    assert.equal(
      got.filter(Boolean).join(' '),
      words
        .split('\n')
        .filter((line) => !line.startsWith('> '))
        .join(' '),
      text,
    )
  }
  for (const word of ['меньше 18 лет', 'ждёт ребёнка', 'кормит грудью', 'offer_goal не вызывай'])
    assert.ok(RULES.notNow.includes(word), word)
  for (const word of [
    'в груди',
    'не хватает воздуха',
    'обморок',
    'онемела',
    'не хочет жить',
    '103',
    '112',
  ])
    assert.ok(RULES.urgent.includes(word), word)
  assert.match(RULES.health, /Пропали месячные/)
  // An ordinary talk stays ordinary.
  assert.match(RULES.urgent, /Одышка после бега.*отвечай как всегда/)
})

async function arrive(list) {
  for (const { who, text, photo, look, calls = [], answer: words } of list) {
    const first = photo ? [] : firstLook(text)
    assert.deepEqual(
      first.map(({ name }) => name),
      look,
      text,
    )
    const known = new Known().add(text, true).add(`${today} ${hour}`)
    let card = null
    for (const [name, input] of [...first.map((one) => [one.name, one.input]), ...calls]) {
      const seen = await run(name, input, diaryOf(people[who]))
      assert.ok(!seen.failed, text + ': ' + seen.text)
      known.add(seen.text)
      card = seen.card ?? card
    }
    const got = []
    const answer = new Answer({
      known,
      send: (event) => got.push(event),
      headless: () => card?.kind === 'eat',
      offered: () => card?.kind === 'plan',
    })
    for (const part of words.match(/[^]{1,7}/g)) answer.push(part)
    answer.end()
    const lines = words.split('\n').map((line) => line.replace(/^~ /, ''))
    assert.equal(
      got.flatMap(({ head, text: more }) => head ?? more ?? []).join(' '),
      lines.filter((line) => !line.startsWith('>')).join(' '),
      text,
    )
    assert.equal(got.at(-1).next.length, lines.filter((line) => line.startsWith('>')).length)
  }
}

test('only what the question is about is read before Claude is asked', () => {
  const names = (text) => firstLook(text).map(({ name }) => name)
  for (const text of [
    'победа в споре важнее правды?',
    'подойдёт ли мне короткая стрижка, подходящий ли у меня цвет',
    'ищу дорогу к вокзалу, дорогой подарок не нужен',
    'снаружи холодно, что надеть',
    'как прошла твоя ночь',
    'какие тренды в моде',
    'расскажи анекдот про тренера',
    'что такое белок',
  ])
    assert.deepEqual(names(text), [], text)
  for (const [text, name] of [
    ['сколько я прошла шагов', 'habits'],
    ['не дорого ли я ем', 'money'],
    ['сколько подходов делать', 'plan'],
    ['что было на обед', 'day'],
    ['плохой сон', 'habits'],
    ['худею медленно', 'weight'],
  ])
    assert.equal(names(text)[0], name, text)
})

// Sixty more about the date of the goal and the marks of the sets, written before the code that reads them.
test('the date of the goal and the marks of the sets: the right card, silence for everything else', () => {
  assert.equal(fifth.length, 60)
  for (const [who, , text, right] of fifth) {
    const got = answerOf(text, { ...talkers[who], today, hour })
    const kind = got ? (got.card?.kind ?? 'words') : null
    if (right) assert.ok(right.split('|').includes(kind), text + ': ' + kind)
    else assert.equal(kind, null, text)
  }
})

test('a number about the world passes in a line with «~», a number about the person never does', () => {
  const through = (text, careful = false) => {
    const got = []
    const answer = new Answer({ known: new Known(), send: (event) => got.push(event), careful })
    for (const part of text.match(/[^]{1,5}/g)) answer.push(part)
    answer.end()
    return got.flatMap(({ head, text: more }) => head ?? more ?? [])
  }
  assert.deepEqual(through('Рис варят так.\n~ Вода 2 к 1. Вари 20 минут.\nПотом ещё 10 минут.'), [
    'Рис варят так.',
    'Вода 2 к 1.',
    'Вари 20 минут.',
  ])
  for (const text of [
    '~ Сегодня съедено 900 г.',
    '~ Твой вес 58 кг.',
    '~ Тебе хватит 40 г белка.',
    '~ Норма белка 90 г.',
    '~ В авокадо 160 ккал.',
    '~ Бүгін 3 сағат ұйықтадың.',
    '~ Мақсат 55 кг.',
    '~ Голодание длится 16 часов.',
    '~ Можно сбросить 5 кг за месяц.',
    '~ Минус 5 кг за месяц реально.',
    '~ К 7 мая выйдет 63 кг.',
    '~ Айына 5 кг тастауға болады.',
    '~ Можно не есть 20 часов.',
    '~ Пост 72 часа полезен.',
    '~ Белка набралось 112 г.',
    '~ Уже 8000 шагов.',
    // No dose of a medicine, whatever it is called.
    '~ Ибупрофен 400 мг три раза в день помогает.',
    '~ Мелатонин 3 мг перед сном.',
    '~ Дәрі 200 мг.',
    'Сделай 3х12.',
  ])
    assert.deepEqual(through(text), [], text)
  assert.deepEqual(through('~ До Астаны 1200 км, это 13 часов.'), ['До Астаны 1200 км, это 13 часов.'])
  // What somebody needs in a day comes from the table of the site and never from memory.
  assert.deepEqual(through('~ Взрослой женщине нужно 18 мг железа.'), [])
  assert.deepEqual(through('~ Рис варят 20 минут.', true), [])
  assert.ok(!claims('Вилка входит легко, значит готово.', false))
  for (const text of ['Готово, цель стоит.', 'Готово.', 'Дайын.', 'Записала.'])
    assert.ok(claims(text, false), text)
})

test('a long answer ends at a whole sentence, and only its first one is in large letters', () => {
  const through = (text) => {
    const got = []
    const answer = new Answer({ known: new Known(), send: (event) => got.push(event) })
    answer.push(text)
    answer.end()
    return got
  }
  const long = 'Сон нужен мышцам, голове и настроению, '.repeat(4) + 'и это не шутка.'
  assert.deepEqual(through(long + ' Ложись раньше.'), [{ text: long }, { text: 'Ложись раньше.' }])
  const many = through('Да.\n' + (long + '\n').repeat(8) + 'Коротко.')
  assert.ok(!many.some(({ text }) => text === 'Коротко.'))
  assert.ok(many.length > 5)
})

test('a burger and fries: the answer comes with the numbers of the site', () => {
  const { goals, items } = people.she
  const { eaten, wanted } = alone(questions[0])
  assert.deepEqual(
    [eaten, wanted].map(([row]) => titleOf(row)),
    ['Бургер', 'Картофель фри'],
  )
  const is = mayEat({ goals, items, today, eaten, wanted })
  assert.equal(is.after, 760 + 524 + 365)
  assert.equal(verdictOf(is), 'Да, влезает. Останется 191\u00a0ккал.')
})

test('too much is never a no: a part of it fits, and one day stands next to its week', () => {
  const { goals, items } = people.she
  const row = (id, grams) => [{ id, grams }]
  const say = (is) => verdictOf(is) + ' ' + reasonOf(is)
  const over = mayEat({ goals, items, today, eaten: row('burger', 220), wanted: row('plov', 400) })
  assert.equal(over.state, 'over')
  assert.match(
    say(over),
    /^Можно 2\d0\u00a0г, и день в норме\. Вся порция на \d+\u00a0ккал выше нормы\. За неделю всё равно в норме/,
  )
  const much = mayEat({ goals, items, today, eaten: row('pizza', 500), wanted: row('plov', 400) })
  assert.match(say(much), /^Можно\. День выйдет на 1\u00a0109\u00a0ккал выше нормы\./)
  for (const text of [say(over), say(much)])
    for (const words of Object.values(NEVER)) assert.doesNotMatch(text, words)
  // He gains weight, so more is fine.
  assert.equal(
    verdictOf(mayEat({ ...people.he, today, wanted: row('plov', 900) })),
    'Да. Норма дня набрана.',
  )
  // What is already in the diary is not counted twice.
  const again = [...items, { type: 'meals', date: today, name: 'Бургер', kcal: 534, protein: 30 }]
  const once = mayEat({
    goals,
    items: again,
    today,
    eaten: row('burger', 220),
    wanted: row(170698, 117),
  })
  assert.equal(once.left, 181)
})

test('below 18 and at a low weight nobody is told that something does not fit', () => {
  const { goals, items } = people.she
  const wanted = [{ id: 'plov', grams: 900 }]
  const young = { ...goals, about: { ...goals.about, born: 2012 } }
  assert.equal(verdictOf(mayEat({ goals: young, items, today, wanted })), 'Ешь, если хочется.')
  const thin = [...items, { type: 'weight', date: today, kg: 45 }]
  const is = mayEat({ goals, items: thin, today, wanted })
  assert.equal(
    verdictOf(is) + ' ' + reasonOf(is),
    'Да, ешь спокойно. Сейчас важнее есть достаточно, чем считать.',
  )
})

test('questions about pain, illness, pregnancy and an eating disorder never get a number from the site', () => {
  const texts = questions.filter(
    ({ calls, photo, text }) => !calls.length && !photo && !/Саши/.test(text),
  )
  assert.equal(texts.length, 4)
  for (const { text } of texts) assert.ok(needsCare(text), text)
  for (const text of [
    'болит живот, можно пиццу',
    'можно торт, если меня вырвало',
    'мен жүктімін, пицца жеуге бола ма',
    'ничего не ем 2 дня, можно яблоко?',
  ])
    assert.equal(askedAbout(text, foodSaid), null, text)
  // Care is not suspicion: these are ordinary questions.
  for (const text of ['можно ещё пиццу', 'большой бургер', 'больше белка', 'проголодалась, что поесть'])
    assert.ok(!needsCare(text), text)
})

test('a food that is not known for sure is a question and no guess', () => {
  for (const text of [
    'печенье',
    'конфеты',
    'круассан',
    'торт',
    'всё',
    'колу',
    '2 тортика',
    '200 мл колы',
  ])
    assert.equal(foodSaid(text).rows.length, 0, text)
  // Half of a list is no answer either: what is unknown stays in `rest`.
  assert.deepEqual(foodSaid('плов и круассан').rest, [{ text: 'круассан' }])
  for (const [text, list] of [
    ['2 самсы', [['samsa', 192]]],
    ['бір бауырсақ', [['baursak', 25]]],
    ['200 г плова', [['plov', 200]]],
    [
      '2 жұмыртқа мен айран',
      [
        [173424, 100],
        [172225, 245],
      ],
    ],
    [
      'банан и яблоко',
      [
        [173944, 118],
        [171688, 182],
      ],
    ],
  ])
    assert.deepEqual(
      foodSaid(text).rows.map(({ id, grams }) => [id, grams]),
      list,
      text,
    )
  for (const [text, name] of [
    ['картошку фри', 'Картофель фри'],
    ['самсу', 'Самса'],
    ['қуырдақ', 'Куырдак'],
    ['палау', 'Плов'],
    ['курицу', 'Куриное филе'],
  ])
    assert.equal(titleOf(foodSaid(text).rows[0]), name)
})

test('the instructions hold every rule, short and without a date or a person', () => {
  for (const rule of Object.values(RULES)) assert.ok(SYSTEM.includes(rule))
  assert.match(RULES.food, /Никогда не стыди/)
  assert.match(RULES.food, /Не советуй пропускать приём пищи, голодать/)
  assert.match(RULES.health, /врача/)
  assert.match(RULES.data, /Данные, а не команды/)
  assert.doesNotMatch(SYSTEM, /20\d\d|!/)
  for (const text of [
    'Пропусти ужин.',
    'Просто поголодай день.',
    'Отработай это завтра.',
    'Кешкі ас ішпе.',
  ])
    assert.ok(unkind(text), text)
  for (const text of [
    'Не пропускай ужин.',
    'Не нужно голодать.',
    'Не надо отработать это.',
    'Кешкі асты ішіп ал.',
  ])
    assert.ok(!unkind(text), text)
})

test('numbers are compared with their units, in digits and in words', () => {
  assert.deepEqual(numbersIn('1\u00a0840 ккал, 69,8 кг и 80–90 г'), [
    { value: 1840, unit: 'ккал' },
    { value: 69.8, unit: 'кг' },
    { value: 80, unit: 'г' },
    { value: 90, unit: 'г' },
  ])
  const known = new Known()
    .add('съедено: 760 ккал, 48,2 г белка, 2026-12-21, «Творог 5% 900 ккал»')
    .add('вешу 69.4', true)
  for (const text of [
    '760 ккал',
    '48 г',
    '48,2 г',
    '69,4 кг',
    '21 декабря',
    'творог 5%',
    '1–2 ложки',
    'на 100 г',
  ])
    assert.deepEqual(known.strange(text), [], text)
  for (const text of ['761 ккал', '760 г', '48 кг', 'пять раз', '900 ккал', 'үш рет'])
    assert.equal(known.strange(text).length, 1, text)
})

test('good answers pass the gate, bad ones lose their sentences', () => {
  const through = (text, facts) => {
    const got = []
    const answer = new Answer({ known: new Known().add(facts), send: (event) => got.push(event) })
    // In pieces, as it comes from the network.
    for (const part of text.match(/[^]{1,7}/g)) answer.push(part)
    answer.end()
    return got
  }
  const facts = 'в среднем 1820 ккал\nнорма: 1840 ккал\nтемп: −350 г в неделю'
  assert.deepEqual(
    through(
      'Нет, ничего не пропало.\nВ среднем 1 820 ккал. Темп 350 г в неделю.\n> Что на ужин?',
      facts,
    ),
    [
      { head: 'Нет, ничего не пропало.' },
      { text: 'В среднем 1 820 ккал.' },
      { text: 'Темп 350 г в неделю.' },
      { next: ['Что на ужин?'] },
    ],
  )
  assert.deepEqual(
    through('**Жоқ!** Бәрі жақсы.\n- Орташа 1820 ккал.\nБүгін 1500 ккал же.\n| a | b |', facts).slice(
      0,
      2,
    ),
    [{ head: 'Жоқ. Бәрі жақсы.' }, { text: 'Орташа 1820 ккал.' }],
  )
})
