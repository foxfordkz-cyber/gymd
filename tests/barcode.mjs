import test from 'node:test'
import assert from 'node:assert/strict'
import { validCode, checkEnergy, putPack } from '../src/barcode.js'
import { sandbox } from '../src/api.js'
import { cachePacks, offlineProfile, signOut } from '../src/offlineSession.js'
import { goals } from '../server/shared.js'
import { lookup, productOf } from '../server/lookup.js'

const code = '036000291452'
const pack = { code, name: 'Творог', kcal: 130, protein: 17, fat: 5, carbs: 3, grams: 75 }

test('GTIN check digit, lengths, type and leading zeros', () => {
  for (const s of ['96385074', code, '4006381333931', '10012345000017']) {
    assert.ok(validCode(s))
    for (let i = 0; i < s.length; i++) {
      assert.equal(validCode(s.slice(0, i) + ((Number(s[i]) + 1) % 10) + s.slice(i + 1)), false)
    }
  }
  for (const bad of [
    null,
    96385074,
    [code],
    '',
    '0000000',
    '000000000',
    '00000000000',
    '000000000000000',
    '9638 5074',
    '96385074\n',
    '+96385074',
    'abc',
    '１２３４５６７０',
  ])
    assert.equal(validCode(bad), false)
})

test('200 different products, newest first, replacements move to the front', () => {
  const rows = Array.from({ length: 200 }, (_, i) => {
    const stem = String(i).padStart(7, '0')
    const digit = [...'0123456789'].find((d) => validCode(stem + d))
    return { ...pack, code: stem + digit }
  })
  assert.deepEqual(goals({ packs: rows }).packs, rows)
  assert.throws(() => goals({ packs: [...rows, pack] }))
  const list = putPack(rows, pack)
  assert.deepEqual(list, [pack, ...rows.slice(0, 199)])
  const update = { ...rows[1], grams: 25 }
  assert.deepEqual(putPack(list, update), [update, pack, rows[0], ...rows.slice(2, 199)])
})

const n = { 'energy-kcal_100g': '94', proteins_100g: '5', fat_100g: 2, carbohydrates_100g: '14.0' }
const parse = (nutriments, data) => productOf({ nutriments, ...data }, code)
test('only plain limited text and numeric label fields survive; Russian then Kazakh then generic name', () => {
  const data = {
    product_name_ru: ' <b>Йогурт</b>\n\u0000\u202e со сливками ',
    product_name_kk: 'Айран',
    product_name: 'Plain',
    brands: 'Brand',
    serving_quantity: '82,5',
    product_quantity: 300,
    junk: 'secret',
  }
  assert.deepEqual(parse(n, data), {
    status: 1,
    product: { code, name: 'Йогурт со сливками', kcal: 94, protein: 5, fat: 2, carbs: 14, grams: 82.5 },
    warning: false,
    incomplete: false,
  })
  delete data.product_name_ru
  assert.equal(parse(n, data).product.name, 'Айран')
  data.product_name_kk = {}
  assert.equal(parse(n, data).product.name, 'Plain')
  data.product_name = '<img src=x>'
  assert.equal(parse(n, data).product.name, 'Brand')
  assert.equal(parse(n, { product_name: 'Ю'.repeat(121) }).product.name, 'Ю'.repeat(120))
  assert.equal(parse(n, { product_name: [1], brands: 42 }).product.name, '')
  assert.equal(parse(n, { serving_quantity: -10, product_quantity: '200' }).product.grams, 200)
  assert.equal(parse(n, { serving_quantity: '100 г', product_quantity: 10001 }).product.grams, 100)
})

test('kJ conversion, actual zeros and missing values stay distinct', () => {
  assert.equal(parse({ ...n, energy_100g: 418.4 }).product.kcal, 94)
  assert.equal(parse({ energy_100g: '418.4' }).product.kcal, 100)
  assert.equal(parse({ energy_100g: 4000 }).product.kcal, null)
  for (const absent of [null, undefined, false, [], 'x', {}]) {
    const row = parse(absent)
    assert.ok(row.incomplete)
    for (const k of ['kcal', 'protein', 'fat', 'carbs']) assert.equal(row.product[k], null)
  }
  const empty = parse({
    'energy-kcal_100g': '0',
    proteins_100g: 0,
    fat_100g: '0',
    carbohydrates_100g: 0,
  })
  assert.equal(empty.incomplete, false)
  assert.equal(empty.warning, false)
  assert.equal(empty.product.kcal, 0)
  for (const [field, key, max] of [
    ['energy-kcal_100g', 'kcal', 950],
    ['proteins_100g', 'protein', 100],
    ['fat_100g', 'fat', 100],
    ['carbohydrates_100g', 'carbs', 100],
  ]) {
    assert.equal(parse({ [field]: max }).product[key], max)
    for (const bad of [
      null,
      undefined,
      '',
      '  ',
      '12g',
      '1e2',
      '0x10',
      true,
      [],
      [1],
      {},
      NaN,
      Infinity,
      -0.01,
      max + 0.01,
    ]) {
      const row = parse({ ...n, [field]: bad })
      assert.equal(row.product[key], null)
      assert.equal(row.incomplete, key === 'protein' || key === 'kcal')
      assert.equal(row.warning, false)
      assert.equal(row.product[key === 'fat' ? 'carbs' : 'fat'], key === 'fat' ? 14 : 2)
    }
  }
  assert.equal(parse({ ...n, proteins_100g: 89 }).product.protein, 89)
  const bad = parse({ ...n, proteins_100g: 89.1 })
  assert.ok(bad.incomplete)
  assert.deepEqual([bad.product.protein, bad.product.fat, bad.product.carbs], [null, null, null])
  assert.equal(bad.product.kcal, 94)
})

test('4/9/4 warning requires both thresholds to be exceeded', () => {
  const warn = (kcal, protein) => checkEnergy({ kcal, protein, fat: 0, carbs: 0 })
  assert.equal(warn(200, 37.5), false)
  assert.equal(warn(200, 37), true)
  assert.equal(warn(100, 35), false)
  assert.equal(warn(100, 36), true)
  assert.equal(warn(0, 11), true)
  assert.equal(parse({ ...n, 'energy-kcal_100g': 200 }).warning, true)
})

test('unknown, upstream outages, bad JSON, wrong product, and timeouts are distinguished', async (t) => {
  const timeout = t.mock.method(AbortSignal, 'timeout', () => new AbortController().signal)
  const upstream = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }))
  const miss = await lookup(code)
  assert.equal(miss.status, 404)
  assert.deepEqual(await miss.json(), { status: 0 })
  assert.deepEqual(timeout.mock.calls[0].arguments, [5000])
  for (const response of [
    new Response('error', { status: 500 }),
    new Response('bad'),
    ...[
      null,
      {},
      { status: 1 },
      { status: 1, product: [] },
      { status: 1, product: { code: '96385074' } },
    ].map((data) => Response.json(data)),
    null,
  ]) {
    upstream.mock.mockImplementation(async () => {
      if (!response) throw new DOMException('secret', 'TimeoutError')
      return response
    })
    await assert.rejects(lookup(code), (e) => e.status === 502 && !e.message.includes('secret'))
  }
})

test('the demo uses only its own memory and a synthetic label', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => {
    throw Error()
  })
  const { me, api } = sandbox()
  await assert.rejects(api('barcode?code=96385075'))
  const result = await api('barcode?code=' + code)
  assert.equal(result.product.code, code)
  assert.equal(result.product.name, (await api('barcode?code=96385074')).product.name)
  const { entry } = await api('entries', { type: 'meals', pack })
  assert.equal('pack' in entry, false)
  assert.deepEqual(me.goals.packs, [pack])
  assert.equal(sandbox().me.goals.packs, undefined)
  assert.equal(fetch.mock.callCount(), 0)
})

test('offline launch restores labels for the active account alone and sign-out clears them', async (t) => {
  const files = new Map([['gymd-active', 'a']])
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => files.get(k) ?? null,
      setItem: (k, v) => files.set(k, v),
      removeItem: (k) => files.delete(k),
    },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  cachePacks('a', [pack])
  assert.deepEqual(offlineProfile().me.goals, { packs: [pack] })
  files.set('gymd-active', 'b')
  cachePacks('a', [])
  assert.deepEqual(offlineProfile().me.goals, { packs: [] })
  files.set('gymd-active', 'a')
  assert.deepEqual(offlineProfile().me.goals.packs, [pack])
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: true }))
  await signOut('a', 0)
  assert.equal(offlineProfile(), undefined)
  assert.doesNotMatch(JSON.stringify([...files]), /96385074|036000291452/)
})
