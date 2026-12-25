// Puts the Kazakh of the task fields into src/cards/kk.json.
//   node tools/cardWords.mjs texts.txt [more.txt]
// A text file has blocks: «@card-id» and five lines, what, measure, success, next, else. Cards that the
// files do not name keep what they have. Cards that no longer exist are dropped.
import { readFileSync, writeFileSync } from 'node:fs'

const FIELDS = ['what', 'measure', 'success', 'next', 'else']
const at = (name) => new URL(`../src/cards/${name}.json`, import.meta.url)
const read = (name) => JSON.parse(readFileSync(at(name), 'utf8'))

const ids = [...read('training'), ...read('food-recovery')].map(({ id }) => id)
const known = read('kk')
for (const file of process.argv.slice(2))
  for (const block of readFileSync(file, 'utf8').split(/^@/m).slice(1)) {
    const [id, ...lines] = block.trim().split(/\r?\n/)
    if (lines.length !== FIELDS.length)
      throw Error(`${id}: ${lines.length} lines instead of ${FIELDS.length}`)
    known[id] = Object.fromEntries(FIELDS.map((field, i) => [field, lines[i].trim()]))
  }
const list = ids.filter((id) => known[id]).map((id) => [id, known[id]])
writeFileSync(at('kk'), JSON.stringify(Object.fromEntries(list), null, 2) + '\n')
console.log(`${list.length} of ${ids.length} cards have Kazakh tasks`)
const missing = ids.filter((id) => !known[id])
if (missing.length) console.log('missing: ' + missing.join(', '))
