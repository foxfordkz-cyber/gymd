// One made-up day in every form a chat copies it in: four kinds of headings, four orders of the columns, six forms
// of the table and three ways to write a number. 288 texts, 2016 foods.
import { fromHtml } from '../../src/pastedDay.js'

const HEADS = {
  ru: {
    meal: 'Приём',
    name: 'Продукт',
    grams: 'Граммы',
    kcal: 'Ккал',
    protein: 'Белки',
    fat: 'Жиры',
    carbs: 'Углеводы',
    sum: 'Итого',
    g: 'г',
    k: 'ккал',
  },
  ru2: {
    meal: 'Приём пищи',
    name: 'Блюдо',
    grams: 'Вес (г)',
    kcal: 'Калорийность (ккал)',
    protein: 'Б (г)',
    fat: 'Ж (г)',
    carbs: 'У (г)',
    sum: 'Всего за день',
    g: 'г',
    k: 'ккал',
  },
  kk: {
    meal: 'Тамақтану',
    name: 'Өнім',
    grams: 'Грамм',
    kcal: 'Ккал',
    protein: 'Ақуыз',
    fat: 'Май',
    carbs: 'Көмірсу',
    sum: 'Барлығы',
    g: 'г',
    k: 'ккал',
  },
  en: {
    meal: 'Meal',
    name: 'Food',
    grams: 'Weight',
    kcal: 'Calories',
    protein: 'Protein',
    fat: 'Fat',
    carbs: 'Carbs',
    sum: 'Total',
    g: 'g',
    k: 'kcal',
  },
}
const MEALS = {
  ru: ['Завтрак', 'Обед', 'Ужин', 'Перекус'],
  ru2: ['Завтрак', 'Обед', 'Ужин', 'Перекус'],
  kk: ['Таңғы ас', 'Түскі ас', 'Кешкі ас', 'Жеңіл ас'],
  en: ['Breakfast', 'Lunch', 'Dinner', 'Snack'],
}
const FOODS = {
  ru: [
    ['Пшённая каша на воде', 0],
    ['Кофе с молоком', 0],
    ['Рыба запечённая (хек)', 1],
    ['Картофельное пюре', 1],
    ['Салат «Цезарь» с курицей', 2],
    ['Молоко 3,2%', 3],
    ['Орехи кешью', 3],
  ],
  kk: [
    ['Сұлы ботқасы', 0],
    ['Сүт қосылған шай', 0],
    ['Қуырдақ', 1],
    ['Күріш', 1],
    ['Тауық сорпасы', 2],
    ['Қымыз', 3],
    ['Алма', 3],
  ],
  en: [
    ['Oat porridge', 0],
    ['Milk coffee', 0],
    ['Baked salmon', 1],
    ['Brown rice', 1],
    ['Chicken salad', 2],
    ['Milk 2%', 3],
    ['Cashew nuts', 3],
  ],
}
FOODS.ru2 = FOODS.ru
const NUM = [
  [230, 207, 6.2, 2.1, 41],
  [180, 62, 3, 3.2, 5],
  [140, 153, 28, 4.5, 0],
  [210, 185, 4.1, 5.2, 30.5],
  [260, 410, 26, 27, 14],
  [200, 120, 6, 6.4, 9.4],
  [25, 143, 4.6, 11.5, 7.6],
]
const KEYS = ['grams', 'kcal', 'protein', 'fat', 'carbs']
const plain = (n) => String(n).replace('.', ',')
const about = (n) => (n < 5 ? '~' + plain(n) : `~${plain(n - 2)}–${plain(n + 2)}`)
const order = ['meal', 'name', 'grams', 'kcal', 'protein', 'fat', 'carbs']
const orders = {
  usual: order,
  noMeal: order.slice(1),
  late: ['name', 'meal', 'grams', 'protein', 'fat', 'carbs', 'kcal'],
  swapped: ['name', 'kcal', 'grams', 'carbs', 'protein', 'fat'],
}
const forms = {
  markdown: (rows) =>
    rows
      .map((r, i) => '| ' + r.join(' | ') + ' |' + (i ? '' : '\n|' + r.map(() => ':---|').join('')))
      .join('\n'),
  bold: (rows, name) =>
    rows
      .map(
        (r, i) =>
          '| ' +
          r.map((c, n) => (n === name && c && i ? `**${c}**` : c)).join(' | ') +
          ' |' +
          (i ? '' : '\n|' + r.map(() => '---|').join('')),
      )
      .join('\n'),
  tabs: (rows) => rows.map((r) => r.join('\t')).join('\n'),
  stacked: (rows) => rows.map((r) => r.filter(Boolean).join('\n')).join('\n'),
  blanks: (rows) => rows.map((r) => r.join('\n\n')).join('\n\n'),
  html: (rows) =>
    fromHtml(
      '<p>Вот день</p><table><thead><tr>' +
        rows[0].map((c) => `<th>${c}</th>`).join('') +
        '</tr></thead><tbody>' +
        rows
          .slice(1)
          .map((r) => '<tr>' + r.map((c) => `<td><span>${c}</span></td>`).join('') + '</tr>')
          .join('') +
        '</tbody></table>',
    ),
}

export function* texts() {
  for (const lang of Object.keys(HEADS))
    for (const [ord, cols] of Object.entries(orders))
      for (const [form, make] of Object.entries(forms))
        for (const style of ['exact', 'units', 'about']) {
          const h = HEADS[lang]
          const cell = (key, n) =>
            style === 'exact'
              ? plain(n)
              : (style === 'about' ? about(n) : plain(n)) + ' ' + (key === 'kcal' ? h.k : h.g)
          const rows = FOODS[lang].map(([name, m], i) => {
            const numbers = KEYS.map((key, n) => [key, cell(key, NUM[i][n])])
            const all = { meal: MEALS[lang][m], name, ...Object.fromEntries(numbers) }
            return cols.map((key) => all[key])
          })
          const whole = NUM.reduce((sum, row) => sum + row[1], 0)
          const last = cols.map((key, i) => (i ? (key === 'kcal' ? cell(key, whole) : '') : h.sum))
          const lines = [cols.map((key) => h[key]), ...rows, ...(form === 'stacked' ? [] : [last])]
          yield {
            name: [form, ord, lang, style].join(', '),
            text: make(lines, cols.indexOf('name')),
            foods: FOODS[lang].map(([name, m], i) => [
              name,
              ...NUM[i],
              cols.includes('meal') ? MEALS.ru[m] : null,
            ]),
          }
        }
}
