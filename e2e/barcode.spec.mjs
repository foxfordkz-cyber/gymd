import { expect, test } from '@playwright/test'
import { signIn } from './diary.mjs'
import { bars } from '../tests/bars.mjs'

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

// A browser without a detector, like every one on an iPhone. The camera shows a drawn package.
async function showPackage(page, code) {
  await page.addInitScript((bits) => {
    delete globalThis.BarcodeDetector
    const camera = async () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 })
      const brush = canvas.getContext('2d')
      const wide = 5
      let turn = 0
      const paint = () => {
        brush.fillStyle = '#ddd'
        brush.fillRect(0, 0, 1280, 720)
        brush.fillStyle = '#222'
        const from = (1280 - bits.length * wide) / 2 + (turn++ % 3)
        for (let i = 0; i < bits.length; i++)
          if (bits[i] === '1') brush.fillRect(from + i * wide, 200, wide, 320)
      }
      paint()
      const stream = canvas.captureStream(15)
      const timer = setInterval(paint, 60)
      stream.getTracks()[0].addEventListener('ended', () => clearInterval(timer))
      globalThis.cameraTrack = stream.getTracks()[0]
      return stream
    }
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: camera } })
  }, bars(code))
}

test('without a detector of the browser the camera reads the package itself, and only then loads the reader', async ({
  page,
}) => {
  const files = []
  page.on('request', (r) => files.push(r.url()))
  const reader = () => files.filter((url) => /packReader/.test(url)).length
  await showPackage(page, curd.code)
  await signIn(page, { entries: [] })
  await page.route('**/api/barcode?**', (route) =>
    route.fulfill({ json: { status: 1, product: curd, incomplete: false, warning: false } }),
  )
  await page.getByRole('navigation').getByRole('button', { name: 'Еда' }).click()
  await page.getByRole('button', { name: 'Собрать' }).first().click()
  await expect(dialog(page).getByRole('button', { name: 'Штрихкод' })).toBeVisible()
  expect(reader()).toBe(0)
  await dialog(page).getByRole('button', { name: 'Штрихкод' }).click()
  await expect(dialog(page).getByLabel('Блюдо')).toHaveValue('Творог 5%', { timeout: 15000 })
  expect(reader()).toBeGreaterThan(0)
  expect(await page.evaluate(() => globalThis.cameraTrack.readyState)).toBe('ended')
})

test('a product that nobody knows is written down once and found the next time', async ({ page }) => {
  await signIn(page, { entries: [] })
  let asked = 0
  await page.route('**/api/barcode?**', (route) => {
    asked++
    return route.fulfill({ status: 404, json: { status: 0 } })
  })
  await page.route('**/api/entries', (route) => {
    const { pack, clientId, ...body } = route.request().postDataJSON()
    return route.fulfill({ json: { entry: { ...body, id: 'new', version: 1 } } })
  })
  const find = async () => {
    await openScanner(page)
    await dialog(page).getByLabel('Цифры под штрихкодом').fill('4870000000005')
    await dialog(page).getByRole('button', { name: 'Найти' }).click()
  }
  await find()
  for (const [label, value] of [
    ['Блюдо', 'Курт'],
    ['Вес порции, г', '30'],
    ['ккал на 100 г', '260'],
    ['Белки, г', '25'],
    ['Жиры, г', '16'],
    ['Углеводы, г', '3'],
  ])
    await dialog(page).getByLabel(label).fill(value)
  await dialog(page).getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(dialog(page)).toHaveCount(0)
  await find()
  await expect(dialog(page)).toContainText('Мои продукты')
  await expect(dialog(page).getByLabel('Блюдо')).toHaveValue('Курт')
  expect(asked).toBe(1)
})
