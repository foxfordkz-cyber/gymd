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
