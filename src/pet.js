// The pet of one or two people: a kitten or a capybara that lives from what both write down.
// Pure rules, no network and no page: the Worker, the tests and the drawing use the same ones.
// Every number of this file with its reason: docs/pet.md.
import { monday } from './day.js'
import { restsLegs } from './easier.js'
import { trained } from './gym.js'
import { LEAST, young } from './norms.js'
import { isPutOff, owed, plannedDays, plannedOn } from './schedule.js'

export const PETS = ['cat', 'capy']
export const NEEDS = ['food', 'light', 'power', 'energy']
// Days together until a stage, and until a thing. Another thing is another line. A toy is not worn.
export const STAGES = [0, 3, 21, 60]
export const THINGS = [
  { id: 'wool', at: 2, toy: true },
  { id: 'scarf', at: 3 },
  { id: 'takiya', at: 7 },
  { id: 'blanket', at: 21 },
  { id: 'bell', at: 60 },
]
export const FINDS = ['leaf', 'feather', 'stone', 'cone', 'shell']
// Until this hour of the own day a value that is still missing takes nothing away.
export const EVENING = 21
// Muscles come slowly, and a day can be written down later and still count.
export const SLOW = 14
export const MOST_REST = 14
// After so many days without a word somebody is not waited for.
const SILENT = 3
// How many days before today the rules look at: a rest, the two weeks before it and their first mean.
export const LOOK = MOST_REST + SLOW + 2
// A half is fine from three of its five steps on.
const FINE = 3
// On the first day, and after a pause, the pet looks forward.
const START = 0.9
// Below this share of the calories nobody is praised for little fat.
const LITTLE = 0.6
// Below 1200 kcal, or 1500 for a man, nobody loses weight without a doctor (docs/numbers.md), whatever
// share of the own norm it is. A norm that stands close to it leaves 5 % for the kitchen scales.
const floorOf = ({ about, kcal }) => Math.min(LEAST[about?.sex] ?? LEAST.f, 0.95 * kcal)
// The most that such a day puts into the bowl: not enough for a half that is fine.
const SCANT = 0.5
// What counts without an own goal, the same as on the other screens (tests/pet.mjs compares them).
export const USUAL = { steps: 8000, sleep: 7, youngSleep: 8, water: 2000 }

const remember = (work) => {
  const known = new Map()
  return (key) => {
    if (!known.has(key)) known.set(key, work(key))
    return known.get(key)
  }
}
// The same as in day.js, but every date is worked out once: an answer asks for hundreds of them, and
// the Worker has little time for it.
const DAY = 86400000
const numberOf = remember((date) => Date.parse(date) / DAY)
const dateOf = remember((n) => new Date(n * DAY).toISOString().slice(0, 10))
const shift = (date, n) => dateOf(numberOf(date) + n)
const daysFrom = (date, n) => Array.from({ length: n }, (_, i) => shift(date, i))

const part = (n) => Math.min(1, Math.max(0, n))
const cents = (n) => Math.round(n * 100) / 100
// The five steps in which a person sees the own half. The middle of two is the lower one, so one lost
// day after two good ones is seen.
const steps = (n) => Math.max(0, Math.ceil(cents(cents(n) * 5 - 0.5)))
const mean = (list) => list.reduce((sum, n) => sum + n, 0) / list.length
function weighed(rows) {
  const list = rows.filter(([n]) => n != null)
  const all = list.reduce((sum, [, weight]) => sum + weight, 0)
  return all ? list.reduce((sum, [n, weight]) => sum + n * weight, 0) / all : null
}

// SHARES OF THE OWN NORM

// Full from 85 to 110 %. 60 % is as empty as 150 %, so eating too little never pays.
export const fed = (share) =>
  share < 0.85 ? part((share - 0.6) / 0.25) : share <= 1.1 ? 1 : part((1.5 - share) / 0.4)
// Full up to 110 %, half at 150 %, empty at 200 %.
export const lightness = (share) =>
  share <= 1.1 ? 1 : share <= 1.5 ? 1 - (share - 1.1) / 0.8 : part(2 - share)
const nearly = (share) => part(share / 0.9)
// Five hours instead of seven are a short night, not 80 % of a good one.
const rested = (share) => part((share - 0.5) / 0.4)
// Water is easily forgotten in a diary, so it takes away half at most.
const watered = (share) => 0.5 + nearly(share) / 2

// THE DAYS OF ONE PERSON

// Records of the diary, as the page knows them, by day. The Worker adds them up in the database.
export function daysOf(items) {
  const all = {}
  for (const item of items) {
    const day = (all[item.date] ??= {})
    if (item.type === 'meals') {
      day.meals = (day.meals ?? 0) + 1
      for (const key of ['kcal', 'protein', 'fat']) day[key] = (day[key] ?? 0) + (item[key] ?? 0)
    }
    if (item.type === 'workouts' && trained(item)) day.trained = true
    if (item.type === 'sleep') day.sleep = item.hours
    if (item.type === 'water') day.water = item.ml
    if (item.type === 'weight') day.weighed = true
    if (item.type === 'steps') {
      day.steps = item.count
      day.typed = item.source !== 'device'
    }
  }
  return all
}

// Whether somebody wrote anything at all. Steps that a phone sends by itself are no diary. Of a body
// weight only this is ever used, that it was written down.
const isWritten = (day) =>
  !!day &&
  (day.meals > 0 || day.sleep > 0 || day.water > 0 || !!(day.trained || day.typed || day.weighed))

// What a day gives to every need, from 0 to 1. The keys say what would make it better. `null` is
// something that nobody wrote down: the pet waits for it.
function readDay({ goals, days, since = '' }, date) {
  const day = date >= since ? days[date] : undefined
  const written = isWritten(day)
  // «Записано не всё» on the page of the norm: then the sums say nothing.
  const eaten = day?.meals > 0 && goals.foodDays?.[date] !== false
  const share = (key) => (eaten && goals[key] > 0 ? day[key] / goals[key] : null)
  const kcal = share('kcal'),
    fat = share('fat'),
    protein = share('protein')
  const of = (n, goal) => (n == null ? null : n / goal)
  const sleepGoal =
    goals.sleep || (young(goals.about, +date.slice(0, 4)) ? USUAL.youngSleep : USUAL.sleep)
  const walked = day?.steps > 0 || day?.typed ? of(day.steps, goals.steps || USUAL.steps) : null
  const water = day?.water > 0 ? of(day.water, goals.water || USUAL.water) : null
  const sleep = of(day?.sleep, sleepGoal)

  const scant = kcal != null && day.kcal < floorOf(goals)
  // Without a norm, for example under 18, three meals fill the bowl.
  const bowl = () => (eaten && !(goals.kcal > 0) ? part(day.meals / 3) : null)
  const food = kcal == null ? bowl() : scant ? Math.min(fed(kcal), SCANT) : fed(kcal)
  // Little fat in little food is no merit, and hardly any fat is none either.
  const light = fat == null || fat < 0.5 || kcal < LITTLE || scant ? null : lightness(fat)
  const week = daysFrom(monday(date), 7).filter((d) => d <= date && d >= since)
  const did = new Set(week.filter((d) => days[d]?.trained))
  const training = () => {
    if (did.has(date)) return 1
    // Put off is not done and not missed either.
    if (!written || !plannedDays(goals).length || isPutOff(goals, date)) return null
    return plannedOn(goals, date) && !madeUp(date) ? 0 : 1
  }
  const madeUp = (d) => {
    const whole = daysFrom(monday(d), 7).filter((x) => x >= since)
    return owed(goals, new Set(whole.filter((x) => days[x]?.trained)), whole).moved.has(d)
  }
  return {
    written,
    ...{ kcal, fat, protein, water, steps: walked, scant },
    trained: did.has(date),
    // A training of this week that is still open, today's or an earlier one.
    open: !did.has(date) && owed(goals, did, week).left.length > 0,
    needs: {
      food: { [kcal > 1.1 ? 'lighter' : 'eat']: food },
      light: { lighter: light },
      power: { train: training(), protein: protein == null ? null : nearly(protein) },
      energy: {
        walk: walked == null || restsLegs(goals.ease, date) ? null : nearly(walked),
        sleep: sleep == null ? null : rested(sleep),
        water: water == null ? null : watered(water),
      },
    },
  }
}

// The same parent is asked about the same days again and again. Parents are replaced on a change,
// never edited, so an answer is kept as long as the parent.
const readers = new WeakMap()
function reader(parent) {
  if (!readers.has(parent)) {
    const read = remember((date) => readDay(parent, date))
    const little = (date) => read(date).kcal != null && read(date).kcal < LITTLE
    // Three finished days in a row with too little food, in the week before this date. It is no
    // subject for a pet any more, so it stops looking into the bowl.
    const starved = remember((date) =>
      daysFrom(shift(date, -7), 7).some((day) => [0, -1, -2].every((n) => little(shift(day, n)))),
    )
    readers.set(parent, { read, starved })
  }
  return readers.get(parent)
}

const FOOD = ['eat', 'lighter', 'protein']
// What is judged of a day, looked at from the day `at`.
function rowsOf(parent, need, date, at = date) {
  if (parent.resting(date)) return []
  const rows = Object.entries(parent.read(date).needs[need])
  const silent = parent.foodless || parent.starved(at) || parent.starved(date)
  return silent ? rows.filter(([kind]) => !FOOD.includes(kind)) : rows
}

// One neglected thing shows, although the others are fine: half the mean, half the worst of them. Steps
// weigh as much as sleep and water together.
const WEIGHT = { walk: 2 }
const blend = (rows) =>
  (weighed(rows.map(([kind, n]) => [n, WEIGHT[kind] ?? 1])) + Math.min(...rows.map(([, n]) => n))) / 2
// `base` belongs to a day that still goes on: nothing pulls it below the days before.
function valueOf(rows, base) {
  const written = rows.filter(([, n]) => n != null)
  if (!written.length) return null
  return blend(base == null ? written : rows.map(([kind, n]) => [kind, Math.max(n ?? base, base)]))
}

// Today 1/2, yesterday 1/3, the day before 1/6 of what is known. In five steps, or null when there is
// nothing to say.
export function halfFrom(today, one, two) {
  const half = weighed([
    [today, 3],
    [one, 2],
    [two, 1],
  ])
  return half == null ? null : steps(half)
}
// ALL THAT ONE PERSON CAN LEARN ABOUT THE OTHER ONE goes through this function. A need of two people
// is one step and another one for every half that is fine. So one look leaves at least three steps of
// the other half possible, and many days in a row leave at least two (tests/pet.mjs tries them all).
// Who has written nothing about it for three days leaves the whole need to the other one.
export function jointFrom(halves, people) {
  const known = halves.filter((n) => n != null)
  if (!known.length) return null
  if (people === 1) return 1 + Math.floor(known[0] / 2)
  return 1 + 2 * mean(known.map((n) => +(n >= FINE)))
}

// The half of one parent on one of its days.
function halfOf(parent, need, date, hour = 24) {
  const [now, one, two] = [0, -1, -2].map((n) => rowsOf(parent, need, shift(date, n), date))
  const past = [valueOf(one), valueOf(two)]
  const before = weighed([
    [past[0], 2],
    [past[1], 1],
  ])
  return halfFrom(valueOf(now, hour < EVENING ? (before ?? START) : null), ...past)
}

// THE PET OF ALL OF THEM

function family({ parents, date, hour = 24, born, rests = [] }) {
  const resting = (day) => rests.some(([from, until]) => day >= from && day <= until)
  const list = parents.map((parent) => ({
    ...parent,
    ...reader(parent),
    resting,
    date: parent.date ?? date,
    hour: parent.hour ?? hour,
  }))
  const wrote = (parent, day) => day <= parent.date && parent.read(day).written
  const start = born ?? list.map((p) => p.date).sort()[0]

  // Food that is not judged, because somebody eats too little or has taken it out of the pet, counts as
  // fine as long as this person writes at all. As an empty half it would be noticed: with a low half of
  // the other one the need would fall to 1 on just these days.
  const discreet = (parent, need, date) =>
    list.length > 1 &&
    need !== 'energy' &&
    (parent.foodless || parent.starved(date)) &&
    [0, -1, -2].some((ago) => wrote(parent, shift(date, ago)))
  // `when` tells the day and the hour to look at for a parent.
  const joint = (need, when) =>
    jointFrom(
      list.map((parent) => {
        const [date, hour] = when(parent)
        return halfOf(parent, need, date, hour) ?? (discreet(parent, need, date) ? 5 : null)
      }),
      list.length,
    )

  // A day together: everybody wrote something. Who has been silent for three days is not waited for,
  // and nobody is told about it.
  const together = (day) => {
    const awaited = list.filter((parent) => {
      const before = shift(day, -SILENT)
      return (
        day >= (parent.since ?? '') &&
        (before < (parent.since ?? start) || daysFrom(before, SILENT + 1).some((d) => wrote(parent, d)))
      )
    })
    return awaited.length > 0 && awaited.every((parent) => wrote(parent, day))
  }
  return { list, resting, wrote, start, joint, together }
}

// The days together from `from` until today. A day counts as soon as everybody has written.
export function daysTogether(state, from) {
  const { list, start, together } = family(state)
  const last = list
    .map((p) => p.date)
    .sort()
    .at(-1)
  const found = []
  for (let day = from ?? start; day <= last; day = shift(day, 1)) if (together(day)) found.push(day)
  return found
}

// What is missing in the last three days of a person, the largest gap first. Today only from the
// evening on.
function gaps(me, need) {
  const sums = {}
  for (const [ago, weight] of [3, 2, 1].entries()) {
    if (!ago && me.hour < EVENING) continue
    for (const [kind, n] of rowsOf(me, need, shift(me.date, -ago), me.date))
      if (n < 1 && n != null) sums[kind] = (sums[kind] ?? 0) + weight * (1 - n)
  }
  return Object.entries(sums)
    .sort((a, b) => b[1] - a[1])
    .map(([kind]) => kind)
}

// A big or a fat meal shows at once and is over in the evening.
function isFull({ read, date, hour, goals, bowls = [], foodless, starved }) {
  if (hour >= EVENING || foodless || starved(date)) return false
  const big = (key) =>
    goals[key] > 0 && (read(date)[key] > 1.1 || bowls.some((bowl) => bowl[key] > 0.6 * goals[key]))
  return big('kcal') || big('fat')
}

const FEELS = {
  ...{ eat: 'hungry', train: 'weak', protein: 'weak' },
  ...{ walk: 'bored', sleep: 'sleepy', water: 'sleepy' },
}
// Stroking, playing and feeding please the pet for a day. They never heal and are never missed.
const loved = ({ stroke = 0, play = 0, feed = 0 }) => stroke + 2 * (play + feed) >= 5

function moodOf(me, { needs, mine, tired }, care) {
  // Tea and a blanket for two days at most, then it is only quiet. Food alone never leads here.
  if (tired >= 3 && needs.power === 1 && needs.energy === 1) return tired <= 4 ? 'ill' : 'calm'
  if (isFull(me)) return 'heavy'
  // Only the own half has a face. What the other one lacks is a need that is not full, and no more.
  const low = NEEDS.filter((need) => mine[need] != null && mine[need] < FINE)
    .sort((a, b) => mine[a] - mine[b])
    .map((need) => FEELS[gaps(me, need)[0]])
    .find(Boolean)
  if (low) return low
  // It is not glad about somebody who eats too little, and it does not pretend to know.
  const scant = [0, -1].some((ago) => (ago || me.hour >= EVENING) && me.read(shift(me.date, ago)).scant)
  const eats = me.foodless || (mine.food != null && !me.starved(me.date) && !scant)
  const known = NEEDS.map((need) => needs[need]).filter((n) => n != null)
  const missing = known.reduce((sum, n) => sum + 3 - n, 0)
  const full = NEEDS.every((need) => mine[need] == null || mine[need] > FINE)
  return eats && (loved(care) ? missing < 2 : full && !missing) ? 'glad' : 'calm'
}

// One thing that this person can do today for the own half.
function wishOf(me, { needs, mine, mood }) {
  const { date, hour, goals } = me
  const today = me.read(date)
  const late = hour >= EVENING
  const silent = me.foodless || me.starved(date)
  const short = (share, enough) => share == null || share < enough
  const doable = {
    eat: short(today.kcal, 0.85) || today.scant,
    lighter: true,
    train: today.open && !late,
    protein: short(today.protein, 0.9),
    walk: !late && short(today.steps, 0.9) && !restsLegs(goals.ease, date),
    sleep: true,
    water: short(today.water, 0.9),
  }
  const low = NEEDS.map((need) => ({ need, ask: gaps(me, need) }))
    .filter(({ need, ask }) => mine[need] != null && mine[need] < 5 && ask.length)
    // Who eats too little is asked to eat before anything else.
    .sort((a, b) => (b.ask[0] === 'eat') - (a.ask[0] === 'eat') || mine[a.need] - mine[b.need])
  for (const { need, ask } of low)
    for (const kind of ask) {
      if (!doable[kind]) continue
      // After a heavy day nobody has to go hungry.
      if (kind === 'lighter' && hour >= 18 && today.kcal != null && today.kcal < LITTLE)
        return { need: 'food', kind: 'eat', mine: true }
      return { need, kind, mine: true }
    }
  // There is always a way out, and an early night harms nobody.
  if (mood === 'ill' && low.length) return { need: 'energy', kind: 'sleep', mine: true }
  // Too little food to judge the fat is no silence, and nobody has to have a plan.
  const asked = {
    food: !silent,
    light: !silent && goals.fat > 0 && today.kcal == null,
    power: plannedDays(goals).length > 0 || (!silent && goals.protein > 0),
    energy: true,
  }
  const empty = NEEDS.find((need) => mine[need] == null && asked[need])
  if (empty) return { need: empty, kind: 'write', mine: true }
  // The rest of the way is waiting: today is done.
  if (low.length) return { need: low[0].need, kind: 'none', mine: true }
  // A walk is good for both, whoever needs it.
  if (needs.energy < 3 && needs.energy != null && !late && !restsLegs(goals.ease, date))
    return { need: 'energy', kind: 'walk', mine: false }
  return { need: null, kind: 'none', mine: true }
}

// The same as the pet itself sees it, for the reminders: `eaten` are rows of a date and its calories.
export function hungry(goals, eaten, date) {
  const days = daysOf(eaten.map(([date, kcal]) => ({ type: 'meals', date, kcal })))
  return reader({ goals, days }).starved(date)
}

export const stageOf = (days) => STAGES.findLastIndex((at) => days >= at)
export const thingsOf = (days) => THINGS.filter(({ at }) => days >= at).map(({ id }) => id)
export const clothesOf = (days) => THINGS.filter(({ at, toy }) => days >= at && !toy).map(({ id }) => id)

// The pet as the parent marked `me` sees it. A parent is
//   { id, name, me, since, goals, days, foodless, date?, hour?, bowls?, sees? }
// with `days` from daysOf(), an own `date` and `hour` in another time zone, today's meals in `bowls`
// and `sees`, the categories of this diary that `me` may read. `days` of the state is the number of
// days together, and without it they are counted here. `rests` are pairs of the first and the last day.
// `wears` is null for the newest thing and 'none' for nothing.
export function petOf(state) {
  const { id = null, kind = PETS[0], name = '', wears = null, care = {}, waiting = null } = state
  const { list, resting, wrote, start, joint } = family(state)
  const me = list.find((parent) => parent.me) ?? list[0]
  const others = list.filter((parent) => parent !== me)
  const open = (type) => others.filter((parent) => parent.sees?.includes(type))
  const rest = state.rests?.findLast(([from, until]) =>
    list.some(({ date }) => date >= from && date <= until),
  )
  // While it rests everything stays as it was on the evening before.
  const now = (parent) => (rest ? [shift(rest[0], -1)] : [parent.date, parent.hour])
  const last = rest ? rest[0] : list.map((p) => p.date).sort()[0]
  const past = (need, day) => joint(need, () => [day])

  const halves = Object.fromEntries(NEEDS.map((need) => [need, halfOf(me, need, ...now(me))]))
  const hidden = (need) => me.foodless && ['food', 'light'].includes(need)
  const needs = Object.fromEntries(NEEDS.map((need) => [need, hidden(need) ? null : joint(need, now)]))
  let tired = 0
  while (tired < 5 && ['power', 'energy'].every((need) => past(need, shift(last, -1 - tired)) === 1))
    tired++
  // Fourteen days of strength, those of a rest are left out.
  const trainings = daysFrom(shift(last, -LOOK + 2), LOOK - 2)
    .filter((day) => !resting(day))
    .slice(-SLOW)
    .map((day) => ((past('power', day) ?? 1) - 1) / 2)

  // Three days without a word from anybody: it is on a visit, and back with the first word.
  const gone =
    !rest &&
    list.every((parent) =>
      [1, 2, 3].every((ago) => {
        const day = shift(parent.date, -ago)
        return day >= start && !resting(day) && !wrote(parent, day)
      }),
    )
  const visit = !gone ? null : list.some((parent) => wrote(parent, parent.date)) ? 'back' : 'away'

  const days = state.days ?? daysTogether(state).length
  const stage = stageOf(days)
  const clothes = clothesOf(days)
  const quiet = rest || visit === 'away'
  const mood = quiet ? 'calm' : moodOf(me, { needs, mine: halves, tired }, care)
  const today = me.read(me.date)
  const trained = (parent) => parent.read(parent.date).trained
  // Who never counts steps does not stand in the way.
  const walkers = [me, ...open('steps')].filter((parent) =>
    Object.values(parent.days).some((day) => day.steps > 0),
  )
  const walked = today.steps >= 1 || visit === 'back'
  return {
    ...{ id, kind, name, born: start, stage, days },
    next: STAGES[stage + 1] ?? null,
    things: thingsOf(days),
    wears: wears === 'none' ? null : clothes.includes(wears) ? wears : (clothes.at(-1) ?? null),
    needs,
    mine: halves,
    strong: cents(trainings.reduce((sum, n) => sum + n, 0) / SLOW),
    mood,
    wish: rest ? { need: null, kind: 'none', mine: true } : wishOf(me, { needs, mine: halves, mood }),
    parents: list.map((parent) => ({
      ...{ id: parent.id, name: parent.name, me: parent === me },
      written: wrote(parent, parent.date),
    })),
    today: {
      bowls: me.foodless
        ? []
        : [me, ...open('meals')].flatMap((parent) =>
            (parent.bowls ?? []).map((bowl) => ({
              ...{ id: bowl.id, name: bowl.name, parts: bowl.parts ?? null },
              ...{ fed: !!bowl.fed, mine: parent === me },
            })),
          ),
      trained: trained(me),
      both: trained(me) && open('workouts').some(trained),
      road: walkers.length
        ? cents(mean(walkers.map((parent) => part(parent.read(parent.date).steps ?? 0))))
        : 0,
      // By the date and not by chance: nobody is unlucky.
      find: walked ? FINDS[numberOf(me.date) % FINDS.length] : null,
      care: { stroke: care.stroke ?? 0, play: care.play ?? 0 },
    },
    rest: rest ? { until: rest[1] } : null,
    visit,
    foodless: !!me.foodless,
    calm: !me.foodless && me.starved(me.date),
    waiting,
  }
}
