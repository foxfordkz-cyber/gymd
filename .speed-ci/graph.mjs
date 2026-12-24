// node graph.mjs <dist>: chunks with gzip sizes, what the first page needs
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
const dist = process.argv[2]
const dir = dist + '/assets/'
const list = readdirSync(dir).filter((f) => /\.(js|css)$/.test(f))
const code = Object.fromEntries(list.map((f) => [f, readFileSync(dir + f, 'utf8')]))
const html = readFileSync(dist + '/index.html', 'utf8')
const first = new Set()
const go = (f) => {
  if (first.has(f)) return
  first.add(f)
  for (const m of code[f].matchAll(/(?:from|import)\s*["']\.\/([^"']+)["']/g)) if (code[m[1]]) go(m[1])
}
for (const f of list) if (html.includes(f)) go(f)
let sum = 0
for (const f of list) {
  const gz = gzipSync(code[f], { level: 9 }).length
  if (first.has(f) && f.endsWith('.js')) sum += gz
  console.log(first.has(f) ? 'FIRST' : '     ', String(code[f].length).padStart(8), String(gz).padStart(7), f)
}
console.log('first js gzip', sum)
console.log(html.match(/<(script|link)[^>]*>/g).join('\n'))
