import { expect, test } from '@playwright/test'
import words from '../src/kk.js'
import { calendar } from '../src/kkDates.js'
import { translator } from '../src/translate.js'

// The first minute of a person who came by a link.
test.use({ serviceWorkers: 'block' })
const kk = translator({ ...calendar, ...words })
const same = (text) => text
const code = 'made-up-invitation-code'
const extra = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
// INVITE_SHOTS=folder keeps a picture of every step.
const shot = async (page, name) => {
  if (!process.env.INVITE_SHOTS) return
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${process.env.INVITE_SHOTS}/${name}.png`, fullPage: true })
}

for (const [lang, say] of [
  ['ru', same],
  ['kk', kk],
])
  for (const width of [320, 360, 390])
    test(`a reload keeps the invitation, the password can be seen, ${lang} ${width} px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 740 })
      await page.addInitScript((id) => localStorage.setItem('gymd-lang', JSON.stringify(id)), lang)
      await page.goto('/#invite=' + code)
      await expect(page.getByText(say('Код уже вписан. Придумай логин и пароль.'))).toBeVisible()
      // Not in the address, where a neighbour, a picture of the screen or a copied link would show it.
      expect(new URL(page.url()).hash).toBe('')
      await page.reload()
      await expect(page.getByRole('heading', { name: say('Новый дневник') })).toBeVisible()
      await expect(page.getByLabel(say('Код приглашения'))).toHaveValue(code)
      expect(new URL(page.url()).hash).toBe('')

      const field = page.locator('[name=password]')
      const show = page.getByRole('button', { name: say('Показать пароль') })
      await field.fill('made-up-password')
      await expect(field).toHaveAttribute('type', 'password')
      expect((await show.boundingBox()).height).toBeGreaterThanOrEqual(44)
      await show.click()
      await expect(field).toHaveAttribute('type', 'text')
      await expect(field).toHaveValue('made-up-password')
      expect(await extra(page)).toBeLessThanOrEqual(0)
      await shot(page, `password-${lang}-${width}`)
      await page.getByRole('button', { name: say('Скрыть пароль') }).click()
      await expect(field).toHaveAttribute('type', 'password')

      await page.locator('[name=username]').fill('somebody')
      await page
        .locator('.sign .tabs')
        .getByRole('button', { name: say('Войти') })
        .click()
      await page.getByRole('button', { name: say('Не помню пароль') }).click()
      await expect(
        page.getByText(
          say('Попроси код у того, кто тебя пригласил. Код действует сутки. Записи не пропадут.'),
        ),
      ).toBeVisible()
      await expect(page.locator('[name=username]')).toHaveValue('somebody')
      expect(await extra(page)).toBeLessThanOrEqual(0)
      await shot(page, `forgotten-${lang}-${width}`)
    })

test('a tab without the link opens on the sign-in', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'С возвращением' })).toBeVisible()
})
