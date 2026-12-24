// Writes the usual portion of every food, its calories and its source: node tools/portions.mjs > docs/portions.md
import { pathToFileURL } from 'node:url'
import { dishNames, foodNames, onPlate } from '../src/micro.js'
import { firstGrams } from '../src/plateFoods.js'
import { PLATES, SIZES, SPOON, SPOONS, WEIGHTS } from '../src/foodWords.js'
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
- Донер и шаурма: ${SIZES.doner.join(', ')} г, маленький, обычный и большой (донер 380 г в Doner.kz, Актобе, большая шаурма 600 г в MC Doners, Усть-Каменогорск). Маленький это оценка.
- Маленькая тарелка ${num(PLATES[0])} обычной порции, большая ${num(PLATES[2])}. Это оценка.
- Пицца целиком: ${SIZES.pizza.join(', ')} г для 25, 30 и 35 см. Взвешена только большая (USDA 173292), две другие посчитаны по площади. В кафе Алматы пицца 30 см весит от 380 до 550 г.
- Яичница: ${num(WEIGHTS.glazunya.egg)} г на каждое яйцо, вместе с маслом.
- Газировка и холодный чай: стакан из кафе ${SIZES[174852].join(', ')} мл, банка ${WEIGHTS[174852].can} мл, бутылка ${WEIGHTS[174852].bottle} мл. Банка взята с этикетки, стаканы из кафе это оценка.
- Капучино и латте: ${SIZES.latte.join(', ')} мл, оценка по меню кафе.
- Пиво: банка, бутылка и кружка ${WEIGHTS[168746].can} мл, оценка. Водка: рюмка ${WEIGHTS[174815].shot} мл, оценка. Калории спирта в таблице USDA уже посчитаны.
- Пачка чипсов ${WEIGHTS[169677].pack} г, пачка сухариков ${WEIGHTS[172752].pack} г, кусок торта ${WEIGHTS[174934].piece} г. Это оценки.
- Финик 7,1 г (USDA 171726), королевский 24 г (USDA 168191). На кусок хлеба идёт половина авокадо, это оценка.
- Плитка шоколада ${WEIGHTS[167587].bar} г (USDA 170273).

## Источники

${Object.entries(LINKS)
  .map(([name, [what, link]]) => `- **${name}**: ${what}. <${link}>`)
  .join('\n')}
`
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) process.stdout.write(portionsPage())
