import assert from 'node:assert/strict'
import test from 'node:test'
import { picturesOf } from '../src/foodPictures.js'
import { inRussian } from '../src/kazakhFoods.js'
import words from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { dishNames, foodNames, foodsNamed, partsOf } from '../src/micro.js'
import { findFoods, mealOf, shortName } from '../src/plateFoods.js'
import { translator } from '../src/translate.js'

// The foods of the table that a name has to give, 150 g of each, and what is drawn for it.
const FOODS = {
  Сүзбе: [[172182], 'curd'],
  Сүзбемен: [[172182], 'curd'],
  'Сүзбесі бар': [[172182], 'curd'],
  'Тауық еті': [[171477], 'chicken'],
  'Тауықтың төс еті': [[171477], 'chicken'],
  'Балапан еті': [[171477], 'chicken'],
  'Тауық бауыры': [[171061], 'steak chicken'],
  'Тауық саны': [[172388], 'chicken'],
  Күркетауық: [[171496], 'chicken'],
  'Күркетауық төс еті': [[171496], 'chicken'],
  Ет: [[174031], 'steak'],
  Етпен: [[174031], 'steak'],
  'Сиыр еті': [[174031], 'steak'],
  'Жылқы еті': [[175087], 'steak'],
  'Тай еті': [[175087], 'steak'],
  Қазы: [[175087], 'steak'],
  'Қой еті': [[172544], 'steak'],
  'Қойдың еті': [[172544], 'steak'],
  'Шошқа еті': [[168233], 'steak'],
  Балық: [[171956], 'fish'],
  Балығы: [[171956], 'fish'],
  'Қуырылған балық': [[171956], 'fish'],
  'Майлы балық': [[171956], 'fish'],
  Майшабақ: [[175117], 'fish'],
  Қарақұмық: [[170686], 'buckwheat'],
  'Қарақұмық ботқасы': [[170686], 'buckwheat'],
  Күріш: [[169757], 'rice'],
  Күрішпен: [[169757], 'rice'],
  Күрiш: [[169757], 'rice'],
  'Сұлы ботқасы': [[173905], 'oats'],
  'Тары ботқасы': [[168871], 'rice'],
  Тары: [[168871], 'rice'],
  Кеспе: [[168928], 'pasta'],
  Нан: [[174924], 'bread'],
  Наны: [[174924], 'bread'],
  'Қара нан': [[172684], 'bread'],
  'Жұмыртқа 2 дана': [[173424], 'egg'],
  Сүт: [[172217], 'milk'],
  Сүтпен: [[172217], 'milk'],
  Айран: [[172225], 'milk'],
  Қатық: [[172225], 'milk'],
  Қаймақ: [[171257], 'yogurt'],
  'Сары май': [[173410], 'butter'],
  'Зәйтүн майы': [[171413], 'oil'],
  Ірімшік: [[171241], 'cheese'],
  Ірімшігі: [[171241], 'cheese'],
  Бал: [[169640], 'honey'],
  Балмен: [[169640], 'honey'],
  Шай: [[173227], 'coffee'],
  Шәй: [[173227], 'coffee'],
  'Қантсыз шай': [[173227], 'coffee'],
  Картоп: [[170440], 'potato'],
  Сәбіз: [[170393], 'carrot'],
  Қияр: [[168409], 'cucumber'],
  Қызанақ: [[170457], 'tomato'],
  Қырыққабат: [[169975], 'cabbage'],
  Қызылша: [[169146], 'beet'],
  Асқабақ: [[168449], 'pumpkin'],
  Алма: [[171688], 'apple'],
  Алмасы: [[171688], 'apple'],
  Алмұрт: [[169118], 'apple'],
  Банан: [[173944], 'banana'],
  Жүзім: [[174683], 'grapes'],
  Қарбыз: [[167765], 'melon'],
  Жержаңғақ: [[172430], 'nuts'],
  Бадам: [[170567], 'nuts'],
  // What is added stands before the food in Kazakh and is drawn after it.
  'Тауық қосылған қарақұмық': [[171477, 170686], 'buckwheat chicken'],
  'Сүт қосылған шай': [[172217, 173227], 'coffee milk'],
  'Сүтті шай': [[172217, 173227], 'coffee milk'],
  'Сүт пен қант қосылған шай': [[172217, 169655, 173227], 'coffee milk sugar'],
  'Бал жағылған нан': [[169640, 174924], 'bread honey'],
  // Fried potatoes have a row of their own since then, with their oil.
  'Майға қуырылған картоп': [[170036], 'potato'],
  'Суға пісірілген күріш': [[169757], 'rice'],
  'Күрішпен тауық еті': [[169757, 171477], 'chicken rice'],
  'Жаттығу алдындағы банан': [[173944], 'banana'],
  'Сүзбе бал қосылған': [[172182, 169640], 'curd honey'],
  'Тауық еті күрішпен': [[171477, 169757], 'chicken rice'],
  // Russian and Kazakh in one name.
  'Гречка с тауық еті': [[170686, 171477], 'buckwheat chicken'],
  'Рис пен балық': [[169757, 171956], 'rice fish'],
  'Творог, бал': [[172182, 169640], 'curd honey'],
  'Омлет пен нан': [[], 'egg bread'],
  'Салат, қияр': [[], 'salad'],
  'Тауық котлеті': [[], 'chicken steak'],
  // Beer and duck were left out while the table had no numbers for them.
  Сыра: [[168746], 'beer'],
  'Үйрек еті': [[172409], 'chicken'],
  'Алма шырыны': [[173933], 'juice'],
  'Қызанақ пастасы': [[170459], 'sauce'],
  'Соя соусы': [[174277], 'sauce'],
  'Теңіз қырыққабаты': [[168457], 'leaves'],
  'Салқын шай': [[174847], 'soda'],
  Кәмпит: [[169580], 'candy'],
  Тоқаш: [[172796], 'bun'],
}
const DISHES = {
  Палау: 'plov',
  Палауы: 'plov',
  Бешбармақ: 'besh',
  'Ет асу': 'besh',
  Қуырдақ: 'kuyrdak',
  Лағман: 'lagman',
  Мәнті: 'manty',
  Манты: 'manty',
  Самса: 'samsa',
  Бауырсақ: 'baursak',
  Құймақ: 'bliny',
  'Қуырылған жұмыртқа': 'glazunya',
  'Картоптың пюресі': 'pyure',
  'Картоп езбесі': 'pyure',
  Құрт: 'kurt',
  Шұбат: 'shubat',
  'Түйе сүті': 'shubat',
  'Наурыз көже': 'kozhe',
  Шелпек: 'shelpek',
  'Таба нан': 'lepeshka',
  Жент: 'zhent',
  Кәуап: 'shashlyk',
  'Тауық сорпасы': 'chicksoup',
}
const idsOf = (meal) => (partsOf(meal)?.parts ?? []).map(({ id }) => id).sort()

test('names of foods in Kazakh give the foods of the table and a drawing that fits', () => {
  assert.ok(Object.keys(FOODS).length + Object.keys(DISHES).length >= 60)
  const wrong = []
  for (const [name, [ids, drawn]] of Object.entries(FOODS)) {
    if (ids.length) {
      const { parts, ...sums } = mealOf(ids.map((id) => ({ id, grams: 150 })))
      const got = idsOf({ ...sums, name })
      if (String(got) !== String([...ids].sort())) wrong.push(`${name}: ${got}`)
    }
    if (picturesOf(name).join(' ') !== drawn) wrong.push(`${name}: ${picturesOf(name)}`)
  }
  assert.deepEqual(wrong, [])
})

test('Kazakh dishes are counted and drawn like the ready ones of the shelf', () => {
  for (const [name, id] of Object.entries(DISHES)) {
    const { parts, ...sums } = mealOf([{ id, grams: 300 }])
    const russian = dishNames.find((dish) => dish.id === id).name
    assert.deepEqual(partsOf({ ...sums, name }), partsOf({ ...sums, name: russian }), name)
    // Shubat is milk and nothing else.
    if (id !== 'shubat') assert.ok(partsOf({ ...sums, name }).parts.length > 1, name)
    assert.deepEqual(picturesOf(name), picturesOf(russian), name)
    assert.ok(findFoods(name).includes(id), name)
  }
})

test('every name that the Kazakh interface shows is read as the food that it stands for', () => {
  const say = translator({ ...calendar, ...words })
  const wrong = []
  for (const { id, name } of [...dishNames, ...foodNames])
    for (const russian of new Set([name, id ? shortName(id) : name])) {
      const shown = say(russian)
      const drawn = picturesOf(shown)
      if (!drawn.every((of) => picturesOf(russian).includes(of))) wrong.push(`${shown}: ${drawn}`)
      // Water is only drawn.
      if (id === 0) continue
      const { parts, ...sums } = mealOf([{ id, grams: 200 }])
      const want = idsOf({ ...sums, name, parts })
      const got = idsOf({ ...sums, name: shown })
      // Salt has no calories, a meal without them is not counted.
      if (sums.kcal && String(got) !== String(want)) wrong.push(`${shown}: ${got}`)
      if (!findFoods(shown).includes(id)) wrong.push(`${shown} is not found`)
    }
  assert.deepEqual(wrong, [])
})

test('a name that was read is Russian and is not read again', () => {
  assert.equal(inRussian('Сүт қосылған шай'), 'чай молоко')
  assert.equal(inRussian('чай молоко'), 'чай молоко')
})

test('words that only look like food are not food', () => {
  const nothing = [
    'Етік',
    'Етене',
    'Етек',
    'Балапан',
    'Балта',
    'Балдар',
    'Алматы',
    'Алмас',
    'Қазына',
    'Қазық',
    'Тостаған',
    'Суық',
    'Сусын',
    'Майда',
    'Майдан',
    'Майра',
    'Мамыр мерекесі',
    'Сыртта',
    'Сыртқы',
    'Жаттығу алдында',
    'Кешкі ас',
    'Судак',
    'Сусамыр',
    'Наныс',
    'Вес тары',
    'Нансыз',
    'Сүтсіз',
    'Етсіз',
    'Сұлу',
    'Қартайған',
    'Балық майы',
    'Соя еті',
    'Қара бұрыш',
    'Қызыл ірімшік',
    'Май қосылмаған',
    'Сүт пен қант қосылмаған',
    'Сүт және қант қосылмаған',
  ]
  // Traditional food without numbers in the table is only drawn.
  const drawn = { Қарта: 'sausage', Балқаймақ: 'yogurt' }
  for (const [name, of] of Object.entries(drawn)) assert.deepEqual(picturesOf(name), [of], name)
  assert.deepEqual(
    nothing.filter((name) => String(picturesOf(name)) !== 'meal'),
    [],
  )
  const found = [...nothing, ...Object.keys(drawn)].filter((name) =>
    partsOf({ name, grams: 100, kcal: 200, protein: 9, fat: 9, carbs: 20 }),
  )
  assert.deepEqual(found, [])
  assert.deepEqual(
    nothing.filter((name) => foodsNamed(name).length),
    [],
  )
})

test('Russian names are read as they were', () => {
  const names = [...foodNames, ...dishNames].map(({ name }) => name)
  names.push(
    'Курица су-вид',
    'Колбаса Алма-Атинская',
    'Рис без тары',
    'Омлет, 30 г сыра',
    'Суп  с лапшой',
  )
  for (const name of names) assert.equal(inRussian(name), name.toLowerCase().replaceAll('ё', 'е'))
})

test('the shelf finds a Kazakh word before it is typed to the end', () => {
  const names = (query) => findFoods(query).map(shortName)
  assert.equal(names('сүз')[0], 'Творог')
  assert.equal(names('сүзбе')[0], 'Творог')
  assert.equal(names('палау')[0], 'Плов')
  assert.deepEqual(names('бал'), ['Мёд'])
  assert.ok(!names('балық').includes('Мёд'))
  // Russian typing keeps its first answer.
  assert.equal(names('май')[0], 'Майонез')
})
