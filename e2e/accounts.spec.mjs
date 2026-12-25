import { CONSENT } from '../src/consent.js'
import { expect, test } from '@playwright/test'
import { tab } from './menu.mjs'
import { claudeKey, ownerCode, password } from './settings.mjs'

const dialog = (page) => page.getByRole('dialog')
const add = (page) => dialog(page).getByRole('button', { name: 'Добавить', exact: true })
const close = (page) => dialog(page).getByRole('button', { name: 'Закрыть', exact: true }).click()

async function agree(page) {
  await page.getByLabel('Мне 18 лет или больше').check()
  await page.getByLabel(/^Даю согласие/).check()
}

async function register(page, { name, username, code }) {
  await page.goto('/')
  await page.getByRole('button', { name: 'По приглашению' }).click()
  await page.getByLabel('Код приглашения').fill(code)
  await page.locator('[name=name]').fill(name)
  await page.locator('[name=username]').fill(username)
  await page.locator('[name=password]').fill(password)
  await agree(page)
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

// Runs first: it needs the empty database to create the owner.
test('the owner opens the link with the code, pastes a Claude key, everybody can use it', async ({
  browser,
}) => {
  const page = await (await browser.newContext()).newPage()
  await page.goto('/#invite=' + ownerCode)
  await expect(page.getByLabel('Код приглашения')).toHaveValue(ownerCode)
  expect(new URL(page.url()).hash).toBe('')
  await page.locator('[name=name]').fill('Аня')
  await page.locator('[name=username]').fill('anya')
  await page.locator('[name=password]').fill(password)
  await agree(page)
  await page.getByRole('button', { name: 'Создать дневник' }).click()

  await page.getByRole('button', { name: 'Профиль и доступ' }).click()
  await dialog(page).getByRole('button', { name: 'Подключить Claude' }).click()
  const field = dialog(page).getByLabel('Ключ API')
  const save = dialog(page).getByRole('button', { name: 'Проверить и сохранить' })
  await field.fill('sk-ant-api03-a-key-that-anthropic-does-not-know')
  await save.click()
  await expect(dialog(page).getByRole('alert')).toContainText('Anthropic не принял ключ')
  await field.fill(claudeKey)
  await save.click()
  await expect(dialog(page).getByRole('status')).toContainText('Claude подключён')
  await expect(dialog(page).getByText('Подключён ключ …GOOD')).toBeVisible()
  await expect(dialog(page).getByLabel('Новый ключ API')).toHaveValue('')
  await close(page)

  // No reload needed, and a reload keeps it.
  for (const reload of [false, true]) {
    if (reload) await page.reload()
    await page.getByRole('button', { name: 'Профиль и доступ' }).click()
    await expect(dialog(page).getByRole('button', { name: 'Ключ Claude' })).toBeVisible()
    await close(page)
  }
  const answer = await page.evaluate(async () => {
    const body = JSON.stringify({ mode: 'coach', date: '2026-12-23', text: 'Привет' })
    const headers = { 'Content-Type': 'application/json' }
    return (await fetch('/api/ai', { method: 'POST', headers, body })).json()
  })
  expect(answer).toEqual({ mode: 'claude', answer: 'Ответ от проверочного сервера.' })

  // A photo of food comes from the camera or from the gallery. `capture` would open the camera only.
  await tab(page, 'Еда')
  for (const [name, capture] of [
    ['Снять еду', 'environment'],
    ['Галерея', null],
  ]) {
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button', { name }).click(),
    ])
    expect(await chooser.element().getAttribute('capture')).toBe(capture)
  }
  await tab(page, 'День')

  // Claude makes a plan inside the app, the owner moves a day and it stays after a reload.
  await page.getByRole('button', { name: /^План недели/ }).click()
  await page.getByRole('button', { name: 'Вставить план от ИИ' }).click()
  await expect(
    dialog(page).getByText(/^В Claude отправятся текст, твои цели, дата цели и сводка/),
  ).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Составить через Claude здесь' }).click()
  await expect(dialog(page).getByText('План от проверочного сервера.')).toBeVisible()
  const legs = dialog(page).getByRole('group', { name: 'Дни для тренировки 1' })
  await legs.getByRole('button', { name: 'Вторник' }).click()
  await legs.getByRole('button', { name: 'Среда' }).click()
  await dialog(page).getByRole('button', { name: 'Поставить в неделю · 2 дня' }).click()
  for (const reload of [false, true]) {
    if (reload) {
      await page.reload()
      await tab(page, 'План')
    }
    await expect(page.locator('.plan-day').nth(2)).toContainText('Ноги')
    await expect(page.locator('.plan-day').nth(5)).toContainText('Футбол')
    await expect(page.locator('.plan-day.busy')).toHaveCount(2)
    await expect(page.locator('.plan-day').nth(2)).toContainText('Растяжка 10 мин')
  }
})

test('the rules open without an account, a new person ticks twice, who was here before is asked once', async ({
  browser,
}) => {
  // In WebKit the answers of page.route below reach the page only without a service worker.
  const page = await (await browser.newContext({ serviceWorkers: 'block' })).newPage()
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/#rules')
  const rules = page.getByRole('dialog', { name: 'Правила и данные' })
  await expect(rules.getByRole('heading', { name: 'Что уходит в Claude' })).toBeVisible()
  await rules.getByRole('button', { name: 'Закрыть' }).click()
  await expect(rules).toHaveCount(0)
  expect(new URL(page.url()).hash).toBe('')

  // Reading the rules in the middle of the registration loses nothing that has been typed.
  await page.getByRole('button', { name: 'По приглашению' }).click()
  await page.getByLabel('Код приглашения').fill('a code that nobody has')
  await page.locator('[name=username]').fill('nobody')
  await page.locator('[name=password]').fill(password)
  await page.getByRole('link', { name: 'Правила и данные подробно' }).click()
  await expect(rules).toBeVisible()
  await rules.getByRole('button', { name: 'Закрыть' }).click()
  await expect(page.locator('[name=username]')).toHaveValue('nobody')
  const [adult, consent] = [page.getByLabel('Мне 18 лет или больше'), page.getByLabel(/^Даю согласие/)]
  await expect(adult).not.toBeChecked()
  await expect(consent).not.toBeChecked()
  const sent = []
  page.on('request', (request) => request.url().endsWith('/api/register') && sent.push(request))
  const create = page.getByRole('button', { name: 'Создать дневник' })
  await adult.check()
  await create.click()
  expect(sent).toHaveLength(0)
  await consent.check()
  await create.click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(sent[0].postDataJSON()).toMatchObject({ adult: true, agree: true })
  const width = () => page.evaluate(() => document.documentElement.scrollWidth)
  expect(await width()).toBe(320)

  // The owner from the first test, as if the diary were older than the rules.
  await page.route('**/api/me', async (route) => {
    const response = await route.fetch()
    const me = await response.json()
    await route.fulfill({ response, json: me.user ? { ...me, agreed: null } : me })
  })
  await page.getByRole('button', { name: 'Войти', exact: true }).first().click()
  // A reload before the answer would drop the sign-in.
  await Promise.all([page.waitForResponse('**/api/login'), login(page, 'anya', password)])
  await page.reload()
  await expect(dialog(page).getByText('Теперь у сайта есть правила.')).toBeVisible()
  await close(page)
  // The diary works without an answer, the question waits in the profile and does not come by itself again.
  await page.reload()
  await expect(page.locator('.tasks')).toBeVisible()
  await expect(dialog(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Профиль и доступ' }).click()
  await dialog(page).getByRole('button', { name: 'Ответить на правила' }).click()
  await agree(page)
  await dialog(page).getByRole('button', { name: 'Сохранить ответ' }).click()
  await expect(page.getByText('Ответ сохранён')).toBeVisible()
})

test('a phone sends steps with its own key until the key is revoked', async ({
  browser,
  playwright,
  baseURL,
}) => {
  const page = await (await browser.newContext()).newPage()
  await page.goto('/')
  await login(page, 'anya', password)
  await tab(page, 'Тело')
  const card = page.locator('.card', { has: page.getByRole('heading', { name: 'Шаги' }) })
  await card.getByRole('button', { name: 'Подключить телефон' }).click()
  await dialog(page).getByLabel('Название телефона').fill('Телефон Ани')
  await dialog(page).getByRole('button', { name: 'Создать ключ' }).click()
  const address = (await dialog(page).locator('.tip code').nth(0).textContent()).trim()
  const key = (await dialog(page).locator('.tip code').nth(1).textContent()).trim()
  expect(address).toBe(new URL('/api/steps/device', baseURL).href)

  // The phone has no cookies and no Origin, only the key.
  const phone = await playwright.request.newContext()
  const date = await page.evaluate(() => new Date().toLocaleDateString('sv'))
  const send = (count) =>
    phone.post(address, { headers: { Authorization: 'Bearer ' + key }, data: { date, count } })
  expect((await send(7300)).status()).toBe(200)
  await dialog(page).getByRole('button', { name: 'Скрыть ключ' }).click()
  await expect(dialog(page).getByText(key)).toHaveCount(0)
  await close(page)
  await page.reload()
  await tab(page, 'Прогресс')
  await tab(page, 'Тело')
  await expect(card).toContainText('7 300')

  await card.getByRole('button', { name: 'Подключить телефон' }).click()
  await expect(dialog(page).getByText('Телефон Ани')).toBeVisible()
  page.on('dialog', (question) => question.accept())
  await dialog(page).getByRole('button', { name: 'Отозвать' }).click()
  await expect(dialog(page).getByText('Телефон Ани')).toHaveCount(0)
  expect((await send(9000)).status()).toBe(401)
  await phone.dispose()
})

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

  // The owner from the first test invites a second person.
  await owner.goto('/')
  await login(owner, 'anya', password)
  await openAccess(owner)
  await dialog(owner).getByRole('button', { name: 'Создать приглашение' }).click()
  const invite = (await dialog(owner).locator('code').textContent()).trim()
  await close(owner)
  await register(guest, { name: 'Борис', username: 'boris', code: invite })

  // The owner keeps a product with its price and logs a portion of it.
  await tab(owner, 'Деньги')
  await owner.locator('.protein').getByRole('button', { name: 'Продукт' }).click()
  await dialog(owner).getByLabel('Взять из списка').selectOption({ label: 'Творог 5%' })
  await dialog(owner).getByLabel('Цена, ₸').fill('1000')
  await dialog(owner).getByLabel('Вес упаковки, г').fill('400')
  await dialog(owner).getByRole('button', { name: 'Сохранить продукт' }).click()
  await owner.getByRole('button', { name: /^Записать Творог/ }).click()
  await add(owner).click()
  await expect(owner.locator('.money')).toContainText('450')
  await owner.reload()
  await tab(owner, 'Деньги')
  await expect(owner.locator('.protein .record').first()).toContainText('100 г белка за 1')
  await tab(owner, 'Еда')
  await expect(owner.locator('.meals')).toContainText('450 ₸')

  // A new diary starts with five steps, the first asks for the body, the weekdays and the aim.
  await guest.getByRole('button', { name: /^Цель и норма/ }).click()
  await dialog(guest).getByRole('button', { name: 'Мужской' }).click()
  await dialog(guest).getByLabel('Возраст').fill('21')
  await dialog(guest).getByLabel('Рост, см').fill('180')
  await dialog(guest).getByRole('button', { name: 'Дальше' }).click()
  // Without the weight there is no norm: it says so, the second tap goes on.
  await expect(dialog(guest).getByRole('alert')).toContainText('Впиши вес')
  await dialog(guest).getByRole('button', { name: 'Дальше без нормы' }).click()
  for (const day of ['Вторник', 'Воскресенье'])
    await dialog(guest).getByRole('button', { name: day }).click()
  await dialog(guest).getByRole('button', { name: 'Дальше' }).click()
  await dialog(guest).getByRole('button', { name: 'Готово' }).click()
  await expect(guest.locator('.plan-day.busy')).toHaveCount(3)
  await expect(guest.locator('.plan-day').nth(6)).toContainText('Всё тело')
  await guest.reload()
  await tab(guest, 'План')
  await expect(guest.locator('.plan-day.busy')).toHaveCount(3)
  // The rest of this test follows a diary without a plan.
  for (let left = 3; left > 0; left--) {
    await guest.locator('.plan-day.busy').first().click()
    await dialog(guest).getByRole('button', { name: 'Сделать днём отдыха' }).click()
    await expect(guest.locator('.plan-day.busy')).toHaveCount(left - 1)
  }

  // The guest fills the day: a strength set, weight and a private task.
  await tab(guest, 'Зал')
  await guest.getByPlaceholder('Найти или ввести своё').fill('Присед')
  await guest.getByRole('button', { name: 'Добавить «Присед»' }).click()
  await dialog(guest).getByLabel('Вес, кг · подход 1').fill('60')
  await dialog(guest).getByLabel('Повторы · подход 1').fill('8')
  await dialog(guest).getByRole('button', { name: 'Выполнить подход 1' }).click()
  await dialog(guest).getByRole('button', { name: 'К подходам' }).click()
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
  await guest.locator('.session-line').click()
  await expect(dialog(guest).getByLabel('Повторы · подход 2')).toHaveValue('7')
  await close(guest)
  await expect(guest.locator('.session-line')).toHaveCount(1)
  await tab(guest, 'День')
  await expect(guest.locator('.session-line')).toHaveCount(1)
  await guest.locator('.measure.weight').click()
  await dialog(guest).locator('[name=kg]').fill('82,5')
  await add(guest).click()
  await expect(guest.locator('.measure.weight')).toContainText('82,5 кг')
  await guest.reload()
  await expect(guest.locator('.session-line')).toContainText('Присед')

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

  // The administrator can only ask. Nothing is visible before the guest says yes on the own phone, then only
  // the chosen categories.
  await expect(owner.getByLabel('Чей дневник')).toHaveCount(0)
  await owner.reload()
  await openAccess(owner)
  await dialog(owner).getByLabel('Чей дневник').selectOption({ label: 'Борис (@boris)' })
  await dialog(owner).getByLabel('Тренировки').check()
  await dialog(owner).getByLabel('Вес и замеры').check()
  await dialog(owner).getByRole('button', { name: 'Отправить запрос' }).click()
  await expect(dialog(owner).getByRole('status')).toContainText('Запрос отправлен')
  await expect(dialog(owner).locator('.waits')).toContainText('Борис → Аня · Вес и замеры, Тренировки')
  await owner.reload()
  await expect(owner.locator('.session-line, .hero').first()).toBeVisible()
  await expect(owner.getByLabel('Чей дневник')).toHaveCount(0)
  await guest.reload()
  const question = guest.getByRole('region', { name: 'Запрос на доступ · Аня' })
  await expect(question).toContainText('Администратор @anya просит открыть: Вес и замеры, Тренировки.')
  await question.getByRole('button', { name: 'Ответить' }).click()
  await dialog(guest).getByLabel('Вес и замеры').uncheck()
  await dialog(guest).getByRole('button', { name: 'Открыть доступ' }).click()
  await expect(dialog(guest).getByText('Аня (@anya) · Тренировки')).toBeVisible()
  await close(guest)
  await expect(guest.getByRole('region', { name: 'Запрос на доступ · Аня' })).toHaveCount(0)
  // The list of the administrator comes with the page, not with the window.
  await owner.reload()
  await openAccess(owner)
  await expect(dialog(owner).getByText('Борис → Аня · Тренировки')).toBeVisible()
  await dialog(owner).getByLabel('Чей дневник').selectOption({ label: 'Борис (@boris)' })
  await dialog(owner).getByRole('button', { name: 'Поменять местами' }).click()
  await dialog(owner).getByLabel('Питание').check()
  await dialog(owner).getByRole('button', { name: 'Сохранить доступ' }).click()
  await expect(dialog(owner).getByText('Аня → Борис · Питание')).toBeVisible()
  await close(owner)
  await owner.getByLabel('Чей дневник').selectOption({ label: 'Борис' })
  await expect(owner.getByText('Только просмотр · Тренировки')).toBeVisible()
  await expect(owner.locator('.session-line')).toContainText('Присед')
  await expect(owner.getByText('82,5 кг')).toHaveCount(0)
  await guest.reload()
  await guest.getByLabel('Чей дневник').selectOption({ label: 'Аня' })
  await expect(guest.getByText('Только просмотр · Питание')).toBeVisible()
  // The meal is there, what it cost is not.
  await tab(guest, 'Еда')
  await expect(guest.locator('.meals')).toContainText('Творог 5%')
  await expect(guest.locator('main')).not.toContainText('₸')
  await tab(guest, 'День')

  // Taking the access back closes the diary on the next read.
  await owner.getByLabel('Чей дневник').selectOption({ label: 'Мой дневник' })
  await openAccess(owner)
  await dialog(owner).getByLabel('Чей дневник').selectOption({ label: 'Аня (@anya)' })
  await dialog(owner).getByLabel('Питание').uncheck()
  await dialog(owner).getByRole('button', { name: 'Сохранить доступ' }).click()
  await expect(dialog(owner).getByText('Аня → Борис')).toHaveCount(0)
  await guest.reload()
  await expect(guest.getByRole('navigation').getByRole('button', { name: 'Тренировки' })).toBeVisible()
  await expect(guest.getByLabel('Чей дневник')).toHaveCount(0)
  // The other direction is still open, and the guest can see that.
  await openAccess(guest)
  await expect(dialog(guest).getByRole('heading', { name: 'Кто видит твой дневник' })).toBeVisible()
  await expect(dialog(guest).getByText('Аня (@anya) · Тренировки')).toBeVisible()
  // One tap of the guest closes it, the administrator is not needed for that.
  await dialog(guest).getByRole('button', { name: 'Закрыть доступ · Аня' }).click()
  await expect(dialog(guest).getByText('Сейчас никто.')).toBeVisible()
  await close(guest)
  await owner.reload()
  await expect(owner.locator('.session-line, .hero').first()).toBeVisible()
  await expect(owner.getByLabel('Чей дневник')).toHaveCount(0)
  await openAccess(owner)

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
  await expect(phone.locator('.session-line')).toContainText('Присед')
  // Whoever signs in after a reset is told about it, once on every phone.
  const told = phone.getByRole('region', { name: 'Смена пароля по коду' })
  await expect(told).toContainText('Если код вводил кто-то другой')
  await expect(told).toContainText('Сейчас дневник никому не открыт.')
  await told.getByRole('button', { name: 'Это моя смена пароля' }).click()
  await expect(told).toHaveCount(0)
  await phone.reload()
  await expect(phone.locator('.session-line')).toContainText('Присед')
  await expect(told).toHaveCount(0)
  await guest.reload()
  await expect(guest.getByRole('heading', { name: 'С возвращением' })).toBeVisible()

  // A member changes their own password from the account menu.
  await phone.getByRole('button', { name: 'Профиль и доступ' }).click()
  await dialog(phone).getByRole('button', { name: 'Сменить пароль' }).click()
  await dialog(phone).getByLabel('Текущий пароль').fill('a-new-local-password')
  await dialog(phone).getByLabel('Новый пароль').fill(password)
  await dialog(phone).getByRole('button', { name: 'Сохранить пароль' }).click()
  await expect(phone.getByText('Пароль обновлён')).toBeVisible()

  // A second page knows nothing of the product the first one keeps. It must not take it away.
  const tablet = await phone.context().newPage()
  await tablet.goto('/')
  await tab(tablet, 'Деньги')
  await tab(phone, 'Деньги')
  const product = async (page, label) => {
    await page.locator('.protein').getByRole('button', { name: 'Продукт' }).click()
    await dialog(page).getByLabel('Взять из списка').selectOption({ label })
    await dialog(page).getByLabel('Цена, ₸').fill('1000')
    await dialog(page).getByLabel('Вес упаковки, г').fill('400')
    await dialog(page).getByRole('button', { name: 'Сохранить продукт' }).click()
  }
  await product(phone, 'Творог 5%')
  await expect(dialog(phone)).toHaveCount(0)
  await product(tablet, 'Яйца')
  await expect(dialog(tablet).getByRole('alert')).toContainText('Список уже изменился')
  await dialog(tablet).getByRole('button', { name: 'Сохранить продукт' }).click()
  await expect(dialog(tablet)).toHaveCount(0)
  // Only a product with a price says this, the usual ones below it do not.
  await expect(tablet.locator('.protein .record', { hasText: '100 г белка за' })).toHaveCount(2)
})

test('repetitions from before the countdown are still shown as repetitions', async ({ browser }) => {
  const page = await (await browser.newContext({ serviceWorkers: 'block' })).newPage()
  // The server marks such records by their age, which a test cannot change here.
  await page.route(/\/api\/(day|me|history)/, async (route) => {
    const response = await route.fetch()
    const text = (await response.text()).replaceAll(
      '"name":"Скалолаз"',
      '"name":"Скалолаз","inReps":true',
    )
    await route.fulfill({ response, body: text })
  })
  await page.goto('/')
  await login(page, 'anya', password)
  await expect(page.getByRole('button', { name: 'Профиль и доступ' })).toBeVisible()
  await page.evaluate(async () => {
    const date = new Date().toLocaleDateString('sv')
    const done = { kg: 0, reps: 20, done: true }
    const setsData = [done, { ...done, reps: null, kg: null, done: false }]
    await fetch('/api/entries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'workouts', date, name: 'Скалолаз', setsData }),
    })
  })
  await page.reload()
  const line = page.locator('.session-line', { hasText: 'Скалолаз' })
  await expect(line).toContainText('20 повт.')
  await expect(line).not.toContainText('сек')
  await line.click()
  await expect(dialog(page).getByLabel('Повторы · подход 1')).toHaveValue('20')
  await expect(dialog(page).getByText('Эта запись сделана в повторах')).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: 'Засечь' })).toHaveCount(0)
})

// Use the same local owner as the account tests. Each phone gets an empty diary. The owner signs in once for all
// of them: the server allows 35 sign-ins and registrations from one network in a quarter of an hour.
let signedIn
async function newPhone(page, browser, username) {
  const owner = await browser.newContext({ storageState: signedIn })
  const admin = await owner.newPage()
  await admin.goto('/')
  if (!signedIn) await login(admin, 'anya', password)
  await openAccess(admin)
  await dialog(admin).getByRole('button', { name: 'Создать приглашение' }).click()
  const code = (await dialog(admin).locator('code').textContent()).trim()
  signedIn ??= await owner.storageState()
  await owner.close()
  await register(page, { username, name: username, code })
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await expect(page.locator('.tasks')).toBeVisible()
}
const waiting = (page) => page.locator('.outbox summary')
const stored = (page) =>
  page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('gymd-outbox-')))
async function tick(page, n) {
  await dialog(page)
    .getByLabel('Вес, кг · подход ' + n)
    .fill('55')
  await dialog(page)
    .getByLabel('Повторы · подход ' + n)
    .fill(String(10 - n))
  await dialog(page)
    .getByRole('button', { name: 'Выполнить подход ' + n })
    .click()
}
async function newTask(page, text) {
  await page.getByRole('button', { name: 'Новый пункт' }).click()
  await dialog(page).getByLabel('Что сделать').fill(text)
  await add(page).click()
}

test('a training survives an offline reload and two tabs reconnect without duplicating sets', async ({
  page,
  context,
  browser,
}) => {
  test.setTimeout(60000)
  await page.setViewportSize({ width: 320, height: 640 })
  await newPhone(page, browser, 'training_offline')
  await tab(page, 'Зал')
  const start = async (name) => {
    await page.getByPlaceholder('Найти или ввести своё').fill(name)
    await page.getByRole('button', { name: 'Добавить «' + name + '»' }).click()
  }
  await start('Жим в подвале')
  await tick(page, 1)
  await dialog(page).getByRole('button', { name: 'К подходам' }).click()
  await expect(dialog(page).getByText('Сохранено')).toBeVisible()
  await context.setOffline(true)
  await tick(page, 2)
  await expect(dialog(page).getByText('Ждёт отправки')).toBeVisible()
  await close(page)
  await start('Тяга в подвале')
  await tick(page, 1)
  await expect(dialog(page).getByText('Ждёт отправки')).toBeVisible()
  await close(page)
  await expect(waiting(page)).toContainText('Ждут отправки · 2')
  await page.reload()
  await expect(page.locator('.session-line .pending')).toHaveCount(2)
  await waiting(page).click()
  await expect(page.locator('.outbox')).toContainText('Отправятся сами')
  await expect(page.locator('.outbox')).not.toContainText('— × —')
  await waiting(page).click()
  await expect(page.locator('.session-line').filter({ hasText: 'Жим в подвале' })).toContainText(
    '55 × 8',
  )
  await page.locator('.session-line').filter({ hasText: 'Жим в подвале' }).click()
  await tick(page, 3)
  await expect(dialog(page).getByLabel('Снять отметку · подход 3')).toBeVisible()
  // The mark stands before the set is written. Until then the screen has a second button that closes it.
  await expect(dialog(page).getByRole('button', { name: 'Сохранить и закрыть' })).toHaveCount(0)
  await close(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  expect(await waiting(page).evaluate((el) => el.offsetHeight)).toBe(44)
  const other = await context.newPage()
  await other.goto('/')
  await expect(waiting(other)).toContainText('Ждут отправки · 2')
  await context.setOffline(false)
  await expect(waiting(page)).toHaveCount(0)
  await expect(waiting(other)).toHaveCount(0)
  expect(await stored(page)).toEqual([])
  await page.reload()
  await expect(page.locator('.session-line')).toHaveCount(2)
  await expect(page.locator('.session-line .finished')).toHaveCount(4)
  await expect(page.locator('.session-line').filter({ hasText: 'Жим в подвале' })).toContainText(
    '55 × 7',
  )
  expect(await page.evaluate(async () => (await caches.keys()).length)).toBe(1)
  const paths = await page.evaluate(async () =>
    (await (await caches.open((await caches.keys())[0])).keys()).map((r) => new URL(r.url).pathname),
  )
  expect(paths.filter((path) => path.startsWith('/api/'))).toEqual([])
})

test('answers about a training wait without a network, reach the server together and stay', async ({
  page,
  context,
  browser,
}) => {
  test.setTimeout(60000)
  await newPhone(page, browser, 'answers_offline')
  await tab(page, 'Зал')
  await page.getByPlaceholder('Найти или ввести своё').fill('Жим в подвале')
  await page.getByRole('button', { name: 'Добавить «Жим в подвале»' }).click()
  await tick(page, 1)
  await dialog(page).getByRole('button', { name: 'К подходам' }).click()
  await expect(dialog(page).getByText('Сохранено')).toBeVisible()
  await close(page)
  await tab(page, 'День')
  const answer = (name) => dialog(page).getByRole('button', { name, exact: true })
  const finish = () => page.getByRole('button', { name: 'Итог', exact: true }).click()
  await finish()
  await context.setOffline(true)
  await answer('Тяжело').click()
  await expect(answer('Тяжело')).toHaveAttribute('aria-pressed', 'true')
  await answer('Что-то болит').click()
  await answer('Плечо').click()
  await expect(answer('Плечо')).toHaveAttribute('aria-pressed', 'true')
  await close(page)
  // Both answers are one row of the day.
  await expect(waiting(page)).toContainText('Ждут отправки · 1')
  await waiting(page).click()
  await expect(page.locator('.outbox')).toContainText('Самочувствие')
  await waiting(page).click()
  await context.setOffline(false)
  await expect(waiting(page)).toHaveCount(0)
  expect(await stored(page)).toEqual([])
  await page.reload()
  await finish()
  await expect(answer('Тяжело')).toHaveAttribute('aria-pressed', 'true')
  await expect(answer('Плечо')).toHaveAttribute('aria-pressed', 'true')
  await answer('Тяжело').click()
  await expect(answer('Тяжело')).toHaveAttribute('aria-pressed', 'false')
  const { feelings } = await page.evaluate(async () => (await fetch('/api/export')).json())
  expect(feelings).toEqual([{ date: expect.any(String), pain: 'shoulder' }])
})

test('how hard a set was waits offline with the set and is there after a reload', async ({
  page,
  context,
  browser,
}) => {
  test.setTimeout(60000)
  await newPhone(page, browser, 'marks_offline')
  await tab(page, 'Зал')
  await page.getByPlaceholder('Найти или ввести своё').fill('Жим в подвале')
  await page.getByRole('button', { name: 'Добавить «Жим в подвале»' }).click()
  const mark = (n, name) =>
    page
      .getByRole('region', { name: `Как прошёл подход ${n}?`, exact: true })
      .getByRole('button', { name, exact: true })
  const line = page.locator('.session-line').filter({ hasText: 'Жим в подвале' })
  await tick(page, 1)
  await mark(1, 'Легко').click()
  await dialog(page).getByRole('button', { name: 'К подходам' }).click()
  await expect(dialog(page).getByText('Сохранено')).toBeVisible()
  await context.setOffline(true)
  await tick(page, 2)
  await mark(2, 'Не вышло').click()
  await mark(2, 'Меньше').click()
  await expect(dialog(page).getByText('Ждёт отправки')).toBeVisible()
  await close(page)
  await page.reload()
  await waiting(page).click()
  await expect(page.locator('.outbox')).toContainText(/\d из \d/)
  await waiting(page).click()
  await expect(line.getByRole('img', { name: 'Легко' })).toHaveCount(1)
  await expect(line.getByRole('img', { name: 'Не вышло' })).toHaveCount(1)
  // The mark of the first set is changed without a network, after the reload.
  await line.click()
  await dialog(page).getByRole('button', { name: 'Как прошёл подход 1? Легко' }).click()
  await mark(1, 'Тяжело').click()
  await expect(mark(1, 'Тяжело')).toHaveAttribute('aria-pressed', 'true')
  await close(page)
  await expect(waiting(page)).toContainText('Ждут отправки · 1')
  await context.setOffline(false)
  await expect(waiting(page)).toHaveCount(0)
  await page.reload()
  await expect(line.getByRole('img', { name: 'Тяжело' })).toHaveCount(1)
  const { entries } = await page.evaluate(async () => (await fetch('/api/export')).json())
  const [first, second] = entries[0].setsData
  expect(first).toMatchObject({ kg: 55, done: true, feel: 'hard' })
  expect(second).toMatchObject({ kg: 55, done: true, feel: 'failed' })
  expect(second.reps).toBeLessThan(second.aim)
})

test('seconds stay seconds in the offline queue and on the server', async ({
  page,
  context,
  browser,
}) => {
  await newPhone(page, browser, 'seconds_offline')
  await tab(page, 'Зал')
  await page.getByPlaceholder('Найти или ввести своё').fill('Скалолаз')
  await context.setOffline(true)
  await page
    .getByRole('button', { name: /^Скалолаз/ })
    .last()
    .click()
  await dialog(page).getByRole('button', { name: 'Выполнить подход 1' }).click()
  await dialog(page).getByRole('button', { name: 'К подходам' }).click()
  await expect(dialog(page).getByText('Ждёт отправки')).toBeVisible()
  await close(page)
  await waiting(page).click()
  await expect(page.locator('.outbox')).toContainText('30 сек')
  await expect(page.locator('.outbox')).not.toContainText('0 × 30')
  await context.setOffline(false)
  await expect(waiting(page)).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.session-line .finished')).toHaveText(['30 сек'])
  const { entries } = await page.evaluate(async () => (await fetch('/api/export')).json())
  expect(entries.map((e) => [e.name, e.sec, e.setsData[0].reps])).toEqual([['Скалолаз', true, 30]])
})

test('a conflicting task stays on the phone until the person compares and resolves it', async ({
  page,
  context,
  browser,
}) => {
  await newPhone(page, browser, 'conflict_offline')
  await newTask(page, 'Зарядка')
  const task = page.getByRole('checkbox', { name: 'Зарядка' })
  await expect(task).toBeVisible()
  const computer = await browser.newContext()
  const second = await computer.newPage()
  await second.goto('/')
  await login(second, 'conflict_offline', password)
  await second.getByRole('button', { name: 'Изменить Зарядка' }).click()
  await context.setOffline(true)
  await task.click()
  await expect(task).toBeChecked()
  await expect(waiting(page)).toContainText('Ждут отправки · 1')
  await dialog(second).getByLabel('Что сделать').fill('Разминка')
  await dialog(second).getByRole('button', { name: 'Сохранить' }).click()
  await expect(second.getByRole('checkbox', { name: 'Разминка' })).toBeVisible()
  await computer.close()
  await context.setOffline(false)
  await expect(waiting(page)).toContainText('Проверь')
  await page.reload()
  await expect(task).toBeChecked()
  await waiting(page).click()
  await expect(page.locator('.outbox [role=alert]')).toContainText('Запись изменилась')
  await page.getByRole('button', { name: 'Сравнить с сервером' }).click()
  await expect(page.locator('.outbox')).toContainText('Разминка')
  page.once('dialog', (question) => question.accept())
  await page.getByRole('button', { name: 'Заменить версию на сервере' }).click()
  await expect(waiting(page)).toHaveCount(0)
  await page.reload()
  await expect(task).toBeChecked()
})

test('an expired session keeps the queue private, same account resumes, explicit logout clears it', async ({
  page,
  context,
  browser,
}) => {
  test.setTimeout(60000)
  await newPhone(page, browser, 'private_offline')
  await context.setOffline(true)
  await newTask(page, 'Моё занятие')
  await expect(waiting(page)).toBeVisible()
  await context.clearCookies()
  await context.setOffline(false)
  await expect(page.getByRole('heading', { name: 'С возвращением' })).toBeVisible()
  await login(page, 'anya', password)
  await expect(page.locator('.tasks')).toBeVisible()
  await expect(page.getByText('Моё занятие')).toHaveCount(0)
  await expect(waiting(page)).toHaveCount(0)
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.tasks')).toBeVisible()
  await expect(page.getByText('Моё занятие')).toHaveCount(0)
  await context.setOffline(false)
  const logout = async () => {
    await page.getByRole('button', { name: 'Профиль и доступ' }).click()
    await dialog(page).getByRole('button', { name: 'Выйти' }).click()
  }
  await logout()
  await login(page, 'private_offline', password)
  await expect(page.getByRole('checkbox', { name: 'Моё занятие' })).toBeVisible()
  await expect(waiting(page)).toHaveCount(0)
  expect(await stored(page)).toEqual([])
  await context.setOffline(true)
  await newTask(page, 'Не отправлять')
  await expect(waiting(page)).toBeVisible()
  page.once('dialog', async (d) => {
    expect(d.message()).toContain('Ждут отправки')
    await d.accept()
  })
  await logout()
  await expect(page.getByRole('heading', { name: 'С возвращением' })).toBeVisible()
  expect(await stored(page)).toEqual([])
  await context.setOffline(false)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'С возвращением' })).toBeVisible()
})

test('offline diary forms keep input on failure and only send the last saved version', async ({
  browser,
  page,
  context,
}) => {
  test.setTimeout(60000)
  await newPhone(page, browser, 'forms_offline')
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Профиль и доступ' }).click()
  await dialog(page).getByRole('button', { name: 'Мои цели' }).click()
  const goal = dialog(page).locator('[name=goal]')
  await goal.fill('Три тренировки')
  await dialog(page).getByRole('button', { name: 'Сохранить цели' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('интернет')
  await expect(goal).toHaveValue('Три тренировки')
  await close(page)

  await page.evaluate(() => {
    const save = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('gymd-outbox-')) {
        Storage.prototype.setItem = save
        throw new DOMException('full', 'QuotaExceededError')
      }
      return save.call(this, key, value)
    }
  })
  await newTask(page, 'Убрать позже')
  await expect(dialog(page).getByRole('alert')).toContainText('свободное место')
  await expect(dialog(page).getByLabel('Что сделать')).toHaveValue('Убрать позже')
  await expect(waiting(page)).toHaveCount(0)
  await add(page).click()
  await page.getByRole('button', { name: 'Изменить Убрать позже' }).click()
  await dialog(page).getByRole('button', { name: 'Удалить запись' }).click()
  await dialog(page).getByRole('button', { name: 'Подтвердить удаление' }).click()
  await expect(page.getByRole('checkbox', { name: 'Убрать позже' })).toHaveCount(0)
  await expect(waiting(page)).toHaveCount(0)
  for (const [type, label, value] of [
    ['weight', 'Вес, кг', '70'],
    ['sleep', 'Часы', '8'],
  ]) {
    await page.locator('.measure.' + type).click()
    await dialog(page).getByLabel(label).fill(value)
    await add(page).click()
    await expect(page.locator('.measure.' + type + ' .pending')).toBeVisible()
  }
  await page.getByRole('button', { name: 'Добавить стакан воды' }).click()
  await expect(page.locator('.water-line .pending')).toBeVisible()
  await tab(page, 'Еда')
  await page.getByRole('button', { name: 'Вручную' }).click()
  for (const [label, value] of [
    ['Блюдо', 'Омлет'],
    ['Белки, г', '12'],
    ['Жиры, г', '10'],
    ['Углеводы, г', '2'],
  ])
    await dialog(page).getByLabel(label).fill(value)
  await add(page).click()
  await page.getByRole('button', { name: 'Изменить Омлет' }).click()
  await dialog(page).getByLabel('Блюдо').fill('Омлет с сыром')
  await dialog(page).getByRole('button', { name: 'Сохранить', exact: true }).click()
  await page
    .getByRole('group', { name: 'Полнота дневника' })
    .getByRole('button', { name: 'Всё' })
    .click()
  await expect(page.locator('.food-mark [role=alert]')).toContainText('интернет')
  await expect(waiting(page)).toContainText('Ждут отправки · 4')
  await context.setOffline(false)
  await expect(waiting(page)).toHaveCount(0)
  const { entries, water, goals } = await page.evaluate(async () => (await fetch('/api/export')).json())
  expect(entries).toHaveLength(3)
  expect(entries.find((e) => e.type === 'meals').name).toBe('Омлет с сыром')
  expect(entries.find((e) => e.type === 'weight').kg).toBe(70)
  expect(entries.find((e) => e.type === 'sleep').hours).toBe(8)
  expect(water[0].ml).toBe(250)
  expect(goals.goal).toBeFalsy()
  expect(Object.keys(goals.foodDays ?? {})).toHaveLength(0)
})

test('a person deletes the own diary, and nothing of it answers any more', async ({ page, browser }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await newPhone(page, browser, 'leaving')
  await newTask(page, 'Полить цветы')
  await expect(page.locator('.tasks')).toContainText('Полить цветы')
  await expect(waiting(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Профиль и доступ' }).click()
  await dialog(page).getByRole('button', { name: 'Удалить дневник' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Скачать мои данные' })).toBeVisible()
  const remove = async (secret) => {
    await dialog(page).locator('[type=password]').fill(secret)
    await dialog(page).getByRole('button', { name: 'Удалить дневник' }).click()
    await dialog(page).getByRole('button', { name: 'Да, удалить навсегда' }).click()
  }
  await remove('not the right password')
  await expect(dialog(page).getByRole('alert')).toBeVisible()
  // A double tap does not delete: the way back stands where the first button was.
  await dialog(page).locator('[type=password]').fill(password)
  await dialog(page).getByRole('button', { name: 'Удалить дневник' }).dblclick()
  await expect(dialog(page).getByRole('button', { name: 'Удалить дневник' })).toBeVisible()
  await remove(password)
  await expect(page.getByText('Дневник удалён. В копиях базы он останется')).toBeVisible()
  // Only how the phone is set stays, nothing of the person.
  const kept = await page.evaluate(() => Object.keys(localStorage))
  expect(kept.filter((key) => !/^gymd-(lang|bar|rest|rest-big|pages)$/.test(key))).toEqual([])
  await login(page, 'leaving', password)
  await expect(page.getByRole('alert')).toBeVisible()
  // The administrator does not see the person any more either.
  const admin = await (await browser.newContext({ storageState: signedIn })).newPage()
  await admin.goto('/')
  await openAccess(admin)
  await expect(dialog(admin)).toContainText('Создать приглашение')
  await expect(dialog(admin)).not.toContainText('leaving')
  await admin.context().close()
})

// The rules and the privacy have their own tests with Node. This one runs every query of the pet in
// the database of Cloudflare, which those cannot.
test('two people keep a pet in the real database, one leaves and each has a copy', async ({
  playwright,
  baseURL,
}) => {
  const person = async () => {
    const context = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: new URL(baseURL).origin },
      ignoreHTTPSErrors: true,
    })
    return async (method, route, data, status = 200) => {
      const response = await context.fetch('/api/' + route, { method, data })
      expect(response.status(), route + ' ' + (await response.text())).toBe(status)
      return response.json()
    }
  }
  const [admin, one, two] = [await person(), await person(), await person()]
  await admin('POST', 'login', { username: 'anya', password })
  const join = async (call, username) => {
    const { invite } = await admin('POST', 'invites', {})
    const yes = { adult: true, agree: true, consent: CONSENT, lang: 'ru' }
    const body = { username, name: username, password, invite, ...yes }
    return (await call('POST', 'register', body)).user.id
  }
  const [first, second] = [await join(one, 'pet_one'), await join(two, 'pet_two')]
  // The administrator asks, the owner of the diary says yes.
  for (const call of [admin, one])
    await call('POST', 'shares', { owner: first, viewer: second, types: ['meals'] })

  const { timeZone: zone } = new Intl.DateTimeFormat().resolvedOptions()
  const now = { date: new Date().toLocaleDateString('sv'), zone }
  const look = 'pet?' + new URLSearchParams(now)
  expect(await one('GET', look)).toEqual({ pet: null, invites: [], gone: null })
  const { pet } = await one('POST', 'pet', { name: 'Мося', kind: 'cat', invite: second, ...now })
  expect(pet.waiting).toEqual({ name: 'pet_two' })
  expect((await two('GET', look)).invites).toHaveLength(1)
  await two('POST', 'pet/answer', { id: pet.id, yes: true, ...now })

  const soup = { type: 'meals', date: now.date, name: 'Суп', kcal: 400, protein: 20, fat: 10, carbs: 50 }
  const { entry } = await one('POST', 'entries', soup)
  await one('PUT', 'steps', { date: now.date, count: 1234 })
  await two('PUT', 'steps', { date: now.date, count: 9000 })
  await two('POST', 'pet/care', { kind: 'feed', meal: entry.id, ...now })
  await two('POST', 'pet/care', { kind: 'stroke', ...now })
  const shared = (await two('GET', look)).pet
  expect(shared.days).toBe(1)
  expect(shared.parents.map(({ name, me, written }) => [name, me, written])).toEqual([
    ['pet_one', false, true],
    ['pet_two', true, true],
  ])
  expect(shared.today.bowls.map(({ name, fed, mine }) => [name, fed, mine])).toEqual([
    ['Суп', true, false],
  ])
  // Without the random ids, they may hold these digits by chance.
  const said = JSON.stringify(shared).replace(/[0-9a-f-]{36}/g, 'id')
  expect(said).not.toMatch(/kcal|protein|carbs|1234|"steps"|"kg"/)

  await one('PUT', 'pet', { kind: 'capy', rest: 3, foodless: true, ...now })
  const resting = (await one('GET', look)).pet
  expect([resting.kind, !!resting.rest, resting.foodless]).toEqual(['capy', true, true])
  expect((await two('GET', look)).pet.foodless).toBe(false)

  await two('DELETE', 'pet', { id: pet.id, ...now })
  const [left, copy] = [(await one('GET', look)).pet, (await two('GET', look)).pet]
  expect([left.id === pet.id, copy.id === pet.id]).toEqual([true, false])
  expect([left.parents.length, copy.parents.length, left.days, copy.days]).toEqual([1, 1, 1, 1])
  expect((await one('DELETE', 'pet', { id: pet.id, ...now })).gone.name).toBe('Мося')
  expect((await one('POST', 'pet', { back: pet.id, ...now })).pet.days).toBe(1)
  expect((await one('GET', 'export')).pet.name).toBe('Мося')
})
