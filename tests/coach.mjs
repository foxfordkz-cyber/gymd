import test from 'node:test'
import assert from 'node:assert/strict'
import { coach, coachWeek, hardSets, readWeek, summerOf, wayToSummer } from '../src/coach.js'
import { days, shift } from '../src/day.js'
import { formula } from '../src/norms.js'
import { weekPatch } from '../src/schedule.js'
import { goals as checkedGoals } from '../server/shared.js'

// The week of 14 to 20 December and the four weeks before it, looked at on Monday the 21st.
const start = '2026-12-14'
const today = '2026-12-21'
const first = shift(start, -28)
const plain = (text) => text.replaceAll('\u00a0', ' ')

const lift = (name, sets, reps, more) => ({ name, sets, reps, ...more })
const part = (kind, name, minutes) => ({ name, sets: 1, reps: 1, part: kind, minutes })
const push = {
  name: 'Толкай',
  lifts: [
    lift('Отжимания', 4, 12),
    lift('Отжимания на брусьях', 3, 8),
    lift('Обратные отжимания', 3, 12),
    lift('Пайк-отжимания', 3, 8),
    lift('Планка', 3, 40, { sec: true }),
    lift('Скручивания', 3, 20),
  ],
}
const pull = {
  name: 'Тяни',
  lifts: [
    lift('Подтягивания', 4, 6),
    lift('Австралийские подтягивания', 4, 10),
    lift('Подтягивания обратным хватом', 3, 6),
    lift('Подъём ног в висе', 3, 10),
    lift('Боковая планка', 3, 30, { sec: true }),
  ],
}
const legs = {
  name: 'Ноги',
  lifts: [
    lift('Приседания без веса', 4, 20),
    lift('Выпады без веса', 3, 12),
    lift('Ягодичный мост без веса', 3, 15),
    lift('Подъёмы на носки без веса', 4, 20),
    lift('Отжимания узкие', 3, 10),
    lift('Подтягивания широкие', 3, 5),
    lift('Русские скручивания', 3, 20),
  ],
}
// He builds muscle without weights on Tuesday, Thursday and Saturday, 18 exercises.
const he = {
  about: { sex: 'm', born: 2005, height: 180, aim: 'gain' },
  weight: 82,
  pace: 0.25,
  weightSince: first,
  week: [null, push, null, pull, null, legs, null],
  weekSince: first,
  perWeek: 3,
  kcal: 2630,
  protein: 135,
  fat: 65,
  carbs: 375,
}
// She loses weight with one training on Monday, Wednesday, Friday and Saturday.
const hers = {
  name: 'Всё тело и кардио',
  lifts: [
    part('warm', 'Разминка', 10),
    lift('Приседания с гантелью', 3, 12),
    lift('Отжимания с колен', 3, 10),
    lift('Тяга гантели одной рукой', 3, 12),
    lift('Ягодичный мост', 3, 15),
    part('cardio', 'Кардио', 25),
  ],
}
const she = {
  about: { sex: 'f', born: 2005, height: 165, aim: 'lose' },
  weight: 58,
  pace: 0.5,
  weightSince: first,
  week: [hers, null, hers, null, hers, hers, null],
  weekSince: first,
  perWeek: 4,
  kcal: 1660,
  protein: 120,
  fat: 60,
  carbs: 160,
  steps: 8000,
}

let id = 0
const entry = (type, date, fields) => ({ id: 'made-up-' + ++id, type, date, ...fields })
const SWING = [0.3, -0.2, 0.1, -0.3, 0.2, 0, -0.1]
const share = [
  ['Завтрак', 'Овсянка с яйцами', 0.25],
  ['Обед', 'Гречка с курицей', 0.4],
  ['Ужин', 'Рыба с картофелем', 0.35],
]
const eat = (date, kcal, protein) =>
  share.map(([meal, name, part]) =>
    entry('meals', date, {
      meal,
      name,
      grams: 350,
      kcal: Math.round(kcal * part),
      protein: Math.round(protein * part * 10) / 10,
      fat: 15,
      carbs: 50,
    }),
  )
const work = (date, { lifts }, reps, skip = []) =>
  lifts
    .filter((l) => !skip.includes(l.name))
    .map((l) =>
      l.part
        ? entry('workouts', date, { name: l.name, minutes: l.minutes })
        : entry('workouts', date, {
            name: l.name,
            setsData: Array.from({ length: l.sets }, () => ({ kg: 0, reps: reps(l), done: true })),
          }),
    )

// Five weeks of one person. Every week is a line: `train` holds the weekdays that were trained, `reps`
// what was added to the plan in each set, `food` [days, kcal, protein], `kg` the middle of the week,
// `weigh` the number of weigh-ins, `sleep` and `steps` one number for every day.
function diary(goals, weeks) {
  const items = []
  weeks.forEach((w, n) => {
    const dates = days(shift(first, n * 7), 7)
    for (const i of w.train ?? [])
      items.push(...work(dates[i], w.day ?? goals.week[i], (l) => l.reps + (w.reps ?? 0), w.skip))
    const [many = 0, kcal, protein] = w.food ?? []
    for (const date of dates.slice(0, many)) items.push(...eat(date, kcal, protein))
    // The weight moves a little every day, not in stairs from week to week.
    const [a, b] = weeks[n + 1] ? [w, weeks[n + 1]] : [weeks[n - 1], w]
    for (const [i, date] of dates.slice(0, w.weigh ?? (w.kg ? 7 : 0)).entries())
      items.push(
        entry('weight', date, {
          kg: Math.round((w.kg + ((b.kg - a.kg) * (i - 3)) / 7 + SWING[i]) * 10) / 10,
        }),
      )
    if (w.waist) items.push(entry('weight', dates[6], { waist: w.waist }))
    for (const date of dates) {
      if (w.sleep) items.push(entry('sleep', date, { hours: w.sleep }))
      if (w.steps) items.push(entry('steps', date, { count: w.steps }))
    }
  })
  return items
}
const five = (base, ...changes) => changes.map((change) => ({ ...base, ...change }))
// The pace in the sentence has to be near the one of the made-up weeks. The exact number is left out.
const near = (verdict, rate) => {
  const said = /([+−])([\d ]+) г в неделю/.exec(verdict)
  const grams = Number(said[2].replaceAll(' ', '')) * (said[1] === '−' ? -1 : 1)
  assert.ok(Math.abs(grams - rate) <= 40, grams + ' instead of ' + rate)
  return verdict.replace(said[0], 'N в неделю')
}
const say = (goals, items, on = today, week = start) => {
  const answer = coach(items, goals, week, on)
  return { ...answer, verdict: plain(answer.verdict), text: plain(answer.step.text) }
}

const his = { train: [1, 3, 5], food: [7, 2620, 132], sleep: 7.6 }
// +180 g a week, as planned.
const steady = five(
  his,
  { kg: 74, reps: -2 },
  { kg: 74.2, reps: -1 },
  { kg: 74.4, reps: -1 },
  { kg: 74.5 },
  { kg: 74.7 },
)
const last = (weeks, change) => [...weeks.slice(0, -1), { ...weeks.at(-1), ...change }]
const all = (weeks, change) => weeks.map((week) => ({ ...week, ...change }))

const her = { train: [0, 2, 4, 5], food: [7, 1650, 118], sleep: 7.5, steps: 8600 }
// -330 g a week, as planned.
const down = five(
  her,
  { kg: 66, reps: -1 },
  { kg: 65.7, reps: -1 },
  { kg: 65.3 },
  { kg: 65 },
  { kg: 64.7 },
)

test('his norms are what the site would give', () => {
  assert.equal(formula(he, 74, today).kcal, he.kcal)
  assert.equal(formula(he, 74, today).protein, he.protein)
  assert.equal(formula(she, 66, today).protein, she.protein)
})

// HIM

test('he, a good week: every training, enough food, slow growth. One exercise gets harder', () => {
  const a = say(he, diary(he, steady))
  assert.equal(a.topic, 'muscle')
  assert.equal(
    near(a.verdict, 180),
    'Тренировки по плану, белка хватает и вес растёт спокойно, N в неделю.',
  )
  assert.equal(a.step.kind, 'week')
  assert.match(a.text, /сделано полностью два раза подряд/)
  assert.deepEqual(
    a.signs.map((s) => s.name),
    ['Мышцы', 'Белок', 'Вес'],
  )
})

test('he trained once of three times: nothing else matters now', () => {
  const a = say(he, diary(he, last(steady, { train: [1], food: [7, 2600, 90] })))
  assert.equal(a.topic, 'training')
  assert.equal(a.verdict, 'Отмечено 1 из 3 тренировок: без них мышцам не от чего расти.')
  assert.equal(a.step.kind, 'train')
  assert.equal(a.step.date, '2026-12-22')
  assert.equal(a.text, 'Следующая завтра: «Толкай».')
  assert.equal(a.signs[0].value, '1 из 3')
})

test('he missed one training of three: no drama, go on', () => {
  const a = say(he, diary(he, last(steady, { train: [1, 3] })))
  assert.equal(
    a.verdict,
    '2 тренировки из 3 есть, догонять пропуск не нужно, просто иди дальше по плану.',
  )
  assert.equal(a.step.kind, 'train')
})

test('he misses every Saturday: the training moves to a day that works', () => {
  const weeks = steady.map((w, i) => (i > 1 ? { ...w, train: [1, 3] } : w))
  const a = say(he, diary(he, weeks))
  assert.equal(a.verdict, 'Суббота не складывается: тренировка выпала в 3 неделях из 5.')
  assert.equal(a.step.kind, 'week')
  assert.equal(a.step.week[5], null)
  assert.equal(a.step.week.filter(Boolean).length, 3)
  assert.equal(a.step.week.find((day) => day?.name === 'Ноги')?.name, 'Ноги')
  // Not next to the training on Tuesday or Thursday if the week has a better place.
  assert.equal(
    a.step.week.findIndex((day) => day?.name === 'Ноги'),
    6,
  )
})

test('he eats 400 kcal less than the norm and does not grow: food, not a higher norm', () => {
  const weeks = all(steady, { kg: 74, food: [7, 2200, 130] })
  const a = say(he, diary(he, weeks))
  assert.equal(a.topic, 'food')
  assert.equal(a.verdict, 'Вес не растёт: еды в среднем на 430 ккал меньше нормы.')
  assert.equal(a.step.kind, 'meal')
  assert.equal(a.text, 'Повтори «Гречка с курицей», 350 г: это 880 ккал и 52 г белка.')
})

test('he eats the norm and still does not grow: the norm goes up', () => {
  const weeks = all(steady, { kg: 74 })
  const a = say(he, diary(he, weeks))
  assert.equal(a.topic, 'weight')
  assert.equal(a.verdict, 'Еда по норме, а вес не растёт: для роста мышц этой нормы мало.')
  assert.equal(a.step.kind, 'norm')
  assert.ok(a.step.decision.kcal > he.kcal && a.step.decision.kcal <= he.kcal + 150)
})

test('he has 95 g of protein instead of 135', () => {
  const a = say(he, diary(he, all(steady, { food: [7, 2620, 95] })))
  assert.equal(a.topic, 'protein')
  assert.equal(a.verdict, 'Тренировки по плану, а белка мало: 95 г в день вместо 135.')
  assert.equal(a.step.kind, 'meal')
  assert.equal(a.signs[0].value.replace('\u00a0', ' '), '95 г')
})

test('his back gets four sets a week: pull-ups on one more day', () => {
  const week = [null, push, null, { name: 'Турник', lifts: pull.lifts.slice(0, 1) }, null, legs, null]
  week[5] = { ...legs, lifts: legs.lifts.filter((l) => !/Подтяг/.test(l.name)) }
  const goals = { ...he, week }
  // The same results in all weeks: the back does not grow.
  const a = say(goals, diary(goals, all(steady, { reps: 0 })))
  assert.equal(a.topic, 'muscle')
  assert.equal(a.verdict, 'Спине за неделю досталось 4 подхода, для роста нужно от 10.')
  assert.equal(a.step.kind, 'week')
  // Tuesday has the fewest sets of the days without pull-ups.
  assert.equal(a.text, 'Добавь «Подтягивания», 4 × 6, во вторник.')
  assert.equal(a.step.week[1].lifts.at(-1).name, 'Подтягивания')
  assert.equal(a.signs[0].name, 'Спина')
})

test('his weight grows by 600 g a week: too fast for muscles', () => {
  const weeks = [74, 74.6, 75.2, 75.8, 76.4].map((kg, i) => ({
    ...steady[i],
    kg,
    food: [7, 3100, 140],
  }))
  const a = say(he, diary(he, weeks))
  assert.equal(a.topic, 'weight')
  assert.equal(near(a.verdict, 600), 'Вес растёт слишком быстро, N в неделю: мышцы за ним не успевают.')
  assert.ok(['norm', 'plate'].includes(a.step.kind))
  if (a.step.kind === 'norm') assert.ok(a.step.decision.kcal < he.kcal)
})

test('he sleeps under six hours', () => {
  const a = say(he, diary(he, last(steady, { sleep: 5.8 })))
  assert.equal(a.topic, 'sleep')
  assert.equal(a.verdict, 'Сна мало: 5 ч 48 мин в среднем за ночь, а восстановление идёт во сне.')
  assert.equal(a.step.kind, 'habit')
})

test('he loses 1 kg a week while the goal is to gain: food and a word about a doctor', () => {
  const weeks = [77, 76, 75, 74, 73].map((kg, i) => ({ ...steady[i], kg, food: [7, 1900, 100] }))
  const a = say(he, diary(he, weeks))
  assert.equal(a.topic, 'fast')
  assert.equal(
    near(a.verdict, -1000),
    'Вес быстро падает, N в неделю, хотя цель другая: если причина непонятна, спроси врача.',
  )
  assert.equal(a.step.kind, 'meal')
})

test('he writes down almost nothing: no verdict, only what to log', () => {
  const weeks = all(steady, { food: [2, 2500, 120], weigh: 1, sleep: undefined })
  const a = say(he, diary(he, weeks))
  assert.equal(a.topic, 'early')
  assert.equal(a.verdict, 'Для выводов пока мало записей.')
  assert.equal(a.step.kind, 'weigh')
  assert.equal(a.text, 'Взвесься утром до еды ещё 3 раза на этой неделе.')
  assert.deepEqual(
    a.signs.map((s) => s.value),
    ['1 из 3', '2 из 5', '3 из 3'],
  )
})

test('his plan has exercises the site does not know: nothing is said about weak muscles', () => {
  const strange = {
    name: 'Элементы',
    lifts: ['Лодочка', 'Уголок', 'Супермен', 'Передний вис'].map((name) => lift(name, 4, 10)),
  }
  const goals = { ...he, week: [null, strange, null, strange, null, push, null] }
  const a = say(goals, diary(goals, steady))
  assert.notEqual(a.topic, 'early')
  assert.doesNotMatch(a.verdict, /досталось/)
})

// HER

test('she, a good week: the trend goes down, strength stays', () => {
  const a = say(she, diary(she, down))
  assert.equal(
    near(a.verdict, -330),
    'Вес снижается спокойно, N в неделю: тренировки по плану, сила на месте и белка хватает.',
  )
  assert.equal(a.good, true)
  assert.deepEqual(
    a.signs.map((s) => s.name),
    ['Вес', 'Белок', 'Шаги'],
  )
})

test('her scales show 1.2 kg more on the last morning: the trend counts, not the day', () => {
  const items = diary(she, down)
  items.findLast((e) => e.kg).kg += 1.2
  const a = say(she, items)
  assert.match(near(a.verdict, -330), /^Вес снижается спокойно, N в неделю/)
})

test('she loses 900 g a week: a warning, no praise, more food', () => {
  const weeks = [66, 65.1, 64.2, 63.3, 62.4].map((kg, i) => ({
    ...down[i],
    kg,
    food: [7, 1300, 100],
  }))
  const a = say(she, diary(she, weeks))
  assert.equal(a.topic, 'fast')
  assert.equal(
    near(a.verdict, -900),
    'Вес уходит слишком быстро, N в неделю, вместе с ним теряются мышцы и силы.',
  )
  assert.equal(a.step.kind, 'meal')
  assert.equal(a.signs[0].name, 'Вес')
})

test('she has 60 g of protein instead of 120 while the trend is right', () => {
  const a = say(she, diary(she, all(down, { food: [7, 1650, 60] })))
  assert.equal(a.verdict, 'Тренд веса идёт вниз, а белка мало: 60 г в день вместо 120.')
  assert.equal(a.step.kind, 'meal')
  // Protein for few calories.
  assert.ok((a.step.meal.protein * 4) / a.step.meal.kcal >= 0.3)
})

test('her weight stands and the food is 300 kcal over the norm', () => {
  const a = say(she, diary(she, all(down, { kg: 65, food: [7, 1960, 118] })))
  assert.equal(a.topic, 'food')
  assert.equal(a.verdict, 'Вес стоит: еды в среднем на 300 ккал больше нормы.')
  assert.equal(a.step.kind, 'plate')
})

test('her weight stands but half of the food is not written down: log it, change nothing', () => {
  const a = say(she, diary(she, all(down, { kg: 65, food: [3, 1650, 118] })))
  assert.equal(a.verdict, 'Вес стоит, а почему, по дневнику не видно: еда записана не вся.')
  assert.equal(a.step.kind, 'eat')
})

test('her weight stands and the waist is 2.5 cm smaller: that is no standstill', () => {
  const weeks = all(down, { kg: 65, food: [7, 1650, 118] }).map((w, i) => ({
    ...w,
    ...(i === 1 && { waist: 78 }),
    ...(i === 4 && { waist: 75.5 }),
  }))
  const a = say(she, diary(she, weeks))
  assert.match(a.verdict, /^Вес стоит, а талия меньше на 2,5 см/)
  assert.equal(a.good, true)
})

test('she walks 3 900 steps a day: a walk, not less food', () => {
  const a = say(she, diary(she, all(down, { steps: 3900 })))
  assert.equal(a.topic, 'steps')
  assert.equal(a.verdict, 'Тренд веса идёт вниз, а шагов мало: 3 900 в день.')
  assert.equal(a.step.kind, 'habit')
  assert.equal(a.step.habit.name, 'Прогулка 15 минут')
})

test('she trained once of four times', () => {
  const a = say(she, diary(she, last(down, { train: [2] })))
  assert.equal(a.verdict, 'Отмечено 1 из 4 тренировок: пока вес снижается, именно они берегут мышцы.')
  assert.equal(a.step.kind, 'train')
  assert.equal(a.step.date, today)
  assert.equal(a.text, 'Следующая сегодня: «Всё тело и кардио».')
})

test('her results fall by a quarter while the weight goes down', () => {
  const weeks = down.map((w, i) => ({ ...w, reps: i > 2 ? -4 : 0 }))
  const a = say(she, diary(she, weeks))
  assert.equal(a.topic, 'strength')
  assert.equal(a.verdict, 'Вес снижается, но вместе с ним падает сила: темп пора сбавить.')
  assert.equal(a.step.kind, 'about')
  assert.equal(a.text, 'Выбери темп спокойнее, сейчас 0,5% в неделю.')
})

test('she does only cardio: squats without a weight join every training', () => {
  const cardio = {
    name: 'Кардио',
    lifts: [part('warm', 'Разминка', 10), part('cardio', 'Кардио', 30), part('cool', 'Заминка', 5)],
  }
  const goals = { ...she, week: [cardio, null, cardio, null, cardio, cardio, null] }
  const a = say(goals, diary(goals, down))
  assert.equal(
    a.verdict,
    'Кардио есть, а силовых упражнений нет: без них вместе с весом уходят и мышцы.',
  )
  assert.equal(a.step.kind, 'week')
  assert.equal(a.text, 'Добавь «Приседания без веса», 3 × 15, в каждую тренировку.')
  assert.deepEqual(
    a.step.week[2].lifts.map((l) => l.name),
    ['Разминка', 'Приседания без веса', 'Кардио', 'Заминка'],
  )
})

test('water of the cycle hides her trend: the week is not judged by the scales', () => {
  const weeks = [66, 65.6, 66.9, 65.2, 66.4].map((kg, i) => ({ ...down[i], kg }))
  const a = say(she, diary(she, weeks))
  assert.match(a.verdict, /^Вес сейчас скачет, по нему неделю не сужу/)
  assert.equal(a.step.kind, 'weigh')
  assert.ok(a.signs.every((s) => s.name !== 'Вес'))
})

test('her diary is empty: what to log and for how many days', () => {
  const a = say(she, [])
  assert.equal(a.topic, 'early')
  assert.equal(a.text, 'Взвесься утром до еды ещё 3 раза на этой неделе.')
  assert.equal(a.signs.length, 3)
})

test('at a low weight there is no word about losing more', () => {
  const goals = { ...she, about: { ...she.about, height: 178 } }
  const a = say(
    goals,
    diary(
      goals,
      down.map((w, i) => ({ ...w, kg: 57 - i * 0.3 })),
    ),
  )
  assert.doesNotMatch(a.verdict, /снижается спокойно|вниз/)
  assert.notEqual(a.aim, 'lose')
})

test('under 18 there are no calories, no protein and no weight', () => {
  const goals = { ...she, about: { ...she.about, born: 2011 } }
  const a = say(goals, diary(goals, down))
  assert.doesNotMatch(a.verdict + a.text + JSON.stringify(a.signs), /[Вв]ес(?!а»|»)|ккал|[Бб]ел/)
  assert.equal(a.signs[0].name, 'Тренировки')
})

// THE EDGES

test('he eats and trains well but weighs himself once: only the weight is left open', () => {
  const a = say(he, diary(he, all(steady, { weigh: 1 })))
  assert.equal(a.verdict, 'Тренировки по плану и белка хватает, а о весе судить рано.')
  assert.equal(a.step.kind, 'weigh')
})

test('his plan has enough for the back, but he leaves it out: do the plan, do not make it longer', () => {
  const skip = ['Австралийские подтягивания', 'Подтягивания обратным хватом', 'Подтягивания широкие']
  const a = say(he, diary(he, all(steady, { skip, reps: 0 })))
  assert.equal(a.verdict, 'Спине за неделю досталось 4 подхода, а в плане 14.')
  assert.equal(a.step.kind, 'train')
})

test('his results stand still for a month', () => {
  // Every group gets its ten sets, so the plan is not the reason.
  const more = { ...legs, lifts: legs.lifts.map((l) => ({ ...l, sets: 5 })) }
  const goals = { ...he, week: [null, push, null, pull, null, more, null] }
  const a = say(goals, diary(goals, all(steady, { reps: 0 })))
  assert.equal(a.topic, 'strength')
  assert.equal(a.verdict, 'Тренировки по плану, а результаты уже месяц стоят на месте.')
  assert.equal(a.step.kind, 'week')
})

test('her weight stands for a month with a norm at the resting energy: a walk, never less food', () => {
  const goals = { ...she, kcal: 1420, weight: 58 }
  const weeks = all(down, { kg: 65, food: [7, 1420, 118] })
  const a = say(goals, diary(goals, weeks))
  assert.match(a.verdict, /^Вес стоит/)
  assert.ok(['tasks', 'habit'].includes(a.step.kind))
})

test('the same week gets the same answer on every day of the next one', () => {
  for (const [goals, weeks] of [
    [he, steady],
    [she, down],
    [he, last(steady, { train: [1] })],
  ]) {
    const items = diary(goals, weeks)
    const answers = days(today, 7).map((on) => coach(items, goals, start, on))
    for (const { verdict, signs } of answers) {
      assert.equal(verdict, answers[0].verdict)
      assert.deepEqual(signs, answers[0].signs)
    }
  }
})

test('on Sunday evening the training of the evening is not missed yet', () => {
  const goals = { ...he, week: [null, push, null, pull, null, null, legs] }
  const items = diary(goals, last(all(steady, { train: [1, 3, 6] }), { train: [1, 3] }))
  assert.equal(coachWeek('2026-12-20', 19), start)
  assert.equal(coachWeek('2026-12-20', 12), shift(start, -7))
  assert.equal(coachWeek('2026-12-23', 12), start)
  const now = readWeek(items, goals, start, '2026-12-20').training
  assert.deepEqual([now.made, now.planned], [2, 2])
  const later = readWeek(items, goals, start, today).training
  assert.deepEqual([later.made, later.planned], [2, 3])
})

test('a new plan is not held against the week before it', () => {
  const goals = { ...he, weekSince: today }
  const a = say(goals, diary(goals, last(steady, { train: [1] })))
  assert.doesNotMatch(a.verdict, /Отмечено|догонять/)
})

test('light sets and helping muscles: what counts as a hard set', () => {
  const row = (name, ...list) => ({
    name,
    setsData: list.map(([kg, reps]) => ({ kg, reps, done: true })),
  })
  const bench = row('Жим лёжа', [20, 10], [40, 5], [60, 8], [60, 8], [60, 7])
  const best = () => ({ loaded: true, value: 76 })
  const { count, all } = hardSets([bench], best)
  assert.equal(all, 3)
  assert.equal(count.chest, 3)
  assert.equal(count.triceps, 1.5)
  // Tired sets without a weight still count, a warm-up of five push-ups does not.
  const push = row('Отжимания', [0, 5], [0, 20], [0, 14], [0, 11])
  assert.equal(hardSets([push], () => ({ loaded: false, value: 20 })).all, 3)
  assert.equal(hardSets([row('Лодочка', [0, 20])]).unknown, 1)
  assert.equal(hardSets([row('Пайк-отжимания', [0, 8])]).count.shoulders, 1)
})

test('every step that changes the plan is accepted by the server and keeps the rest', () => {
  const thin = {
    ...he,
    week: [null, push, null, { name: 'Турник', lifts: [pull.lifts[0]] }, null, null, null],
  }
  for (const [goals, weeks] of [
    [he, steady],
    [thin, all(steady, { reps: 0, train: [1, 3] })],
    [he, steady.map((w) => ({ ...w, train: [1, 3] }))],
    [she, down],
  ]) {
    const { step } = say(goals, diary(goals, weeks))
    assert.equal(step.kind, 'week')
    const saved = checkedGoals({ ...goals, ...weekPatch(goals, step.week, today) })
    const count = (week) => week.filter(Boolean).flatMap((day) => day.lifts).length
    assert.ok(count(saved.week) - count(goals.week) <= 1)
    assert.equal(saved.perWeek, goals.perWeek === 3 && goals === thin ? 2 : goals.perWeek)
    // Nothing of the old plan was changed in place.
    assert.deepEqual(goals.week[1]?.lifts?.[0]?.reps ?? 12, 12)
  }
})

test('a habit that is already there is not offered again', () => {
  const goals = { ...she, habits: [{ id: 'x', name: 'Вечерняя прогулка', days: [0], since: first }] }
  const a = say(goals, diary(goals, all(down, { steps: 3900 })))
  assert.notEqual(a.step.kind, 'habit')
})

// THE WAY TO SUMMER

test('the road leads to the next first of June', () => {
  assert.equal(summerOf('2026-12-24'), '2027-06-01')
  assert.equal(summerOf('2027-05-31'), '2027-06-01')
  assert.equal(summerOf('2027-06-01'), '2028-06-01')
})

test('his road: a plan, a real line, records and a range around the plan', () => {
  const way = wayToSummer(diary(he, steady), he, today)
  assert.equal(way.plan[0].date, first)
  assert.equal(way.plan.at(-1).date, '2027-06-01')
  assert.ok(way.plan.every((p, i) => !i || p.kg >= way.plan[i - 1].kg))
  assert.equal(way.real.length, 5)
  assert.ok(way.records.length > 0)
  // 23 weeks with 180 g each are 4.2 kg.
  assert.ok(way.low >= 76.5 && way.low < 78.5, 'low ' + way.low)
  assert.ok(way.high > 78.5 && way.high <= 80.5, 'high ' + way.high)
})

test('her road stops at the goal and never below it', () => {
  const way = wayToSummer(diary(she, down), { ...she, weight: 61 }, today)
  assert.equal(way.low, 61)
  assert.ok(way.plan.every(({ kg }) => kg >= 61))
})

test('no forecast from a standstill, a dangerous loss, an old weight or a missing goal', () => {
  const why = (goals, weeks, on = today) => {
    const way = wayToSummer(diary(goals, weeks), goals, on)
    assert.equal(way.low, null)
    return way.why
  }
  assert.equal(why(he, all(steady, { kg: 74 })), 'flat')
  assert.equal(
    why(
      she,
      [66, 65.1, 64.2, 63.3, 62.4].map((kg, i) => ({ ...down[i], kg })),
    ),
    'fast',
  )
  assert.equal(why(he, steady, '2027-01-20'), 'old')
  assert.equal(why({ ...he, weight: null, pace: null }, steady), 'goal')
  assert.equal(wayToSummer([], he, today), null)
  assert.equal(
    wayToSummer(diary(she, down), { ...she, about: { ...she.about, born: 2011 } }, today),
    null,
  )
})
