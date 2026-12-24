// The pet of one or two people: a kitten or a capybara that lives from what both write down.
// Pure rules, no network and no page: the Worker, the tests and the drawing use the same ones.
// Every number of this file with its reason: docs/pet.md.
import { days as daysFrom, monday, shift } from './day.js'
import { trained } from './gym.js'
import { young } from './norms.js'
import { owed, plannedDays, plannedOn, weekday } from './schedule.js'

export const PETS = ['cat', 'capy']
export const NEEDS = ['food', 'light', 'power', 'energy']
// Joint good days until a stage, and until a thing. Another thing is another line.
export const STAGES = [0, 7, 21, 60]
export const THINGS = [
  { id: 'scarf', at: 3 },
  { id: 'takiya', at: 7 },
  { id: 'blanket', at: 21 },
  { id: 'bell', at: 60 },
]
// Until this hour of the own day a value that is still missing takes nothing away.
export const EVENING = 21
// The body changes slowly, and a day can be written down later and still count.
export const SLOW = 14
// How many days before today the rules look at.
export const LOOK = SLOW + 3
// With this much of everything a day is good and the pet grows. Its face is more honest: it shows what
// is missing a little earlier, and it is glad only when next to nothing is.
export const ENOUGH = 0.6
const FINE = 0.7
const GLAD = 0.85
// A new pet is content. What nobody writes about sinks from there to a third.
const START = 0.7
const THIRD = 1 / 3
const FADE = 0.75
// What counts without an own goal, the same as on the other screens (tests/pet.mjs compares them).
export const USUAL = { steps: 8000, sleep: 7, youngSleep: 8, water: 2000 }

const part = (n) => Math.min(1, Math.max(0, n))
const cents = (n) => Math.round(n * 100) / 100
// The five steps in which a half is shown.
const steps = (n) => Math.round(cents(n) * 5)
const mean = (list) => list.reduce((sum, n) => sum + n, 0) / list.length
const known = (list) => list.filter((n) => n != null)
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
    if (item.type === 'steps') {
      day.steps = item.count
      day.typed = item.source !== 'device'
    }
  }
  return all
}

// Steps that a phone sends by itself are no diary, and a body weight is never looked at.
const isWritten = (day) =>
  !!day && (day.meals > 0 || !!day.trained || day.sleep > 0 || day.water > 0 || !!day.typed)

// A pause for a leg that hurts: nobody is asked to walk on it.
export const restsLegs = (ease, date) =>
  !!ease?.places?.some((place) => ['hip', 'knee', 'ankle'].includes(place)) &&
  date >= ease.since &&
  date <= ease.until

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

  // Without a norm, for example under 18, three meals fill the bowl.
  const food = kcal != null ? fed(kcal) : eaten && !(goals.kcal > 0) ? part(day.meals / 3) : null
  // Little fat in little food is no merit, it says only that the day is not written down yet.
  const light = fat == null || (fat <= 1.1 && kcal != null && kcal < 0.6) ? null : lightness(fat)
  const week = daysFrom(monday(date), 7).filter((d) => d <= date && d >= since)
  const did = new Set(week.filter((d) => days[d]?.trained))
  const training = () => {
    if (did.has(date)) return 1
    if (!written || !plannedDays(goals).length) return null
    return plannedOn(goals, date) && !madeUp(date) ? 0 : 1
  }
  const madeUp = (d) => {
    const whole = daysFrom(monday(d), 7).filter((x) => x >= since)
    return owed(goals, new Set(whole.filter((x) => days[x]?.trained)), whole).moved.has(d)
  }
  return {
    written,
    ...{ kcal, fat, protein, water, steps: walked },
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
    const known = new Map()
    readers.set(parent, (date) => {
      if (!known.has(date)) known.set(date, readDay(parent, date))
      return known.get(date)
    })
  }
  return readers.get(parent)
}

// One neglected thing shows, although the others are fine: half the mean, half the worst of them. Steps
// weigh as much as sleep and water together.
const WEIGHT = { walk: 2 }
const blend = (rows) =>
  (weighed(rows.map(([kind, n]) => [n, WEIGHT[kind] ?? 1])) + Math.min(...rows.map(([, n]) => n))) / 2
// `base` belongs to a day that still goes on: nothing pulls it below the days before.
function valueOf(parent, need, date, base) {
  const rows = Object.entries(parent.read(date).needs[need])
  const written = rows.filter(([, n]) => n != null)
  if (!written.length) return null
  return blend(base == null ? written : rows.map(([kind, n]) => [kind, Math.max(n ?? base, base)]))
}

// The half of one parent: today 1/2, yesterday 1/3, the day before 1/6 of what is known.
function halfOf(parent, need, date, hour) {
  const one = valueOf(parent, need, shift(date, -1))
  const two = valueOf(parent, need, shift(date, -2))
  const before = weighed([
    [one, 2],
    [two, 1],
  ])
  const now = valueOf(parent, need, date, hour < EVENING ? (before ?? START) : null)
  return weighed([
    [now, 3],
    [one, 2],
    [two, 1],
  ])
}

// THE PET OF ALL OF THEM

const canFeel = (parent, need) => need !== 'light' || parent.goals.fat > 0
const between = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000)
const sink = (value, times) => THIRD + (value - THIRD) * FADE ** times

function family({ parents, date, hour = 24, born }) {
  const list = parents.map((parent) => ({
    ...parent,
    date: parent.date ?? date,
    hour: parent.hour ?? hour,
    read: reader(parent),
  }))
  // Five steps for each half, also inside every sum. Otherwise a parent could subtract the own half
  // and read the numbers of the other one.
  const step = list.length > 1 ? (n) => steps(n) / 5 : (n) => n
  const start = born ?? list.map((p) => p.date).sort()[0]

  // `when` tells the day and the hour of a parent, so many days ago.
  function level(need, when) {
    const able = list.filter((parent) => canFeel(parent, need))
    if (!able.length) return { value: START, silent: false }
    for (let ago = 0; ago <= SLOW; ago++) {
      const halves = known(able.map((parent) => halfOf(parent, need, ...when(parent, ago))))
      if (halves.length) return { value: cents(sink(mean(halves.map(step)), ago)), silent: ago > 0 }
    }
    const silent = Math.max(0, between(start, when(list[0], 0)[0]) - 1)
    return { value: cents(sink(START, silent)), silent: silent > 0 }
  }
  const now = (parent, ago) => [shift(parent.date, -ago), ago ? 24 : parent.hour]
  const levels = (when = now) => Object.fromEntries(NEEDS.map((need) => [need, level(need, when)]))
  const good = (day) =>
    list.every((parent) => day >= (parent.since ?? '') && parent.read(day).written) &&
    Object.values(levels((_, ago) => [shift(day, -ago), 24])).every(({ value }) => value >= ENOUGH)
  return { list, step, levels, good, start, last: list.map((p) => p.date).sort()[0] }
}

// The good days from `from` until yesterday. A day counts when it is over for both.
export function goodDays(state, from) {
  const { good, start, last } = family(state)
  const found = []
  for (let day = from ?? start; day < last; day = shift(day, 1)) if (good(day)) found.push(day)
  return found
}

// What is missing in the last three days, the largest gap first. Today only from the evening on.
function gaps(parents, need) {
  const sums = {}
  for (const { read, date, hour } of parents)
    for (const [ago, weight] of [3, 2, 1].entries()) {
      if (!ago && hour < EVENING) continue
      for (const [kind, n] of Object.entries(read(shift(date, -ago)).needs[need]))
        if (n < 1 && n != null) sums[kind] = (sums[kind] ?? 0) + weight * (1 - n)
    }
  return Object.entries(sums)
    .sort((a, b) => b[1] - a[1])
    .map(([kind]) => kind)
}

const FEELS = {
  ...{ eat: 'hungry', lighter: 'heavy', train: 'weak', protein: 'weak' },
  ...{ walk: 'bored', sleep: 'sleepy', water: 'sleepy' },
}
// Stroking, playing and feeding please the pet for a day. They never heal and are never missed.
const joy = ({ stroke = 0, play = 0, feed = 0 }) => Math.min(0.1, 0.02 * stroke + 0.04 * (play + feed))

function moodOf(list, levels, care) {
  const values = NEEDS.map((need) => levels[need].value)
  // A need that sinks because nobody writes stops at a third, so silence alone never ends here.
  if (values.some((n) => n < 0.1) || values.filter((n) => n < 0.3).length > 1) return 'ill'
  const worst = Math.min(...values)
  if (worst >= FINE) return worst + joy(care) >= GLAD ? 'glad' : 'calm'
  const need = NEEDS[values.indexOf(worst)]
  return (!levels[need].silent && FEELS[gaps(list, need)[0]]) || 'bored'
}

// One thing that this person can do today for the own half. About the other half it says nothing but
// the need, which stands in the five steps as well.
function wishOf(me, levels, mood) {
  const { date, hour } = me
  const today = me.read(date)
  const late = hour >= EVENING
  const short = (share, enough) => share == null || share < enough
  const doable = {
    eat: short(today.kcal, 0.85),
    lighter: true,
    train: today.open && !late,
    protein: short(today.protein, 0.9),
    walk: !late && short(today.steps, 0.9) && !restsLegs(me.goals.ease, date),
    sleep: true,
    water: short(today.water, 0.9),
  }
  const mine = NEEDS.filter((need) => canFeel(me, need)).map((need) => ({
    need,
    value: halfOf(me, need, date, hour),
    ask: gaps([me], need),
  }))
  const low = mine
    .filter(({ value, ask }) => value < 0.8 && ask.length)
    // Who eats too little is asked to eat before anything else.
    .sort((a, b) => (b.ask[0] === 'eat') - (a.ask[0] === 'eat') || a.value - b.value)
  for (const { need, ask } of low)
    for (const kind of ask) {
      if (!doable[kind]) continue
      // After a heavy day nobody has to go hungry.
      if (kind === 'lighter' && hour >= 18 && today.kcal != null && today.kcal < 0.6)
        return { need: 'food', kind: 'eat', mine: true }
      return { need, kind, mine: true }
    }
  // There is always a way out, and an early night harms nobody.
  if (mood === 'ill' && low.length) return { need: 'energy', kind: 'sleep', mine: true }
  // Too little food to judge the fat is no silence.
  const silent = mine.find(
    ({ need, value }) => value == null && !(need === 'light' && today.kcal != null),
  )
  if (silent) return { need: silent.need, kind: 'write', mine: true }
  // The rest of the way is waiting: today is done.
  if (low.length) return { need: low[0].need, kind: 'none', mine: true }
  const worst = NEEDS.reduce((a, b) => (levels[b].value < levels[a].value ? b : a))
  return { need: levels[worst].value < ENOUGH ? worst : null, kind: 'none', mine: false }
}

// A belly after many days of much, muscles after many trainings, both over the last two weeks.
function bodyOf(list, step) {
  const shapes = list.flatMap(({ goals, date, read, since = '' }) => {
    const all = daysFrom(shift(date, -SLOW), SLOW).map((day) => ({ day, ...read(day) }))
    if (!all.some((day) => day.written)) return []
    const much = ({ needs }) => Math.max(1 - (needs.food.lighter ?? 1), 1 - (needs.light.lighter ?? 1))
    // A training that a pause has taken out of the plan costs nothing.
    const planned = (day) => plannedDays(goals).includes(weekday(day))
    const paused = all.filter(({ day }) => planned(day) && goals.ease && !plannedOn(goals, day)).length
    const wanted = 2 * (plannedDays(goals).length || goals.perWeek || 3)
    const trainings = part((all.filter((day) => day.trained).length + paused) / wanted)
    const protein = mean(all.map(({ needs }) => needs.power.protein ?? 0))
    return [
      {
        round: mean(all.map(much)),
        strong: goals.protein > 0 ? 0.7 * trainings + 0.3 * protein : trainings,
        // Who came yesterday has had no two weeks yet and must not make the pet weaker by coming.
        days: all.filter(({ day }) => day >= since).length,
      },
    ]
  })
  const joint = (key) => cents(weighed(shapes.map((shape) => [step(shape[key]), shape.days])) ?? 0)
  return { round: joint('round'), strong: joint('strong') }
}

export const stageOf = (good) => STAGES.findLastIndex((at) => good >= at)
export const thingsOf = (good) => THINGS.filter(({ at }) => good >= at).map(({ id }) => id)

// The pet as the parent marked `me` sees it. A parent is
//   { id, name, me, since, goals, days, date?, hour?, bowls?, sees? }
// with `days` from daysOf(), an own `date` and `hour` in another time zone, today's meals in `bowls`
// and `sees`, the categories of this diary that `me` may read. `good` is the number of good days, and
// without it they are counted here. `wears` is null for the newest thing and 'none' for nothing.
export function petOf(state) {
  const { id = null, kind = PETS[0], name = '', wears = null, care = {}, waiting = null } = state
  const { list, step, levels, start } = family(state)
  const me = list.find((parent) => parent.me) ?? list[0]
  const now = levels()
  const good = state.good ?? goodDays(state).length
  const stage = stageOf(good)
  const things = thingsOf(good)
  const mood = moodOf(list, now, care)
  const open = (parent, type) => parent === me || !!parent.sees?.includes(type)
  // Who never counts steps does not stand in the way.
  const walkers = list
    .map(({ days, date, read }) => ({
      now: read(date).needs.energy.walk,
      ever: Object.values(days).some((day) => day.steps > 0),
    }))
    .filter((walker) => walker.now != null || walker.ever)
  return {
    ...{ id, kind, name, born: start, stage, good },
    next: STAGES[stage + 1] ?? null,
    things,
    wears: wears === 'none' ? null : things.includes(wears) ? wears : (things.at(-1) ?? null),
    needs: Object.fromEntries(NEEDS.map((need) => [need, now[need].value])),
    body: bodyOf(list, step),
    mood,
    wish: wishOf(me, now, mood),
    parents: list.map((parent) => ({
      id: parent.id,
      name: parent.name,
      me: parent === me,
      written: parent.read(parent.date).written,
      halves: Object.fromEntries(
        NEEDS.map((need) => {
          const half = canFeel(parent, need) ? halfOf(parent, need, parent.date, parent.hour) : null
          return [need, half == null ? null : steps(half)]
        }),
      ),
    })),
    today: {
      bowls: list.flatMap((parent) =>
        (parent.bowls ?? []).map((bowl) => ({
          id: bowl.id,
          parent: parent.id,
          name: open(parent, 'meals') ? bowl.name : null,
          parts: open(parent, 'meals') ? (bowl.parts ?? null) : null,
          fed: !!bowl.fed,
        })),
      ),
      trained: list
        .filter((parent) => open(parent, 'workouts') && parent.read(parent.date).trained)
        .map((parent) => parent.id),
      road: walkers.length ? cents(mean(walkers.map((walker) => step(walker.now ?? 0)))) : 0,
      care: { stroke: care.stroke ?? 0, play: care.play ?? 0 },
    },
    waiting,
  }
}
