// A plan in Kazakh in the words that the diary keeps. The diary is in Russian and every screen shows it
// in the language of the person, so an exercise has one history and two people can read one plan. What
// the site does not know stays the way it was written.
import { byId, emptyHanded, findExercise } from './catalog.js'
import { kazakhPart, russianAmount, russianNote, russianPart, trainingName } from './kazakh.js'
import { russianLift } from './kazakhLifts.js'
import { PARTS, append, partAmount, readPart } from './parts.js'
import { joined } from './weekText.js'

// "Жүгіру жолында 20 минут" is a machine of the catalogue.
function partOf(name) {
  const machine = russianLift(name, (id) => (byId(id)?.cardio ? byId(id) : null))
  const part = russianPart(name)
  return machine && (!part || part.detail)
    ? { ...machine, detail: name.trim().split(' ').length > 2 }
    : part
}

function inDiary({ name, volume, note, ...lift }) {
  const known = lift.part ? partOf(name) : russianLift(name, byId)
  // "Жатып гантель көтеру" is not only «Жим лёжа», so its own words go into the note.
  const words = known?.detail ? joined(name, note) : note && russianNote(note)
  return {
    ...lift,
    name: known?.name ?? name,
    ...(volume && { volume: russianAmount(volume) }),
    ...(words && { note: words }),
  }
}

// «Приседания» on a day at home are squats without a barbell. They get a history of their own and no
// field for the weight. What names a weight or a tool stays as it is.
function atHome(lift) {
  const words = `${lift.volume ?? ''} ${lift.note ?? ''}`
  if (lift.part || /\d\s*(?:кг|kg)|штанг|гантел|гир(?!ек)/i.test(words)) return lift
  const bare = emptyHanded(lift.name)
  if (bare?.load !== 'body' || findExercise(lift.name).load === 'body') return lift
  return { ...lift, name: bare.name }
}

// "Жаяу жүру 30 минут" on a day of rest. A thing with more words than that stays as it is.
function thingInDiary(thing) {
  const steps = /^(\d[\d\s]*)қадам\p{L}*$/iu.exec(thing.name)
  if (steps) return { ...thing, name: steps[1].trim() + ' шагов' }
  const part = kazakhPart(thing.name.replace(/^\d+\s*мин\p{L}*\s+/iu, '')) && readPart(thing.name)?.part
  const known = part && !part.note && partOf(part.name)
  if (!known || known.detail) return thing
  // Without a training there is nothing to cool down from.
  const name = known.name === PARTS.cool ? 'Растяжка' : known.name
  return { ...thing, name: [name, partAmount(part)].filter(Boolean).join(' ') }
}

export const inDiaryWords = ({ days, things, ...found }) => ({
  ...found,
  days: days.map(({ name, lifts, home, ...day }) => {
    const own = []
    for (const lift of lifts) append(own, home ? atHome(inDiary(lift)) : inDiary(lift))
    const title = trainingName(name)
    const known = !home || title.startsWith('Дома')
    return { ...day, name: (known ? title : 'Дома: ' + title).slice(0, 40), lifts: own }
  }),
  // "Серуендеу 30 минут" and "Жаяу жүру 30 минут" are one thing on the days of both.
  things: things.map(thingInDiary).reduce((all, thing) => {
    const same = all.find((t) => t.name === thing.name)
    if (!same) return [...all, thing]
    const days = [...new Set([...same.days, ...thing.days])].sort()
    return all.map((t) => (t === same ? { ...t, days } : t))
  }, []),
})
