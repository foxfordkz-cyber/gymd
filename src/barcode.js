// Keep leading zeros. Counting from the check digit works for all four GTIN lengths.
export function validCode(code) {
  if (typeof code !== 'string' || !/^(?:\d{8}|\d{12,14})$/.test(code)) return false
  let sum = 0
  for (let i = 0; i < code.length; i++) sum += Number(code.at(-1 - i)) * (i % 2 ? 3 : 1)
  return sum % 10 === 0
}

export const maxPacks = 200
export const putPack = (packs = [], pack) =>
  [pack, ...packs.filter((p) => p.code !== pack.code)].slice(0, maxPacks)

export function validPack(p) {
  return (
    validCode(p?.code) &&
    typeof p.name === 'string' &&
    p.name.trim().length > 0 &&
    p.name.length <= 120 &&
    !/[<>\p{Cc}\p{Cf}]/u.test(p.name) &&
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
