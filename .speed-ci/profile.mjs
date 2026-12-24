// node profile.mjs <dist built without minify> <name>: where does the time go on opening and on taps?
import { chromium, devices } from '@playwright/test'
import { spawn } from 'node:child_process'
import { full, goals, today as madeOn } from '../e2e/diary.mjs'
import { writeFileSync } from 'node:fs'
const [dist, name] = process.argv.slice(2)
const port = 8871
const server = spawn('npx', ['vite', 'preview', '--outDir', dist, '--port', String(port), '--strictPort'], { stdio: 'ignore', detached: true })
await new Promise((r) => setTimeout(r, 4000))
const day = 86400000
const today = new Date().toISOString().slice(0, 10)
const later = (date, by) => new Date(Date.parse(date) + by * day).toISOString().slice(0, 10)
const gap = (Date.parse(today) - Date.parse(madeOn)) / day
const entries = full().filter((e) => e.date > later(madeOn, -120)).map((e) => ({ ...e, date: later(e.date, gap) })).filter((e) => e.date !== today || e.type !== 'workouts')
const legs = { name: 'Ноги', lifts: ['Приседания', 'Румынская тяга', 'Скручивания'].map((name) => ({ name, sets: 3, reps: 8 })) }
const own = { ...goals, week: Array(7).fill(legs), weekSince: later(today, -60) }
const user = { id: 'me', name: 'Саша', username: 'sasha', admin: false }
const types = ['meals', 'workouts', 'weight', 'sleep', 'steps']
const browser = await chromium.launch()
for (const lang of ['ru', 'kk']) {
  const context = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block', locale: 'ru-RU' })
  await context.addInitScript((lang) => localStorage.setItem('gymd-lang', JSON.stringify(lang)), lang)
  const page = await context.newPage()
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.slice(5)
    const json = (body) => route.fulfill({ json: body })
    if (path === 'me') return json({ user, goals: own, aiConfigured: false, pushKey: null })
    if (path === 'people') return json({ people: [{ ...user, types }], shares: [] })
    if (path === 'history') return json({ types, entries: entries.filter((e) => e.date >= url.searchParams.get('from') && e.date <= url.searchParams.get('to')) })
    const { clientId, previous, ...entry } = route.request().postDataJSON() ?? {}
    return json({ entry: { ...entry, id: previous?.id ?? 'saved-' + clientId } })
  })
  const cdp = await context.newCDPSession(page)
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 })
  const parts = [
    ['open', () => page.goto(`http://localhost:${port}/`).then(() => page.locator('.page-day .hero h1').waitFor())],
    ['training', () => page.locator('nav button').nth(1).click()],
    ['gym', () => page.locator('.page-head .tabs button').nth(1).click()],
    ['food', () => page.locator('nav button').nth(2).click()],
    ['aim', () => page.locator('.page-head .tabs button').nth(1).click()],
    ['results', () => page.locator('nav button').nth(3).click()],
    ['charts', () => page.locator('.page-head .tabs button').nth(1).click()],
    ['day', () => page.locator('nav button').nth(0).click()],
    ['add', () => page.locator('.actions button').first().click()],
    ['meal', () => page.locator('.add-meal').click()],
    ['close', () => page.locator('dialog .modal-heading > button').last().click()],
    ['lift', () => page.locator('.session .primary').click()],
    ['set', () => page.locator('.lift .done').click()],
  ]
  for (const [part, act] of parts) {
    await cdp.send('Profiler.start')
    await act()
    await page.waitForTimeout(part === 'open' ? 2500 : 700)
    const { profile } = await cdp.send('Profiler.stop')
    const nodes = new Map(profile.nodes.map((n) => [n.id, n]))
    const parent = new Map()
    for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id)
    const self = new Map(), total = new Map()
    let busy = 0
    const label = (n) => (n.callFrame.functionName || '(anonymous)') + ' ' + n.callFrame.url.replace(/.*\//, '').replace(/-[\w-]{8}\./, '.') + ':' + (n.callFrame.lineNumber + 1)
    profile.samples.forEach((id, i) => {
      const ms = (profile.timeDeltas[i] ?? 0) / 1000
      const top = nodes.get(id)
      if (['(idle)', '(program)', '(root)'].includes(top.callFrame.functionName)) return
      busy += ms
      self.set(label(top), (self.get(label(top)) ?? 0) + ms)
      const seen = new Set()
      for (let at = id; at; at = parent.get(at)) {
        const l = label(nodes.get(at))
        if (!seen.has(l)) total.set(l, (total.get(l) ?? 0) + ms)
        seen.add(l)
      }
    })
    const show = (map, n) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n).map(([l, ms]) => '   ' + ms.toFixed(1).padStart(7) + '  ' + l).join('\n')
    console.log(`\n=== ${name} ${lang} ${part}: ${busy.toFixed(0)} ms of script, processor not slowed\n self\n${show(self, 14)}\n total\n${show(new Map([...total].filter(([l]) => !/react-dom|scheduler|\(root\)/.test(l))), part === 'open' ? 45 : 28)}`)
  }
  await context.close()
}
await browser.close()
process.kill(-server.pid)
process.exit()
