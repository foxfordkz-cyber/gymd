import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { foodNames } from '../src/micro.js'
import { picturesOf } from '../src/foodPictures.js'

const drawn = new Set(
  ['src/foodArt.jsx', 'src/dishArt.jsx'].flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/^  (\w+): [(<]/gm)].map(([, key]) => key),
  ),
)

test('a meal is drawn from the words of its name', () => {
  const cases = {
    'Овсянка с бананом': ['oats', 'banana'],
    'Рыба с картофелем': ['fish', 'potato'],
    'Курица с рисом и огурцом': ['chicken', 'rice', 'cucumber'],
    'Плов с говядиной': ['plov'],
    Сырники: ['pastry'],
    'Сыр российский': ['cheese'],
    'Филе индейки': ['chicken'],
    // A cookie has its own drawing now, pancakes keep the old one.
    'Печенье овсяное': ['cookie'],
    'Блины со сметаной': ['pastry'],
    'Кока-кола': ['cola'],
    'Торт наполеон': ['cake'],
    'Булочка с маком': ['bun'],
    'Печень говяжья': ['steak'],
    'Семечки тыквы': ['pumpkinSeeds'],
    'Греческий йогурт': ['yogurt'],
    'Салат с огурцом': ['salad'],
    'Огурец свежий': ['cucumber'],
    'Сүзбе бал қосылған': ['curd', 'honey'],
    'Тауық еті күрішпен': ['chicken', 'rice'],
    'Қуырылған балық': ['fish'],
    'Жұмыртқа, нан': ['egg', 'bread'],
    'Мясо индейки': ['chicken'],
    'Мясо с картошкой': ['steak', 'potato'],
    'Картофельное пюре с котлетой': ['mash', 'steak'],
    'Пюре картофельное': ['mash'],
    'Картошка фри': ['fries'],
    'Манты с тыквой': ['manty'],
    'Чебурек с мясом': ['cheburek'],
    'Наурыз көже': ['kozhe'],
    Наурыз: ['meal'],
    'Нечто неизвестное': ['meal'],
  }
  for (const [name, pictures] of Object.entries(cases))
    assert.deepEqual(picturesOf(name), pictures, name)
})

test('every food of the table and every nutrient has a picture that exists', () => {
  const blank = foodNames.filter(({ name }) => picturesOf(name)[0] === 'meal').map((f) => f.name)
  assert.deepEqual(blank, [])
  for (const { name } of foodNames)
    for (const of of picturesOf(name)) assert.ok(drawn.has(of), name + ' ' + of)
  const looks = readFileSync('src/Vitamins.jsx', 'utf8').match(/const LOOK = \{[\s\S]*?\n\}/)[0]
  for (const [, of] of looks.matchAll(/: '(\w+)'/g)) assert.ok(drawn.has(of), of)
})
