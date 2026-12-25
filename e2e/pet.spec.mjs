// The pet of the two: the way to it, feeding, stroking, an empty day, a phone without movement, Kazakh.
import { expect, test } from '@playwright/test'
import kk from '../src/kk.js'
import { LINES } from '../src/petWords.js'
import { invite, newborn, pet, petServer } from '../tests/made-up/pets.mjs'
import { signIn } from './diary.mjs'

test.use({ serviceWorkers: 'block' })

const card = (page) => page.locator('.pet-card')
const says = (page) => page.locator('.pet-home .pet-says')
const sheet = (page) => page.getByRole('dialog')
const button = (page, name) => sheet(page).getByRole('button', { name })
// A pet that this phone has seen before, so nothing about it is news.
async function visit(page, data, { seen = data.pet, lang = 'ru', hour = 10 } = {}) {
  const server = petServer(data)
  await page.addInitScript(
    ([seen, lang]) => {
      localStorage.setItem('gymd-lang', JSON.stringify(lang))
      globalThis.untranslated = new Set()
      const key = seen && 'gymd-pet-seen-' + seen.id
      if (seen && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(seen))
    },
    [seen && { id: seen.id, stage: seen.stage, days: seen.days }, lang],
  )
  await signIn(page, { pet: server.answer })
  if (hour !== 10) {
    await page.clock.setFixedTime(new Date(`2026-12-23T${hour}:00:00`))
    await page.reload()
  }
  return server
}
const fits = async (page) => {
  const wide = await page.evaluate(() =>
    Math.max(
      document.documentElement.scrollWidth - innerWidth,
      ...[...document.querySelectorAll('dialog[open]')].map((e) => e.scrollWidth - e.clientWidth),
    ),
  )
  expect(wide).toBeLessThanOrEqual(0)
}
// It says plainly what the other one can tell from the pet, and it says so above the button that means yes.
async function plain(page, yes) {
  const lines = [
    /слишком мало еды или пропущена тренировка/,
    /сами записи не видны/,
    /«Питомец без еды».*уйти можно/,
  ]
  const button = await yes.boundingBox()
  for (const line of lines) {
    const box = await sheet(page).getByText(line).boundingBox()
    expect(box.y + box.height).toBeLessThanOrEqual(button.y)
  }
}
const posts = (server, path) => server.asked.filter((it) => it[1] === path).map((it) => it[2])

test('two cards, a name and one of the people make a pet', async ({ page }) => {
  const server = petServer()
  await signIn(page, { pet: server.answer, shared: ['workouts'] })
  await page.getByRole('button', { name: 'Завести питомца' }).click()
  await expect(sheet(page)).toHaveAccessibleName('Кто будет жить здесь?')
  await button(page, /Капибара/).click()
  await expect(button(page, 'Дальше')).toBeDisabled()
  await button(page, 'Булка').click()
  await expect(sheet(page).getByLabel('Имя питомца')).toHaveValue('Булка')
  await button(page, 'Дальше').click()
  // What the other one will see stands there before anybody is asked.
  await plain(page, button(page, /Женя/))
  await button(page, 'Назад').click()
  await expect(sheet(page).getByLabel('Имя питомца')).toHaveValue('Булка')
  await button(page, 'Дальше').click()
  await button(page, /Женя/).click()
  await expect(sheet(page)).toHaveAccessibleName('Булка')
  expect(posts(server, 'pet')[0]).toMatchObject({ kind: 'capy', name: 'Булка', invite: 'friend' })
  await expect(button(page, 'Записать еду').first()).toBeVisible()
  await button(page, /Приглашение ждёт ответа/).click()
  await button(page, 'Отозвать').click()
  await expect(button(page, /Приглашение ждёт ответа/)).toHaveCount(0)
  await button(page, 'Закрыть').click()
  await expect(card(page)).toContainText('Булка')
})

test('who has nobody in the diary gets a pet alone and reads nothing about another person', async ({
  page,
}) => {
  const server = petServer()
  await signIn(page, { pet: server.answer })
  await page.getByRole('button', { name: 'Завести питомца' }).click()
  await button(page, /Котёнок/).click()
  await sheet(page).getByLabel('Имя питомца').fill('Тучка')
  await button(page, 'Дальше').click()
  await expect(button(page, 'Пока без пары')).toBeVisible()
  await expect(sheet(page).getByText('Что увидит другой человек')).toHaveCount(0)
  await button(page, 'Пока без пары').click()
  await expect(sheet(page)).toHaveAccessibleName('Тучка')
  expect(posts(server, 'pet')[0].invite).toBeUndefined()
  for (const name of [/Что видно другому/, /Растить вдвоём/, /Дальше по отдельности/])
    await expect(button(page, name)).toHaveCount(0)
  await expect(button(page, 'Отпустить питомца')).toBeVisible()
})

// The drawings of dishes from the kitchen at home are in a file of their own, src/later/dishes.js.
test('a dish from home lies in its bowl as well', async ({ page }) => {
  const dishes = ['Манты', 'Бешбармак', 'Гречка'].map((name, i) => ({
    id: 'd' + i,
    name,
    mine: true,
    fed: false,
  }))
  const own = pet()
  const server = petServer({ pet: { ...own, today: { ...own.today, bowls: dishes } } })
  await signIn(page, { pet: server.answer })
  await page.locator('.pet-card').click()
  for (const { name } of dishes)
    await expect(button(page, `Покормить: ${name}`).locator('svg svg path').first()).toBeVisible()
})

test('the quiet row can be put away for good, the profile still leads to it', async ({ page }) => {
  await signIn(page, { pet: petServer().answer })
  await page.getByRole('button', { name: 'Больше не предлагать питомца' }).click()
  await expect(page.locator('.pet-none')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('.pet-none')).toHaveCount(0)
  await page.getByRole('button', { name: 'Профиль и доступ' }).click()
  await button(page, 'Питомец').click()
  await expect(button(page, /Котёнок/)).toBeVisible()
})

for (const yes of [true, false])
  test(`an invitation says what will be seen, the answer is ${yes ? 'yes' : 'no'}`, async ({ page }) => {
    const server = await visit(page, { invites: [invite] })
    await expect(card(page)).toContainText('Женя')
    await card(page).click()
    await expect(sheet(page)).toHaveAccessibleName('Приглашение')
    await expect(sheet(page).getByText('Есть ли у тебя сегодня хоть одна запись')).toBeVisible()
    await plain(page, button(page, 'Растить вместе'))
    await button(page, yes ? 'Растить вместе' : 'Не сейчас').click()
    await expect(sheet(page)).toHaveAccessibleName(yes ? 'Булка' : 'Кто будет жить здесь?')
    expect(posts(server, 'pet/answer')).toMatchObject([{ id: 'invite-1', yes }])
  })

test('a meal of today is pulled to the pet, the next one is tapped', async ({ page }) => {
  const server = await visit(page, { pet: pet() })
  await card(page).click()
  await expect(button(page, 'Съедено: Яйцо')).toBeVisible()
  const from = await button(page, 'Покормить: Овсяная каша').boundingBox()
  const to = await button(page, 'Погладить питомца').boundingBox()
  const middle = (box) => [box.x + box.width / 2, box.y + box.height / 2]
  const [x, y] = middle(from)
  // Dropped beside it nothing happens.
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 20, y - 4, { steps: 4 })
  await page.mouse.up()
  expect(posts(server, 'pet/care')).toEqual([])
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(...middle(to), { steps: 8 })
  await page.mouse.up()
  await expect(sheet(page).locator('.pet-do-eat')).toHaveCount(1)
  await expect(says(page)).toHaveText(/^Ням/)
  await expect(button(page, 'Съедено: Овсяная каша')).toBeVisible()
  await button(page, 'Покормить: Гречка с курицей').click()
  await expect(button(page, 'Съедено: Гречка с курицей')).toBeVisible()
  expect(posts(server, 'pet/care').map((body) => body.meal)).toEqual(['meal-1', 'meal-3'])
})

test('it looks at the finger, hops at a tap and purrs when it is stroked', async ({ page }) => {
  const server = await visit(page, { pet: pet() })
  await card(page).click()
  const touch = button(page, 'Погладить питомца')
  await expect(sheet(page).locator('.pet-do-hop')).toHaveCount(0)
  await touch.click()
  await expect(sheet(page).locator('.pet-do-hop')).toHaveCount(1)
  const box = await touch.boundingBox()
  await page.mouse.move(box.x + 40, box.y + 80)
  await page.mouse.down()
  for (const x of [120, 60, 130]) await page.mouse.move(box.x + x, box.y + 90, { steps: 5 })
  await expect(sheet(page).locator('.pet-do-purr')).toHaveCount(1)
  await expect(says(page)).toHaveText(/^Мур/)
  await page.mouse.up()
  // The keyboard has the same way.
  await touch.focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => posts(server, 'pet/care').length).toBe(2)
})

test('an empty day has an empty bowl that leads to the food', async ({ page }) => {
  await visit(page, { pet: newborn() })
  await expect(card(page)).toContainText(/тарелке|записи/)
  await card(page).click()
  await expect(says(page)).not.toBeEmpty()
  await sheet(page).locator('.pet-bowls').getByRole('button', { name: 'Записать еду' }).click()
  await expect(page.locator('.pet-home')).toHaveCount(0)
  await expect(sheet(page)).toBeVisible()
})

test('it has grown: small first, then bigger, and only once', async ({ page }) => {
  await visit(page, { pet: pet({ days: 21 }) }, { seen: { id: 'pet-1', stage: 1, days: 20 } })
  await expect(card(page)).toContainText('Есть новость')
  await card(page).click()
  await expect(sheet(page).getByRole('heading', { name: 'Питомец подрос' })).toBeVisible()
  await expect(sheet(page).getByText('Новая вещь: Накидка')).toBeVisible()
  await button(page, 'Посмотреть').click()
  await expect(says(page)).toBeVisible()
  await button(page, 'Закрыть').click()
  await expect(card(page)).not.toContainText('Есть новость')
})

test('a rest, another name, clothes and the way out', async ({ page }) => {
  const server = await visit(page, { pet: pet() })
  await card(page).click()
  await button(page, 'Шарф').click()
  await expect(button(page, 'Шарф')).toHaveAttribute('aria-pressed', 'true')
  await button(page, /^Отдых/).click()
  await button(page, '3 дня').click()
  await expect(says(page)).toHaveText(/^Отдыхаем/)
  await button(page, 'Закончить отдых').click()
  await button(page, /^Имя питомца/).click()
  await sheet(page).getByLabel('Имя питомца').fill('Уголёк')
  await button(page, 'Сохранить').click()
  await expect(sheet(page)).toHaveAccessibleName('Уголёк')
  expect(server.asked.filter(([method]) => method === 'PUT').map((it) => it[2])).toMatchObject([
    { wears: 'scarf' },
    { rest: 3 },
    { rest: 0 },
    { name: 'Уголёк' },
  ])
  await button(page, 'Дальше по отдельности').click()
  await expect(sheet(page).getByText('У каждого останется свой питомец')).toBeVisible()
  await button(page, 'Разделить').click()
  await expect(button(page, /Вернуть: Уголёк/)).toBeVisible()
})

test('nothing moves for a person who asked for that, every pose is still there', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await visit(page, { pet: pet({ mood: 'hungry' }) })
  await card(page).click()
  await button(page, 'Покормить: Овсяная каша').click()
  await expect(sheet(page).locator('.pet-do-eat')).toHaveCount(1)
  await expect(says(page)).toHaveText(/^Ням/)
  const moving = await page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((a) => a.playState === 'running' && a.effect.target?.closest('.pet, .pet-world')).length,
  )
  expect(moving).toBe(0)
})

test('on a day of training the start of it stays above the pet', async ({ page }) => {
  await visit(page, { pet: pet() })
  await page.clock.setFixedTime(new Date('2026-12-24T10:00:00'))
  await page.reload()
  const start = page.locator('.session').getByRole('button', { name: /^Начать/ })
  await expect(card(page)).toBeVisible()
  expect((await start.boundingBox()).y).toBeLessThan((await card(page).boundingBox()).y)
})

test('a pet that cannot be drawn does not take the diary along', async ({ page }) => {
  // Without needs and wishes, no server answers like that.
  const broken = []
  page.on('console', (message) => message.type() === 'error' && broken.push(message.text()))
  await signIn(page, { pet: petServer({ pet: { id: 'pet-1', kind: 'cat', name: 'Тучка' } }).answer })
  await expect.poll(() => broken.length).toBeGreaterThan(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('.pet-card, .pet-none')).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Разделы' })).toBeVisible()
})

test('without an answer about the pet the diary is as it was', async ({ page }) => {
  await signIn(page)
  await expect(page.locator('.pet-none')).toBeVisible()
  await page.route('**/api/pet?**', (route) => route.fulfill({ status: 404, json: { error: 'Нет.' } }))
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('.pet-card, .pet-none')).toHaveCount(0)
})

for (const [who, data] of [
  ['with a pet', { pet: pet() }],
  ['without a pet', {}],
])
  test(`the day does not move when the drawing arrives, ${who}`, async ({ page }) => {
    let send
    const held = new Promise((done) => (send = done))
    // The file of the pet is on its way for as long as the test wants.
    await page.route('**/assets/pet-*.js', async (route) => {
      await held
      await route.continue()
    })
    // This phone has seen the pet before.
    await page.addInitScript(
      (pet) => {
        if (pet) localStorage.setItem('gymd-pet-me', JSON.stringify(pet))
      },
      data.pet && { kind: data.pet.kind, stage: data.pet.stage },
    )
    await signIn(page, { pet: petServer(data).answer })
    const place = page.locator('.pet-card, .pet-none')
    // Where they stand when the page has stopped sliding in.
    const stand = () =>
      page.evaluate(async () => {
        await document.fonts.ready
        const ends = document.getAnimations().filter((it) => it.effect.getTiming().iterations < Infinity)
        await Promise.allSettled(ends.map((it) => it.finished))
        return ['.pet-card, .pet-none', 'h1'].map((name) => {
          const { top, height } = document.querySelector(name).getBoundingClientRect()
          return [Math.round(top), Math.round(height)]
        })
      })
    await expect(place).toBeVisible()
    const before = await stand()
    await expect(place.locator('b')).toHaveCount(0)
    send()
    await expect(place.locator('b')).toBeVisible()
    expect(await stand()).toEqual(before)
  })

// 360 px is the width of many Android phones, and Kazakh lines are the longest.
test('no sentence makes the card taller than its place', async ({ page }) => {
  await visit(page, { pet: pet() })
  await expect(card(page)).toBeVisible()
  const lines = Object.values(LINES).flatMap((kind) => Object.values(kind).flat())
  lines.push('В гостях. Одна запись в дневнике, и дорога домой открыта.')
  for (const width of [320, 360, 380, 390]) {
    await page.setViewportSize({ width, height: 740 })
    const tall = await page.evaluate(
      async (lines) => {
        await document.fonts.ready
        const card = document.querySelector('.pet-card')
        const line = card.querySelector('.pet-line > span')
        return lines.filter((text) => {
          line.textContent = text
          return card.offsetHeight > 128
        })
      },
      lines.flatMap((text) => [text, kk[text]]),
    )
    expect(tall, `at ${width} px`).toEqual([])
  }
})

for (const lang of ['ru', 'kk'])
  for (const width of [320, 390])
    test(`everything fits ${width} px in ${lang}, all targets are big enough`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 })
      const days = pet({ days: 60, today: { find: 'cone', trained: true, both: true } })
      await visit(page, { pet: days, invites: [] }, { lang })
      await expect(card(page)).toBeVisible()
      expect((await card(page).boundingBox()).height).toBeLessThanOrEqual(150)
      await fits(page)
      await card(page).click()
      for (const row of await sheet(page).locator('.pet-row').all()) {
        await row.click()
        await fits(page)
      }
      await fits(page)
      const small = await sheet(page)
        .getByRole('button')
        .evaluateAll((list) =>
          list
            .map((e) => [e.ariaLabel ?? e.textContent, e.offsetWidth, e.offsetHeight])
            .filter(([, w, h]) => Math.min(w, h) < 44),
        )
      expect(small).toEqual([])
      if (lang === 'kk') expect(await page.evaluate(() => [...globalThis.untranslated])).toEqual([])
    })
