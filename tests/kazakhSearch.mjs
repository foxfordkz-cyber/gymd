import assert from 'node:assert/strict'
import test from 'node:test'

// The language is chosen when the site opens, so it has to be there before the modules.
globalThis.localStorage = { getItem: (key) => (key === 'gymd-lang' ? '"kk"' : null), setItem() {} }
globalThis.document = { documentElement: {}, title: '' }
const { prepare, t } = await import('../src/lang.js')
await prepare()
const { dishNames, foodNames } = await import('../src/micro.js')
const { findFoods, shortName } = await import('../src/plateFoods.js')

test('the shelf in Kazakh finds every food by the name it shows, from the second letter on', () => {
  assert.equal(t('Мёд'), 'Бал')
  const lost = []
  for (const { id, name } of [...dishNames, ...foodNames].filter((food) => food.id !== 0))
    for (const shown of new Set([t(name), t(shortName(id))]))
      for (let typed = 2; typed <= shown.length; typed++)
        if (!findFoods(shown.slice(0, typed)).includes(id))
          lost.push(shown.slice(0, typed) + ': ' + name)
  assert.deepEqual(lost, [])
})

test('a short word does not find a longer one that only begins like it', () => {
  const names = (query) => findFoods(query).map((id) => t(shortName(id)))
  // Ice cream, celery and the dishes of fish begin with the word for honey, and honey stays first.
  assert.deepEqual(names('бал'), [
    'Бал',
    'Балмұздақ',
    'Балдыркөк',
    'Балық сорпасы',
    'Балық котлеті',
    'Балық таяқшалары',
    'Балқытылған ірімшік',
  ])
  assert.equal(names('шарап')[0], 'Шарап')
  assert.ok(!names('балық').includes('Бал'))
  assert.ok(!names('ет').includes('Омлет'))
  assert.ok(!names('нан').includes('Банан'))
  assert.ok(!names('сүт').includes('Су'))
})
