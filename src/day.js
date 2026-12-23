export function iso(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export const local = (s) => new Date(s + 'T12:00:00')
export function shift(s, n) {
  const d = local(s)
  d.setDate(d.getDate() + n)
  return iso(d)
}
// Making a formatter takes a phone far longer than using it, so each one is made once.
const formats = new Map()
export function fmt(s, opts = { day: 'numeric', month: 'long' }) {
  const key = JSON.stringify(opts)
  if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat('ru-RU', { ...opts, timeZone: 'UTC' }))
  return formats.get(key).format(new Date(s + 'T12:00:00Z'))
}
export const monday = (s) => shift(s, -((local(s).getDay() + 6) % 7))
export const days = (s, n) => Array.from({ length: n }, (_, i) => shift(s, i))
export function month(s, delta = 0) {
  const d = local(s)
  d.setDate(1)
  d.setMonth(d.getMonth() + delta)
  return iso(d)
}
export const total = (items, key) =>
  items.reduce((v, item) => v + Math.round((item[key] ?? 0) * 1e9), 0) / 1e9
const decimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 })
export const num = (n) => decimal.format(Number(n))
export const money = (n) => Math.round(n).toLocaleString('ru-RU') + '\u00a0₸'
export const labels = {
  meals: 'Питание и вода',
  workouts: 'Тренировки',
  sleep: 'Сон',
  weight: 'Вес и замеры',
  steps: 'Шаги',
  tasks: 'План',
}
export const macros = { protein: 'Белки', fat: 'Жиры', carbs: 'Углеводы' }
export const fields = {
  kcal: 'Энергия, ккал',
  protein: 'Белки, г',
  fat: 'Жиры, г',
  carbs: 'Углеводы, г',
  sleep: 'Сон, ч',
  weight: 'Вес, кг',
}
// Small settings of this device. Private mode may refuse the storage, then the default is used.
export function recall(key, otherwise) {
  try {
    return JSON.parse(localStorage.getItem('gymd-' + key)) ?? otherwise
  } catch {
    return otherwise
  }
}
export function remember(key, value) {
  try {
    if (value == null) localStorage.removeItem('gymd-' + key)
    else localStorage.setItem('gymd-' + key, JSON.stringify(value))
  } catch {
    /* Nothing to do: the choice lasts until the page is closed. */
  }
}
