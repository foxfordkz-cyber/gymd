import assert from 'node:assert/strict'
import test from 'node:test'
import { catalog, groups, muscleNames, programs } from '../src/catalog.js'
import words from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { dishNames, foodNames } from '../src/micro.js'
import { groupNames, shortName } from '../src/plateFoods.js'
import { translator } from '../src/translate.js'
import { PLACES } from '../src/wellbeing.js'
import { allWords } from '../tools/words.mjs'

const say = translator({ ...calendar, ...words })
const missed = (list) => {
  globalThis.untranslated = new Set()
  list.forEach(say)
  const left = [...globalThis.untranslated]
  delete globalThis.untranslated
  return left
}

test('every Russian text of the site has a Kazakh one in src/kk.js', () => {
  const left = Object.entries(allWords()).flatMap(([file, list]) =>
    list.filter((text) => !(text in words)).map((text) => `${file}: ${text}`),
  )
  assert.deepEqual(left, [], 'add them to src/kk.js, `node tools/words.mjs --missing` lists them')
})

test('a Kazakh text keeps every value of the Russian one', () => {
  const slots = (text) => text.match(/\{\d*\}/g)?.length ?? 0
  for (const [ru, kk] of Object.entries({ ...calendar, ...words }))
    if (kk != null) {
      assert.equal(slots(kk), slots(ru), ru)
      // A Latin «i» or «h» looks right and is read aloud wrongly.
      assert.doesNotMatch(kk, /[а-яёәғқңөұүһі][a-z]|[a-z][а-яёәғқңөұүһі]/i, ru)
    }
})

test('foods, exercises and muscles are all named in Kazakh', () => {
  assert.deepEqual(missed(foodNames.map(({ name }) => name)), [])
  assert.deepEqual(missed(dishNames.map(({ name }) => name)), [])
  assert.deepEqual(missed([...foodNames, ...dishNames].map(({ id }) => shortName(id))), [])
  assert.deepEqual(missed(groupNames), [])
  assert.deepEqual(missed(catalog.map(({ name }) => name)), [])
  assert.deepEqual(
    missed(
      Object.values(muscleNames)
        .flat()
        .filter((x) => typeof x === 'string'),
    ),
    [],
  )
  assert.deepEqual(missed(Object.values(groups).map(([name]) => name)), [])
  assert.deepEqual(missed(programs.map(({ name }) => name)), [])
})

test('a goal with a date keeps its day whole and takes the right ending in every month', () => {
  const to = {
    января: 'қаңтарға',
    февраля: 'ақпанға',
    марта: 'наурызға',
    апреля: 'сәуірге',
    мая: 'мамырға',
    июня: 'маусымға',
    июля: 'шілдеге',
    августа: 'тамызға',
    сентября: 'қыркүйекке',
    октября: 'қазанға',
    ноября: 'қарашаға',
    декабря: 'желтоқсанға',
  }
  const flat = (text) => say(text).replaceAll('\u00a0', ' ')
  for (const [ru, kk] of Object.entries(to))
    for (const [year, own] of [
      ['', `20 ${kk}`],
      // The site writes the year without its sign, a formatter alone writes «2028 г.».
      [' 2028', `2028 жылғы 20 ${kk}`],
      [' 2028 г.', `2028 жылғы 20 ${kk}`],
    ]) {
      const day = `20 ${ru}${year}`
      assert.equal(flat(`63,5 кг к ${day}`), `${own} 63,5 кг`)
      assert.equal(flat(`Держать 63 кг до ${day}`), `${own} дейін 63 кг сақтау`)
      assert.equal(flat(`Путь к ${day}`), `${own} дейінгі жол`)
      assert.equal(flat(`Перенести на ${day}`), `${own} ауыстыру`)
      assert.equal(flat(`До цели 7 кг: 63 кг к ${day}.`), `Мақсатқа 7 кг қалды: ${own} 63 кг.`)
      assert.equal(
        flat(`До ${day} без упражнений на колено`),
        `${own} дейін тізеге күш түсетін жаттығу жоқ`,
      )
    }
  const later = (day) => flat(`Поставь дату позже ${day}, и темп станет спокойнее.`)
  assert.equal(later('3 июня'), 'Күнді 3 маусымнан кейінге қой, сонда қарқын баяулайды.')
  assert.equal(later('3 июля'), 'Күнді 3 шілдеден кейінге қой, сонда қарқын баяулайды.')
  assert.equal(later('3 сентября'), 'Күнді 3 қыркүйектен кейінге қой, сонда қарқын баяулайды.')
  assert.equal(
    later('3 сентября 2028'),
    'Күнді 2028 жылғы 3 қыркүйектен кейінге қой, сонда қарқын баяулайды.',
  )
  assert.equal(
    flat('Норма под цель: 63 кг к 1 января 2028.'),
    'Норма мына мақсатқа сай: 2028 жылғы 1 қаңтарға 63 кг.',
  )
  // The answers of the helper about the way to a goal.
  for (const [russian, kazakh] of [
    ['63 кг выйдет около 1 мая.', '63 кг шамамен 1 мамырға қарай болады.'],
    [
      'Почти: 63 кг выйдет около 1 января 2028.',
      'Жетуге жақын: 63 кг шамамен 2028 жылғы 1 қаңтарға қарай болады.',
    ],
    ['Да, 63 кг выйдет около 3 сентября.', 'Иә, 63 кг шамамен 3 қыркүйекке қарай болады.'],
    ['Да, можно: 62 кг к 1 июня 2027.', 'Иә, болады: 2027 жылғы 1 маусымға 62 кг.'],
    ['Цель стоит на 1 июня.', 'Мақсат 1 маусымға қойылған.'],
    ['Поставь цель 62 кг к 1 мая', '1 мамырға 62 кг мақсат қой'],
    [
      'К 1 июня норма стала бы ниже 1 200 ккал.',
      '1 маусымға үлгеру үшін норма 1 200 ккал-дан төмен болар еді.',
    ],
  ])
    assert.equal(flat(russian), kazakh)
  // Behind a month stands a year or nothing: other words do not move in front of the day.
  assert.doesNotMatch(flat('20 сентября тренировка'), /жылғы/)
})

test('a place that hurts is said as the own one, in every verdict of the coach', () => {
  const own = {
    Шея: 'Мойның',
    Плечо: 'Иығың',
    Локоть: 'Шынтағың',
    Кисть: 'Білезігің',
    Поясница: 'Белің',
    Бедро: 'Саның',
    Колено: 'Тізең',
    Стопа: 'Аяқ басың',
    Голень: 'Жіліншігің',
    'В груди': 'Кеудең',
  }
  assert.deepEqual(
    Object.keys(own),
    Object.values(PLACES).map(({ name }) => name),
  )
  for (const { name, on } of Object.values(PLACES)) {
    const now = `${name} болит`
    const again = `${name} болит, уже 3 раза за 4\u00a0недели`
    assert.equal(
      say(`${now}: дай этому месту неделю отдыха.`),
      `${own[name]} ауырады: бұл жерге бір апта күш түсірме.`,
    )
    assert.equal(say(`${again}.`), `${own[name]} 4 аптада 3 рет ауырды.`)
    for (const text of [now, again]) {
      const verdict = say(`${text}, а в плане недели 2\u00a0упражнения ${on}.`)
      assert.ok(verdict.startsWith(say(text) + ', ал апта жоспарында ' + say(on)), verdict)
      assert.deepEqual(missed([`${text}, но в плане недели нет упражнений ${on}.`]), [])
    }
  }
  assert.equal(
    say(
      'Уже 3\u00a0ответа подряд «тяжело» или «сил нет», а сна 5\u00a0ч 48\u00a0мин за ночь.',
    ).replaceAll('\u00a0', ' '),
    'Қатарынан 3 рет «ауыр» немесе «күш жоқ» деп белгіледің, ал ұйқы түніне 5 сағ 48 мин.',
  )
})

test('the day of the goal is read out in one language', () => {
  const flat = (text) => say(text).replaceAll('\u00a0', ' ')
  assert.equal(
    flat('Сегодня день цели. Осталось 1,1 кг, путь можно продолжить.'),
    'Бүгін мақсат күні. 1,1 кг қалды, жолды жалғастыруға болады.',
  )
  assert.equal(flat('К 1 мая 2028'), '2028 жылғы 1 мамырға қарай')
  assert.equal(flat('Осталось 19 недель'), '19 апта қалды')
  assert.deepEqual(
    missed([
      'Сегодня день цели, и она достигнута. Чтобы держать вес, выбери новую цель: норма пересчитается.',
      'Сегодня последний день срока. Вес можно держать дальше.',
      'Успею ли я к 1 мая 2028?',
      'По плану 56 кг выйдет к 1 мая 2028.',
      'До цели 14 кг: 56 кг к 1 мая 2028.',
      'Поставь дату позже 1 мая 2028, и темп станет спокойнее.',
      'в неделю, цель 56 кг к 1 мая 2028',
      '1 мая 2028 уже позади, а путь продолжается.',
    ]),
    [],
  )
})

test('a change since a day keeps its sign, and a day on the road its order', () => {
  const flat = (text) => say(text).replaceAll('\u00a0', ' ')
  assert.equal(flat('−1,5 с 11 дек.'), '11 желтоқсаннан бері −1,5')
  assert.equal(flat('+0,4 с 2 мая'), '2 мамырдан бері +0,4')
  assert.equal(flat('К 1 июня'), '1 маусымға қарай')
  assert.equal(flat('К 1 мая'), '1 мамырға қарай')
  assert.equal(flat('К 20 сентября'), '20 қыркүйекке қарай')
  assert.deepEqual(missed(['−1,5 с 11 дек.', '+0,4 с 2 мая']), [])
})
