import { expect, test } from '@playwright/test'
import { ownerCode, password } from './settings.mjs'

const dialog = (page) => page.getByRole('dialog')
const add = (page) => dialog(page).getByRole('button', { name: 'Добавить', exact: true })
const close = (page) => dialog(page).getByRole('button', { name: 'Закрыть' }).click()

async function register(page, { name, username, code }) {
  await page.goto('/')
  await page.getByRole('button', { name: 'По приглашению' }).click()
  await page.getByLabel('Код приглашения').fill(code)
  await page.locator('[name=name]').fill(name)
  await page.locator('[name=username]').fill(username)
  await page.locator('[name=password]').fill(password)
  await page.getByRole('button', { name: 'Создать дневник' }).click()
  await expect(page.getByRole('button', { name: 'Профиль и доступ' })).toBeVisible()
}

async function login(page, username, secret) {
  await page.locator('[name=username]').fill(username)
  await page.locator('[name=password]').fill(secret)
  await page.locator('form').getByRole('button', { name: 'Войти' }).click()
}

async function openAccess(page) {
  await page.getByRole('button', { name: 'Профиль и доступ' }).click()
  await dialog(page).getByRole('button', { name: 'Участники и доступ' }).click()
}

test('two people: invitation, diary, sharing both ways, revocation, forgotten password', async ({
  browser,
  browserName,
}) => {
  test.setTimeout(120000)
  const owner = await (await browser.newContext()).newPage()
  // WebKit sends the requests of a page through its service worker, where page.route below cannot
  // stop them. Only this person, only in WebKit, runs without one. offline.spec.mjs covers it.
  const guestOptions = browserName === 'webkit' ? { serviceWorkers: 'block' } : {}
  const guest = await (await browser.newContext(guestOptions)).newPage()

  // The owner signs up with the bootstrap code and invites a second person.
  await register(owner, { name: 'Аня', username: 'anya', code: ownerCode })
  await openAccess(owner)
  await dialog(owner).getByRole('button', { name: 'Создать приглашение' }).click()
  const invite = (await dialog(owner).locator('code').textContent()).trim()
  await close(owner)
  await register(guest, { name: 'Борис', username: 'boris', code: invite })

  // The guest fills the day: a strength set, weight and a private task.
  await guest.getByRole('button', { name: 'Зал' }).click()
  await dialog(guest).getByPlaceholder('Найти или ввести своё').fill('Присед')
  await dialog(guest).getByRole('button', { name: 'Добавить «Присед»' }).click()
  await dialog(guest).getByLabel('Вес, кг · подход 1').fill('60')
  await dialog(guest).getByLabel('Повторы · подход 1').fill('8')
  await dialog(guest).getByRole('button', { name: 'Выполнить подход 1' }).click()
  await expect(dialog(guest).getByText('Сохранено')).toBeVisible()
  await expect(dialog(guest).getByRole('button', { name: 'Следующее упражнение' })).toBeVisible()

  // The network drops after the server stored the second set. Ticking again must just work.
  await guest.route('**/api/entries/*', async (route) => {
    await route.fetch()
    await route.abort()
    await guest.unroute('**/api/entries/*')
  })
  await dialog(guest).getByLabel('Вес, кг · подход 2').fill('62,5')
  await dialog(guest).getByLabel('Повторы · подход 2').fill('6')
  const second = dialog(guest).getByRole('button', { name: 'Выполнить подход 2' })
  await second.click()
  await expect(dialog(guest).getByRole('alert')).toContainText('Нет связи')
  await dialog(guest).getByLabel('Повторы · подход 2').fill('7')
  await second.click()
  await expect(dialog(guest).getByText('Сохранено')).toBeVisible()
  await expect(dialog(guest).getByRole('alert')).toHaveCount(0)
  await close(guest)
  // Reopening at once shows both sets and does not start a second record.
  await guest.getByRole('button', { name: 'Зал' }).click()
  await expect(dialog(guest).getByLabel('Повторы · подход 2')).toHaveValue('7')
  await close(guest)
  await expect(guest.locator('.session-line')).toHaveCount(1)
  await guest.locator('.measure.weight').click()
  await dialog(guest).locator('[name=kg]').fill('82,5')
  await add(guest).click()
  await expect(guest.locator('.measure.weight')).toContainText('82,5 кг')
  await guest.reload()
  await expect(guest.getByText('Присед')).toBeVisible()

  // The guest takes their own records out as one file.
  await guest.getByRole('button', { name: 'Профиль и доступ' }).click()
  const download = guest.waitForEvent('download')
  await dialog(guest).getByRole('button', { name: 'Скачать мои данные' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^gymd-\d{4}-\d\d-\d\d\.json$/)
  const saved = JSON.parse(Buffer.concat(await (await file.createReadStream()).toArray()).toString())
  expect(saved.profile.username).toBe('boris')
  expect(saved.entries).toHaveLength(2)
  expect(saved.entries.find((e) => e.type === 'weight').kg).toBe(82.5)
  expect(saved.entries.find((e) => e.type === 'workouts').setsData[1].reps).toBe(7)
  await close(guest)

  // Nothing is visible until access is granted, then only the chosen categories.
  await expect(owner.getByLabel('Чей дневник')).toHaveCount(0)
  await owner.reload()
  await openAccess(owner)
  await dialog(owner).getByLabel('Чей дневник').selectOption({ label: 'Борис (@boris)' })
  await dialog(owner).getByLabel('Тренировки').check()
  await dialog(owner).getByRole('button', { name: 'Сохранить доступ' }).click()
  await expect(dialog(owner).getByText('Борис → Аня · Тренировки')).toBeVisible()
  await dialog(owner).getByRole('button', { name: 'Поменять местами' }).click()
  await dialog(owner).getByLabel('Питание').check()
  await dialog(owner).getByRole('button', { name: 'Сохранить доступ' }).click()
  await expect(dialog(owner).getByText('Аня → Борис · Питание')).toBeVisible()
  await close(owner)
  await owner.getByLabel('Чей дневник').selectOption({ label: 'Борис' })
  await expect(owner.getByText('Только просмотр · Тренировки')).toBeVisible()
  await expect(owner.getByText('Присед')).toBeVisible()
  await expect(owner.getByText('82,5 кг')).toHaveCount(0)
  await guest.reload()
  await guest.getByLabel('Чей дневник').selectOption({ label: 'Аня' })
  await expect(guest.getByText('Только просмотр · Питание')).toBeVisible()

  // Taking the access back closes the diary on the next read.
  await owner.getByLabel('Чей дневник').selectOption({ label: 'Мой дневник' })
  await openAccess(owner)
  await dialog(owner).getByLabel('Чей дневник').selectOption({ label: 'Аня (@anya)' })
  await dialog(owner).getByLabel('Питание').uncheck()
  await dialog(owner).getByRole('button', { name: 'Сохранить доступ' }).click()
  await expect(dialog(owner).getByText('Аня → Борис')).toHaveCount(0)
  await guest.reload()
  await expect(guest.getByRole('button', { name: 'Зал' })).toBeVisible()
  await expect(guest.getByLabel('Чей дневник')).toHaveCount(0)

  // The guest forgets the password. The owner's code works once and signs the old session out.
  await dialog(owner).getByRole('button', { name: 'Код для сброса · Борис' }).click()
  const code = (await dialog(owner).locator('code').textContent()).trim()
  const phone = await (await browser.newContext()).newPage()
  await phone.goto('/')
  await phone.getByRole('button', { name: 'Есть код для сброса пароля' }).click()
  await phone.locator('[name=code]').fill(code)
  await phone.locator('[name=username]').fill('boris')
  await phone.locator('[name=password]').fill('a-new-local-password')
  await phone.getByRole('button', { name: 'Сохранить пароль' }).click()
  await expect(phone.getByText('Пароль обновлён')).toBeVisible()
  await login(phone, 'boris', password)
  await expect(phone.getByRole('alert')).toContainText('Неверный логин или пароль')
  await login(phone, 'boris', 'a-new-local-password')
  await expect(phone.getByText('Присед')).toBeVisible()
  await guest.reload()
  await expect(guest.getByRole('heading', { name: 'С возвращением' })).toBeVisible()

  // A member changes their own password from the account menu.
  await phone.getByRole('button', { name: 'Профиль и доступ' }).click()
  await dialog(phone).getByRole('button', { name: 'Сменить пароль' }).click()
  await dialog(phone).getByLabel('Текущий пароль').fill('a-new-local-password')
  await dialog(phone).getByLabel('Новый пароль').fill(password)
  await dialog(phone).getByRole('button', { name: 'Сохранить пароль' }).click()
  await expect(phone.getByText('Пароль обновлён')).toBeVisible()
})
