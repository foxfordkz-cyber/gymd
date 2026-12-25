// The check script of the authors of the cards, copied from the folder of knowledge. Only this head, the folder of
// the app, the names of the files and two words `export` are different. tests/cards.mjs runs it.
//   node tests/cards/check.mjs                      both files with cards
//   node tests/cards/check.mjs --pick ../../src/cards/training.json training-situations.json
import { readFileSync } from 'node:fs'
import { dirname, join, basename } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const gymd = join(here, '..', '..')
const load = (file) => import(pathToFileURL(join(gymd, 'src', file)).href)

const AREAS = 'strength skill muscle technique warmup mobility cardio fatloss food sleep recovery pain cycle habit start'.split(' ')
const GOALS = 'gain lose strength skill health'.split(' ')
const LEVELS = 'new middle strong'.split(' ')
const PLACES = 'home bar gym'.split(' ')
const KINDS = 'training food habit test rest'.split(' ')
const SOURCES = 'guideline review trial coach book'.split(' ')
const PROOFS = 'strong fair practice'.split(' ')
const OPS = ['<', '<=', '>', '>=', '=', '!=', 'in']
const FAMILIES = 'push pull squat hinge core dip handstand planche lever run walk'.split(' ')
// The signals of README.md.
const SIGNALS = `exercise lastReps sets setFeel sameResultFor weeklySetsForMuscle daysSinceMuscle restSeconds
  trainingsPerWeek trainingWeeks weightTrendPercentPerWeek weightWeeks kcalAgainstNorm proteinPerKg fibre stepsPerDay
  sleepHours morning pain missedTrainings kcalLoggedDays ageKnown cycleDay`.split(/\s+/)
// Signals that the cards needed beside them; an author adds a line here and explains it in the report.
const EXTRA = {
  name: 'the exact exercise in the diary',
  muscle: 'chest, back, shoulders, arms, legs, glutes, abs',
  wants: 'the skill the person chose: pullup, pushup, dip, pistol, handstand, lsit, lever, planche, muscleup',
  bestSeconds: 'the longest hold of the last training',
  heavier: 'yes or no: is there a heavier weight',
  minutesToday: 'minutes the person has',
  orderInTraining: 'which exercise of the training it is, from 1',
  today: 'test when a maximal test is planned',
  weeksSinceTest: 'weeks since the last maximal test',
  // From here on: food-recovery.json.
  said: `what the person writes or taps, the diary cannot know it: feast, hungry, foodFear, noMeat, foodAroundTraining, askCaffeine,
    askSupplements, cardioChoice, stiff, fever, cold, recovered, sore, exams, periodPain, heavyPeriods, trainTogether, sharedDinner,
    ramadan (the person fasts from dawn to sunset)`,
  flag: 'what closes cards in notFor may also open one: pregnancy, under18, lowWeight, eatingDisorder, illness; pick() reads it from person.flags',
  stepsChangePercent: 'steps of the last 14 days against the 28 days before',
  dayKcalAgainstNorm: 'kcal of yesterday against the norm, percent',
  weekendKcalAgainstNorm: 'average of the last three weekends against the norm, percent',
  eveningKcalShare: 'share of kcal eaten after 20:00, percent',
  breakfastProtein: 'grams of protein before 11:00',
  mealsPerDay: 'meals a day, average of the week',
  eatingOutPerWeek: 'meals a week from a canteen or cafe',
  sweetDays: 'days of the last 7 with sweets',
  dish: 'the dish written today: plov, lagman, samsa, cheburek, baursak',
  vegetables: 'grams of vegetables and fruit a day',
  water: 'ml a day',
  calcium: 'mg a day',
  sodium: 'mg a day',
  ironShare: 'iron against the own norm, percent',
  kgToGoalPercent: 'what is left to the goal weight, percent of the weight now',
  dietWeeks: 'weeks in a row with the goal to lose',
  weighIns: 'weigh-ins in the last 7 days',
  doneCard: 'the card done in the last 8 weeks',
  month: 'month of the year, 1-12',
  cardioPerWeek: 'cardio sessions a week',
  trainingHour: 'hour in which training ends',
  caffeineHour: 'hour of the last coffee, energy drink or strong tea',
  lastNightHours: 'sleep of the last night',
  bedtimeSpread: 'hours between the earliest and the latest time of getting up in a week',
  morningDays: 'how many mornings in a row have the same mark',
  painLevel: 'pain from 0 to 10',
  painFreeDays: 'days without pain after a card about pain',
  peopleTogether: 'people who share the diary or the kitchen',
}
const TASK = 'kind what exercise sets reps restSeconds timesPerWeek weeks measure success next else'.split(' ')
// illness: a chronic illness or allergy a doctor looks after (kidneys, heart, bowel, milk, nuts).
const NOT_FOR = 'pain pregnancy under18 lowWeight eatingDisorder beginner illness'.split(' ')

const words = (text) => text.toLowerCase().match(/[а-яёәғқңөұүһі]+/g) ?? []
const sentences = (text) => text.trim().split(/[.?](?=\s|$)/).filter((x) => x.trim()).length
const KAZAKH = /[әғқңөұүһі]/i
const MIXED = /[а-яёәғқңөұүһі][a-z]|[a-z][а-яёәғқңөұүһі]/i
// «ты сделал», «смогла», «готов»: such words tell a man from a woman.
const GENDER = /(?<![а-яё])(смог(ла)?|(с|по)?дел(ал|ала)|готова?|долж(ен|на)|сама?|рада?|устал[а]?|пропустила?|начала?|забыла?|хотела?|уверена?|привыкла?|ты [а-яё]+л(а|ся|ась)?)(?![а-яё])|\((а|ла|ась)\)/i

// Words of both languages that kk.js happens to show in one of them only: ru «таза» of the pelvis, kk «таза» clean;
// ru «он» he, kk «он» ten; ru «те» those, kk «те» too.
const BOTH = ['таза', 'он', 'те']

export async function wordLists() {
  // A key with the value null is a pattern for the program, not a text.
  const kk = Object.entries((await load('kk.js')).default).filter(([, own]) => own)
  const ru = new Set([...kk.flatMap(([key]) => words(key)), ...BOTH])
  const own = new Set([...kk.flatMap(([, value]) => words(value)), ...BOTH])
  return { russian: (w) => ru.has(w) && !own.has(w), kazakh: (w) => own.has(w) && !ru.has(w) }
}

export function checkCards(cards, file, lists, names, seen = new Map()) {
  const wrong = []
  const prefix = basename(file, '.json').split('-')
  for (const card of cards) {
    const bad = (text) => wrong.push(`${card.id ?? '?'}: ${text}`)
    const some = (field, known) => {
      if (!Array.isArray(card[field]) || !card[field].length) bad(`${field} is empty`)
      else card[field].filter((x) => !known.includes(x)).forEach((x) => bad(`${field}: unknown ${x}`))
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)+$/.test(card.id ?? '')) bad('id is not a slug')
    if (!prefix.includes(String(card.id).split('-')[0])) bad(`id has no prefix of ${file}`)
    if (seen.has(card.id)) bad(`id is also in ${seen.get(card.id)}`)
    seen.set(card.id, file)
    if (!AREAS.includes(card.area)) bad(`area: unknown ${card.area}`)
    some('goals', GOALS), some('level', LEVELS), some('place', PLACES)
    if (!Array.isArray(card.when) || !card.when.length) bad('when is empty')
    for (const { signal, op, value } of card.when ?? []) {
      if (!SIGNALS.includes(signal) && !(signal in EXTRA)) bad(`when: unknown signal ${signal}`)
      if (!OPS.includes(op)) bad(`when: unknown op ${op}`)
      if (value === undefined || (op === 'in') !== Array.isArray(value)) bad(`when: wrong value of ${signal}`)
      if (signal === 'exercise') [value].flat().filter((x) => !FAMILIES.includes(x)).forEach((x) => bad(`when: unknown family ${x}`))
      // A name that the catalogue does not have never comes from the diary: the card could not appear.
      if (signal === 'name') [value].flat().filter((x) => !names.has(x)).forEach((x) => bad(`when: name is not in the catalogue: ${x}`))
      if (signal === 'flag') [value].flat().filter((x) => !NOT_FOR.includes(x)).forEach((x) => bad(`when: unknown flag ${x}`))
    }
    const task = card.task ?? {}
    TASK.filter((key) => !(key in task)).forEach((key) => bad(`task.${key} is missing`))
    if (!KINDS.includes(task.kind)) bad(`task.kind: unknown ${task.kind}`)
    ;['what', 'measure', 'success', 'next', 'else'].filter((key) => !task[key]?.trim?.()).forEach((key) => bad(`task.${key} is empty`))
    if (task.exercise != null && !names.has(task.exercise)) bad(`task.exercise is not in the catalogue: ${task.exercise}`)
    for (const lang of ['ru', 'kk']) {
      const text = card[lang] ?? {}
      for (const key of ['title', 'say', 'why']) {
        const line = text[key]
        if (!line?.trim()) { bad(`${lang}.${key} is empty`); continue }
        if (/!/.test(line)) bad(`${lang}.${key}: exclamation mark`)
        if (/\p{Extended_Pictographic}/u.test(line)) bad(`${lang}.${key}: emoji`)
        if (MIXED.test(line)) bad(`${lang}.${key}: Latin and Cyrillic letters in one word`)
        if (lang === 'ru' && KAZAKH.test(line)) bad(`ru.${key}: Kazakh letters`)
        if (lang === 'ru' && GENDER.test(line)) bad(`ru.${key}: gender form «${line.match(GENDER)[0]}»`)
        const alien = words(line).filter(lang === 'kk' ? lists.russian : lists.kazakh)
        if (alien.length) bad(`${lang}.${key}: ${lang === 'kk' ? 'Russian' : 'Kazakh'} words ${[...new Set(alien)].join(', ')}`)
      }
      if (text.title?.length > 34) bad(`${lang}.title has ${text.title.length} characters`)
      if (sentences(text.say ?? '') > 2) bad(`${lang}.say has ${sentences(text.say)} sentences`)
      if (sentences(text.why ?? '') > 1) bad(`${lang}.why has ${sentences(text.why)} sentences`)
    }
    if (!card.sources?.length) bad('no source')
    for (const s of card.sources ?? []) {
      if (!/^https:\/\/\S+$/.test(s.url ?? '')) bad(`source without a link: ${s.title}`)
      if (!s.title || !s.author || !s.says) bad(`source without title, author or says: ${s.url}`)
      if (s.year !== null && !(s.year > 1950 && s.year < 2100)) bad(`source: wrong year ${s.year}`)
      if (!SOURCES.includes(s.kind)) bad(`source: unknown kind ${s.kind}`)
      if (s.opened !== true) bad(`source was not opened: ${s.url}`)
    }
    if (!PROOFS.includes(card.proof)) bad(`proof: unknown ${card.proof}`)
    const kinds = (card.sources ?? []).map((s) => s.kind)
    if (card.proof === 'strong' && !kinds.some((k) => k === 'guideline' || k === 'review')) bad('proof is strong without a guideline or a review')
    if (card.proof === 'fair' && kinds.every((k) => k === 'coach' || k === 'book')) bad('proof is fair without a study')
    if (!Array.isArray(card.notFor)) bad('notFor is not a list')
    else card.notFor.filter((x) => !NOT_FOR.includes(x)).forEach((x) => bad(`notFor: unknown ${x}`))
  }
  return wrong
}

const holds = ({ signal, op, value }, signals) => {
  const own = signals[signal]
  if (own === undefined || own === null) return false
  if (signal === 'flag') return own.some((x) => [value].flat().includes(x))
  return { '<': own < value, '<=': own <= value, '>': own > value, '>=': own >= value, '=': own === value, '!=': own !== value, in: op === 'in' && value.includes(own) }[op]
}
// The state of the day goes first (a planned test, little time, a break), then the skill the person chose.
// A signal counts once, also when a card asks for a range of it.
const WEIGHT = {
  today: 10, minutesToday: 4, wants: 4, missedTrainings: 3, name: 2,
  // Pain before everything, then what the person said, then a missing or due period; the season comes last.
  pain: 20, painLevel: 20, said: 10, painFreeDays: 6, cycleDay: 6, doneCard: 3, dish: 3, dayKcalAgainstNorm: 6,
  sleepHours: 3, lastNightHours: 3, stepsPerDay: 2, eatingOutPerWeek: 2, sweetDays: 2, month: 0,
  // Pregnancy, an illness, a low weight come before the training tasks.
  flag: 9,
}
// These go beside a training, so without a question about them they come after the tasks.
// A person who eats far below the norm eats first and then trains harder.
const weigh = (when, signal) => signal === 'kcalAgainstNorm' && when.some((w) => w.signal === signal && w.op[0] === '<' && w.value < 0) ? 5 : WEIGHT[signal] ?? 1
const ASIDE = ['warmup', 'technique', 'habit']
// The cards that fit, best first: all conditions true, the more exact card wins, then the order of the file.
// Pain closes every card with `pain` in notFor: the cards about pain come first then.
// A new person is a beginner: cards with `beginner` in notFor (maximal tests) stay closed.
export function pick(cards, { person, signals: diary, asks }) {
  const signals = { ...diary, flag: person.flags ?? [] }
  const closed = new Set([...signals.flag, ...(signals.pain ? ['pain'] : []), ...(person.level === 'new' ? ['beginner'] : [])])
  return cards
    .filter((c) => c.goals.includes(person.goal) && c.level.includes(person.level) && c.place.includes(person.place))
    .filter((c) => (!asks || c.area === asks) && !c.notFor.some((x) => closed.has(x)) && c.when.every((w) => holds(w, signals)))
    .map((c, i) => {
      const used = [...new Set(c.when.map(({ signal }) => signal))]
      const aside = !asks && ASIDE.includes(c.area) && !used.includes('today')
      return { id: c.id, score: used.reduce((sum, signal) => sum + weigh(c.when, signal), 0), aside, i }
    })
    .sort((a, b) => a.aside - b.aside || b.score - a.score || a.i - b.i)
}

const read = (file) => JSON.parse(readFileSync(join(here, file), 'utf8'))
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  if (args[0] === '--pick') {
    const cards = read(args[1])
    const list = read(args[2])
    let right = 0
    for (const s of list) {
      const found = pick(cards, s)
      // `card` is the card a trainer would give, null when no card of the file may come.
      const ok = 'card' in s ? (found[0]?.id ?? null) === s.card : undefined
      right += ok ? 1 : 0
      const mark = ok === undefined ? '' : ok ? 'ok  ' : 'NO  '
      console.log(`${s.id}  ${mark}${found.slice(0, 4).map((x) => `${x.id}(${x.score})`).join('  ') || 'no card'}`)
    }
    if (list.some((s) => 'card' in s)) console.log(`${right} of ${list.length} get the card of a trainer`)
  } else {
    const files = args.length ? args : ['training', 'food-recovery'].map((name) => `../../src/cards/${name}.json`)
    const lists = await wordLists()
    const names = new Set((await load('catalog.js')).catalog.map(({ name }) => name))
    const seen = new Map()
    let wrong = 0
    for (const file of files) {
      const cards = read(file)
      const list = checkCards(cards, file, lists, names, seen)
      list.forEach((line) => console.log(`${file}  ${line}`))
      console.log(`${file}: ${cards.length} cards, ${list.length} mistakes`)
      wrong += list.length
    }
    process.exitCode = wrong ? 1 : 0
  }
}
