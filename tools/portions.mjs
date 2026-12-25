// Writes the usual portion of every food, its calories and its source: node tools/portions.mjs > docs/portions.md
import { pathToFileURL } from 'node:url'
import { dishNames, foodNames, onPlate } from '../src/micro.js'
import { firstGrams } from '../src/plateFoods.js'
import { SIZES, SPOON, SPOONS, WEIGHTS } from '../src/foodWords.js'
import { HEAVY, LINKS, sourceOf } from './portionSources.mjs'

const num = (n) => String(n).replace('.', ',')
export function portionsPage() {
  const rows = [...dishNames, ...foodNames]
    .filter(({ id }) => id !== 0)
    .map(({ id, name }) => {
      const grams = firstGrams(id)
      const [what, source] = sourceOf(id)
      const kcal = Math.round((onPlate(id).kcal * grams) / 100)
      return `| ${name} | ${num(grams)} | ${kcal} | ${what}${HEAVY[id] ? '. ' + HEAVY[id] : ''} | ${source} |`
    })
  return `# Обычные порции

Сколько граммов Gymd берёт, когда вес не назван: на тарелке после первого нажатия, в поиске и у помощника. Это начало, граммы можно поправить. Свой продукт и своя обычная еда важнее этой таблицы, а записи, которые уже в дневнике, не меняются.

Страницу пишет \`node tools/portions.mjs > docs/portions.md\`, тест \`tests/usualPortions.mjs\` сверяет её с кодом. Порция больше 650 ккал проходит тест только с объяснением.

| Еда | Граммы | ккал | Что это | Откуда |
| --- | ---: | ---: | --- | --- |
${rows.join('\n')}

«USDA» без номера значит вес из записи того же продукта, номера стоят в \`src/foodTable.js\`. «Оценка» значит, что источника нет: поправь граммы, если твоя тарелка другая.

## Ложки, размеры и куски в предложении

Этим пользуется поле «Напиши, что ешь».

- Ложка с горкой варёного риса ${SPOONS.get(169757)} г, макарон ${SPOONS.get(168928)} г: в ней 10 г углеводов (NHS West Suffolk, листок 7052-1), а в 100 г риса и макарон 28,2 и 30,9 г (USDA 169757, 168928). Плов, другие крупы и бобовые берутся как рис, это оценка.
- Ложка сухой крупы ${SPOONS.get(169756)} г (<https://www.vesti.ru/article/4711296>). Ложка супа ${SPOONS.get('borsch')} г, это её объём. Ложка любой другой еды ${SPOON} г, это оценка.
- Картофель фри: ${SIZES[170698].join(', ')} г, маленький, средний и большой (USDA 170698).
- Бургер: ${SIZES.burger.join(', ')} г (USDA 170694, обычная порция, меню B for, Miko и Sharbaq).
- Пицца целиком: ${SIZES.pizza.join(', ')} г для 25, 30 и 35 см. Взвешена только большая (USDA 173292), две другие посчитаны по площади. В кафе Алматы пицца 30 см весит от 380 до 550 г.
- Яичница: ${num(WEIGHTS.glazunya.egg)} г на каждое яйцо, вместе с маслом.
- Размер яйца: С0 62 г, С1 53 г, С2 44 г, С3 35 г, СВ от 66 г, без скорлупы. Это середина категории ГОСТ 31654-2012 (СО 65–74,9 г, С1 55–64,9 г, С2 45–54,9 г, С3 35–44,9 г, СВ от 75 г, границы по <https://www.rbc.ru/life/news/676158c99a794714ea016302>) без 12 % на скорлупу (USDA 171287). Без размера яйцо весит 50 г. Вес «со скорлупой» уменьшается на те же 12 %.

## Источники

${Object.entries(LINKS)
  .map(([name, [what, link]]) => `- **${name}**: ${what}. <${link}>`)
  .join('\n')}
`
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) process.stdout.write(portionsPage())
