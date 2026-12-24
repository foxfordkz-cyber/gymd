import assert from 'node:assert/strict'
import test from 'node:test'
import { readWeek } from '../src/weekText.js'

// A timetable first, without an empty line after it, and then one list in numbered sections.
const plan = `Вот обновлённый план. Сегодня четверг, день полной тренировки.
График на неделю
 * Вт, Чт, Сб: полная тренировка (~50–65 минут)
 * Ср, Пт: лёгкий день (5–10 минут — суставная мобильность)
 * Вс: полный отдых
1. Разминка
 * Суставная разминка — 5–7 мин. Шея без резких движений, плечи, локти.
2. Баланс
 * Поза ворона (Crow Pose) — 3 × 10–30 сек | отдых 60–90 сек. Взгляд чуть вперёд.
3. Верх тела
 * Подтягивания — 3 × 6–10 повт. | отдых 90 сек. Без рывков.
 * Отжимания — 3 × 10–15 повт. | отдых 60 сек.
4. Лёгкая шея
 * Втягивание подбородка (Chin Tucks) — 2–3 × 10–15 повт. Плавное движение назад, пауза 1–2 сек.
 * Изометрия шеи в 4 стороны — 2 × 10 сек на сторону. Усилие 30% в ладонь: вперёд, назад, влево.`

const names = [
  'Разминка',
  'Поза ворона',
  'Подтягивания',
  'Отжимания',
  'Втягивание подбородка',
  'Изометрия шеи в 4 стороны',
]
const same = (text, on = [1, 3, 5]) => {
  const { days, things, skipped } = readWeek(text)
  assert.deepEqual(
    days.map((d) => [d.days, d.name, d.lifts.map((l) => l.name)]),
    [[on, 'Полная тренировка', names]],
  )
  return { days, things, skipped }
}

test('exercises below a timetable go to the training and not to the day of rest', () => {
  const { days, things, skipped } = same(plan)
  assert.deepEqual(
    things.map((t) => t.days),
    [[2, 4]],
  )
  // The names of the sections are no lost exercises.
  assert.deepEqual(skipped, [])
  const [warm, , , , chin, neck] = days[0].lifts
  assert.equal(warm.volume, '5–7 мин')
  assert.equal(warm.note, 'Суставная разминка. Шея без резких движений, плечи, локти')
  assert.equal(chin.volume, '2–3 × 10–15')
  assert.equal(chin.note, 'Плавное движение назад, пауза 1–2 сек')
  assert.equal(neck.note, 'Усилие 30% в ладонь: вперёд, назад, влево')
})

test('the same plan in other forms gives the same week', () => {
  same(plan.replace(/\n(?=\d\.)/g, '\n\n'))
  same(plan.replace(/^(\d\. .*)$/gm, '**$1**'))
  same(plan.replace(/^\d\. (.*)$/gm, '### $1'))
  same(plan.replace(/^ \* /gm, ''))
  same(plan.replace(/^(\d\. .*)$/gm, (line) => line.toUpperCase()))
  const without = plan.replace(/ \* (?:Вт, Чт, Сб|Ср, Пт|Вс).*\n/g, '')
  const week = (...lines) =>
    without.replace('неделю\n', 'неделю\n' + lines.map((l) => ` * ${l}\n`).join(''))
  same(week('Вс: отдых', 'Вт, Чт, Сб: полная тренировка'))
  same(week('Вт, Чт, Сб: полная тренировка', 'Вс: отдых', 'Ср, Пт: лёгкий день (растяжка 10 минут)'))
  same(week('Вт: полная тренировка', 'Чт: полная тренировка', 'Сб: полная тренировка'))
  same(week('Пн-Вс: полная тренировка'), [0, 1, 2, 3, 4, 5, 6])
})

test('a timetable of two trainings, and exercises right below their days', () => {
  const rows = (text) => readWeek(text).days.map((d) => [d.days.join(''), d.name, d.lifts.length])
  assert.deepEqual(
    rows(`Пн, Чт: Верх
Вт, Пт: Низ
Ср, Сб, Вс: отдых
1. Верх
 - Отжимания 3x10
 - Подтягивания 3x5
2. Низ
 - Приседания 3x15`),
    [
      ['03', 'Верх', 2],
      ['14', 'Низ', 1],
    ],
  )
  assert.deepEqual(
    rows('Пн: Верх\n- Жим лёжа 3x8\nВт: отдых\nСр: Низ\n1. Приседания 3x8\n2. Выпады 3x10'),
    [
      ['0', 'Верх', 1],
      ['2', 'Низ', 2],
    ],
  )
})

test('a timetable in Kazakh and in English', () => {
  const read = (text) => readWeek(text).days.map((d) => [d.days.join(''), d.lifts.length])
  assert.deepEqual(
    read(`Сс, Бс, Сн: толық жаттығу
Ср, Жм: жеңіл күн
Жс: толық демалыс
1. Қыздыру
 * Буын жаттығуы 5 мин
2. Кеуде
 * Отжимания 3 × 10`),
    [['135', 2]],
  )
  assert.deepEqual(
    read(`Tue, Thu, Sat: full body workout
Sun: rest
1. Warm-up
 * Joint mobility 5 min
2. Upper body
 * Push-ups 3 x 10`),
    [['135', 2]],
  )
})
