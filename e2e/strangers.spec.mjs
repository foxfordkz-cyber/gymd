import { expect, test } from '@playwright/test'
import { goals, signIn, today } from './diary.mjs'
import { tab } from './menu.mjs'

// WebKit sends requests through the service worker of the page, where page.route cannot answer them.
test.use({ serviceWorkers: 'block' })

// What people who do not know the owner meet: a fault, a message about it, and a diary of somebody under 18.
const dialog = (page) => page.getByRole('dialog')
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

test('a server that breaks is told to the owner without a word of the diary, once', async ({ page }) => {
  await signIn(page)
  await expect(page.locator('.tasks')).toBeVisible()
  const sent = []
  await page.route('**/api/faults', (route) => {
    sent.push(route.request().postDataJSON())
    return route.fulfill({ json: { ok: true } })
  })
  await page.route('**/api/problems', (route) => route.fulfill({ status: 403, json: { error: 'Нет.' } }))
  await page.getByRole('button', { name: 'Профиль и доступ' }).click()
  await dialog(page).getByRole('button', { name: 'Сообщить о проблеме' }).click()
  await dialog(page).getByLabel('Что случилось').fill('Кнопка молчит')
  await dialog(page).getByRole('button', { name: 'Отправить' }).click()
  await expect(dialog(page).getByRole('alert')).toBeVisible()
  // A refusal in words is an answer and no fault.
  expect(sent).toEqual([])
  const answers = await page.evaluate(async () => {
    const send = () => window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('71 кг') }))
    send()
    send()
    await new Promise((done) => setTimeout(done, 200))
    return document.querySelector('meta[name=version]')?.content
  })
  expect(sent).toHaveLength(1)
  expect(sent[0]).toEqual({
    kind: 'TypeError',
    screen: 'day report',
    version: answers,
    browser: expect.stringMatching(/^(Safari|Chrome)( \d+)?, (iOS|Android)( \d+)?$/),
  })
  expect(answers).toMatch(/^[0-9a-f]{7,12}$/)
  await page.route('**/api/history**', (route) =>
    route.fulfill({ status: 500, json: { error: 'Нет.' } }),
  )
  await page.reload()
  await expect.poll(() => sent.length).toBe(2)
  expect(sent[1]).toMatchObject({ kind: 'GET history 500', screen: 'day' })
})

test('a message about a problem shows on the screen everything that is sent', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await signIn(page)
  let sent
  await page.route('**/api/problems', (route) => {
    sent = route.request().postDataJSON()
    return route.fulfill({ json: { ok: true } })
  })
  await page.getByRole('button', { name: 'Профиль и доступ' }).click()
  await dialog(page).getByRole('button', { name: 'Сообщить о проблеме' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Отправить' })).toBeDisabled()
  await dialog(page).getByLabel('Что случилось').fill('Нажимаю «Сохранить»,\nи ничего не происходит')
  const letter = dialog(page).getByRole('region', { name: 'Что уйдёт администратору' })
  await expect(letter).toContainText('Саша')
  expect(await wide(page)).toBe(0)
  const seen = await letter.innerText()
  await dialog(page).getByRole('button', { name: 'Отправить' }).click()
  await expect(page.getByText('Сообщение отправлено')).toBeVisible()
  expect(Object.keys(sent).sort()).toEqual(['browser', 'version', 'words'])
  for (const value of Object.values(sent))
    for (const row of value.split('\n')) expect(seen).toContain(row)
})

test('under 18 the site offers no photo of food', async ({ page }) => {
  await signIn(page, {
    own: { ...goals, about: { ...goals.about, born: Number(today.slice(0, 4)) - 16 } },
  })
  await expect(page.locator('.tasks')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Фото еды' })).toHaveCount(0)
  await tab(page, 'Еда')
  await expect(page.locator('.food-keys button')).toHaveText(['Собрать', 'Вручную'])
  await page.getByRole('button', { name: 'Вручную' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Вручную' })).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: 'По фото' })).toHaveCount(0)
})
