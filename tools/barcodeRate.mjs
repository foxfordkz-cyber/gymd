// How many of the photos made by tools/barcodePhotos.py does src/packReader.js read, and how big is it?
//   node tools/barcodeRate.mjs <folder>
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build } from 'vite'

const folder = process.argv[2]
const entry = fileURLToPath(new URL('../src/packReader.js', import.meta.url))
const built = await build({
  configFile: false,
  logLevel: 'silent',
  build: { write: false, minify: true, lib: { entry, formats: ['es'] } },
})
const { code } = [built].flat()[0].output[0]
const { readBothWays } = await import(
  'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
)
const sets = {},
  wrong = [],
  times = []
for (const { photo, raw, size, code: printed } of JSON.parse(readFileSync(join(folder, 'list.json')))) {
  const grey = new Uint8ClampedArray(readFileSync(join(folder, raw)))
  const started = performance.now()
  const got = readBothWays(grey, ...size)
  times.push(performance.now() - started)
  // The photos of American codes name them with the zero that is not printed.
  const right = printed.length === 13 && printed[0] === '0' ? printed.slice(1) : printed
  const set = (sets[photo.split('/')[0]] ??= { photos: 0, read: 0 })
  set.photos++
  if (got === right) set.read++
  else if (got) wrong.push(`${photo}: ${got} instead of ${right}`)
}
console.table(sets)
const all = Object.values(sets)
const sum = (key) => all.reduce((n, set) => n + set[key], 0)
times.sort((a, b) => a - b)
console.log(`${sum('read')} of ${sum('photos')} photos read, ${wrong.length} wrong`, wrong)
console.log(`${(gzipSync(code).length / 1024).toFixed(1)} KB compressed`)
console.log(
  `${times[times.length >> 1].toFixed(0)} ms for the middle photo, ${times.at(-1).toFixed(0)} ms at most`,
)
