import assert from 'node:assert/strict'
import test from 'node:test'
import { byId, emptyHanded, findExercise, inSeconds, programs, wasInReps } from '../src/catalog.js'
import { outfit, withWeights } from '../src/gear.js'
import { records, trainedGroups } from '../src/gym.js'
import { nextInSeconds, strengthProgress, targets } from '../src/lifting.js'
import { motions, shapes } from '../src/motions.js'
import { balance, suggest } from '../src/schedule.js'
import { diary, he, legs, pull, push, she, steady, today } from './made-up/summer.mjs'

const lift = (name, more) => ({ name, sets: 3, reps: 10, ...more })
const row = (name, kg, on = '2026-12-10', more) => ({
  type: 'workouts',
  date: on,
  name,
  setsData: [{ kg, reps: 12, done: true }],
  ...more,
})
const plan = (...names) => ({ week: [{ name: 'День', lifts: names.map((name) => lift(name)) }] })
const drawn = (item) => item.figure ?? item.id
// Blue plates and dumbbells are the iron of the drawings.
const iron = (item) => shapes(drawn(item), 0.5, item.main, item.help).some(([kind]) => kind === 'plate')

// The names that were drawn with a barbell, a machine or not at all, and what they are now.
const table = {
  'Приседания без веса': 'airsquat',
  'Воздушные приседания': 'airsquat',
  'Выпады без веса': 'airlunge',
  'Ягодичный мост без веса': 'floorbridge',
  'Ягодичный мостик на полу': 'floorbridge',
  'Подъёмы на носки без веса': 'stepcalf',
  'Подъёмы на носки стоя на ступеньке': 'stepcalf',
  'Болгарские сплит-приседания': 'airbulgarian',
  'Удержание «лодочки»': 'superman',
  'Обратные сгибания с бутылкой': 'bottlecurl',
  'Подъёмы шеи лёжа с поворотами': 'neckturn',
  'Австралийские подтягивания': 'aussie',
  'Обратные отжимания': 'benchdip',
  Складка: 'vup',
  Уголок: 'lsit',
}

test('a plan without weights shows no iron: every name has a drawing with empty hands', () => {
  const names = [...push.lifts, ...pull.lifts, ...legs.lifts].map((l) => l.name)
  for (const goals of [he, plan(...Object.keys(table)), plan(...names, ...Object.keys(table))]) {
    assert.equal(withWeights(goals, [], today), false)
    const look = outfit(goals, [], today)
    for (const { name } of goals.week.flatMap((day) => day?.lifts ?? [])) {
      const item = look(name)
      assert.equal(item.load, 'body', name)
      assert.equal(iron(item), false, name)
      assert.doesNotMatch(item.cues.join(' '), /гриф|штанг|гантел|тренаж/i, name)
      if (table[name]) assert.equal(drawn(item), table[name], name)
    }
  }
})

test('plain names mean the floor in a plan without weights and the barbell in the gym', () => {
  const plain = ['Приседания', 'Выпады', 'Ягодичный мост', 'Подъёмы на носки', 'Русские скручивания']
  // Where a third of the plan has such names it is a plan of the gym, as before.
  const mixed = plan('Отжимания', 'Подтягивания', 'Планка', ...plain)
  assert.equal(withWeights(mixed, [], today), true)
  for (const name of plain) assert.equal(outfit(mixed, [], today)(name), findExercise(name), name)
  const goals = plan('Отжимания', 'Подтягивания', 'Планка', 'Уголок', 'Складка', 'Супермен', 'Скалолаз')
  for (const name of plain) {
    const alone = { week: [{ ...goals.week[0], lifts: [...goals.week[0].lifts, lift(name)] }] }
    const item = outfit(alone, [], today)(name)
    assert.equal(item.load, 'body', name)
    assert.equal(iron(item), false, name)
  }
  // Twice the same answer is the same object, a figure in a list is not drawn again.
  const look = outfit(he, [], today)
  assert.equal(look('Русские скручивания'), look('Русские скручивания'))
})

test('a Kazakh name means the same exercise as the Russian one', () => {
  for (const [id, ...names] of [
    ['airsquat', 'Салмақсыз отырып-тұру', 'Салмақсыз кең отырып тұру'],
    ['airlunge', 'Салмақсыз адым жасап отырып-тұру', 'Салмақсыз алға адымдау'],
    ['floorbridge', 'Салмақсыз бөксе көпірі', 'Еденде жамбас көтеру'],
    ['stepcalf', 'Баспалдақта аяқ ұшына көтерілу', 'Салмақсыз өкше көтеру'],
    ['benchdip', 'Кері итерілу'],
    ['aussie', 'Аласа турникке тартылу'],
    ['superman', 'Ішпен жатып қайық', 'Супермен', 'Қайық', 'Қайықты ұстау'],
    ['hollow', 'Арқада жатып қайық'],
    ['vup', 'Бүктелу'],
    ['lsit', 'Бұрыш', 'Бұрышты ұстау'],
    ['bottlecurl', 'Бөтелкемен кері қол бүгу'],
    ['neckturn', 'Жатып мойынды көтеріп бұру'],
    ['neckraise', 'Жатып басты көтеру'],
    ['squat', 'Отырып-тұру', 'Салмақсыз бір аяқпен отырып-тұру'],
    ['thrust', 'Жамбас көтеру'],
    ['calf', 'Аяқ ұшына көтерілу'],
    ['pushup', 'Қолмен итерілу'],
    ['pullup', 'Белтемірге тартылу'],
  ])
    for (const name of names) assert.equal(findExercise(name)?.id, id, name)
  // A diary with Kazakh names in a plan without weights.
  assert.equal(emptyHanded('Отырып-тұру').id, 'airsquat')
  assert.equal(emptyHanded('Болгарлық отырып-тұру').figure, 'airbulgarian')
  assert.equal(iron(emptyHanded('Гантельмен отырып-тұру')), true)
})

test('the ready sets without weights are drawn without iron', () => {
  const free = programs.filter((p) => p.free).flatMap((p) => p.list)
  assert.ok(free.includes('airsquat') && free.includes('floorbridge'))
  for (const id of free) assert.equal(iron(byId(id)), false, id)
})

test('nobody who lifts loses the barbell', () => {
  const gym = ['full', 'split', 'ppl'].map((id) => ({
    week: suggest('gym', { full: 3, split: 4, ppl: 6 }[id]).days,
  }))
  const names = ['Приседания', 'Выпады', 'Ягодичный мост', 'Подъёмы на носки', 'Болгарские выпады']
  for (const goals of [...gym, she, null, {}]) {
    const items = goals === null ? [row('Жим лёжа', 60, today)] : []
    const look = outfit(goals, items, today)
    for (const { name } of (goals?.week ?? []).flatMap((day) => day?.lifts ?? []))
      if (!/^(Разминка|Кардио)$/.test(name)) assert.equal(look(name), findExercise(name), name)
    for (const name of names) assert.equal(look(name), findExercise(name), name)
  }
  assert.equal(findExercise('Приседания').load, 'barbell')
  assert.ok(iron(findExercise('Приседания')) && iron(findExercise('Выпады')))
  // Even in a plan without weights: iron in the name, in the numbers of the plan or in the diary.
  const goals = plan('Отжимания', 'Подтягивания', 'Планка', 'Скалолаз', 'Приседания со штангой')
  goals.week[0].lifts.push(lift('Выпады', { volume: '3 × 10, 12 кг' }), lift('Бёрпи'), lift('Складка'))
  assert.equal(withWeights(goals, [], today), false)
  const look = outfit(goals, [row('Ягодичный мост', 80)], today)
  assert.equal(look('Приседания со штангой').id, 'squat')
  assert.equal(look('Выпады').id, 'lunge')
  assert.equal(look('Ягодичный мост').id, 'thrust')
  // Picked from the list for the first time: it may be the barbell that is looked for.
  assert.equal(look('Приседания').id, 'squat')
  assert.equal(outfit(goals, [row('Приседания', 0)], today)('Приседания').id, 'airsquat')
})

test('a name with «без веса» and the days at home have empty hands for everybody', () => {
  const [a, b] = suggest('home').days
  const [day] = suggest('gym', 3).days
  const goals = { week: [day, a, null, b, null, null, null] }
  assert.equal(withWeights(goals, [], today), true)
  const look = outfit(goals, [], today)
  assert.equal(drawn(look('Выпады')), 'airlunge')
  assert.equal(drawn(look('Ягодичный мост')), 'floorbridge')
  assert.equal(drawn(look('Болгарские выпады без веса')), 'airbulgarian')
  assert.equal(drawn(look('Зашагивания на скамью без веса')), 'airstepup')
  // The same lunges on a day in the gym are done with dumbbells.
  const both = { week: [{ ...day, lifts: [...day.lifts, lift('Выпады')] }, a] }
  assert.equal(outfit(both, [], today)('Выпады').id, 'lunge')
})

test('the drawings with empty hands move like the ones with dumbbells', () => {
  for (const id of ['airbulgarian', 'airstepup', 'airtwist']) {
    const count = shapes(id, 0, ['quadriceps'], []).length
    for (const t of [0.1, 0.5, 0.9, 1]) assert.equal(shapes(id, t, ['quadriceps'], []).length, count, id)
    assert.notDeepEqual(shapes(id, 0), shapes(id, 0.4), id)
    assert.deepEqual(motions[id].a?.hip, motions[id.slice(3)].a?.hip, id)
  }
})

test('an old diary keeps its history, and the two squats stay apart', () => {
  const items = [
    row('Приседания', 60, '2026-11-02'),
    row('Приседания без веса', 0, '2026-11-20'),
    row('Приседания', 70, '2026-12-01'),
    row('Приседания без веса', 0, '2026-12-08', { setsData: [{ kg: 0, reps: 25, done: true }] }),
  ]
  const best = records(items).map(({ name, best }) => [name, best.kg, best.reps])
  assert.deepEqual(best, [
    ['Приседания без веса', 0, 25],
    ['Приседания', 70, 12],
  ])
  const bar = strengthProgress(items, 'Приседания'),
    own = strengthProgress(items, 'Приседания без веса')
  assert.equal(JSON.stringify(bar).includes('2026-12-08'), false)
  assert.equal(JSON.stringify(own).includes('2026-12-01'), false)
  // The next training goes on from the last one of the same name.
  assert.equal(targets(items, today, 'Приседания без веса', 1, true)[0].prior.reps, 25)
  assert.equal(targets(items, today, 'Приседания', 1, true)[0].prior.kg, 70)
})

test('the sets for a muscle stay the same, only bench dips leave the chest', () => {
  const sets = (day) =>
    Object.fromEntries(balance([day]).rows.flatMap((r) => (r.sets ? [[r.name, r.sets]] : [])))
  assert.deepEqual(sets(legs), { Грудь: 3, Спина: 3, Трицепс: 3, Ноги: 11, Ягодицы: 10, Пресс: 3 })
  assert.deepEqual(sets(pull), { Спина: 11, Пресс: 6 })
  // It was ten for the chest when bench dips were taken for push-ups.
  assert.deepEqual(sets(push), { Грудь: 7, Плечи: 3, Трицепс: 13, Пресс: 6 })
  for (const [now, was] of [
    ['Приседания без веса', 'Приседания'],
    ['Выпады без веса', 'Выпады'],
    ['Ягодичный мост без веса', 'Ягодичный мост'],
    ['Подъёмы на носки без веса', 'Подъёмы на носки'],
    ['Австралийские подтягивания', 'Подтягивания'],
  ])
    assert.deepEqual(findExercise(now).main, findExercise(was).main, now)
  // The bottle and the neck are no training of a muscle group.
  const light = ['Обратные сгибания с бутылкой', 'Подъёмы шеи лёжа с поворотами']
  assert.deepEqual(trainedGroups(light.map((name) => row(name, 0))), [])
  assert.ok(diary(he, steady).every((e) => e.type !== 'workouts' || findExercise(e.name)))
})

test('held positions are counted in seconds, what was written down in repetitions stays', () => {
  const old = Date.parse('2026-12-10')
  for (const name of ['Супермен', 'Лодочка', 'Уголок', 'Уголок на брусьях']) {
    assert.equal(nextInSeconds([], today, name), true, name)
    // A plan that says twelve times means twelve times.
    assert.equal(nextInSeconds([], today, name, lift(name)), false, name)
    assert.equal(wasInReps(name, old), true, name)
    assert.equal(inSeconds(row(name, 0, '2026-12-10', { inReps: true })), false, name)
  }
  assert.equal(nextInSeconds([], today, 'Складка'), false)
})
