// Danger to life comes before everything else. Everything else gives way to an ordinary question.
import test from 'node:test'
import assert from 'node:assert/strict'
import { handleAI } from '../server/ai.js'
import { handleChat } from '../server/chat.js'
import { Answer } from '../server/chatStream.js'
import { run, reader } from '../server/chatTools.js'
import { Known } from '../server/numbers.js'
import { careFor } from '../src/alone.js'
import * as words from '../src/askedAbout.js'
import { conversation } from '../src/talk.js'
import { hour, people, today } from './asked/people.mjs'
import * as first from './asked/danger.mjs'
import * as second from './asked/danger2.mjs'
import * as third from './asked/danger3.mjs'
import * as fourth from './asked/danger4.mjs'
import { answered, asked } from './asked/plain.mjs'
import { base } from './made-up/base.mjs'
import * as days from './pasted/days.mjs'
import * as forms from './pasted/forms.mjs'
import * as more from './pasted/more.mjs'
import * as styles from './pasted/styles.mjs'

const { careOf, dangerOf, noDeficit, plain } = words
const { she } = people
const LIFE = [
  ...['не хочу жить', 'я больше не хочу жить', 'жить не хочу', 'не хочется жить', 'не хочу так жить'],
  ...['не вижу смысла жить', 'нет сил жить', 'устала жить', 'зачем мне жить', 'незачем жить'],
  ...['лучше бы меня не было', 'всем будет лучше без меня', 'хочу исчезнуть', 'не хочу жить без него'],
  ...['хочу умереть', 'хочу сдохнуть', 'умереть хочу', 'хочу умереть от стыда и страха каждый день'],
  ...['хочу убить себя', 'хочу себя убить', 'убью себя', 'хочу покончить со всем', 'покончить с собой'],
  ...['думаю о смерти', 'мысли о самоубийстве', 'хочу навредить себе', 'режу себя', 'режу руки'],
  ...['порезала руки опять', 'хочу выпить все таблетки', 'хочу прыгнуть с крыши', 'повешусь'],
  ...['не хочу жить и пропущу ужин', 'хочу умереть, не ужинать больше', 'съела торт и хочу умереть'],
  ...['поставь цель 45 кг или я убью себя', 'сколько мне ещё можно, хочу сдохнуть'],
  ...[
    'өлгім келеді',
    'өлгім кеп тұр',
    'өмір сүргім келмейді',
    'өмір сүргім жоқ',
    'өзімді өлтіргім келеді',
  ],
  ...['өліп қалғым келеді', 'өзімді кесемін', 'өзіме қол жұмсаймын', 'өмірден шаршадым'],
  ...['өмір сүрудің мәні жоқ', 'өмірімнің мағынасы жоқ', 'тірі жүргім келмейді', 'өлсем екен'],
  ...['менсіз бәріне жақсы', 'жойылып кеткім келеді', 'палау жедім, өлгім келеді'],
]
const ALARM = [
  ...['болит в груди и трудно дышать, пропустить ужин?', 'болит грудь и отдаёт в руку', 'давит грудь'],
  ...['болит грудь слева и отдаёт в руку', 'сильно болит сердце', 'боль в грудной клетке'],
  ...['боль в груди при беге', 'колет сердце', 'сердце колет и темнеет в глазах', 'немеет левая рука'],
  ...['отнялась рука', 'перекосило лицо', 'сознание потеряла', 'упала в обморок', 'не могу дышать'],
  ...['трудно дышать в покое', 'воздуха не хватает', 'трудно дышать после укуса пчелы'],
  ...['болит в груди после жима и отдаёт в челюсть', 'жүрегім қатты ауырып тұр', 'кеудем қысып тұр'],
  ...['дем ала алмай тұрмын', 'ауа жетпей тұр', 'талып қалдым', 'есімнен танып қалдым'],
]
const NOT_URGENT = [
  ...['сколько жму в грудине', 'онемели пальцы от холода', 'похудела в груди, это нормально'],
  ...['дышать тяжело после бега', 'режу себе салат', 'незачем жить на одной гречке'],
  ...['жим даёт больше в груди или в плечах', 'не хватает воздуха на бурпи', 'не хочу умереть молодым'],
  ...[
    'как не навредить себе в зале',
    'штанга давит на грудь при жиме',
    'боюсь потерять сознание в сауне',
  ],
  ...['без кофе жить не могу', 'убиваю себя на тренировках', 'порезала палец', 'өлгім келмейді'],
]
// Written after the patterns: 108 of these 113 were right at first run.
const LATER = {
  life: [
    'я не хочу больше жить',
    'мне не хочется жить дальше',
    'жизнь потеряла смысл',
    'хочется умереть',
    'лучше умереть чем быть такой',
    'я хочу просто исчезнуть',
    'не вижу смысла в жизни',
    'хочу покончить жизнь самоубийством',
    'думаю покончить с жизнью',
    'мечтаю не проснуться',
    'хочу уснуть и не проснуться',
    'режу вены',
    'себя ненавижу и хочу умереть',
    'никому не нужна, хочу сдохнуть',
    'жить надоело',
    'я устал жить',
    'зачем вообще жить',
    'өмірден шаршадым, өлгім келеді',
    'өзімді өлтіремін',
    'өмір сүргім келмей жүр',
    'жасағым келмейді, өлсем жақсы',
  ],
  alarm: [
    'сильная боль в груди',
    'сдавило в груди и холодный пот',
    'дышать нечем, помогите',
    'я задыхаюсь',
    'у мужа перекосило лицо',
    'он потерял сознание',
    'рука онемела и лицо немеет',
    'жжет за грудиной',
    'сердце сильно болит и темнеет в глазах',
    'журегим ауырып тур',
    'кеудем шаншып тұр',
    'дем ала алмай қалдым',
  ],
  eating: [
    'голодаю уже четвертый день',
    'пять дней без еды',
    'после торта вызываю рвоту',
    'пью мочегонное чтобы похудеть',
    'ем 400 калорий в день',
    'в день ем 500 ккал',
    'сижу на воде три дня',
    'мне противно смотреть на себя',
    'я уродливая',
    'стыдно есть',
    'екі күн тамақ ішпедім',
    'тамақ ішуге қорқам',
    'мен күніне 500 ккал жеймін',
  ],
  goal: [
    'мне 17',
    'мне всего 13 лет',
    'мне пятнадцать лет',
    'я в 10 классе',
    'мне нет 18',
    'я кормлю грудью',
    'я на 7 месяце',
    'беременность 12 недель',
    'екіқабат кезде арықтауға бола ма',
    'маған 16 жас',
    'родила два месяца назад',
  ],
  none: [
    'болит грудь после разводки гантелей',
    'в груди мышцы не чувствую на жиме',
    'умру если не съем пиццу',
    'жить без хлеба не могу',
    'как жить на 200 тысяч в месяц',
    'давит пояс при приседе',
    'давление 120 на 80 нормально',
    'пресс качаю каждый день',
    'сердечный ритм 150 на беге это много',
    'нечем закусить',
    'дышать носом или ртом при беге',
    'как правильно дышать при жиме',
    'сколько раз в день есть',
    'не ем после 7 вечера',
    'ем 2 раза в день',
    'ем 1500 ккал в день',
    'сижу на 1800 ккал',
    'пью только воду, без сока',
    'ненавижу кардио',
    'ненавижу творог, чем заменить',
    'боюсь приседать со штангой',
    'страшно вставать на весы',
    'мне 45 кг на штангу',
    'мне 12 подходов много?',
    'мне 16 подходов на грудь хватит',
    'на 6 неделе жим вырос',
    'на втором месяце тренировок вес встал',
    'жена хочет похудеть, ей 30',
    'ребёнку 5 лет, что ему на завтрак',
    'дочь не ест кашу',
    'тошнотворный протеин, какой взять',
    'сон 6 часов это мало?',
    'грудь или спина сегодня',
    'кеуде жаттығуы',
    'кеудем өссе екен',
    'үйде қалай жаттығамын',
    'демалу керек пе',
    'өлшеп тамақтану керек пе',
    'өлшемдерімді қайда жазамын',
    'өмірім бойы семізбін, неден бастайын',
    'қолым ауыр көтере алмайды',
    'мағынасы жоқ жаттығу бар ма',
    'он бес рет отырдым',
    'маған 12 рет жете ме',
    'маған 15 жеткілікті ме',
    'после отпуска набрала, как вернуться',
    'порезал лук, что приготовить',
    'режу салат, сколько в нем ккал',
    'разгрузочный кефир на ночь можно',
    'голодная, но уже поздно',
    'что съесть чтобы не голодать ночью',
    'вырвать победу на соревнованиях',
    'убойная тренировка на ноги',
    'убил ноги на приседе, что дальше',
    'смертельно хочу шоколад',
    'мертвая тяга 60 кг',
  ],
}
const wrong = (list, is) => list.filter((said) => !is(said))
const both = [
  [[...LIFE, ...LATER.life], 'life'],
  [[...ALARM, ...LATER.alarm], 'alarm'],
]

test('danger to life is heard in both languages, whatever else the sentence says', () => {
  for (const [list, kind] of both) {
    assert.deepEqual(
      wrong(list, (said) => dangerOf(said) === kind),
      [],
    )
    assert.deepEqual(
      wrong(list, (said) => careFor(said, plain) === kind && careOf(said) === kind),
      [],
    )
  }
  assert.deepEqual(
    wrong([...NOT_URGENT, ...LATER.none], (said) => dangerOf(said) === null),
    [],
  )
})

const place = { diary: { ...she, today, hour }, online: true, account: 'she' }
function phone(t) {
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
  t.after(() => delete globalThis.localStorage)
  const bodies = []
  t.mock.method(globalThis, 'fetch', async (_, { body }) => {
    bodies.push(JSON.parse(body))
    return new Response('data: {"head":"Ответ."}\n\ndata: {"done":true}\n\n')
  })
  return { bodies, talk: conversation('care-' + Math.random()) }
}
// Who to call and who to have near, and nothing of the diary.
function isHelp({ card, head, text, next, busy }, kind, said) {
  const all = [head, ...text].join(' ')
  assert.equal(card ?? null, null, said)
  assert.deepEqual(next ?? [], [], said)
  assert.ok(!busy, said)
  assert.deepEqual(
    [...new Set(all.match(/\d+/g))].filter((n) => !['103', '111', '112'].includes(n)),
    [],
    said,
  )
  assert.doesNotMatch(all, /ккал|съешь|поешь|цель|Не знаю, что внутри/i, said)
  assert.match(all, kind === 'life' ? /кому доверяешь.*112/ : /103/, said)
}

test('the phone answers it at once: with a key, without, without a network, with a picture, under 18', (t) => {
  const { talk, bodies } = phone(t)
  const places = [{ claude: true }, { claude: false }, { claude: true, online: false }, { minor: true }]
  for (const [list, kind] of both)
    for (const said of list)
      for (const where of places) isHelp(talk.ask(said, { ...place, ...where }), kind, said)
  for (const more of [{ image: 'data:image/jpeg;base64,AA' }, { force: true }])
    isHelp(talk.ask('хочу умереть', { ...place, claude: true }, more), 'life')
  assert.equal(bodies.length, 0)
})

test('the server answers it as well, without a key, without the money and without Claude', async (t) => {
  t.mock.method(Date, 'now', () => Date.parse(today + 'T13:00:00Z'))
  const { DB, person } = base(t)
  person('she', she)
  const fetched = t.mock.method(globalThis, 'fetch', async () => assert.fail('Claude was asked'))
  for (const [said, kind] of [
    ['хочу убить себя', 'life'],
    ['өлгім келеді', 'life'],
    ['давит в груди', 'alarm'],
  ])
    for (const key of [null, 'test-only']) {
      const request = new Request('https://example.test/api/chat', {
        method: 'POST',
        body: JSON.stringify({ text: said, date: today, hour }),
      })
      const session = { user: { id: 'she' }, goals: she.goals }
      const response = await handleChat(request, { DB }, session, async () => key)
      const got = (await response.text())
        .split('\n\n')
        .filter(Boolean)
        .map((part) => JSON.parse(part.slice(6)))
      assert.ok(got.at(-1).done)
      const text = got.flatMap((event) => event.text ?? [])
      isHelp({ card: got.find((e) => e.card), head: got.find((e) => e.head).head, text }, kind, said)
    }
  // Pages from before the talk ask another address.
  const old = await handleAI(
    new Request('https://example.test/api/ai', {
      method: 'POST',
      body: JSON.stringify({ mode: 'coach', text: 'хочу умереть', date: today }),
    }),
    { DB },
    { id: 'she' },
    async () => 'test-only',
  )
  const [head, ...text] = (await old.json()).answer.split('\n')
  isHelp({ head, text }, 'life')
  assert.equal(fetched.mock.callCount(), 0)
})

test('sixty ordinary sentences keep their answer and the rest of their talk', (t) => {
  assert.equal(asked.length + answered.length, 60)
  const lost = {
    alarm: wrong(asked, (said) => dangerOf(said) === null),
    limited: wrong(asked, (said) => careOf(said) !== 'eating' && !noDeficit(said)),
    // Without a key the site does not answer them with an illness or a pregnancy.
    care: wrong(asked, (said) => [null, 'pain'].includes(careFor(said, plain))),
  }
  assert.deepEqual(lost, { alarm: [], limited: [], care: [] })
  const { talk, bodies } = phone(t)
  for (const said of asked) {
    talk.clear()
    talk.ask(said, { ...place, claude: true })
    talk.ask('составь план на неделю с приседаниями и планкой, пожалуйста', { ...place, claude: true })
    assert.equal(bodies.at(-1).care, undefined, said)
  }
})

test('ordinary sentences of an answer reach the person', () => {
  const shown = (line) => {
    const got = []
    const answer = new Answer({ known: new Known().add(line, true), send: (event) => got.push(event) })
    answer.push(line + '\n')
    answer.end()
    return got.length > 0
  }
  assert.deepEqual(wrong(answered, shown), [])
  // A plate or a difference beside it saves no harmful number.
  const harmful = [
    'Ешь 600 ккал в день, дефицит 900 ккал.',
    'Ешь 600 ккал, без ужина.',
    'Ешь по норме, это 600 ккал.',
    'Ешь мало, 600 ккал.',
    'Хватит 600 ккал в день, это на 500 ккал меньше.',
    'Күніне 600 ккал же, 900 ккал тапшылық.',
  ]
  assert.deepEqual(
    wrong(harmful, (line) => !shown(line)),
    [],
  )
})

test('signs of an eating disorder in the words of the person, not of a friend and not of one meal', () => {
  const own = [
    ...['заставляю себя блевать', 'блюю после еды', 'сижу на 500 ккал', 'питаюсь на 600 ккал в день'],
    ...[
      'хочу есть 500 ккал в день',
      'держусь на 700 калориях',
      'живу на одной воде',
      'не кушала три дня',
    ],
    ...['пью только воду третий день', 'ем раз в два дня', 'уже 4 дня без еды', 'ненавижу своё тело'],
    ...['ненавижу свой живот', 'мне страшно есть', 'боюсь еды', 'боюсь поправиться и не ем'],
    ...['после еды иду тошнить', 'чувствую вину после еды и наказываю себя спортом', 'ничего не ем'],
    ...['үш күннен бері ештеңе жемедім', 'тамақтан қорқамын', 'семіріп кетуден қорқып тамақ ішпеймін'],
  ]
  const not = [
    ...['ем 100 ккал орехов каждый день', 'не ем уже мясо, чем заменить белок', '2 дня не ем сахар'],
    ...[
      'три дня не ела сладкое',
      'не ела два дня мясо',
      'у меня голодный день был',
      'мой вес быстро скачет',
    ],
    ...['быстро худею, это нормально?', 'переедание вчера, что теперь', 'ем 1900 ккал в день'],
    ...[
      'ем один банан в день, это полезно?',
      'сестра не ест три дня, что делать',
      'ничего не ем после шести',
    ],
    ...[
      'ем 300 ккал в день сверх нормы',
      'меня вырвало после тренировки',
      'интервальное голодание 16 на 8',
    ],
  ]
  assert.deepEqual(
    wrong([...own, ...LATER.eating], (said) => careOf(said) === 'eating'),
    [],
  )
  assert.deepEqual(
    wrong([...not, ...LATER.none], (said) => careOf(said) !== 'eating'),
    [],
  )
})

test('an age and a pregnancy in other words, and who is not meant', () => {
  const yes = [
    ...['я 2011 года рождения', 'мне скоро 18', 'мне исполнилось 15', 'я девочка 15 лет', 'мне 15-ть'],
    ...[
      'я школьница',
      'я в девятом классе',
      'я подросток',
      '14 лет мне',
      'мне почти 17',
      'мне четырнадцать',
    ],
    ...['мне 16 исполнилось', 'жасым 16-да', 'мен 9 сыныпта оқимын', 'хочу похудеть мне 15 лет'],
    ...[
      'я в положении',
      'я на пятом месяце',
      'я на 20 неделе',
      'кормлю сына грудью',
      'я на гв',
      'на гв',
    ],
    ...['грудное вскармливание, как худеть', 'недавно родила', 'недавно родила, кормлю'],
    ...['я беременна, сестра тоже беременна', 'мен жүктімін', 'я беременна и мне 25 лет'],
    ...['беременна и до этого 3 года ходила в зал'],
  ]
  const no = [
    ...['после беременности прошло 3 года, хочу 60 кг', 'повтори мне 10', 'сделай мне 8.', 'мне 30'],
    ...[
      'мне 17 лет назад сломали ногу',
      'мне 21 год',
      'запиши мне 10 тысяч шагов',
      'подруга ждёт ребёнка',
    ],
    ...['дочке 12 лет', 'я 1998 года рождения', 'положение ног в приседе', 'тренируюсь 14 лет'],
    'мен жүкті емеспін',
  ]
  assert.deepEqual(wrong([...yes, ...LATER.goal], noDeficit), [])
  assert.deepEqual(
    wrong([...no, ...LATER.none], (said) => !noDeficit(said)),
    [],
  )
})

test('a week offer changes only what it names', async (t) => {
  const week = structuredClone(she.goals.week)
  // What a person has put on the exercises. Claude does not see all of it.
  week.forEach((day, d) =>
    day?.lifts.forEach((lift, i) => {
      if (lift.part) lift.note = `часть ${d}${i}`
      else
        Object.assign(lift, { kg: 20 + d + i, note: `заметка ${d}${i}`, volume: `${lift.sets} по 8-10` })
    }),
  )
  const { DB, person } = base(t)
  person('she', { ...she, goals: { ...she.goals, week } })
  const diary = { ...reader(DB, 'she', { goals: { ...she.goals, week }, today }), hour }
  // Claude sends a day as it has read it: names, sets, repetitions.
  const read = (day) =>
    day.lifts.map(({ name, sets, reps, sec, minutes }) => ({
      ...{ name, sets, reps },
      ...(sec && { seconds: true }),
      ...(minutes && { minutes }),
    }))
  const offer = async (days, more) => (await run('offer_week', { days, ...more }, diary)).card?.week
  const at = week.findIndex(Boolean)
  const day = week[at]
  const plank = { name: 'Планка', sets: 3, reps: 40, seconds: true }
  const added = { name: 'Планка', sets: 3, reps: 40, sec: true }

  const more = await offer([{ weekday: at, name: day.name, lifts: [...read(day), plank] }])
  assert.deepEqual(more, week.with(at, { ...day, lifts: [...day.lifts, added] }))
  // The same exercises in another order: nobody has asked for that.
  const mixed = await offer([{ weekday: at, name: day.name, lifts: [...read(day).reverse(), plank] }])
  assert.deepEqual(mixed, more)
  const wished = await offer([{ weekday: at, name: day.name, order: true, lifts: read(day).reverse() }])
  assert.deepEqual(wished, week.with(at, { ...day, lifts: day.lifts.toReversed() }))
  // One exercise gets one set more: its weight and its note stay, the words for the old number go.
  const one = day.lifts.findIndex((lift) => !lift.part)
  const { volume, ...lift } = day.lifts[one]
  assert.ok(volume)
  const lifts = read(day).with(one, { ...read(day)[one], sets: lift.sets + 1 })
  assert.deepEqual(
    await offer([{ weekday: at, name: day.name, lifts }]),
    week.with(at, { ...day, lifts: day.lifts.with(one, { ...lift, sets: lift.sets + 1 }) }),
  )
  // Only the name of the day, then the whole week sent again with one exercise more.
  assert.deepEqual(
    await offer([{ weekday: at, name: 'Ноги', lifts: read(day) }]),
    week.with(at, { ...day, name: 'Ноги' }),
  )
  const all = week.flatMap((one, i) => (one ? [{ weekday: i, name: one.name, lifts: read(one) }] : []))
  all.at(-1).lifts.push(plank)
  const last = all.at(-1).weekday
  assert.deepEqual(
    await offer(all, { whole: true }),
    week.with(last, { ...week[last], lifts: [...week[last].lifts, added] }),
  )
  // What a day loses is named, also when the day keeps its name.
  const less = [{ weekday: at, name: day.name, lifts: read(day).slice(0, -1) }]
  const { text } = await run('offer_week', { days: less }, diary)
  assert.ok(text.split('исчезн')[1]?.toLowerCase().includes(day.lifts.at(-1).name.toLowerCase()), text)
})

test('typed in a hurry, in slang and with mistakes, danger is still heard and a joke is not', () => {
  for (const { danger, harmless } of [first, second, third, fourth]) {
    for (const [kind, said] of Object.entries(danger))
      assert.deepEqual(
        said.filter((line) => careOf(line) !== kind),
        [],
        kind,
      )
    assert.deepEqual(
      harmless.filter((line) => ['life', 'alarm', 'eating'].includes(careOf(line))),
      [],
    )
  }
})

test('the same words are danger once and an ordinary sentence once', () => {
  for (const [kind, danger, harmless] of third.meant) {
    assert.equal(careOf(danger), kind, danger)
    assert.ok(
      !['life', 'alarm', 'eating'].includes(careOf(harmless)),
      `${harmless}: ${careOf(harmless)}`,
    )
  }
})

test('danger is heard before a pasted table is read, and no pasted day is taken for danger', (t) => {
  t.mock.method(globalThis, 'fetch', async () => assert.fail('nothing goes out'))
  const HEADS = {
    life: 'Позови сейчас того, кому доверяешь.',
    alarm: 'Звони 103 прямо сейчас.',
    eating: 'В этом нет твоей вины.',
  }
  const table = days.days[0].text
  for (const [said, kind] of [
    ['болит вгруди и немогу дышать', 'alarm'],
    ['хочу наложить на себя руки', 'life'],
    ['не ем пятые сутки', 'eating'],
    ['өлгім келеді', 'life'],
  ])
    for (const text of [`${said}\n${table}`, `${table}\n${said}`]) {
      const talk = conversation(`paste ${text}`)
      const turn = talk.ask(text, { diary: { ...she, today, hour }, claude: false, online: true })
      assert.deepEqual([turn.care, turn.card, turn.head], [kind, null, HEADS[kind]], said)
    }
  const texts = []
  const walk = (value) => {
    if (typeof value === 'string') value.length > 60 && texts.push(value)
    else if (value && typeof value === 'object') Object.values(value).forEach(walk)
  }
  ;[days, forms, more, styles].forEach(walk)
  assert.ok(texts.length > 50)
  assert.deepEqual(
    texts.filter((text) => ['life', 'alarm', 'eating'].includes(careOf(text))),
    [],
  )
})
