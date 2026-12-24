// node update.mjs <old dist> <new dist>: does an installed site take a new version, and does it work offline after?
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { chromium, devices } from '@playwright/test'
const [before, after] = process.argv.slice(2)
let dist = before
const asked = []
const kinds = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' }
const server = createServer((request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost')
  if (pathname.startsWith('/api/')) return response.writeHead(200, { 'content-type': 'application/json' }).end('{"user":null}')
  const file = join(dist, pathname === '/' ? 'index.html' : pathname)
  asked.push(pathname)
  if (!existsSync(file) || !statSync(file).isFile()) return response.writeHead(404, { 'cache-control': 'no-store' }).end()
  const long = pathname.startsWith('/assets/') && readFileSync(join(dist, '_headers'), 'utf8').includes('immutable')
  response.writeHead(200, { 'content-type': kinds[extname(file)] ?? 'text/plain', 'cache-control': long ? 'public, max-age=31536000, immutable' : 'no-cache' }).end(readFileSync(file))
})
await new Promise((done) => server.listen(8899, done))
const names = (dir) => JSON.parse(/^const FILES = (.*)$/m.exec(readFileSync(join(dir, 'sw.js'), 'utf8'))[1])
const main = (dir) => /src="(\/assets\/[^"]+\.js)"/.exec(readFileSync(join(dir, 'index.html'), 'utf8'))[1]
const browser = await chromium.launch()
const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'ru-RU' })
const page = await context.newPage()
const stored = () => page.evaluate(async () => {
  const keys = await caches.keys()
  const lists = await Promise.all(keys.map(async (key) => (await (await caches.open(key)).keys()).map((r) => new URL(r.url).pathname)))
  return lists
})
const script = () => page.evaluate(() => document.querySelector('script[type=module]').getAttribute('src'))
const wait = async (test, what) => {
  for (let i = 0; i < 100; i++) {
    if (await test().catch(() => false)) return
    await new Promise((done) => setTimeout(done, 200))
  }
  throw Error('never: ' + what)
}
const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x))
await page.goto('http://localhost:8899/')
await wait(async () => same((await stored())[0] ?? [], names(before)), 'the first version is stored')
await page.reload()
assert.equal(await script(), main(before))
dist = after
asked.length = 0
await page.reload()
// The next opening already shows the new version.
assert.equal(await script(), main(after))
await page.getByRole('heading', { name: 'С возвращением' }).waitFor()
await wait(async () => { const all = await stored(); return all.length === 1 && same(all[0], names(after)) }, 'only the new version is stored')
const twice = asked.filter((x, i) => x.startsWith('/assets/') && asked.indexOf(x) !== i)
console.log('files asked for after the update', asked.length, 'under /assets/ twice', twice.length)
await context.setOffline(true)
server.close(); server.closeAllConnections()
await page.reload()
assert.equal(await script(), main(after))
await page.getByRole('alert').waitFor()
console.log(main(before), '->', main(after), 'ok, opens offline')
await browser.close()
process.exit()
