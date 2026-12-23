import { expect, test } from '@playwright/test'
import { signIn } from './diary.mjs'

test.use({ serviceWorkers: 'block' })
const dialog = (page) => page.getByRole('dialog')
const extra = (page) => dialog(page).evaluate((box) => box.scrollWidth - box.clientWidth)
const curd = {
  code: '4600605021514',
  name: 'Творог 5%',
  kcal: 121,
  protein: 17,
  fat: 5,
  carbs: 1.8,
  grams: 200,
}

async function openScanner(page) {
  await page.getByRole('navigation').getByRole('button', { name: 'Еда' }).click()
  await page.getByRole('button', { name: 'Собрать' }).first().click()
  await dialog(page).getByRole('button', { name: 'Штрихкод' }).click()
}

test('the digits of a package fill the form and the second time come from the diary', async ({
  page,
}) => {
  const saved = [],
    asked = []
  await signIn(page, { entries: [] })
  await page.route('**/api/entries', (route) => {
    const { pack, clientId, ...body } = route.request().postDataJSON()
    saved.push({ ...body, pack })
    return route.fulfill({ json: { entry: { ...body, id: String(saved.length), version: 1 } } })
  })
  await page.route('**/api/barcode?**', (route) => {
    asked.push(new URL(route.request().url()).searchParams.get('code'))
    return route.fulfill({ json: { status: 1, product: curd, incomplete: false, warning: false } })
  })
  await openScanner(page)
  const digits = dialog(page).getByLabel('Цифры под штрихкодом')
  await digits.fill('4600605021515')
  await dialog(page).getByRole('button', { name: 'Найти' }).click()
  await expect(dialog(page).getByRole('alert')).toHaveText('Проверь цифры штрихкода.')
  expect(asked).toEqual([])
  await digits.fill(curd.code)
  await dialog(page).getByRole('button', { name: 'Найти' }).click()
  await expect(dialog(page)).toContainText('Open Food Facts')
  await expect(dialog(page).getByLabel('Блюдо')).toHaveValue('Творог 5%')
  await dialog(page).getByLabel('Вес порции, г').fill('150')
  expect(await extra(page)).toBeLessThanOrEqual(0)
  await dialog(page).getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(dialog(page)).toHaveCount(0)
  expect(saved[0]).toMatchObject({ name: 'Творог 5%', grams: 150, kcal: 181.5, protein: 25.5 })
  expect(saved[0].pack).toEqual({ ...curd, grams: 150 })

  await openScanner(page)
  await digits.fill(curd.code)
  await dialog(page).getByRole('button', { name: 'Найти' }).click()
  await expect(dialog(page)).toContainText('Мои продукты')
  await expect(dialog(page).getByLabel('Вес порции, г')).toHaveValue('150')
  expect(asked).toEqual([curd.code])
})

test('an unknown package is written down by hand', async ({ page }) => {
  await signIn(page, { entries: [] })
  await page.route('**/api/barcode?**', (route) => route.fulfill({ status: 404, json: { status: 0 } }))
  await openScanner(page)
  await dialog(page).getByLabel('Цифры под штрихкодом').fill('4870000000005')
  await dialog(page).getByRole('button', { name: 'Найти' }).click()
  await expect(dialog(page)).toContainText('Такого товара пока нет')
  await expect(dialog(page).getByLabel('Блюдо')).toHaveValue('')
})
