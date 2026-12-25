import assert from 'node:assert/strict'
import test from 'node:test'
import { readFood } from '../src/foodText.js'
import { onPlate } from '../src/micro.js'
import { moreDishes } from '../src/moreDishes.js'

const read = (text) => Object.fromEntries(readFood(text).rows.map(({ id, grams }) => [id, grams]))
const same = (list) => {
  for (const [text, want] of list) assert.deepEqual(read(text), want, text)
}

// Calories, protein, fat and carbohydrates of 100 g as the page of tools/portionSources.mjs prints them. The
// fruit salad and the miso soup are counted from their foods.
const PRINTED = {
  solyanka: [65.9, 4.52, 4.63, 1.54],
  harcho: [84, 5, 4.5, 6],
  gribsup: [42, 1.5, 2, 4.5],
  chechsup: [53.6, 2.3, 2.2, 6.2],
  kespe: [66.1, 2.6, 3.8, 5.43],
  molsup: [67.1, 2.75, 2.27, 8.93],
  bulon: [33.3, 3.23, 1.52, 1.41],
  miso: [24.4, 2.1, 0.9, 2.2],
  grek: [153, 4.1, 13.7, 3.3],
  shuba: [173.7, 5.8, 13.9, 6.2],
  krab: [165.2, 3.3, 8, 20],
  mimoza: [195.1, 9, 15.3, 5.4],
  hinkali: [203, 9.5, 9, 21],
  dolma: [154, 8.7, 10.4, 6.4],
  hachapuri: [276, 11.5, 14, 26],
  vok: [163, 9, 3, 25],
  filadelfia: [212.2, 5.5, 10, 25],
  tushenka: [213, 15, 17, 0],
  otbivnaya: [278.9, 18.5, 17.5, 12.9],
  funchoza: [149.7, 0.66, 8.49, 17.9],
  talkan: [360.4, 10.3, 1.8, 78],
  perepel: [158, 13.05, 11.1, 0.41],
}

test('a recipe gives the numbers that its source prints', () => {
  const unprinted = moreDishes.map(({ id }) => id).filter((id) => !PRINTED[id])
  assert.deepEqual(unprinted, ['frukt'])
  for (const [id, [kcal, protein, fat, carbs]] of Object.entries(PRINTED)) {
    const food = onPlate(id)
    assert.ok(Math.abs(food.kcal - kcal) <= Math.max(3, kcal * 0.05), `${id} ${food.kcal} kcal`)
    for (const [name, want] of Object.entries({ protein, fat, carbs }))
      assert.ok(Math.abs(food[name] - want) <= Math.max(1.1, want * 0.02), `${id} ${name} ${food[name]}`)
  }
})

test('the new dishes are read with their weight and their pieces', () => {
  same([
    ['солянка 300 г', { solyanka: 300 }],
    ['суп из чечевицы 250 г', { chechsup: 250 }],
    ['суп с грибами', { gribsup: 300 }],
    ['домашняя лапша 300 г', { kespe: 300 }],
    ['филадельфия 4 штуки', { filadelfia: 128 }],
    ['перепелиные яйца 3 шт', { perepel: 27 }],
    ['хинкали 200 г', { hinkali: 200 }],
    ['салат греческий 250 г, кусочек лаваша', { grek: 250, 174924: 29 }],
    ['хлопья 50 г', { 174648: 50 }],
    // What is in the wok or in the soup is no food of its own.
    ['вок с курицей 350 г', { vok: 350 }],
    ['суп грибной со сливками 300', { gribsup: 300 }],
    // Beside dumplings the cream is one.
    ['вареники со сливками', { vareniki: 228, 170857: 15 }],
  ])
})

test('what is beside a new dish stays, what the recipe has is not counted twice', () => {
  same([
    ['греческий салат с фетой', { grek: 200 }],
    ['греческий салат с курицей', { grek: 200, 171477: 150 }],
    ['бульон с яйцом', { bulon: 300, 173424: 50 }],
    ['молочный суп с лапшой', { molsup: 250 }],
    ['суп-пюре из тыквы', { chicksoup: 350 }],
    ['хинкали с бараниной 6 шт', { hinkali: 240 }],
    ['долма 5 штук', { dolma: 220 }],
  ])
  // A roll is no cream cheese and miso paste is no pasta.
  for (const text of ['сыр филадельфия 30 г', 'мисо паста 20 г', 'две сосиски в тесте']) {
    const { rows, rest } = readFood(text)
    assert.deepEqual([rows.length, rest.length], [0, 1], text)
  }
  assert.deepEqual(
    ['говяжий бульон', 'вок с говядиной', 'удон'].map((text) => readFood(text).rows[0].said.head),
    ['Бульон', 'Вок', 'Удон'],
  )
})

test('bread without a unit is grams when nobody eats so many slices', () => {
  same([
    ['хлеб 50', { 174924: 50 }],
    ['хлеб 2', { 174924: 58 }],
    ['лаваш 60', { 174924: 60 }],
  ])
})

test('the new dishes are read in Kazakh', () => {
  same([
    ['жасымық сорпасы 300 г', { chechsup: 300 }],
    ['үй кеспесі тауықпен 300 г', { kespe: 300 }],
    ['жеміс салаты 200 г', { frukt: 200 }],
    ['бөдене жұмыртқасы 5 дана', { perepel: 45 }],
    ['тауық кеспе 300 г', { kespe: 300 }],
    ['сүтті кеспе 250 г', { molsup: 250 }],
    ['краб салаты 150 г', { krab: 150 }],
    ['талқан 3 қасық сүтпен', { talkan: 45, 172217: 244 }],
    // A salad of carrots is a salad, not one carrot.
    ['сәбіз салаты', { 170393: 100 }],
    ['сәбіз 2 дана', { 170393: 122 }],
  ])
})

test('the app asks how much it was when no usual amount can be named', () => {
  for (const text of ['хачапури по-аджарски', 'половина лаваша', '2 лаваша', 'хачапури, хачапури']) {
    const { rows, ask } = readFood(text)
    assert.deepEqual(rows, [], text)
    assert.ok(ask.length && ask.every(({ why }) => why === 'amount'), text)
  }
  same([
    ['1 хачапури', { hachapuri: 450 }],
    ['хачапури на двоих', { hachapuri: 225 }],
    ['лаваш 100 г', { 174924: 100 }],
  ])
})

test('a slice is a slice and what lies on a toast is no plate of it', () => {
  same([
    ['кусок вареной колбасы', { 172968: 28 }],
    ['3 ломтика колбасы', { 172968: 84 }],
    ['2 сосиски', { 172968: 104 }],
    ['яйцо пашот на тосте с авокадо', { 173424: 50, 174924: 29, 171705: 100.5 }],
    ['авокадо', { 171705: 201 }],
  ])
})
