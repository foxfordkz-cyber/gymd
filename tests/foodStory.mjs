import test from 'node:test'
import assert from 'node:assert/strict'
import { readFood } from '../src/foodText.js'
import { titleOf } from '../src/plateFoods.js'

const names = (rows = []) => rows.map((row) => titleOf(row))
const texts = (list = []) => list.map(({ text }) => text)
const asks = (line, why) => (readFood(line).ask ?? []).filter((one) => one.why === why)

test('what was not eaten is told and never written', () => {
  for (const [line, eaten, not] of [
    ['не ел хлеб, только борщ 300 г и сметаны 1 ложка', ['Борщ', 'Сметана'], ['хлеб']],
    ['хлеб не ел, суп ел', ['Суп'], ['хлеб']],
    ['ел суп но хлеб не ел', ['Суп'], ['хлеб']],
    ['не ел суп, салат, только хлеб', ['Хлеб белый'], ['суп', 'салат']],
    ['не пил кофе, пил чай с молоком', ['Чай', 'Молоко'], ['кофе']],
    ['ел всё кроме хлеба: суп и салат', ['Суп', 'Салат'], ['хлеба']],
    ['вместо риса гречка 200', ['Гречка'], ['риса']],
    ['нет, не суп, а борщ', ['Борщ'], ['суп']],
    ['хлеба не было, ел суп', ['Суп'], ['хлеба']],
    ['кофе без сахара, сахар не добавлял', ['Кофе'], ['сахар']],
    ['не хочу суп, ем плов', ['Плов'], ['суп']],
    ['нан жеген жоқпын, тек сорпа іштім', ['Сорпа'], ['нан']],
    ['сүт ішпедім, айран іштім', ['Кефир'], ['сүт']],
    ['күріш орнына қарақұмық жедім', ['Гречка'], ['күріш']],
    ['алма жеген жоқпын', [], ['алма']],
  ]) {
    const read = readFood(line)
    assert.deepEqual([names(read.rows), texts(read.skipped)], [eaten, not], line)
  }
})

test('«ничего кроме» and «не сладкий» deny nothing', () => {
  for (const [line, eaten] of [
    ['сегодня ничего кроме кефира 1 литр', ['Кефир']],
    ['не ел ничего, кроме яблока', ['Яблоко']],
    ['не очень сладкий чай', ['Чай']],
    ['не ел 5 часов, потом съел бургер', ['Бургер']],
    ['суп без хлеба', ['Суп']],
  ]) {
    const read = readFood(line)
    assert.deepEqual([names(read.rows), read.skipped], [eaten, undefined], line)
  }
})

test('what was only bought is asked about, with its weight', () => {
  for (const [line, eaten, bought] of [
    ['купил пиццу', [], ['Пицца']],
    ['дүкеннен сүт пен нан алдым', [], ['Молоко', 'Хлеб белый']],
    ['купила молоко и хлеб, съела 2 яйца', ['Яйцо'], ['Молоко', 'Хлеб белый']],
    ['кефир выпил, хлеб купил', ['Кефир'], ['Хлеб белый']],
    ['дүкеннен нан, сүт алдым. кешке палау жедім', ['Плов'], ['Хлеб белый', 'Молоко']],
    ['купила творог 200 г, завтрак как обычно', [], ['Творог']],
    // Bought and eaten.
    ['сегодня на обед купил пиццу', ['Пицца'], []],
    ['в магазине купил кефир и выпил', ['Кефир'], []],
    ['купила салат в магазине, съела', ['Салат'], []],
    ['дүкеннен нан алдым, 2 тілім жедім', ['Хлеб белый'], []],
  ]) {
    const asked = asks(line, 'bought').map(({ row }) => row)
    assert.deepEqual([names(readFood(line).rows), names(asked)], [eaten, bought], line)
    assert.ok(asked.every(({ grams }) => grams > 0))
  }
})

test('a wish, food of tomorrow and food that is gone are not eaten', () => {
  for (const [line, eaten, skipped] of [
    ['съел бы бургер', [], ['бургер']],
    ['я бы съела пиццу, но съела салат', ['Салат'], ['пиццу']],
    ['дома нет хлеба', [], ['хлеба']],
    ['нет, ел суп', ['Суп'], []],
    ['кофе, сахара нет', ['Кофе'], ['сахара']],
    // «Нан жоқ» is read like «без хлеба».
    ['нан жоқ, сорпа іштім', ['Сорпа'], []],
    ['приготовил плов на завтра', [], ['плов']],
    ['ертең палау жеймін', [], ['палау']],
    ['надо купить молоко', [], ['молоко']],
    ['закончился хлеб', [], ['хлеб']],
    ['ужин суп', ['Суп'], []],
  ]) {
    const { rows, skipped: not = [] } = readFood(line)
    assert.deepEqual([names(rows), not.map(({ text }) => text)], [eaten, skipped], line)
  }
})

test('something more beside the usual meal is entered, the meal is asked about', () => {
  for (const line of ['обед как обычно и компот', 'түскі ас әдеттегідей және компот']) {
    const { rows, ask } = readFood(line)
    assert.deepEqual([names(rows), rows[0].meal], [['Компот'], 'Обед'], line)
    assert.deepEqual([ask[0].why, ask[0].meal], ['usual', 'Обед'], line)
  }
  assert.equal(readFood('завтрак как обычно кофе и яйца').ask, undefined)
})

test('bought food is shown in the words of the person', () => {
  assert.deepEqual(
    asks('купила творог 200 г и хлеб', 'bought').map(({ text }) => text),
    ['творог 200 г', 'хлеб'],
  )
})

test('a day with several meals keeps their names', () => {
  for (const [line, meals] of [
    ['утром каша, в обед борщ и хлеб, вечером рыба 200 г', ['Завтрак', 'Обед', 'Обед', 'Ужин']],
    [
      'Завтрак: омлет из 3 яиц, хлеб. Обед: суп 300 мл. Ужин: рыба',
      ['Завтрак', 'Завтрак', 'Обед', 'Ужин'],
    ],
    ['кофе на завтрак, суп на обед', ['Завтрак', 'Обед']],
    ['на ужин курица 200 г с рисом 150 г, на завтрак овсянка', ['Ужин', 'Ужин', 'Завтрак']],
    ['таңертең ботқа, түсте лағман, кешке балық жедім', ['Завтрак', 'Обед', 'Ужин']],
    ['таңғы асқа 2 жұмыртқа, түскі асқа палау', ['Завтрак', 'Обед']],
    ['в 8 утра яйцо, в 13:00 плов, в 19:00 салат', ['Завтрак', 'Обед', 'Ужин']],
    ['днём перекусил яблоком, вечером плов', ['Перекус', 'Ужин']],
    ['завтрак: каша; обед: не ел; ужин: рыба 200 г', ['Завтрак', 'Ужин']],
    ['плов и чай', [undefined, undefined]],
  ])
    assert.deepEqual(
      readFood(line).rows.map(({ meal }) => meal),
      meals,
      line,
    )
  // Bread of two meals stays two rows.
  assert.equal(readFood('утром хлеб, вечером хлеб').rows.length, 2)
  assert.equal(readFood('хлеб и хлеб').rows.length, 1)
})

test('yesterday is told, and today beside it stays today', () => {
  for (const [line, days, day] of [
    ['вчера ел плов 300 г', [1], 1],
    ['кеше кешке палау жедім', [1], 1],
    ['позавчера ел манты', [2], 2],
    ['вчера плов, сегодня суп 300', [1, undefined], 1],
    ['ел плов', [undefined], undefined],
  ]) {
    const read = readFood(line)
    assert.deepEqual([read.rows.map((row) => row.day), read.day], [days, day], line)
  }
})

test('«как обычно» asks for the usual food of its meal', () => {
  for (const [line, meals] of [
    ['завтрак как обычно, в обед суп 300 г', ['Завтрак']],
    ['завтрак как всегда, обед как всегда', ['Завтрак', 'Обед']],
    ['обычный завтрак', ['Завтрак']],
    ['обед как вчера', ['Обед']],
    ['на завтрак то же что и вчера', ['Завтрак']],
    ['кешегідей тамақтандым', [undefined]],
    ['завтрак обычный: каша 200 г', []],
  ]) {
    const asked = asks(line, 'usual')
    assert.deepEqual(
      asked.map(({ meal }) => meal),
      meals,
      line,
    )
    // «Как вчера» is no meal of yesterday.
    assert.equal(readFood(line).day, undefined, line)
  }
})

test('a second weight without a known food is left for the person', () => {
  const read = readFood('курица 200 г абвгдей 150 г')
  assert.deepEqual([names(read.rows), texts(read.rest)], [['Куриное филе'], ['абвгдей 150 г']])
  // One letter is missing in қарақұмық.
  const typed = readFood('тауық еті 200гр қарақмық 150гр').rows
  assert.deepEqual(
    typed.map((row) => [titleOf(row), row.grams]),
    [
      ['Куриное филе', 200],
      ['Гречка', 150],
    ],
  )
})
