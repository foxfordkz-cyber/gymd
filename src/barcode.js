// Keep leading zeros. Counting from the check digit works for all four GTIN lengths.
export function validCode(code) {
  if (typeof code !== 'string' || !/^(?:\d{8}|\d{12,14})$/.test(code)) return false
  let sum = 0
  for (let i = 0; i < code.length; i++) sum += Number(code.at(-1 - i)) * (i % 2 ? 3 : 1)
  return sum % 10 === 0
}

export const maxPacks = 200
// A label without a barcode is known by its name.
export const packKey = (p) => p.code ?? 'name:' + p.name.trim().toLowerCase()
// One meal may bring several new labels. What the person calls a product stays when its numbers change.
export const putPack = (packs = [], pack) =>
  [pack].flat().reduce((list, next) => {
    const old = list.find((p) => packKey(p) === packKey(next))
    const kept = old?.said && !next.said ? { ...next, said: old.said } : next
    return [kept, ...list.filter((p) => p !== old)].slice(0, maxPacks)
  }, packs)

const isName = (text) =>
  typeof text === 'string' &&
  text.trim().length > 0 &&
  text.length <= 120 &&
  !/[<>\p{Cc}\p{Cf}]/u.test(text)

export function validPack(p) {
  return (
    (p?.code === undefined || validCode(p.code)) &&
    isName(p?.name) &&
    (p.said === undefined || isName(p.said)) &&
    Number.isFinite(p.grams) &&
    p.grams >= 0.001 &&
    p.grams <= 10000 &&
    Number.isFinite(p.kcal) &&
    p.kcal >= 0 &&
    p.kcal <= 950 &&
    [p.protein, p.fat, p.carbs].every((n) => Number.isFinite(n) && n >= 0 && n <= 100) &&
    p.protein + p.fat + p.carbs <= 105
  )
}

export function checkEnergy({ kcal, protein, fat, carbs }) {
  if ([kcal, protein, fat, carbs].some((n) => !Number.isFinite(n))) return false
  const diff = Math.abs(kcal - (4 * protein + 9 * fat + 4 * carbs))
  return diff > 40 && diff > kcal * 0.25
}
