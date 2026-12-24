import { expect, test } from '@playwright/test'
import { goals, signIn } from './diary.mjs'

// The push service, the permission and the service worker are made up. What the Worker sends is
// checked in tests/reminders.mjs, a real phone has to be checked by hand.
test.use({ serviceWorkers: 'block' })
const pushKey = 'BMade-up_public-key'
const dialog = (page) => page.getByRole('dialog')
const toggle = (page, name) => dialog(page).getByRole('switch', { name })
const words = {
  ru: ['Профиль и доступ', 'Напоминания', 'Еда', 'Прислать пробное', 'Выключить все'],
  kk: ['Профиль мен рұқсат', 'Еске салу', 'Тамақ', 'Сынақ жіберу', 'Бәрін өшіру'],
}

async function phone(page, { answer = 'granted', permission = 'default', push = true } = {}) {
  await page.addInitScript(
    ({ answer, permission, push }) => {
      globalThis.asked = 0
      let address = null
      const pushManager = {
        getSubscription: async () => address,
        subscribe: async ({ applicationServerKey, userVisibleOnly }) => {
          if (!userVisibleOnly) throw Error('a push must be visible')
          address = {
            endpoint: 'https://fcm.googleapis.com/fcm/send/made-up',
            options: { applicationServerKey: null, key: applicationServerKey },
            unsubscribe: async () => !(address = null),
          }
          return address
        },
      }
      const worker = new EventTarget()
      const registration = push ? { pushManager } : undefined
      Object.assign(worker, {
        register: async () => registration,
        getRegistration: async () => registration,
        ready: Promise.resolve(registration),
      })
      const put = (target, name, value) =>
        Object.defineProperty(target, name, { value, configurable: true, writable: true })
      put(navigator, 'serviceWorker', worker)
      put(window, 'PushManager', class {})
      class Notification {}
      Notification.permission = permission
      Notification.requestPermission = async () => {
        globalThis.asked++
        return (Notification.permission = answer)
      }
      put(window, 'Notification', Notification)
    },
    { answer, permission, push },
  )
  // The Worker remembers the phone and the times.
  const state = { on: false, own: { ...goals }, sent: [] }
  await page.route(/\/api\/(device|goals)/, async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/', '')
    const method = request.method()
    if (method !== 'GET') state.sent.push([method + ' ' + path, request.postDataJSON()])
    if (path === 'goals') {
      Object.assign(state.own, request.postDataJSON())
      return route.fulfill({ json: { goals: state.own } })
    }
    if (path === 'device/test') return route.fulfill({ json: { ok: true } })
    if (method === 'PUT') state.on = true
    if (method === 'DELETE') state.on = false
    return route.fulfill({ json: { on: state.on } })
  })
  return state
}
const start = async (page, more) => {
  await signIn(page, { pushKey, ...more })
  // Registered after signIn, whose own route answers everything else with 404.
}
const open = async (page, lang = 'ru') => {
  await page.getByRole('button', { name: words[lang][0] }).click()
  await dialog(page).getByRole('button', { name: words[lang][1] }).click()
}

for (const lang of ['ru', 'kk'])
  test(`the first switch asks the phone, one button ends everything, ${lang}`, async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript((lang) => {
      localStorage.setItem('gymd-lang', JSON.stringify(lang))
      globalThis.untranslated = new Set()
    }, lang)
    await page.setViewportSize({ width: 320, height: 640 })
    await start(page)
    const state = await phone(page)
    await page.reload()
    await open(page, lang)
    const switches = dialog(page).getByRole('switch')
    await expect(switches).toHaveCount(3)
    for (let i = 0; i < 3; i++) await expect(switches.nth(i)).not.toBeChecked()
    await expect(switches.nth(1)).toBeEnabled()
    // Looking at the sheet asks for nothing.
    expect(await page.evaluate(() => globalThis.asked)).toBe(0)
    expect(state.sent).toEqual([])
    await switches.nth(1).click()
    await expect(switches.nth(1)).toBeChecked()
    expect(await page.evaluate(() => globalThis.asked)).toBe(1)
    expect(state.sent.map(([path]) => path)).toEqual(['PUT device', 'PUT goals'])
    expect(state.sent[0][1]).toMatchObject({
      endpoint: 'https://fcm.googleapis.com/fcm/send/made-up',
      lang,
    })
    expect(state.sent[1][1].reminders).toEqual({
      training: { on: false, at: '18:00' },
      food: { on: true, at: '20:00' },
      weight: { on: false, at: '08:00' },
    })
    await dialog(page).getByRole('combobox').selectOption('21:00')
    await expect.poll(() => state.own.reminders.food.at).toBe('21:00')
    await dialog(page).getByRole('button', { name: words[lang][3] }).click()
    await expect.poll(() => state.sent.at(-1)[0]).toBe('POST device/test')
    const sizes = await page.evaluate(() => {
      const box = document.querySelector('.remind')
      const inner = box.closest('.inner')
      const low = [...box.querySelectorAll('button, select, label')].filter(
        (e) => e.getBoundingClientRect().height < 44,
      )
      return [inner.scrollWidth - inner.clientWidth, low.length]
    })
    expect(sizes).toEqual([0, 0])
    await dialog(page).getByRole('button', { name: words[lang][4] }).click()
    await expect(switches.nth(1)).not.toBeChecked()
    await expect.poll(() => state.sent.at(-1)[0]).toBe('DELETE device')
    expect(Object.values(state.own.reminders).some((r) => r.on)).toBe(false)
    expect(await page.evaluate(() => [...globalThis.untranslated])).toEqual([])
    expect(errors).toEqual([])
  })

test('a refused permission saves nothing and says where to allow it', async ({ page }) => {
  await start(page)
  const state = await phone(page, { answer: 'denied' })
  await page.reload()
  await open(page)
  await toggle(page, /Вес/).click()
  await expect(dialog(page).getByText('Уведомления для Gymd запрещены.')).toBeVisible()
  await expect(toggle(page, /Вес/)).not.toBeChecked()
  await expect(toggle(page, /Вес/)).toBeDisabled()
  expect(state.sent).toEqual([])
})

test('a browser without notifications says so', async ({ page }) => {
  await start(page)
  await phone(page, { push: false })
  await page.reload()
  await open(page)
  const iphone = await page.evaluate(() => /iPhone/.test(navigator.userAgent))
  await expect(
    dialog(page).getByText(
      iphone ? 'нужна iOS 16.4 или новее' : 'Этот браузер не показывает уведомления',
    ),
  ).toBeVisible()
  await expect(toggle(page, /Еда/)).toBeDisabled()
})

test('a second phone has its own yes', async ({ page }) => {
  const reminders = {
    training: { on: true, at: '18:00' },
    food: { on: false, at: '20:00' },
    weight: { on: false, at: '08:00' },
  }
  await start(page, { own: { ...goals, reminders } })
  // The permission of the browser is there from somebody else, a yes in Gymd is not.
  const state = await phone(page, { permission: 'granted' })
  await page.reload()
  await open(page)
  await expect(dialog(page).getByText('На этом телефоне выключено.')).toBeVisible()
  expect(state.sent).toEqual([])
  await dialog(page).getByRole('button', { name: 'Включить здесь' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Прислать пробное' })).toBeVisible()
  expect(state.sent.map(([path]) => path)).toEqual(['PUT device'])
})

test('a site without a key does not offer reminders', async ({ page }) => {
  await signIn(page)
  await page.getByRole('button', { name: 'Профиль и доступ' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Мои цели' })).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: 'Напоминания' })).toHaveCount(0)
})

test('a tap on a reminder opens its sheet', async ({ page }) => {
  await signIn(page, { pushKey })
  await phone(page)
  await page.goto('/?open=weight')
  await expect(dialog(page).getByRole('heading', { name: 'Вес и замеры' })).toBeVisible()
  expect(new URL(page.url()).search).toBe('')
  const tell = (open) =>
    page.evaluate((open) => {
      navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { open } }))
    }, open)
  // An open sheet may hold something that is not saved yet.
  await tell('food')
  await expect(dialog(page).getByRole('heading', { name: 'Вес и замеры' })).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Закрыть' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await tell('food')
  await expect(dialog(page).getByRole('heading', { name: 'Приём пищи' })).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Закрыть' }).click()
  await tell('training')
  await expect(page.locator('main.page-day')).toBeVisible()
  await expect(dialog(page)).toHaveCount(0)
})

test('the demo shows the sheet and sends nothing', async ({ page }) => {
  const calls = []
  page.on('request', (r) => /\/api\/(device|goals|reminder)/.test(r.url()) && calls.push(r.url()))
  await page.goto('/')
  await page.getByRole('button', { name: 'Попробовать демо без входа' }).click()
  await open(page)
  await expect(dialog(page).getByText('Это демо, здесь ничего не отправляется.')).toBeVisible()
  await toggle(page, /Еда/).click()
  await expect(toggle(page, /Еда/)).toBeChecked()
  await expect(dialog(page).getByRole('button', { name: 'Прислать пробное' })).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'Выключить все' }).click()
  await expect(toggle(page, /Еда/)).not.toBeChecked()
  expect(calls).toEqual([])
})
