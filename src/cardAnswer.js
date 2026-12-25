// At most three coaching cards for a question: its words choose the subject, the diary chooses the card. A
// condition that the diary proves wrong closes a card. One that only the person knows («how long do you hang»)
// is said together with the card, never guessed. Rules: docs/cards.md.
import { cardTopics } from './cardTopics.js'
import { amountOf, coachOnSame, lastOf, mustStayCalm, raises } from './cardWeek.js'
import { num } from './day.js'
import { aboutLift, aboutWeight, adviceFor, forDoctor, holds, meant, scoreOf } from './pickCard.js'
import { SKILLS, familyOf, muscleOf, signalsOf } from './signals.js'

const MANY = 3
// Subjects about the weight of the body.
export const BODY = ['loses', 'gains', 'thin']
const line = (family, ...ids) => ids.map((id) => `training-${family}${id}`)
const MUSCLE = (name, ...ids) => ({ signals: { muscle: name }, ids: line('', ...ids) })
const FOOD_FALLS = ['food-stall-steps-fell', 'food-stall-4-weeks', 'food-stall-exact-week']
const FIRST_WRITE = ['food-weigh-three-mornings', 'food-log-full-week']

// What a subject says for sure (`signals`), which exercise it is about, its cards and what may stand beside them.
const SUBJECT = {
  pullup: {
    wants: 'pullup',
    ids: line(
      'pullup-',
      ...['hang', 'lowering', 'singles', 'three-to-ten', 'ten-to-twenty', 'daily-steps'],
    ),
    also: ['training-form-pull-up'],
  },
  dip: {
    wants: 'dip',
    ids: line('dip-', 'support', 'lowering', 'every-minute'),
    also: ['training-form-dip'],
  },
  pushup: {
    wants: 'pushup',
    ids: line(
      '',
      ...['push-up-from-knees', 'push-up-five-to-fifteen', 'push-up-fifteen-to-thirty'],
      ...['harder-push-up', 'form-push-up'],
    ),
  },
  handstand: {
    wants: 'handstand',
    ids: line('', 'handstand-wall', 'handstand-float', 'hold-stalled'),
    also: ['training-warm-up-wrists'],
  },
  pistol: {
    wants: 'pistol',
    ids: line('', 'pistol-bottom', 'pistol-pause'),
  },
  lsit: { wants: 'lsit', ids: line('', 'l-sit-start', 'l-sit-one-leg', 'hold-stalled') },
  lever: {
    wants: 'lever',
    ids: line('', 'front-lever-tuck', 'front-lever-next', 'hold-stalled'),
  },
  planche: {
    wants: 'planche',
    ids: line('planche-', 'lean', 'next'),
    also: ['training-warm-up-wrists'],
  },
  muscleup: {
    wants: 'muscleup',
    ids: line('', 'muscle-up-base', 'muscle-up-transition'),
  },
  // Whoever asks about the movement gets it, also after years of training.
  form: {
    ignore: ['trainingWeeks'],
    ids: line(
      'form-',
      ...['push-up', 'pull-up', 'squat', 'romanian', 'deadlift', 'bench', 'overhead', 'row'],
      ...['split-squat', 'hip-thrust', 'dip'],
    ),
  },
  stall: {
    ids: line(
      '',
      ...['stall-two-weeks', 'stall-four-weeks', 'stall-six-weeks', 'add-set', 'too-many-sets'],
      ...['few-sets', 'failed-twice', 'failed-once', 'order-first', 'rest-three-minutes'],
      ...['film-set', 'hold-stalled', 'add-weight', 'add-rep', 'light-dumbbells'],
    ),
  },
  // The app has no goal «strength», the question says it.
  strong: {
    ids: line(
      '',
      ...['daily-strength', 'stall-six-weeks', 'stall-four-weeks', 'failed-twice', 'add-weight'],
      ...['add-set', 'add-rep'],
    ),
  },
  // On the day the coach himself speaks about a weight that falls too fast, here his card gives the reason.
  fast: { ids: ['food-fall-too-fast', 'food-fall-fast-at-norm', 'food-gain-too-fast'] },
  loses: { ids: [...FOOD_FALLS, 'food-stall-2-weeks', 'food-weekend-above', ...FIRST_WRITE] },
  thin: {
    ids: [
      ...FOOD_FALLS,
      'food-stall-2-weeks',
      'food-weekend-above',
      ...FIRST_WRITE,
      'food-goal-10-percent',
    ],
  },
  gains: {
    ids: [
      'food-gain-stands',
      'food-gain-low-appetite',
      'food-gain-start',
      'food-gain-strong',
      ...FIRST_WRITE,
    ],
  },
  bulk: {
    ids: [
      'food-gain-stands',
      'food-gain-start',
      'food-gain-strong',
      'food-gain-low-appetite',
      'food-protein-four-meals',
    ],
  },
  time: { ids: line('', 'minimum', 'pairs', 'week-density'), also: ['training-warm-up-five'] },
  pause: { ids: line('', 'rest-ninety', 'rest-three-minutes') },
  protein: { ids: ['food-protein-in-deficit', 'food-protein-shop', 'food-protein-four-meals'] },
  noMeat: {
    ...{ signals: { said: 'noMeat' }, ignore: ['proteinPerKg'] },
    ids: ['food-protein-no-meat'],
  },
  hungry: {
    signals: { said: 'hungry' },
    ids: ['food-hungry-at-norm', 'food-below-norm', 'food-evening-hunger', 'food-fibre-steps'],
  },
  evening: { ids: ['food-evening-hunger', 'food-evening-snack', 'food-hungry-at-norm'] },
  sweets: { ids: ['food-sweets-daily'] },
  sleep: {
    ids: [
      'recovery-after-bad-night',
      'recovery-sleep-30-minutes',
      'recovery-sleep-regular',
      'recovery-last-coffee',
      'recovery-late-training',
    ],
  },
  coffee: { signals: { said: 'askCaffeine' }, ids: ['food-caffeine-training', 'recovery-last-coffee'] },
  steps: { ids: ['recovery-steps-plus-3000', 'recovery-steps-brisk', 'food-stall-steps-fell'] },
  run: { signals: { exercise: 'run' }, ids: ['recovery-run-start', 'recovery-cardio-with-strength'] },
  cardio: {
    signals: { said: 'cardioChoice' },
    ids: ['recovery-intervals-or-steady', 'recovery-cardio-with-strength'],
  },
  creatine: { signals: { said: 'askSupplements' }, ids: ['food-creatine'] },
  around: { signals: { said: 'foodAroundTraining' }, ids: ['food-food-around-training'] },
  sore: { signals: { said: 'sore' }, ids: ['recovery-sore-muscles'] },
  exams: { signals: { said: 'exams' }, ids: ['recovery-exam-weeks'] },
  feast: { signals: { said: 'feast' }, ids: ['food-feast', 'food-winter-holidays'] },
  ramadan: { signals: { said: 'ramadan' }, ids: ['food-ramadan-training'] },
  stiff: { signals: { said: 'stiff' }, ids: ['recovery-stretch-lasting'] },
  chest: MUSCLE('chest', 'chest-gym', 'chest-home'),
  back: MUSCLE('back', 'back-bar-gym', 'back-home'),
  shoulders: MUSCLE('shoulders', 'shoulders'),
  arms: MUSCLE('arms', 'arms'),
  legs: MUSCLE('legs', 'legs-gym', 'legs-home'),
  glutes: MUSCLE('glutes', 'glutes-gym', 'glutes-home'),
  abs: MUSCLE('abs', 'abs', 'plank-too-long'),
  plan: {
    ids: line('plan-', 'two-days', 'three-days', 'four-days', 'five-days').concat(
      'training-full-body-daily',
    ),
  },
  warmup: {
    ignore: ['trainingWeeks', 'sameResultFor'],
    ids: line('warm-up-', 'general', 'ramp', 'five'),
  },
  back2: {
    ids: [
      ...line('back-after-', 'week', 'two-weeks', 'month'),
      'recovery-after-illness',
      'recovery-missed-two',
    ],
  },
  start: {
    ids: [
      'recovery-first-week',
      'recovery-two-minutes',
      'recovery-when-and-where',
      'recovery-empty-and-underfed',
    ],
  },
  water: { ids: ['food-water-glass'] },
  fibre: { ids: ['food-fibre-steps', 'food-vegetables-300'] },
  iron: { ids: ['food-iron-food'] },
  calcium: { ids: ['food-calcium-food'] },
  salt: { ids: ['food-salt-half'] },
  vitamin: { ids: ['food-vitamin-d-winter'] },
  cafe: { ids: ['food-eating-out'] },
  together: { signals: { peopleTogether: 2 }, ids: ['recovery-train-together', 'food-one-dinner'] },
  period: { signals: { said: 'heavyPeriods' }, ids: ['recovery-heavy-periods'] },
  // What day of the cycle it is says the question, the diary is never asked.
  before: { signals: { cycleDay: 25 }, ids: ['recovery-cycle-weight'] },
  firstDays: {
    ...{ signals: { cycleDay: 1 }, ignore: ['setFeel', 'trainingsPerWeek'] },
    ids: ['recovery-cycle-first-days'],
  },
  test: {
    signals: { today: 'test' },
    ids: line('', 'warm-up-test', 'test-young'),
  },
  light: {
    signals: { heavier: 'no', setFeel: 'easy' },
    ids: line('', 'light-dumbbells', 'one-leg'),
  },
}
export const SUBJECT_CARDS = Object.values(SUBJECT).flatMap(({ ids, also = [] }) => [...ids, ...also])
// The words of care of a question bring one checked card each.
export const CARE_CARDS = {
  fever: 'recovery-fever',
  cold: 'recovery-light-cold',
  periodPain: 'recovery-period-pain',
  noPeriod: 'recovery-missed-periods',
}

// What a person can answer without a diary. A card may stand with such a condition open, it is said then.
export const ASKED = {
  lastReps: 'повторов в подходе',
  bestSeconds: 'секунд в удержании',
  restSeconds: 'секунд отдыха между подходами',
  minutesToday: 'минут на тренировку',
  caffeineHour: 'последний кофе',
  trainingHour: 'тренировка',
  bedtimeSpread: 'часов разницы между отбоями',
  eatingOutPerWeek: 'раз в неделю вне дома',
  eveningKcalShare: 'процентов еды вечером',
  breakfastProtein: 'г белка на завтрак',
  sleepHours: 'часов сна',
  stepsPerDay: 'шагов в день',
  proteinPerKg: 'г белка на кг веса',
}
const HOURS = ['caffeineHour', 'trainingHour']
// The numbers of the diary that a card looked at.
export const FACTS = {
  lastReps: 'Повторов в лучшем подходе',
  bestSeconds: 'Секунд в удержании',
  sameResultFor: 'Тренировок без роста',
  weeklySetsForMuscle: 'Подходов на мышцу в неделю',
  trainingsPerWeek: 'Тренировок в неделю',
  missedTrainings: 'Пропущено тренировок',
  minutesToday: 'Минут на тренировку',
  proteinPerKg: 'Белка на кг веса, г',
  kcalAgainstNorm: 'Калорий против нормы, %',
  weekendKcalAgainstNorm: 'Выходные против нормы, %',
  kcalLoggedDays: 'Дней с полной записью еды',
  weightTrendPercentPerWeek: 'Вес за неделю, %',
  weightWeeks: 'Недель со взвешиваниями',
  weighIns: 'Взвешиваний за неделю',
  mealsPerDay: 'Приёмов пищи в день',
  sweetDays: 'Дней со сладким',
  sleepHours: 'Часов сна',
  lastNightHours: 'Часов сна прошлой ночью',
  stepsPerDay: 'Шагов в день',
  stepsChangePercent: 'Шаги против прошлого месяца, %',
  fibre: 'Клетчатки в день, г',
  vegetables: 'Овощей и фруктов в день, г',
  calcium: 'Кальция в день, мг',
  sodium: 'Натрия в день, мг',
  ironShare: 'Железа от нормы, %',
  water: 'Воды в день, мл',
}

// --- the words of the question ---

const HANGING = ['pullup', 'dip']
const COUNTED = [...HANGING, 'pushup']
const LEARN =
  /науч|перв(?:ое|ый)|с нуля|не могу|не умею|не получа|ни раз|ни одно|освоить|уйрен|алмаймын|бир де/
const COUNT = [
  [/полчаса|жарты сагат/, 30],
  [/двадцат|жиырма/, 20],
  [/пятнадцат|он бес/, 15],
  [/десят|он минут/, 10],
]
const minutesOf = (said) =>
  Number(/(\d{1,3}) ?мин/.exec(said)?.[1]) || COUNT.find(([words]) => words.test(said))?.[1]
const daysOf = (said) => {
  const n = Number(/(?:^| )([1-7]) ?(?:раз|дн|рет|кун)/.exec(said)?.[1])
  return n || undefined
}

// The exercise in the question. All words of an exercise of the diary, then a clear name of the catalogue,
// then «жим» or «тяга»: of those in the diary the one that stands still the longest.
const HEAD = [
  [/жим[а-я]* ног/, 'Жим ногами'],
  [/жим[а-я]* (?:стоя|над голов|вверх)|армейск/, 'Жим стоя'],
  [/жим[а-я]* леж/, 'Жим лёжа'],
  [/румын/, 'Румынская тяга'],
  [/станов/, 'Становая тяга'],
  [/подтяг|подтян|тартыл/, 'Подтягивания'],
  [/брус/, 'Отжимания на брусьях'],
  [/выпад/, 'Выпады'],
  [/планк/, 'Планка'],
  [/бицепс/, 'Сгибания на бицепс'],
  [/ягодичн[а-я]* мост/, 'Ягодичный мост'],
]
const LOOSE = [
  [/(?:^| )жим/, 'Жим лёжа'],
  [/отжим|отжат|итерил/, 'Отжимания'],
  [/тяг[аиуе]/, 'Тяга штанги в наклоне'],
  [/присед|отырып/, 'Приседания'],
]
const stem = (word) => word.slice(0, Math.max(3, Math.min(6, word.length - 1)))
const wordsOf = (name) =>
  name
    .toLowerCase()
    .replace(/ё/g, 'е')
    .split(/[^а-яa-z]+/)
    .filter((word) => word.length > 2)
export function liftIn(said, lifts) {
  const rows = lifts.map((row) => ({ ...row, name: row.signals.name ?? row.lift }))
  const has = (word) => said.includes(stem(word))
  const whole = rows
    .filter(({ name }) => wordsOf(name).every(has))
    .sort((x, y) => y.name.length - x.name.length)[0]
  const clear = HEAD.find(([words]) => words.test(said))?.[1]
  const blank = (name) => rows.find((row) => row.name === name) ?? { lift: null, name, signals: {} }
  if (clear && !(whole && wordsOf(whole.name).length > 1)) return blank(clear)
  if (whole) return whole
  const loose = LOOSE.find(([words]) => words.test(said))
  if (!loose) return null
  return (
    rows
      .filter(({ name }) => loose[0].test(name.toLowerCase()))
      .sort((x, y) => (y.signals.sameResultFor ?? 0) - (x.signals.sameResultFor ?? 0))[0] ??
    blank(loose[1])
  )
}

// --- the choice ---

// `daysSinceMuscle < 7` only keeps the cards of a break apart: a question is about the next training.
const still = ({ signal, op }) =>
  signal === 'daysSinceMuscle' && (op === '<' || op === '<=' || op === '>=')
const STRONGER = ['new', 'middle', 'strong']
const EARLY = 'early'

function look(card, signals, ignore) {
  const open = []
  for (const w of card.when) {
    if (ignore.includes(w.signal)) continue
    if (still(w) && !card.id.startsWith('training-back-after')) continue
    if (signals[w.signal] === undefined) {
      if (!ASKED[w.signal]) return null
      open.push(w)
    } else if (!holds(w, signals)) return null
  }
  return open
}

// A card of another goal or place still answers, only after the fitting ones. A harder one does not.
function readable(card, person, signals) {
  if (meant(card, person, signals)) return 0
  if (aboutWeight(card)) return null
  const rank = card.level.map((l) => STRONGER.indexOf(l))
  if (Math.min(...rank) > STRONGER.indexOf(person.level)) return EARLY
  const near = { goal: card.goals[0], place: card.place[0], level: card.level[0] }
  return meant(card, { ...person, ...near }, signals) ? 1 : null
}

// { cards: [{ card, lift, amount, facts, open }], doctor, coach } or null when the question is about something else.
// `facts` are numbers of the diary, `open` what only the person knows, `coach` that the coach speaks of it,
// `early` that all cards of the subject are for people with more training, `about` the exercise.
// `noGoal`: somebody has said in the talk that they are pregnant or under 18. The diary does not know it.
export function answerCards(question, { items, saved, today, cards, told, noGoal = false }) {
  const asked = cardTopics(question)
  if (!asked) return null
  const { said, topics } = asked
  const { person, common, lifts, situations } = signalsOf(items, saved, today, { cards })
  const byId = new Map(cards.map((card) => [card.id, card]))
  const calm = noGoal || mustStayCalm({ items, saved, today, person, told })
  const lift = liftIn(said, lifts)
  const doctor = noGoal || forDoctor(person)
  // A new norm of the coach and «change nothing for a week» would contradict each other.
  const norm = told?.step?.kind === 'norm'
  let coach = false,
    weight = false,
    rest = false,
    early = false
  const found = new Map()
  topics.forEach((topic, order) => {
    const { ids: main, also = [], signals: sure = {}, wants, ignore = [] } = SUBJECT[topic]
    const name = SKILLS[wants]
    const ids = [...main, ...also]
    const before = found.size
    // The exercise of the subject, that of the question, or every exercise of the diary.
    const own = name && lifts.find(({ signals }) => signals.name === name)
    const words = {
      ...sure,
      ...(wants && { wants }),
      ...(topic === 'time' && { minutesToday: minutesOf(said) }),
      ...(topic === 'plan' && daysOf(said) && { trainingsPerWeek: daysOf(said) }),
      ...(topic === 'back2' && /болезн/.test(said) && { said: 'recovered' }),
      ...(topic === 'together' && {
        peopleTogether: 2,
        said: /ужин|ед[аыу]|готов/.test(said) ? 'sharedDinner' : 'trainTogether',
      }),
    }
    const blank = (title) => ({
      lift: null,
      signals: {
        ...common,
        ...{ exercise: familyOf(title) ?? undefined, muscle: muscleOf(title) ?? undefined },
        // «How do I learn it» is said by somebody who cannot do one yet, the form of the movement comes later.
        // A one-legged squat or a muscle-up is measured by an easier movement, of which nothing is known.
        ...(COUNTED.includes(wants) && LEARN.test(said) && { lastReps: 0 }),
        ...(!(HANGING.includes(wants) && LEARN.test(said)) && { name: title }),
      },
    })
    const places = name
      ? [own ? { lift: own.lift, signals: { ...common, ...own.signals } } : blank(name)]
      : lift && ['stall', 'strong', 'form', 'light'].includes(topic)
        ? [lift.lift ? { lift: lift.lift, signals: { ...common, ...lift.signals } } : blank(lift.name)]
        : sure.muscle
          ? [ofMuscle(sure.muscle, lifts, common)]
          : situations
    for (const [i, id] of ids.entries()) {
      const card = byId.get(id)
      if (!card || found.has(id)) continue
      if (i === main.length && found.size === before) break
      if (doctor && aboutWeight(card)) {
        weight = true
        continue
      }
      for (const place of aboutLift(card) || name || sure.muscle ? places : [situations.at(-1)]) {
        const signals = {
          ...{ ...place.signals, ...defined(words), flag: person.flags },
          ...((common.said || words.said) && {
            said: [...(common.said ?? []), words.said].filter(Boolean),
          }),
        }
        const open = look(card, signals, ignore)
        if (!open) continue
        const off = readable(card, person, signals)
        if (off === EARLY) early = true
        // Closed by the card itself («not with pain») or because it raises the load.
        if (calm && !aboutWeight(card) && (off === null || raises(card))) {
          rest = true
          continue
        }
        if (off === null || off === EARLY || (calm && raises(card))) continue
        if (coachOnSame(told, place.lift) || (norm && BODY.includes(topic))) {
          coach = true
          continue
        }
        const score = scoreOf(card, (w) => !open.includes(w))
        const at = { off, order, side: i < main.length ? 0 : 1, open: open.length, score, i }
        const old = found.get(id)
        if (old && !better(at, old.at)) continue
        const mine = aboutLift(card) ? place.lift : null
        found.set(id, {
          ...{ card, lift: mine, open, at },
          steps: common.stepsPerDay ?? null,
          facts: factsOf(card, signals, open),
          amount: amountOf(card, signals, lastOf(items, mine)),
        })
      }
    }
  })
  const best = [...found.values()].sort((a, b) => (better(a.at, b.at) ? -1 : 1)).slice(0, MANY)
  return {
    cards: best.map(({ at, ...row }) => row),
    ...{
      doctor: weight,
      // Who said something about the health reads the words of the card for it.
      advice: weight ? adviceFor(cards, person) : null,
      coach,
      early: early && !best.length,
      rest: rest && !best.length,
      about: lift?.lift ?? null,
    },
  }
}
const defined = (all) =>
  Object.fromEntries(Object.entries(all).filter(([, value]) => value !== undefined))
// The checked card for a few words of care, or null when it is not for this person.
export function careAnswer(topic, { items, saved, today, cards }) {
  const card = cards.find(({ id }) => id === CARE_CARDS[topic])
  const { person, common } = signalsOf(items, saved, today, { cards })
  // Pain in the body and a fever do not close it: it is the card for them.
  if (!card || !meant(card, { ...person, goal: card.goals[0] }, { said: common.said })) return null
  if (forDoctor(person) && aboutWeight(card)) return null
  return { card, lift: null, open: [], facts: [], amount: null, steps: null }
}
// Whom it fits, the order of the subjects, the more exact card, few open questions.
const better = (a, b) =>
  (a.off - b.off ||
    a.order - b.order ||
    a.side - b.side ||
    b.score - a.score ||
    a.open - b.open ||
    a.i - b.i) < 0

// A muscle without a set in four weeks of trainings had none: that is known, not guessed.
function ofMuscle(muscle, lifts, common) {
  const own = lifts.filter(({ signals }) => signals.muscle === muscle)
  if (own.length) return { lift: own[0].lift, signals: { ...common, ...own[0].signals } }
  return {
    lift: null,
    signals: { ...common, muscle, ...(common.trainingsPerWeek > 0 && { weeklySetsForMuscle: 0 }) },
  }
}
// Zero repetitions is what the question says («как научиться»), not a number of the diary.
const factsOf = (card, signals, open) =>
  [...new Set(card.when.filter((w) => !open.includes(w)).map(({ signal }) => signal))]
    .filter((signal) => FACTS[signal] && typeof signals[signal] === 'number')
    .filter((signal) => signal !== 'lastReps' || signals[signal] > 0)
    .slice(0, 4)
    .map((signal) => ({ signal, value: signals[signal] }))

// «Подходит, если повторов в подходе не меньше 30.» Every kind stands whole, Kazakh has another order.
export function openText({ signal, op, value }) {
  const what = ASKED[signal]
  if (HOURS.includes(signal)) return `Подходит, если ${what} не раньше ${value}:00.`
  const n = num(value)
  if (op === '<') return `Подходит, если ${what} меньше ${n}.`
  if (op === '<=') return `Подходит, если ${what} не больше ${n}.`
  if (op === '>') return `Подходит, если ${what} больше ${n}.`
  return `Подходит, если ${what} не меньше ${n}.`
}

// What the page needs to draw a card: its words lie in the file.
export const shownCard = ({ cards }) => ({
  kind: 'tasks',
  cards: cards.map(({ card, lift, amount, facts, open, steps }) => ({
    ...{ id: card.id, name: card.ru.title, lift, amount, facts, open, steps },
  })),
})
