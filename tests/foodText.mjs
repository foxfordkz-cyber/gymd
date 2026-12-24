import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { putPack } from '../src/barcode.js'
import { portions } from '../src/foodPortions.js'
import { otherForm, readFood } from '../src/foodText.js'
import { FOODS, FORMS, MEASURES, WEIGHTS } from '../src/foodWords.js'
import kk from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { dishNames, foodNames, onPlate } from '../src/micro.js'
import { mealOf, nameOf, putOn, takeOff, titleOf } from '../src/plateFoods.js'
import { translator } from '../src/translate.js'
import { labelOf, newPacks, noteOf } from '../src/useWords.js'
import ordinary, { known } from './said/words.mjs'
import first from './said/first.mjs'
import more from './said/more.mjs'

const round = (n) => Math.round(n * 10) / 10

// What came out of a sentence, in the shape of the lists in tests/said.
export function read(sentence, mine) {
  const { rows, rest } = readFood(sentence, mine)
  const foods = {}
  for (const { id, grams, food } of rows) foods[id ?? food.name] = grams
  return [foods, rest.map(({ text }) => text)]
}
export const wrongOf = (list) =>
  list.flatMap(([sentence, foods, rest = []]) => {
    const got = read(sentence)
    try {
      assert.deepEqual(got, [foods, rest])
      return []
    } catch {
      return [{ sentence, expected: [foods, rest], got }]
    }
  })

for (const [file, name] of [
  ['first', 'sentences written before the reader'],
  ['more', 'more sentences'],
  ['second', 'sentences written after the reader was finished'],
  ['third', 'sentences written after the second list was repaired'],
  ['fourth', 'sentences of a student, written before the missing foods were added'],
  ['fifth', 'sentences of a student, written after they were added'],
])
  if (existsSync(new URL(`said/${file}.mjs`, import.meta.url)))
    test(name + ' give the right foods and grams', async () => {
      const { default: list } = await import(`./said/${file}.mjs`)
      assert.deepEqual(wrongOf(list), [])
    })

test('what stands beside a dish is a food of its own, only a filling belongs to it', () => {
  const beside = {
    174852: 'колой',
    168746: 'пивом',
    170698: 'картошкой фри',
    173227: 'чаем',
    172225: 'кефиром',
    169677: 'чипсами',
    174934: 'тортом',
    168556: 'кетчупом',
    171257: 'сметаной',
    kompot: 'компотом',
    olivie: 'салатом оливье',
  }
  const dishes = [
    ...[
      'бургер',
      'шаурма',
      'донер',
      'пицца',
      'хот-дог',
      'самса',
      'пирожок',
      'чебурек',
      'плов',
      'лагман',
      'манты',
    ],
    ...[
      'пельмени',
      'борщ',
      'суп',
      'бешбармак',
      'цезарь',
      'роллы',
      'сэндвич',
      'твистер',
      'гуляш',
      'щи',
      'голубцы',
    ],
  ]
  const lost = []
  for (const dish of dishes)
    for (const [id, word] of Object.entries(beside))
      for (const line of [`${dish} с ${word}`, `${dish} и ${word}`, `большая ${dish}, ${word}`]) {
        const { rows, rest } = readFood(line)
        if (rows.length + rest.length < 2 || !rows.some((row) => String(row.id) === id)) lost.push(line)
      }
  assert.deepEqual(lost, [])
  // What the table does not know is named, whatever it stands beside.
  for (const dish of dishes)
    for (const word of ['холодцом', 'солянкой', 'чурчхелой'])
      assert.equal(readFood(`${dish} с ${word}`).rest.length, 1, `${dish} с ${word}`)
  assert.deepEqual(
    wrongOf([
      ['самса с мясом', { samsa: 96 }],
      ['пирожок с картошкой', { pirozhok: 123 }],
    ]),
    [],
  )
})

test('a sentence is told apart: what was eaten and what the person asks about', () => {
  const ids = ({ rows, rest }) =>
    [...rows.map(({ id }) => String(id)), ...rest.map(({ text }) => text)].join(' ')
  const cases = [
    ['съела бургер, можно ещё фри?', 'burger', '170698'],
    ['можно ли мне сникерс после тренировки', '', '169589'],
    ['поела плов, а мороженое можно?', 'plov', '167575'],
    ['колу, чипсы можно?', '', '174852 169677'],
    ['съел бургер и колу, это много?', 'burger 174852', ''],
    ['я съел 2 яйца?', '173424', ''],
    ['фри?', '', '170698'],
    ['хочу пиццу', '', 'pizza'],
    ['съел бургер и хочу фри', 'burger', '170698'],
    ['съел бургер и фри можно?', 'burger', '170698'],
    ['съел суп, холодец и можно ли торт?', 'chicksoup холодец', '174934'],
    ['съел плов. можно торт?', 'plov', '174934'],
    ['ела гречку, хочу ещё сникерс и колу, можно?', '170686', '169589 174852'],
    ['съела бургер, можно ещё холодец?', 'burger', 'холодец'],
    ['бургер жедім, фри жеуге бола ма?', 'burger', '170698'],
    ['2 яйца и кофе', '173424 171890', ''],
    // The same food on both sides stays two rows.
    ['съел банан, можно ещё банан?', '173944', '173944'],
  ]
  for (const [line, eaten, asked] of cases) {
    const read = readFood(line)
    assert.deepEqual([ids(read.eaten), ids(read.asked)], [eaten, asked], line)
    // Nothing is lost between the halves and the whole.
    assert.equal(read.eaten.rows.length + read.asked.rows.length, read.rows.length, line)
    assert.equal(read.eaten.rest.length + read.asked.rest.length, read.rest.length, line)
  }
})

test('a pack for two, pancakes with something and a big bar', () => {
  const cases = [
    ['пицца на двоих', { pizza: 426.5 }],
    ['пачка чипсов на троих', { 169677: 29.7 }],
    ['плов на двоих 600 г', { plov: 300 }],
    ['плов на двоих', { plov: 300 }],
    ['блины со сметаной 3 штуки', { bliny: 114, 171257: 12 }],
    ['целая шоколадка', { 170273: 101 }],
    ['королевский финик 2 штуки', { 168191: 48 }],
    ['донер и лаваш', { doner: 385, 174924: 29 }],
    // An amount without a food is named, never dropped.
    ['5 вареных и чай', { 173227: 200 }, ['5 вареных']],
  ]
  assert.deepEqual(wrongOf(cases), [])
})

test('ordinary words of a shop, a café and a canteen are known', () => {
  const { read, search, right } = known()
  const missing = (list) =>
    ordinary.filter(([word]) => !list.some((one) => (one[0] ?? one) === word || one === word))
  // Nobody weighed these two for a table that can be named.
  const open = ['солянка', 'селёдка под шубой']
  assert.deepEqual(
    missing(read).map(([word]) => word),
    open,
  )
  assert.deepEqual(
    missing(right).map(([word]) => word),
    open,
  )
  assert.equal(search.length, ordinary.length)
})

// The sentences that a check of this reader found wrong, with the weights of docs/portions.md.
test('halves, spoons, sizes and names with numbers are what the person means', () => {
  const right = [
    // Half of a pizza is half of the whole one, not of a slice.
    ['половина пиццы пепперони', { pizza: 426.5 }],
    ['половина маленькой пиццы', { pizza: 210.5 }],
    ['2 куска большой пиццы', { pizza: 214 }],
    // A spoon is never a plate.
    ['салат оливье 3 ложки', { olivie: 90 }],
    ['рис вареный 5 ложек', { 169757: 175 }],
    ['плов 4 ложки', { plov: 140 }],
    ['борщ 10 ложек', { borsch: 150 }],
    // One dish has one row.
    ['суп лагман большая тарелка', { lagman: 400 }],
    ['ролл цезарь', { 170778: 200 }],
    ['рамен доширак', { 171177: 90 }],
    ['фри средняя', { 170698: 117 }],
    ['маленькая фри', { 170698: 71 }],
    ['картошка фри большая', { 170698: 154 }],
    // Numbers that belong to the name.
    ['кофе 3 в 1', { 171898: 16 }],
    ['кофе 3в1 2 пакетика', { 171898: 32 }],
    ['творог 5%', { 172182: 150 }],
    ['йогурт 2,5', { 171284: 150 }],
    ['молоко 0,5', { 172217: 500 }],
    // Butter on bread, dough and porridge.
    ['4 баурсака с маслом', { baursak: 100, 173410: 10 }],
    ['каша с маслом', { 173905: 234, 173410: 10 }],
    ['салат с маслом', { 169249: 100, 171025: 13.6 }],
    // The leg with its skin, not the fillet.
    ['курица гриль ножка', { 173617: 91 }],
    ['2 куриные ножки', { 173617: 182 }],
    // What people count goes by the piece.
    ['3 яйца жареных на масле', { glazunya: 161.3 }],
    ['3 яйца', { 173424: 150 }],
    ['3 котлеты', { kotleta: 225 }],
    ['2 сосиски', { 172968: 104 }],
    ['5 сырников', { syrniki: 250 }],
    ['4 блина', { bliny: 152 }],
    ['мороженое пломбир стаканчик', { 167575: 80 }],
    ['протеин 1 скуп на молоке', { 173180: 32, 172217: 244 }],
    ['чай с молоком и сахаром 2 ложки', { 173227: 200, 172217: 30.5, 169655: 8.4 }],
  ]
  assert.deepEqual(wrongOf(right), [])
  assert.equal(readFood('фри средняя').rows[0].said, undefined)
  assert.equal(noteOf(readFood('половина пиццы').rows[0]), '0,5\u00a0пиццы, считаю целиком 853\u00a0г')
  assert.equal(noteOf(readFood('3 жареных яйца').rows[0]), '3\u00a0яйца, считаю по 53,8\u00a0г')
})

const porridge = 'я ел кашу 40г добрый день и 2 ломтика хлеба'
const label = { name: 'Каша «Добрый день»', kcal: 361, protein: 11, fat: 6, carbs: 62, grams: 40 }
const names = ({ rows }) => rows.map((row) => row.food?.name ?? row.id)

test('a brand nobody knows is named and counted as the closest food', () => {
  const [row, bread] = readFood(porridge).rows
  assert.deepEqual(row.said, { head: 'Каша', words: '«Добрый день»' })
  assert.equal(titleOf(row), 'Каша «Добрый день»')
  assert.ok(row.vague)
  assert.equal(otherForm(row.id), 173905)
  assert.deepEqual(bread.note, { count: 2, measure: 'slice', each: 29 })
  // Fried marrow has no pack, but the row has to say that boiled one was counted.
  const [marrow] = readFood('жареные кабачки 200 г').rows
  assert.deepEqual([marrow.said.words, marrow.vague], ['жареные', false])
  // Fried potatoes have a row of their own, so nothing has to be said.
  const [potato] = readFood('жареная картошка 200 г').rows
  assert.deepEqual([potato.id, potato.said], [170036, undefined])
  const [curd] = readFood('творог 9% 200 г').rows
  assert.deepEqual([curd.said.words, curd.vague], ['9%', true])
  assert.equal(readFood('творог 2% 200 г').rows[0].said, undefined)
})

test('after the label was kept the same words give the exact product', () => {
  const said = 'Каша «Добрый день»'
  for (const packs of [[label], [{ ...label, name: 'Овсяная быстрого приготовления', said }]]) {
    const { rows } = readFood(porridge, { packs })
    assert.deepEqual(rows[0].food.kcal, 361)
    // The vitamins still come from oats.
    if (!packs[0].said) assert.equal(rows[0].id, 173904)
    assert.equal(rows[0].grams, 40)
    assert.equal(readFood('добрый день каша', { packs }).rows[0].grams, 40)
  }
})

test('own products and usual meals win over the table', () => {
  const packs = [{ ...label, code: '96385074', name: 'Творог Домик 5%', kcal: 121, grams: 180 }]
  const foods = [{ name: 'Яйца', protein: 12.6, fat: 9.5, carbs: 0.7, piece: 55 }]
  const meals = [{ name: 'Гречка с курицей', grams: 350, kcal: 420, protein: 40, fat: 9, carbs: 45 }]
  const mine = { packs, foods, meals }
  assert.deepEqual(names(readFood('творог 150 г', mine)), ['Творог Домик 5%'])
  assert.deepEqual(names(readFood('творог 9% 150 г', mine)), [172182])
  assert.equal(readFood('3 яйца', mine).rows[0].grams, 165)
  const [usual] = readFood('гречка с курицей и чай', mine).rows
  assert.deepEqual([usual.food.name, usual.grams, usual.food.kcal], ['Гречка с курицей', 350, 120])
  // A usual meal is not a part of another one, and a curd is not a bake.
  assert.deepEqual(names(readFood('гречка, творожная запеканка', mine)), [170686, 'zapekanka'])
  const parts = [
    { id: 173424, grams: 100 },
    { id: 174924, grams: 29 },
  ]
  const plate = { name: 'Завтрак чемпиона', grams: 129, kcal: 1, protein: 1, fat: 1, carbs: 1, parts }
  assert.deepEqual(read('завтрак чемпиона', { meals: [{ ...plate, asPlate: true }] })[0], {
    173424: 100,
    174924: 29,
  })
})

test('a rest keeps the words, their weight and never becomes a food', () => {
  assert.deepEqual(readFood('холодец 100 г и чай').rest, [
    { text: 'холодец 100 г', name: 'Холодец', grams: 100 },
  ])
  // "Печенье" is no liver, "сливки" are no plums, "вишня" is no millet: they have rows of their own.
  for (const [word, id] of Object.entries({
    печенье: 174971,
    сливки: 170857,
    вишня: 171719,
    халва: 167996,
  }))
    assert.deepEqual(Object.keys(read(word)[0]), [String(id)])
  // A word that only looks like a food stays a word.
  const unknown = 'солянка,корейка,паштет,хинкали,игра,марта,абракадабра,qwerty'.split(',')
  for (const word of unknown) assert.deepEqual(read(word), [{}, [word]])
  for (const nothing of ['', '   ', '...', '40 г', undefined, null, 'Добрый день!'])
    assert.deepEqual(readFood(nothing).rows, [], String(nothing))
  const many =
    'яйцо, хлеб, сыр, банан, яблоко, рис, гречка, творог, кефир, помидор, огурец, морковь, тыква'
  const { rows, rest } = readFood(many)
  assert.equal(rows.length, 12)
  assert.deepEqual(
    rest.map(({ name }) => name),
    ['Тыква варёная'.split(' ')[0]],
  )
})

test('no food is dropped without a word', () => {
  const list =
    'черника,чернослив,черешня,малина,клюква,ананас,манго,авокадо,торт,зефир,халва,кола,квас,компот,какао,сгущёнка,' +
    'варенье,джем,вафли,пряник,круассан,чипсы,сухарики,попкорн,батончик,горчица,кетчуп,соус,хумус,бекон,ветчина,' +
    'паштет,тушёнка,холодец,голубцы,тефтели,рагу,солянка,щи,рассольник,уха,харчо,гуляш,хинкали,хачапури,долма,утка,' +
    'кролик,краб,кальмар,мидии,икра,язык,крылья,сало,фундук,фисташки,спаржа,оливки,маслины,кускус,киноа,манка,' +
    'кисель,морс,пиво,вино,лимонад,ряженка,сливки,маргарин,отруби,мюсли,хлопья,пирог,кекс,пудинг,желе,мармелад,' +
    'белый гриб,красная икра,зелёная стручковая фасоль,чёрный шоколад,сладкий пирог,свежий ананас,домашний торт'
  for (const word of list.split(','))
    for (const line of [word, word + ' 100 г', 'творог, ' + word, 'творог с ' + word]) {
      const { rows, rest } = readFood(line)
      const others = rows.filter(({ id }) => id !== 172182)
      const named = rows.some(({ said }) => said?.words)
      assert.ok(others.length + rest.length || named, line)
    }
})

test('every weight belongs to a food of the table and every word to a real food', () => {
  const known = new Set([...foodNames, ...dishNames].map(({ id }) => id))
  for (const [food] of FOODS)
    for (const id of [food].flat()) assert.ok(id === 'oil' || known.has(id), String(id))
  for (const id of [...Object.keys(portions), ...Object.keys(WEIGHTS)])
    assert.ok(known.has(Number(id)) || known.has(id), id)
  for (const pair of FORMS) for (const id of pair) assert.ok(known.has(id))
})

test('a plate with a label keeps its numbers, its foods and the label', () => {
  const items = readFood(porridge).rows.map((row, i) => ({ ...row, key: 'said-' + i }))
  const food = { name: label.name, kcal: 361, protein: 11, fat: 6, carbs: 62 }
  const own = [{ ...items[0], said: null, food, pack: label }, items[1]]
  const made = mealOf(own)
  assert.equal(made.kcal, round(0.4 * 361 + 0.58 * onPlate(174924).kcal))
  assert.deepEqual(made.parts, [
    { id: 173904, grams: 40 },
    { id: 174924, grams: 58 },
  ])
  assert.equal(nameOf(own), 'Каша «Добрый день», хлеб белый')
  assert.deepEqual(newPacks(own), label)
  assert.equal(newPacks(items), undefined)
  // Something without a food of the table: the list would be wrong, so there is none.
  assert.deepEqual(mealOf([...own, { id: null, key: 'x', grams: 30, food }]).parts, [])
  // A row grows on its own even when the same food lies there twice.
  const twice = [
    { id: 173904, grams: 50 },
    { id: 173904, key: 'said-9', grams: 40 },
  ]
  assert.deepEqual(
    putOn(twice, 'said-9').map(({ grams }) => grams),
    [50, 45],
  )
  assert.deepEqual(
    putOn(twice, 173904).map(({ grams }) => grams),
    [55, 40],
  )
  assert.deepEqual(takeOff([{ id: 174924, key: 'said-1', grams: 58, note: { count: 2 } }], 'said-1'), [
    { id: 174924, key: 'said-1', grams: 29, note: null },
  ])
})

test('a label needs a name and numbers that fit, a barcode is not needed', () => {
  const typed = { name: 'Каша', kcal: '361', protein: '11', fat: '6,5', carbs: '62', grams: '40' }
  assert.equal(labelOf(typed).fat, 6.5)
  assert.equal(labelOf(typed, { said: 'каша добрый день' }).said, 'каша добрый день')
  for (const bad of [
    { name: '' },
    { kcal: '' },
    { kcal: '951' },
    { protein: '50' },
    { fat: 'x' },
    { grams: '0' },
  ])
    assert.throws(() => labelOf({ ...typed, ...bad }))
  const old = { ...label, said: 'моя каша' }
  // The same name in another spelling replaces the label and keeps what the person calls it.
  assert.deepEqual(putPack([old], { ...label, name: 'КАША «ДОБРЫЙ ДЕНЬ»', kcal: 300 }), [
    { ...label, name: 'КАША «ДОБРЫЙ ДЕНЬ»', kcal: 300, said: 'моя каша' },
  ])
  assert.equal(putPack([], [label, { ...label, name: 'Хлеб' }]).length, 2)
})

test('every word that a sentence brings to the screen has a Kazakh one', () => {
  const say = translator({ ...calendar, ...kk })
  const shown = new Set()
  for (const list of Object.values(MEASURES))
    for (const word of list.slice(1)) {
      shown.add(`2 ${word}, считаю по 30 г`)
      shown.add(`1 ${word}, считаю 30 г`)
      shown.add(`0,5 ${word}, считаю целиком 400 г`)
    }
  for (const row of FOODS) if (row[2]?.as) shown.add(row[2].as)
  for (const pair of FORMS) for (const id of pair) shown.add(`Считаю как «${onPlate(id).name}»`)
  for (const [line] of [...first, ...more])
    for (const row of readFood(line).rows) {
      shown.add(row.said?.head ?? titleOf(row))
      shown.add(noteOf(row))
    }
  shown.delete('')
  assert.ok(shown.size > 100)
  globalThis.untranslated = new Set()
  const read = [...shown].map((text) => [text, say(text)])
  const left = [...globalThis.untranslated]
  delete globalThis.untranslated
  assert.deepEqual(left, [])
  assert.equal(say('2 ломтика, считаю по 29 г'), '2 тілім, әрқайсысын 29\u00a0г деп есептеймін')
  for (const [, text] of read) assert.doesNotMatch(text, /считаю|беру|ломтик/i)
})
