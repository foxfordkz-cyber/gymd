import assert from 'node:assert/strict'
import test from 'node:test'
import { readFood } from '../src/foodText.js'
import { titleOf } from '../src/plateFoods.js'
import ordinary from './said/ordinary.mjs'

// What a sentence puts on the plate, with the names that the person sees.
const plate = (sentence, mine) =>
  Object.fromEntries(readFood(sentence, mine).rows.map((row) => [titleOf(row), row.grams]))
const same = (list) => {
  for (const [sentence, foods] of list) assert.deepEqual(plate(sentence), foods, sentence)
}

test('a range is its middle, whatever stands between the two numbers', () => {
  for (const amount of [
    ...['100-150 г', '100 - 150 г', '100–150г', '100 — 150 гр', '100...150 г', '100 г - 150 г'],
    ...['от 100 до 150 г', '100 или 150 г', '150-100 г', '125 г'],
  ])
    for (const line of [`${amount} курицы`, `курица ${amount}`, `курица ${amount}, чай`])
      assert.equal(readFood(line).rows[0].grams, 125, line)
  same([
    ['100-150 г ет', { Мясо: 125 }],
    ['екі-үш кесе шай', { Чай: 592.5 }],
    ['две-три котлеты', { Котлеты: 187.5 }],
    ['2-3 яйца', { Яйцо: 125 }],
    ['кола 0,5-1', { Кола: 750 }],
    ['рис 100 г - 150 г курицы', { Рис: 100, 'Куриное филе': 150 }],
    // Two pieces of 100 g each are no range.
    ['яйца 2-100 г', { Яйцо: 100 }],
  ])
})

test('an amount is multiplied only where the person says so', () => {
  same([
    ['гречка 2 по 100 и котлета', { Гречка: 200, Котлеты: 75 }],
    ['2 йогурта х 125 г', { Йогурт: 250 }],
    ['йогурт 125г*2', { Йогурт: 250 }],
    ['йогурт 2×125 г', { Йогурт: 250 }],
    ['сникерс х2', { Сникерс: 100 }],
    ['100+50 г курицы', { 'Куриное филе': 150 }],
    ['1 1/2 стакана молока', { Молоко: 366 }],
    ['2 100 г курицы', { 'Куриное филе': 100 }],
  ])
})

test('a time of the day is no amount', () => {
  same([
    ['сағат 8-де ботқа, 13-те сорпа', { Каша: 234, Сорпа: 300 }],
    ['в 13-00 борщ 300', { Борщ: 300 }],
    ['8:30 каша, 13:00 суп', { Каша: 234, Суп: 350 }],
    ['7 утра кофе, 2 часа дня суп', { Кофе: 200, Суп: 350 }],
  ])
})

// The foods that a sentence is counted as, by their numbers in the table.
const counted = (sentence) => readFood(sentence).rows.map(({ id }) => id)

test('two words that are another food are never counted as one of them', () => {
  for (const [sentence, wrong] of [
    ['салат греческий 250 г', 169249],
    ['греческий салат', 169249],
    ['сельдь под шубой 200 г и 50 г водки', 175117],
    ['селедка под шубой', 175117],
    ['перепелиные яйца 5 шт', 173424],
    ['фаршированный перец 2 шт со сметаной', 170108],
    ['вяленая рыба', 171956],
    ['жеміс салаты 200 г', 169249],
    ['жасымық сорпасы бір тостаған', 'sorpa'],
  ])
    assert.ok(!counted(sentence).includes(wrong), sentence)
  // They stand on the plate or in the rest, but never nowhere.
  for (const sentence of ['салат греческий 250 г', 'перепелиные яйца 5 шт', 'жеміс салаты 200 г']) {
    const { rows, rest } = readFood(sentence)
    assert.equal(rows.length + rest.length, 1, sentence)
  }
})

test('an amount before «сүтпен» belongs to the food before it', () => {
  assert.equal(plate('протеин 1 скуп сүтпен 300 мл')['Сывороточный протеин'], 32)
  assert.equal(plate('протеин бір қасық сүтпен, банан')['Сывороточный протеин'], 30)
  // With no food before it the spoons are sugar.
  same([['екі қасық қантпен шай', { Чай: 200, Сахар: 8.4 }]])
})

test('a Russian word with a Kazakh ending is still the food', () => {
  same([
    ['казы 100 г картошкамен', { Конина: 100, Картофель: 167 }],
    ['торттың бір тілімі', { Торт: 120 }],
    ['бургердің жартысын жедім', { Бургер: 110 }],
    ['асханада гуляшпен макарон', { Гуляш: 100, Макароны: 150 }],
    ['пиццадан 2 тілім жедім', { Пицца: 214 }],
    // Without the Kazakh letters too.
    ['протеин 1 скуп сутпен 300 мл', { 'Сывороточный протеин': 32, Молоко: 300 }],
    ['шай сутпен', { Чай: 200, Молоко: 30.5 }],
  ])
})

test('«-нан, -тан» is what a dish is made of', () => {
  same([
    ['сиыр етінен котлет 2 дана, күріш', { Котлеты: 150, Рис: 150 }],
    ['екі жұмыртқадан омлет', { Омлет: 125 }],
    ['қияр мен қызанақтан салат 200 г', { Огурцы: 89.7, Помидоры: 110.3 }],
    ['сүт пен қант қосылған шай', { Чай: 200, Молоко: 30.5, Сахар: 5 }],
  ])
  const porridge = plate('каша из риса и пшена 200 г')
  assert.equal(Math.round(porridge.Рис + porridge.Пшено), 200)
})

test('a small and a large one have weights of their own', () => {
  same([
    ['0,5 колы и шаурма большая', { Кола: 500, Шаурма: 600 }],
    ['жарты литр кола мен үлкен донер', { Кола: 500, Донер: 600 }],
    ['шаурма', { Шаурма: 385 }],
    ['бешбармақ үлкен табақ', { Бешбармак: 490 }],
  ])
})

test('every cup has its milk and its sugar', () => {
  same([
    ['сүт қосылған шай үш кесе', { Чай: 711, Молоко: 91.5 }],
    ['чай три кружки с сахаром по 2 ложки', { Чай: 711, Сахар: 25.2 }],
    ['чай 2 кружки с 3 ложками сахара', { Чай: 474, Сахар: 12.6 }],
  ])
})

test('an everyday word is no food with a typing mistake', () => {
  assert.ok(ordinary.length > 500)
  assert.deepEqual(
    ordinary.filter((word) => readFood(word).rows.length),
    [],
  )
  same([
    ['после зала принял протеин', { 'Сывороточный протеин': 30 }],
    ['первое борщ, второе котлета с пюре', { Борщ: 350, Котлеты: 75, 'Картофельное пюре': 150 }],
    ['мама приготовила плов', { Плов: 300 }],
    ['пустая гречка 200', { Гречка: 200 }],
  ])
  // «Казеин» and «мисо» are named, they are no pepper and no meat.
  assert.deepEqual(plate('перед сном горсть ягод'), { Ягоды: 100 })
  assert.ok(!('Мясо' in plate('мисо суп')))
})

test('a typing mistake in a food of three letters is understood', () => {
  same([
    ['куринная грутка 170 г с рисм 200', { 'Куриное филе куринная': 170, Рис: 200 }],
    ['твоог 150 гр, бонан, мёт 1 ч л', { Творог: 150, Банан: 118, Мёд: 7 }],
  ])
})
