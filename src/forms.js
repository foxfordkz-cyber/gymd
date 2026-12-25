// The same movement one step harder or easier: the screen of the set names it, the coach offers it for the
// plan. Rules and sources: docs/coach.md.
import { findExercise } from './catalog.js'
import { LEAST_REPS } from './feel.js'

// From here on more repetitions without a weight train patience, the next form trains strength.
const UPPER = ['chest', 'upper-back', 'deltoids', 'triceps', 'biceps']
export const topReps = (name) => (findExercise(name)?.main.some((m) => UPPER.includes(m)) ? 15 : 20)
// The first repetitions of a harder form. A whole body on two arms is the largest step.
const firstReps = (name) => (['pullup', 'dips'].includes(findExercise(name)?.id) ? 5 : 8)

const HARDER = {
  pushup: 'Неравномерные отжимания',
  aussie: 'Подтягивания',
  airsquat: 'Казачьи приседания',
  airlunge: 'Болгарские выпады без веса',
  benchdip: 'Отжимания на брусьях',
  crunch: 'Складка',
  floorbridge: 'Ягодичный мост на одной ноге без веса',
  stepcalf: 'Подъёмы на носки на одной ноге без веса',
}
// Three seconds down, when the next form is in the plan already or does not exist.
const SLOW = {
  pullup: 'Подтягивания медленно',
  pushup: 'Отжимания медленно',
  uneven: 'Неравномерные отжимания медленно',
  dips: 'Отжимания на брусьях медленно',
  benchdip: 'Обратные отжимания медленно',
  aussie: 'Австралийские подтягивания медленно',
  pike: 'Отжимания уголком медленно',
  legraise: 'Подъём ног в висе медленно',
  airlunge: 'Выпады без веса медленно',
  cossack: 'Казачьи приседания медленно',
  vup: 'Складка медленно',
}
const SLOW_NOTE = 'Опускайся 3 секунды'
const EASIER = {
  pushup: 'Отжимания с колен',
  uneven: 'Отжимания',
  pike: 'Отжимания',
  pullup: 'Австралийские подтягивания',
  dips: 'Обратные отжимания',
  cossack: 'Приседания без веса',
  vup: 'Скручивания',
}
const KNEES = /с колен|knee/i
const LIGHT = /с колен|от стены|от опоры|knee|wall|incline/i
const SLOWLY = /медленно$/i
const ONE_LEG = /на одной ноге без веса$/i

const pick = (names, name, free) => names.find((n) => n && n !== name && free(n)) ?? null

// `free(name)` says whether a form may be offered: it is not in the plan and spares what hurt lately.
export function harderForm(name, free = () => true) {
  const id = findExercise(name)?.id
  if (id === 'pushup' && LIGHT.test(name)) return pick(['Отжимания'], name, free)
  return pick([HARDER[id], !SLOWLY.test(name.trim()) && SLOW[id]], name, free)
}
// `did` is what came out: who does five from the knees goes on with fewer repetitions.
export function easierForm(name, free = () => true, did = 0) {
  const item = findExercise(name)
  if (item && (SLOWLY.test(name.trim()) || ONE_LEG.test(name.trim())))
    return pick([item.name], name, free)
  if (KNEES.test(name)) return did < LEAST_REPS ? pick(['Отжимания от опоры'], name, free) : null
  return LIGHT.test(name) ? null : pick([EASIER[item?.id]], name, free)
}

// A barbell cannot be lighter than its empty bar. The same movement with dumbbells can.
const NO_BAR = {
  bench: 'Жим гантелей лёжа',
  squat: 'Гоблет-приседания',
  ohp: 'Жим гантелей сидя',
  row: 'Тяга гантели одной рукой',
  rdl: 'Румынская тяга с гантелями',
  deadlift: 'Румынская тяга с гантелями',
  closegrip: 'Жим гантелей узким хватом',
  french: 'Французский жим с гантелями',
  thrust: 'Ягодичный мост без веса',
}
export const withoutBar = (name, free = () => true) => {
  const item = findExercise(name)
  return item?.load === 'barbell' ? pick([NO_BAR[item.id]], name, free) : null
}

const MOST_SETS = 5
// How an exercise of the plan changes when another form takes its place: fewer repetitions and one set more
// for a harder one, the same numbers for an easier one or one with dumbbells.
export const asForm = (lift, name, harder) => ({
  name,
  kg: undefined,
  note: SLOWLY.test(name) ? SLOW_NOTE : undefined,
  ...(harder && {
    sets: Math.min(MOST_SETS, lift.sets + 1),
    reps: Math.min(firstReps(name), Math.max(4, Math.round(lift.reps * 0.6))),
  }),
})
