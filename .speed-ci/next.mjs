// node next.mjs <dist> <copy>: the same build with other names for the scripts of the site
import { cpSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
const [from, to] = process.argv.slice(2)
cpSync(from, to, { recursive: true })
const names = readdirSync(to + '/assets').filter((n) => /\.js$/.test(n) && !/^react-/.test(n))
const fix = (file) => writeFileSync(file, names.reduce((t, n) => t.replaceAll(n, n.replace(/\.js$/, 'x.js')), readFileSync(file, 'utf8')))
for (const n of readdirSync(to + '/assets').filter((n) => /\.js$/.test(n))) fix(to + '/assets/' + n)
for (const n of names) renameSync(to + '/assets/' + n, to + '/assets/' + n.replace(/\.js$/, 'x.js'))
fix(to + '/index.html'); fix(to + '/sw.js')
writeFileSync(to + '/sw.js', readFileSync(to + '/sw.js', 'utf8').replace("const VERSION = '", "const VERSION = 'next-"))
