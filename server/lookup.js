import { checkEnergy } from '../src/barcode.js'
import { UserError, json } from './shared.js'

const fields =
  'code,product_name,product_name_ru,product_name_kk,brands,serving_quantity,product_quantity,nutriments'
// The database writes the 12 digits of an American code with a zero in front.
const same = (a, b) => String(a).replace(/^0+/, '') === b.replace(/^0+/, '')
const missing = () => json({ status: 0 }, 404)

function label(s) {
  if (typeof s !== 'string') return ''
  return s
    .slice(0, 1024)
    .replace(/<[^>]*>/g, '')
    .replace(/[<>\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
    .replace(/[\ud800-\udbff]$/, '')
    .trim()
}

function amount(value, max) {
  if (typeof value === 'string' && /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(value.trim()))
    value = Number(value.replace(',', '.'))
  return Number.isFinite(value) && value >= 0 && value <= max ? value : null
}

export function productOf(p, code) {
  const name =
    [p.product_name_ru, p.product_name_kk, p.product_name, p.brands].map(label).find(Boolean) || ''
  const n = p.nutriments ?? {}
  const kj = amount(n.energy_100g, 950 * 4.184)
  const kcal =
    amount(n['energy-kcal_100g'], 950) ?? (kj == null ? null : Math.round((kj / 4.184) * 100) / 100)
  const product = {
    code,
    name,
    kcal,
    protein: amount(n.proteins_100g, 100),
    fat: amount(n.fat_100g, 100),
    carbs: amount(n.carbohydrates_100g, 100),
    grams: amount(p.serving_quantity, 10000) || amount(p.product_quantity, 10000) || 100,
  }
  // If the sum is impossible there's no way to tell which value was wrong.
  if (product.protein + product.fat + product.carbs > 105)
    product.protein = product.fat = product.carbs = null
  return {
    status: 1,
    product,
    incomplete: kcal == null || product.protein == null,
    warning: checkEnergy(product),
  }
}

export async function lookup(code) {
  const url = 'https://world.openfoodfacts.org/api/v2/product/' + code + '.json?fields=' + fields
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'food-diary/1.0' },
      // Workers refuse 'error' before 2026-12-22. A redirect is not an answer, see below.
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
      cf: { cacheEverything: true, cacheTtlByStatus: { 200: 86400, 404: 86400, '500-599': 0 } },
    })
    if (response.status === 404) return missing()
    if (response.ok) {
      const { status, product } = await response.json()
      if (status === 0 || status === '0') return missing()
      if (
        (status === 1 || status === '1') &&
        product &&
        typeof product === 'object' &&
        !Array.isArray(product) &&
        (product.code == null || same(product.code, code))
      )
        return json(productOf(product, code))
    }
  } catch {
    // A timeout or a broken response says nothing about whether the product exists.
  }
  throw new UserError('Не удалось получить данные с упаковки. Попробуй ещё раз.', 502)
}
