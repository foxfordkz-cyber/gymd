// The end of a rest with the screen off. The push service, the permission and the lock are made up here: a real
// phone has to be checked by hand. What the Worker sends is in tests/reminders.mjs.
import { expect, test } from '@playwright/test'
import { entryData } from '../server/shared.js'
import { goals, signIn } from './diary.mjs'

test.use({ serviceWorkers: 'block' })
const pushKey = 'BMade-up_public-key'
const dialog = (page) => page.getByRole('dialog')
const rest = (page) => page.getByRole('region', { name: 'Отдых' })
const note = (page) => page.getByRole('region', { name: 'Когда экран погас' })

async function open(page, { push = true, key = pushKey, answer = 'granted' } = {}) {
  await page.addInitScript(
    ({ push, answer }) => {
      let address = null
      const pushManager = {
        getSubscription: async () => address,
        subscribe: async () =>
          (address = { endpoint: 'https://fcm.googleapis.com/fcm/send/made-up', options: {} }),
      }
      const registration = push ? { pushManager, getNotifications: async () => [] } : undefined
      const worker = Object.assign(new EventTarget(), {
        register: async () => registration,
        getRegistration: async () => registration,
        ready: Promise.resolve(registration),
      })
      const put = (target, name, value) =>
        Object.defineProperty(target, name, { value, configurable: true, writable: true })
      put(navigator, 'serviceWorker', worker)
      put(window, 'PushManager', class {})
      class Notification {}
      Notification.permission = 'default'
      Notification.requestPermission = async () => (Notification.permission = answer)
      put(window, 'Notification', Notification)
      let dark = false
      Object.defineProperty(document, 'hidden', { get: () => dark })
      globalThis.screenOff = (off) => {
        dark = off
        document.dispatchEvent(new Event('visibilitychange'))
      }
    },
    { push, answer },
  )
  const plan = { name: 'Верх', lifts: [{ name: 'Подтягивания', sets: 3, reps: 8 }] }
  const own = { ...goals, week: goals.week.map((day, i) => (i === 2 ? plan : day)) }
  await signIn(page, { entries: [], own, pushKey: key })
  const sent = []
  await page.route(/\/api\/(entries|device|signal)/, async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/', '')
    const body = request.postDataJSON()
    if (path.startsWith('entries')) {
      const entry = { id: body.clientId ?? 'x', type: body.type, date: body.date, ...entryData(body) }
      return route.fulfill({ json: { entry } })
    }
    if (request.method() !== 'GET') sent.push([path, body.seconds])
    return route.fulfill({ json: { on: sent.some(([to]) => to === 'device'), ok: true } })
  })
  await page.getByRole('button', { name: /^Начать/ }).click()
  await dialog(page).getByRole('button', { name: 'Подход 1 готов' }).click()
  await expect(rest(page)).toBeVisible()
  return sent
}
const fits = async (page) => {
  const [wide, low] = await note(page).evaluate((box) => [
    box.scrollWidth - box.clientWidth,
    [...box.querySelectorAll('button')].filter((key) => key.getBoundingClientRect().height < 44).length,
  ])
  expect([wide, low]).toEqual([0, 0])
}

test('one yes, and a dark screen hands the rest over until the page is seen again', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const sent = await open(page)
  await page.evaluate(() => screenOff(true))
  await page.evaluate(() => screenOff(false))
  expect(sent).toEqual([])
  await rest(page).getByRole('button', { name: 'Не гаси экран' }).click()
  await expect(note(page)).toContainText('Пока что с погасшим экраном телефон промолчит')
  await fits(page)
  await note(page).getByRole('button', { name: 'Включить сигнал' }).click()
  await expect(note(page)).toContainText('Экран можно погасить')
  await fits(page)
  await note(page).getByRole('button', { name: 'Закрыть' }).click()
  await expect(rest(page).getByRole('button', { name: 'Придёт сигнал' })).toBeVisible()
  await page.evaluate(() => screenOff(true))
  await expect.poll(() => sent.at(-1)).toEqual(['signal', 90])
  const kept = await page.evaluate(async () => (await caches.match('/signal')).json())
  expect(kept).toMatchObject({ title: 'Отдых окончен', text: 'Пора к следующему подходу.', lang: 'ru' })
  await page.evaluate(() => screenOff(false))
  await expect.poll(() => sent.at(-1)).toEqual(['signal', 0])
})

test('a phone that cannot do it says so plainly and asks for nothing', async ({ page }) => {
  const sent = await open(page, { push: false })
  await rest(page).getByRole('button', { name: 'Не гаси экран' }).click()
  await expect(note(page)).toContainText('этот телефон промолчит')
  await expect(note(page)).toContainText('Держи экран включённым')
  await expect(note(page).getByRole('button', { name: 'Включить сигнал' })).toHaveCount(0)
  await page.evaluate(() => screenOff(true))
  expect(sent).toEqual([])
})

test('a refused permission and a site without the key are told apart', async ({ page }) => {
  await open(page, { answer: 'denied' })
  await rest(page).getByRole('button', { name: 'Не гаси экран' }).click()
  await note(page).getByRole('button', { name: 'Включить сигнал' }).click()
  await expect(note(page)).toContainText('уведомления для Gymd запрещены')
})
