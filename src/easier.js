// A lighter week and a pause for a place that hurts. `goals.ease` lies over the plan between two dates,
// the plan itself is never rewritten: with the last day, or with one tap, everything is as before.
import { findExercise } from './catalog.js'
import { remembered } from './lifting.js'
import { exercise } from './names.js'

export const EASY_DAYS = 7

const TRUNK = ['abs', 'obliques']
// Which muscles a place works with: `main` in the exercises for them, `help` also where they only help.
const WORK = {
  neck: { main: ['neck', 'deltoids'], help: ['trapezius'] },
  shoulder: { main: ['chest', 'upper-back', 'trapezius'], help: ['deltoids'] },
  elbow: { main: [], help: ['biceps', 'triceps', 'forearm'] },
  wrist: { main: ['chest', 'deltoids'], help: ['biceps', 'triceps', 'forearm'] },
  back: { main: [], help: ['lower-back'] },
  hip: { main: ['quadriceps', 'hamstring', 'gluteal', 'adductors'], help: [] },
  knee: { main: ['quadriceps', 'hamstring', 'adductors'], help: [] },
  ankle: { main: ['calves', 'quadriceps'], help: [] },
}
// What the muscles do not say. Hands on the floor with a bent wrist, arms overhead on a bar, hips that
// lift the legs or the whole trunk, a loaded or turning back, a head held off the floor. The sources:
// docs/coach.md.
const ALSO = {
  neck: ['crunch', 'vup', 'hollow'],
  shoulder: ['legraise'],
  wrist: ['climber', 'shouldertap'],
  back: ['thrust', 'twist', 'legraise', 'vup', 'rower'],
  hip: ['legraise', 'vup', 'lsit', 'hollow', 'climber', 'rower'],
  knee: ['rower'],
}
// A full sit-up pulls at the back, a crunch leaves it on the floor. Both are one exercise here.
const SITUPS = /(^|[^а-яё])сит.?ап|sit.?up/i
// Exercises of many plans that the catalogue does not have: what they work with, by the same pages.
const BESIDE = [
  [/тяг\S* .*к подбородк|протяжк|upright row/, ['deltoids'], ['trapezius', 'biceps']],
  [/жим\S* арнольд|arnold/, ['deltoids'], ['triceps']],
  [/(мах|подъем|фронтальн).*перед собой|фронтальн\S* (мах|подъем)|front raise/, ['deltoids'], []],
  [/пул.?овер|pull.?over/, ['chest'], ['upper-back']],
  [/трастер|thruster/, ['quadriceps', 'gluteal', 'deltoids'], ['lower-back', 'triceps', 'calves']],
  [/гуд.?морнинг|доброе утро|good.?morning/, ['gluteal', 'hamstring', 'lower-back'], []],
  [/пистолетик|pistol/, ['quadriceps', 'gluteal'], ['hamstring']],
  [/подъем\S* (прямых )?ног (лежа|из положения лежа)|lying leg raise/, ['abs'], [], ['hip', 'back']],
  // On all fours the weight stands on the knee.
  [/разгиб\S* (ног|бедр).*(колен|четверен)|donkey kick/, ['gluteal'], ['hamstring'], ['knee']],
]
function beside(name) {
  const key = exercise(name)
  const [, main, help, also = []] = BESIDE.find(([names]) => names.test(key)) ?? []
  return main && { main, help, also }
}
// Running and jumping hit the foot, the knee and the hip. A bicycle does not.
const JUMPS =
  /бег|дорож|пробеж|спринт|скакал|пры[жг]|джамп|бёрпи|берпи|футбол|баскетбол|волейбол|ж[үу]г[іи]р|сек[іи]р|\brun|sprint|\bjog|jump|skip|^rope$|treadmill|burpee|football|basketball/i
const LEGS = ['hip', 'knee', 'ankle']
// A pause for a leg that hurts: nobody is asked to walk on it.
export const restsLegs = (ease, date) =>
  !!ease?.places?.some((place) => LEGS.includes(place)) && date >= ease.since && date <= ease.until

// Does this exercise load the place? Of a name that the site does not know nothing can be said.
export function loads(name, place) {
  if (LEGS.includes(place) && JUMPS.test(name)) return true
  if (place === 'back' && SITUPS.test(name)) return true
  const item = findExercise(name) ?? beside(name)
  if (ALSO[place]?.includes(item?.id) || item?.also?.includes(place)) return true
  if (!item || item.cardio) return false
  const { main, help } = WORK[place]
  // Holding the trunk is no work for the legs.
  if (LEGS.includes(place) && item.main.every((m) => TRUNK.includes(m))) return false
  return (
    item.main.some((m) => main.includes(m) || help.includes(m)) ||
    item.help.some((m) => help.includes(m))
  )
}

// Does an exercise leave all these places alone?
export const spares = (name, places) => !places.some((place) => loads(name, place))

const fewer = (sets) => Math.ceil(sets / 2)
// "3 × 8–10" keeps its repetitions, "12–10–8" its first sets. Other words stay as they are.
function lighter(lift) {
  if (lift.part) return lift
  const sets = fewer(lift.sets)
  const next = { ...lift, sets }
  if (!lift.volume) return next
  const steps = lift.volume.split(/\s*[-–—/,]\s*/)
  if (steps.length === lift.sets && lift.sets > 2 && steps.every((n) => /^\d+$/.test(n)))
    next.volume = steps.slice(0, sets).join('–')
  else next.volume = lift.volume.replace(/^\d+(?=\s*[×xх*]\s*\d)/i, sets)
  return next
}

// A warm-up stays, without the running and jumping in it. The words of a plan stand there as sentences.
function calm(lift, places) {
  if (!places.some((place) => LEGS.includes(place))) return lift
  if (JUMPS.test(lift.name)) return null
  if (!JUMPS.test(lift.note ?? '')) return lift
  const note = lift.note.split('. ').filter((words) => !JUMPS.test(words))
  return { ...lift, note: note.length ? note.join('. ') : undefined }
}

// A day under the pause. Without its exercises only cardio can keep it, a warm-up alone is a rest.
const without = (day, places) => {
  const hurts = (name) => places.some((place) => loads(name, place))
  if (!day.lifts.length) return hurts(day.name) ? null : day
  const lifts = day.lifts
    .map((lift) =>
      lift.part === 'warm' || lift.part === 'cool' ? calm(lift, places) : hurts(lift.name) ? null : lift,
    )
    .filter(Boolean)
  return lifts.some((lift) => !lift.part || lift.part === 'cardio') ? { ...day, lifts } : null
}
const under = remembered((day, light, places) => {
  const rest = places.length ? without(day, places) : day
  return rest && light ? { ...rest, lifts: rest.lifts.map(lighter) } : rest
})

// The day as it is trained on this date. The same day gives the same object, so a page does not redraw.
export const eased = (ease, date, day) =>
  day && ease && date >= ease.since && date <= ease.until
    ? under(day, !!ease.light, ease.places ?? [])
    : day
