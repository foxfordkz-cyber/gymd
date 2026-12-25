// Writes the usual portion of every food, its calories and its source: node tools/portions.mjs > docs/portions.md
import { pathToFileURL } from 'node:url'
import { dishNames, foodNames, onPlate } from '../src/micro.js'
import { firstGrams } from '../src/plateFoods.js'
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

## Источники

${Object.entries(LINKS)
  .map(([name, [what, link]]) => `- **${name}**: ${what}. <${link}>`)
  .join('\n')}
`
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) process.stdout.write(portionsPage())
