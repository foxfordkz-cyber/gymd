import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { dishes } from '../src/dishes.js'
import { table } from '../src/foodTable.js'
import { onPlate, partsOf } from '../src/micro.js'
import { findFoods, shortName } from '../src/plateFoods.js'

// Published calories of 100 g of a ready dish.
// Almaty: street food weighed and analysed in a laboratory, table 2 (energy of a serving by its weight),
//   Int J Public Health 2022, https://doi.org/10.3389/ijph.2022.1604558
// Book: Скурихин И. М., Тутельян В. А. Химический состав российских пищевых продуктов, 2002,
//   ISBN 5-94343-028-8, the code of the row
// USDA: FoodData Central, https://fdc.nal.usda.gov/food-details/<number>
// Where several fit, the highest is here.
const ALMATY = (kcal, grams) => [(kcal * 100) / grams, 'Almaty']
const published = {
  plov: ALMATY(821, 406),
  lagman: ALMATY(697, 524),
  samsa: ALMATY(297, 96),
  baursak: ALMATY(227, 63),
  doner: ALMATY(845, 385),
  bliny: ALMATY(242, 107),
  shashlik: ALMATY(314, 96),
  cheburek: ALMATY(412, 124),
  belyash: ALMATY(322, 119),
  pirozhki: ALMATY(346, 123),
  borsch: [50, 'Book 8.1.5.21, борщ украинский'],
  schi: [24, 'Book 8.1.2.1.3'],
  solyanka: [39, 'Book 3.5.2.25'],
  rassolnik: [36, 'Book 8.1.4.5'],
  harcho: [75, 'Book 6.5.4.3'],
  okroshka: [52, 'Book 3.5.2.18'],
  myasnoy: [52, 'USDA 2707123, meatball soup'],
  kuriny: [53, 'USDA 2709149, chicken noodle soup'],
  gorohovy: [80, 'USDA 2707458, split pea soup with meat'],
  pelmeni: [219, 'Book 3.5.10.1, boiled'],
  kotleta: [213, 'Book 3.5.2.15'],
  tefteli: [150, 'Book 3.5.2.27'],
  stroganov: [193, 'Book 3.5.2.3'],
  gulyash: [116, 'Book 3.5.2.12, говядина тушеная'],
  zharkoe: [108, 'Book 3.5.2.13'],
  golubcy: [114, 'USDA 2706620, with beef and rice'],
  glazunya: [243, 'Book 2.1.3'],
  omlet: [154, 'USDA 172185'],
  syrniki: [183, 'Book 1.3.5.2'],
  zapekanka: [168, 'Book 1.3.5.5'],
  vareniki: [195, 'USDA 2708720, pierogi'],
  risovaya: [144, 'Book, каша рисовая'],
  pure: [114, 'USDA 2709492'],
  zharenaya: [192, 'Book 8.1.4.12'],
  kapusta: [75, 'Book 8.1.2.1.5'],
  kapustny: ALMATY(94, 90),
  olivie: [219, 'Book 3.5.2.23, салат мясной'],
  burger: [263, 'USDA 170694, with condiments'],
  pizza: [268, 'USDA 170317'],
  latte: [43, 'USDA 2710386'],
  kapuchino: [27, 'USDA 2710472'],
  kakao: [77, 'USDA 171277'],
  // The salad without its dressing: the dressing only adds.
  grecheskiy: [48, 'USDA 2709830'],
  cezar: [63, 'USDA 2706818'],
}
// Nobody measured these. Their calories are only those of their foods in the table.
const unpublished = ['besh', 'kuyrdak', 'manty', 'vinegret']

test('no ready dish is more than 15 percent lighter than a published value', () => {
  assert.deepEqual(
    [...Object.keys(published), ...unpublished].sort(),
    dishes.map(({ id }) => id).sort(),
    'a new dish needs a source',
  )
  for (const [id, [kcal, source]] of Object.entries(published))
    assert.ok(
      onPlate(id).kcal >= kcal * 0.85,
      `${id}: ${onPlate(id).kcal.toFixed(0)}, but ${kcal.toFixed(0)} in ${source}`,
    )
})

test('a recipe is made of foods of the table and gives the whole dish', () => {
  const known = new Set(table.map(([id]) => id))
  for (const { id, name, grams, parts, words, not } of dishes) {
    assert.match(id, /^[a-z]{2,20}$/)
    assert.ok(grams >= 100 && grams <= 400, id)
    assert.ok(Math.abs(parts.reduce((sum, { share }) => sum + share, 0) - 1) < 1e-9, id)
    for (const part of parts) assert.ok(known.has(part.id), `${id} ${part.id}`)
    const said = name.toLowerCase().replaceAll('ё', 'е')
    assert.ok(words.test(said) && !not?.test(said), name)
  }
})

test('the words of the table are those of tools/foodTable.py', () => {
  const source = readFileSync(new URL('../tools/foodTable.py', import.meta.url), 'utf8')
  const rows = [...source.matchAll(/^ {4}\((\d+), "([^"]+)", "([^"]+)"\),$/gm)]
  assert.deepEqual(
    rows.map(([, id, name, words]) => [Number(id), name, words]).sort((a, b) => a[0] - b[0]),
    table
      .slice(1)
      .map(([id, name, words]) => [id, name, words])
      .sort((a, b) => a[0] - b[0]),
  )
})

// What people write, and what lies first on the shelf for it. Kazakh words are in tests/kazakhFoods.mjs.
const FOUND = {
  // Spelling mistakes.
  гречька: 'Гречка',
  макороны: 'Макароны',
  кортошка: 'Картофель',
  бишбармак: 'Бешбармак',
  пильмени: 'Пельмени',
  катлета: 'Котлеты',
  яишница: 'Яичница',
  памидор: 'Помидоры',
  агурец: 'Огурцы',
  марковка: 'Морковь',
  калбаса: 'Сосиски',
  шаверма: 'Донер',
  // Soups.
  борщ: 'Борщ',
  щи: 'Щи из капусты',
  солянка: 'Солянка',
  рассольник: 'Рассольник',
  харчо: 'Харчо',
  окрошка: 'Окрошка',
  'куриный суп': 'Куриный суп',
  'суп с лапшой и курицей': 'Макароны',
  'суп с фрикадельками': 'Мясной суп',
  'гороховый суп с мясом': 'Гороховый суп',
  // Main dishes.
  плов: 'Плов',
  лагман: 'Лагман',
  куырдак: 'Куырдак',
  манты: 'Манты',
  самса: 'Самса',
  вареники: 'Вареники',
  чебурек: 'Чебуреки',
  беляш: 'Беляши',
  шашлык: 'Шашлык',
  'куриный шашлык': 'Куриное филе',
  голубцы: 'Голубцы',
  тефтели: 'Тефтели',
  гуляш: 'Гуляш',
  бефстроганов: 'Бефстроганов',
  пюре: 'Картофельное пюре',
  'тыквенное пюре': 'Тыква',
  'жареная картошка': 'Жареная картошка',
  'рисовая каша': 'Рисовая каша на молоке',
  'творожная запеканка': 'Творожная запеканка',
  чизбургер: 'Бургер',
  // Salads.
  оливье: 'Оливье',
  винегрет: 'Винегрет',
  цезарь: 'Цезарь',
  'греческий салат': 'Греческий салат',
  'салат из капусты': 'Салат из капусты',
  // One food said in two words, or a food next to a general word.
  'мясо индейки': 'Индейка',
  'фарш куриный': 'Куриное филе',
  'куриная печень': 'Печень куриная',
  'рыба минтай': 'Минтай',
  'красная рыба': 'Лосось',
  'рыбные котлеты': 'Треска',
  'оливковое масло': 'Масло оливковое',
  'арахисовая паста': 'Арахис',
  // Drinks.
  чай: 'Чай',
  'чай без сахара': 'Чай',
  'чай с молоком': 'Чай',
  латте: 'Латте',
  капучино: 'Капучино',
  какао: 'Какао',
  'апельсиновый сок': 'Сок апельсиновый',
  ряженка: 'Кефир',
}

test('what people in Kazakhstan write finds the right food first', () => {
  const wrong = Object.entries(FOUND)
    .map(([query, name]) => [query, name, findFoods(query).map((id) => shortName(id))[0]])
    .filter(([, name, first]) => first !== name)
  assert.deepEqual(wrong, [])
})

test('food that the table does not have is not taken for another one', () => {
  const nothing = [
    'печенье',
    'овсяное печенье',
    'конфеты',
    'торт',
    'шоколадный торт',
    'медовик',
    'чак-чак',
    'булочка',
    'круассан',
    'мороженое',
    'халва',
    'варенье',
    'сгущёнка',
    'молочный шоколад',
    'сырок глазированный',
    'плавленый сыр',
    'сливки',
    'маслины',
    'кокосовое молоко',
    'картошка фри',
    'чипсы',
    'Lays',
    'доширак',
    'роллтон',
    'лапша быстрого приготовления',
    'хот-дог',
    'суши',
    'крабовые палочки',
    'шпроты',
    'сырокопчёная колбаса',
    'куриные крылышки',
    'наггетсы',
    'селёдка под шубой',
    'морковь по-корейски',
    'манная каша',
    'хинкали',
    'шурпа',
    'кетчуп',
    'авокадо',
    'малина',
    'кока-кола',
    'Coca-Cola',
    'Red Bull',
    'яблочный сок',
    'сок яблочный',
    'компот',
    'квас',
    'пиво',
    'протеиновый батончик',
    'Сникерс',
    'хлебцы',
  ]
  const meal = (name) => ({ name, grams: 200, kcal: 300, protein: 12, fat: 10, carbs: 38 })
  assert.deepEqual(
    nothing.filter((name) => findFoods(name).length),
    [],
  )
  assert.deepEqual(
    nothing.filter((name) => partsOf(meal(name))),
    [],
  )
  // The cake has the calories, not the coffee.
  assert.equal(partsOf(meal('Кофе с пирожным')), null)
  // A dish with a little of something unknown is still the dish.
  assert.ok(partsOf(meal('Плов с аджикой и компот')))
})

test('a word for many foods finds all of them', () => {
  const names = (query) => findFoods(query).map(shortName)
  for (const [query, some] of Object.entries({
    суп: ['Борщ', 'Солянка', 'Окрошка'],
    рыба: ['Треска', 'Лосось', 'Сельдь'],
    орехи: ['Грецкий орех', 'Миндаль', 'Кешью'],
    каша: ['Овсянка', 'Гречка', 'Пшено'],
    сыр: ['Сыр гауда', 'Брынза'],
    ягоды: ['Клубника'],
    фрукты: ['Яблоко', 'Банан'],
  }))
    for (const name of some) assert.ok(names(query).includes(name), `${query}: ${name}`)
  // Drawn alike, but not the same.
  assert.deepEqual(names('яблоко'), ['Яблоко'])
  assert.deepEqual(names('дыня'), ['Дыня'])
  assert.ok(!names('блины').includes('Самса'))
})
