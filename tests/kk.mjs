import assert from 'node:assert/strict'
import test from 'node:test'
import { catalog, groups, muscleNames, programs } from '../src/catalog.js'
import words from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { dishNames, foodNames } from '../src/micro.js'
import { groupNames, shortName } from '../src/plateFoods.js'
import { translator } from '../src/translate.js'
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

test('a goal with a date keeps its day whole in every month', () => {
  const months = Object.entries(calendar).filter(([ru]) => /^\{\} [а-я]{3,}$/.test(ru))
  const long = months.filter(([ru]) => /[ая]$/.test(ru)).map((pair) => pair.map((s) => s.slice(3)))
  assert.equal(long.length, 12)
  const flat = (text) => say(text).replaceAll('\u00a0', ' ')
  for (const [ru, kk] of long)
    for (const year of ['', ' 2028']) {
      const [day, own] = [`20 ${ru}${year}`, `20 ${kk}${year}`]
      assert.equal(flat(`63,5 кг к ${day}`), `${own} күніне 63,5 кг`)
      assert.equal(flat(`Держать 63 кг до ${day}`), `${own} күніне дейін 63 кг ұстау`)
      assert.equal(flat(`Путь к ${day}`), `${own} күніне дейінгі жол`)
      assert.equal(flat(`Перенести на ${day}`), `${own} күніне ауыстыру`)
      assert.equal(flat(`До цели 7 кг: 63 кг к ${day}.`), `Мақсатқа 7 кг қалды: ${own} күніне 63 кг.`)
    }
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
