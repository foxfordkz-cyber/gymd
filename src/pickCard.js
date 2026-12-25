// Which coaching card fits a diary. The cards: src/cards/*.json, how they are written: docs/cards.md.
// A card is chosen only when every one of its conditions is true. A signal the diary does not know is
// absent, and a card that needs it stays silent.

// The more exact card wins, so every signal of its conditions counts. The state of the day goes first (a
// planned test, little time, a break), then the skill the person chose. Pain goes before everything, then
// what the person said, then a pregnancy or an illness. The season comes last.
export const WEIGHT = {
  ...{ pain: 20, painLevel: 20, today: 10, said: 10, flag: 9 },
  ...{ painFreeDays: 6, cycleDay: 6, dayKcalAgainstNorm: 6, minutesToday: 4, wants: 4 },
  ...{ missedTrainings: 3, doneCard: 3, dish: 3, sleepHours: 3, lastNightHours: 3 },
  ...{ name: 2, stepsPerDay: 2, eatingOutPerWeek: 2, sweetDays: 2, month: 0 },
  // Between two cards about one set, the one that also knows how often the person trains.
  trainingsPerWeek: 1.1,
}
// Whoever eats far below the norm eats first and then trains harder.
const FAR_BELOW = 5
// They go beside a training, so without a question about them they come after the tasks.
const ASIDE = ['warmup', 'technique', 'habit']

// Signals of one exercise. A card without them is about the whole day.
export const OF_LIFT = [
  ...['name', 'exercise', 'muscle', 'lastReps', 'bestSeconds', 'sets', 'setFeel', 'sameResultFor'],
  ...['weeklySetsForMuscle', 'orderInTraining', 'heavier', 'daysSinceMuscle'],
]
// How much a muscle got is no result of one exercise: such a card stands without a name of a lift.
const OF_MUSCLE = ['muscle', 'weeklySetsForMuscle', 'daysSinceMuscle']
// «Раздели мышцу на два дня» has to say which one.
export const aboutLift = ({ id, when }) =>
  id === 'training-once-a-week' ||
  when.some(({ signal }) => OF_LIFT.includes(signal) && !OF_MUSCLE.includes(signal))

// Together with the goal to lose weight each of these belongs to a doctor, not to a card.
export const CARE = ['pregnancy', 'under18', 'lowWeight', 'eatingDisorder']
const ABOUT_WEIGHT = ['food', 'fatloss', 'cardio']
// These three say exactly that: no diet now, ask your doctor. They are no tasks, nothing is counted.
export const DOCTOR_CARDS = ['food-no-loss-now', 'food-no-diet-pregnancy', 'food-no-diet-under18']
// Words that nobody takes as a task and that no diary counts: «stop, to a doctor today».
export const ONLY_WORDS = [...DOCTOR_CARDS, 'recovery-pain-strong', 'recovery-pain-chest']
// Their words are about a pregnancy, a mother who nurses gets only what the flag closes.
const PREGNANT_ONLY = ['recovery-pregnancy-walk', 'recovery-pregnancy-pain']
// Meals, water, coffee or a training at an hour of the day: wrong for somebody who eats and drinks only
// between sunset and dawn. tests/health.mjs looks for such words in every card.
export const BY_DAY = [
  ...['food-gain-low-appetite', 'food-evening-hunger', 'food-evening-snack', 'food-sweets-daily'],
  ...['food-protein-four-meals', 'food-food-around-training', 'food-caffeine-training'],
  ...['food-water-glass', 'food-below-norm', 'food-hungry-at-norm', 'food-vegetables-300'],
  ...['food-samsa-lunch', 'food-day-above-norm', 'food-weekend-above', 'food-protein-no-meat'],
  ...['food-feast', 'recovery-last-coffee', 'recovery-steps-brisk', 'recovery-after-bad-night'],
  'recovery-two-minutes',
]
const says = (signals, word) => [signals.said].flat().includes(word)
export const forDoctor = ({ goal, flags = [] }) => goal === 'lose' && flags.some((x) => CARE.includes(x))
// Cards of other areas whose task speaks of the norm of food or of the weight too.
const NAME_THE_NORM = ['recovery-empty-mornings', 'recovery-first-week', 'recovery-missed-periods']
export const aboutWeight = ({ id, area, task }) =>
  ABOUT_WEIGHT.includes(area) ||
  task.kind === 'food' ||
  id.startsWith('food-') ||
  NAME_THE_NORM.includes(id)

export function holds({ signal, op, value }, signals) {
  const own = signals[signal]
  if (own === undefined || own === null) return false
  // Some signals are lists: the flags of a person, the cards that are done.
  if (Array.isArray(own)) return own.some((x) => [value].flat().includes(x))
  if (op === 'in') return value.includes(own)
  if (op === '=') return own === value
  if (op === '!=') return own !== value
  if (op === '<') return own < value
  if (op === '<=') return own <= value
  if (op === '>') return own > value
  return op === '>=' && own >= value
}

const weigh = (when, signal) =>
  signal === 'kcalAgainstNorm' && when.some((w) => w.signal === signal && w.op[0] === '<' && w.value < 0)
    ? FAR_BELOW
    : (WEIGHT[signal] ?? 1)

// A signal counts once, also when a card asks for a range of it.
export const scoreOf = ({ when }, known = () => true) =>
  [...new Set(when.filter(known).map(({ signal }) => signal))].reduce(
    (sum, signal) => sum + weigh(when, signal),
    0,
  )

// Whoever is new has not learned the movements yet: maximal tests stay closed.
// `unsure` holds what nobody can rule out: without an age a person may be a teenager.
export const closedBy = (person, signals) => [
  ...(person.flags ?? []),
  ...(person.unsure ?? []),
  ...(signals.pain ? ['pain'] : []),
  ...(person.level === 'new' ? ['beginner'] : []),
]

// The person this card is written for. `doctor`: may the cards that send to a doctor come too?
export function meant(card, person, signals, doctor = false) {
  const closed = closedBy(person, signals)
  return (
    card.goals.includes(person.goal) &&
    card.level.includes(person.level) &&
    [person.place].flat().some((place) => card.place.includes(place)) &&
    !card.notFor.some((x) => closed.includes(x)) &&
    !(says(signals, 'ramadan') && BY_DAY.includes(card.id)) &&
    !(person.nursing && PREGNANT_ONLY.includes(card.id)) &&
    !(forDoctor(person) && aboutWeight(card) && !(doctor && DOCTOR_CARDS.includes(card.id)))
  )
}

const byWorth = (a, b) =>
  a.aside - b.aside || a.rank - b.rank || b.score - a.score || a.order - b.order || a.i - b.i

function fitting(cards, { person, signals: diary, asks }, { rank = 0, order = 0, doctor } = {}) {
  const signals = { ...diary, flag: person.flags ?? [] }
  return cards.flatMap((card, i) =>
    (!asks || card.area === asks) &&
    meant(card, person, signals, doctor) &&
    card.when.every((w) => holds(w, signals))
      ? [
          {
            card,
            score: scoreOf(card),
            aside:
              !asks && ASIDE.includes(card.area) && !card.when.some(({ signal }) => signal === 'today'),
            // A break or a short night is about the whole day, whatever exercise it is asked of.
            rank: card.when.some(({ signal }) => !OF_LIFT.includes(signal) && WEIGHT[signal] >= 3)
              ? 0
              : rank,
            order,
            i,
          },
        ]
      : [],
  )
}

// All cards that fit, the best first.
export const pick = (cards, situation) =>
  fitting(cards, situation)
    .sort(byWorth)
    .map(({ card }) => card)
// Both files together, the best first: what a person sees when only one card may stand there. The words for
// a doctor belong to it. The same order as in the check script of the authors (tests/cards/check.mjs).
export const pickOne = ({ training, food }, situation) =>
  fitting([...training, ...food], situation, { doctor: true }).sort(byWorth)[0]?.card ?? null
// What a person reads whose weight belongs to a doctor, or null when no card is written for it.
export const adviceFor = (food, person, signals = {}) =>
  fitting(
    food.filter(({ id }) => DOCTOR_CARDS.includes(id)),
    { person: { ...person, goal: 'lose' }, signals },
    { doctor: true },
  ).sort(byWorth)[0]?.card ?? null

// The same for a whole diary: every exercise is a situation of its own, and every card stays with the
// exercise it fits best. The exercise that needs help goes first: a large muscle that stands still or a set
// that did not work out, then a small one, then what goes well.
const LARGE = ['chest', 'back', 'legs']
const STANDS = 4
export const needOf = ({ setFeel, sameResultFor, muscle }) =>
  (setFeel === 'failed' || sameResultFor >= STANDS ? 0 : 2) + (LARGE.includes(muscle) ? 0 : 1)

export function pickAll(cards, { person, situations }, allowed = () => true, doctor = false) {
  const open = cards.filter(allowed)
  const seen = new Set()
  return situations
    .flatMap(({ lift, signals }, i) =>
      fitting(open, { person, signals }, { rank: needOf(signals), order: i, doctor }).map((found) => ({
        ...found,
        lift,
        signals,
      })),
    )
    .sort(byWorth)
    .filter(({ card }) => !seen.has(card.id) && seen.add(card.id))
    .map(({ card, lift, signals }) => ({ card, lift: aboutLift(card) ? lift : null, signals }))
}

// One card of each file: a training task must not push out sleep or food. When the body needs rest or a
// doctor, there is no training beside it.
export const needsRest = (card) => card.task.kind === 'rest' || card.area === 'pain'
export function pair({ training, food }, situation) {
  const [second = null] = pick(food, situation)
  const [first = null] = pick(training, situation)
  return {
    training: second && needsRest(second) ? null : first,
    food: second,
    doctor: forDoctor(situation.person),
  }
}
