// What stands in a week that names only its changes. "Неделя 3–4: дорожка 25 минут" says nothing about the
// squats of the first two weeks, and nobody who writes so means that they are over.
//
// A fact of a plan has `weeks`, `kind` and one of these:
//   lift              an exercise, a warm-up, cardio or a cool-down
//   percent           "75 %" for all exercises
//   every             { sets, reps }: "все упражнения по 2 подхода"
//   kg, name          "жим ногами 55 кг"
//   as                "как неделя 1"
//   more              the exercises of the week come to the others, "добавь планку"
//   rest              nothing is done; 'cardio' or 'lifts' when only a part of the training rests
//   listed            a table names all exercises of the week, a dash in it means none. 'here': one of its
//                     cells is a whole training
//   brief             "Неделя 2: присед 3×11" in one line with its week
import { findExercise } from './catalog.js'
import { sameExercise } from './lifting.js'
import { PARTS, exercises } from './parts.js'
import { joined } from './weekText.js'

const text = JSON.stringify
const same = (a, b) => sameExercise(a.name, b.name)
const without = (list, others) => list.filter((a) => !others.some((b) => same(a, b)))
// "Squat 35 kg" means the "Приседания со штангой" of the day, when there is only one kind of them.
function called(lifts, name) {
  const all = lifts.filter((l) => !l.part)
  const id = findExercise(name)?.id
  const alike = id ? all.filter((l) => findExercise(l.name)?.id === id) : []
  return all.find((l) => sameExercise(l.name, name)) ?? (alike.length === 1 ? alike[0] : null)
}
const ofKind = (key) => (f) => f.kind == null || f.kind === key

// The squats of a whole week, "Неделя 3: приседания 4×12", belong to the days that have squats.
export function intoTheirDays(facts, keys) {
  if (keys.length < 2) return facts
  return facts.flatMap((fact) => {
    const { kind, weeks, lift, name = lift?.name } = fact
    if (kind != null || !weeks || !name || fact.each) return [fact]
    // "Неделя 3: дорожка 25 минут" is for the days that have a treadmill, if not all of them do.
    const cardio = (key) =>
      facts.some(
        (f) => f.kind === key && f.lift?.part && (f.lift.part === 'cardio' || isTreadmill(f.lift)),
      )
    if (lift?.part && (lift.part !== 'cardio' || !keys.some(cardio))) return [fact]
    if (lift?.part) return keys.filter(cardio).map((key) => ({ ...fact, kind: key, wide: true }))
    const own = keys.flatMap((key) => {
      const there = facts.flatMap((f) => (f.kind === key && f.lift ? [f.lift] : []))
      const known = called(
        there.filter((l, i) => there.findIndex((other) => same(other, l)) === i),
        name,
      )
      // "Мостик 4×15" is the "Ягодичный мостик" of that day and keeps its name.
      return known
        ? [{ ...fact, kind: key, wide: true, ...(lift && { lift: { ...lift, name: known.name } }) }]
        : []
    })
    return own.length ? own : [fact]
  })
}

const total = (stages) => stages.reduce((sum, s) => sum + s.sec, 0)
const longest = (stages) => stages.reduce((a, b) => (b.sec > a.sec ? b : a))
// "Дорожка 25 минут" after "20 минут, 6 км/ч, наклон 5 %" keeps the speed and the incline. Who runs in the
// new week and walked before does not run uphill because of it.
function like(lift, before) {
  const old = before.find(
    (l) => l.part === lift.part && l.stages && (same(l, lift) || lift.name === PARTS.cardio),
  )
  if (!old || lift.moves || !old.stages.some((s) => s.kmh)) return lift
  const main = longest(old.stages)
  if (!lift.stages) {
    if (!lift.minutes) return lift
    const more = lift.minutes * 60 - total(old.stages)
    const share = (lift.minutes * 60) / total(old.stages)
    const stages = old.stages.map((s) =>
      main.sec + more >= 60
        ? s === main
          ? { ...s, sec: s.sec + more }
          : s
        : { ...s, sec: Math.max(10, Math.round(s.sec * share)) },
    )
    return { ...lift, name: old.name, stages }
  }
  const [only] = lift.stages
  // "30 минут, наклон 5%": the long part gets steeper, the speed stays.
  if (lift.stages.length === 1 && only.up && !only.kmh) {
    const { stages } = like({ ...lift, stages: undefined }, before)
    if (!stages) return lift
    const long = longest(stages)
    return { ...lift, stages: stages.map((s) => (s === long ? { ...s, up: only.up } : s)) }
  }
  if (lift.stages.length > 1 || only.up || !only.kmh || !main.up || !main.kmh) return lift
  // A plan that had a speed without an incline before means a flat treadmill by it.
  if (before.some((l) => l.part === lift.part && l.stages?.some((s) => s.kmh && !s.up))) return lift
  const near = Math.abs(only.kmh.at(-1) - main.kmh.at(-1)) <= 1 && only.kmh.at(-1) <= 7.5
  return near ? { ...lift, stages: [{ ...only, up: main.up }] } : lift
}

// "Разминка: дорожка 20 минут" and later "Неделя 3: дорожка 25 минут" are one treadmill and not two.
const ON_TREADMILL = /дорожк|treadmill/i
const isTreadmill = (l) =>
  ON_TREADMILL.test(`${l.name} ${l.note ?? ''}`) || !!l.stages?.some((s) => s.up)
function inPlace(lift, before) {
  if (lift.part !== 'cardio' || !isTreadmill(lift) || before.some((l) => l.part === 'cardio'))
    return lift
  const old = before.find((l) => l.part && isTreadmill(l))
  return old ? { ...lift, part: old.part, name: old.name } : lift
}

// "Жим ногами 55 кг" gives the exercise a new weight and leaves its sets.
const KG = /\d{1,3}(?:[.,]\d{1,2})?\s*(?:кг|kg)/giu
function heavier(lift, kg) {
  const own = lift.volume?.match(KG) ?? []
  if (own.length > 1) return null
  if (own.length) return { ...lift, volume: lift.volume.replace(KG, kg) }
  return {
    ...lift,
    volume: `${lift.volume ?? `${lift.sets} × ${lift.reps}${lift.sec ? ' сек' : ''}`}, ${kg}`,
  }
}

// "Все упражнения по 2 подхода": the words of the plan change together with the number.
function counted(lift, { sets, reps }) {
  if (lift.part) return lift
  const now = { ...lift, ...(sets && { sets }), ...(reps && !lift.sec && { reps }) }
  if (!lift.volume) return now
  const [, first, times, old, rest] =
    /^(\d{1,2})(?:[-–]\d{1,2})?(\s*(?:×|sets?\s*[x×]|(?:подход\p{L}*\s+)?по|(?:жиын|тәсіл)\p{L}*\s*[x×]?)\s*)(\d{1,3}(?:[-–]\d{1,3})?)(.*)$/su.exec(
      lift.volume,
    ) ?? []
  return times
    ? { ...now, volume: `${sets ?? first}${times}${now.reps === lift.reps ? old : reps}${rest}` }
    : null
}

// One exercise twice in a week: the line that speaks of fewer weeks is the closer one.
const closest = (here) =>
  here.filter(
    (f) =>
      !here.some(
        (g) =>
          g !== f &&
          g.lift.part === f.lift.part &&
          same(g.lift, f.lift) &&
          g.span[1] - g.span[0] < f.span[1] - f.span[0],
      ),
  )

// The lines of one kind of day: [{ from, to, lift }]. `span` gives the weeks of a fact, `starts` the first
// weeks that the plan names, `lose` hears of what could not be done.
export function linesOf(facts, key, { span, starts, weeks, lose }) {
  const all = facts.map((f) => ({ ...f, span: span(f.weeks) }))
  const own = all.filter(ofKind(key))
  const cuts = [
    ...new Set([1, ...starts, ...own.flatMap(({ span: [from, to] }) => [from, to + 1])]),
  ].filter((n) => n <= weeks)
  cuts.sort((a, b) => a - b)
  const lines = []
  const known = new Map()
  let base = []
  cuts.forEach((from, i) => {
    const to = (cuts[i + 1] ?? weeks + 1) - 1
    const on = own.filter((f) => f.span[0] <= from && f.span[1] >= from)
    const now = closest(on.filter((f) => f.lift))
    const named = all.filter((f) => f.lift && f.kind != null && f.span[0] === from)
    // Other trainings than before, "Верх" and "Низ" instead of А and Б, end the old ones.
    const others =
      from > 1 &&
      named.length > 0 &&
      named.every((f) => f.kind !== key && !all.some((g) => g.kind === f.kind && g.span[0] < from))
    if (others && !now.some((f) => f.kind === key)) base = []
    const as = on.find((f) => f.as && f.span[0] === from)
    const before = (as && [...known].findLast(([week]) => week <= as.as)?.[1]) ?? base
    const rests = on.filter((f) => f.rest).map((f) => f.rest)
    const wide = on.flatMap((f) => (f.lift && !now.includes(f) ? [f.lift] : []))
    const lifts = now.map(({ lift }) =>
      // After a week without the treadmill its speed is the one of the last week that had it.
      lift.part
        ? like(inPlace(lift, before), [...wide, ...before, ...[...known.values()].reverse().flat()])
        : lift,
    )
    // "Пятница: ходьба 30 минут" in a week that writes every other training in full.
    const strong = (f, k) => f.kind === k && f.lift && !f.lift.part && !f.wide
    const full = (k) => {
      const old = all.filter((f) => strong(f, k) && f.span[0] < from)
      const fresh = all.filter((f) => strong(f, k) && f.span[0] === from)
      return fresh.length > 1 && old.every((f) => fresh.some((g) => same(f.lift, g.lift)))
    }
    const trained = [...new Set(all.map((f) => f.kind))].filter(
      (k) => k != null && k !== key && all.some((f) => strong(f, k)),
    )
    const onlyWalks =
      trained.length > 0 &&
      trained.every(full) &&
      !lifts.some((l) => !l.part) &&
      now.some((f) => f.kind === key && !f.wide && f.lift.part === 'cardio' && f.span[0] === from)
    // The whole training is written again, "Блок 3": what it had before and has no more is over.
    let anew = false
    const goesOn = [undefined, 'warm', 'cardio', 'cool'].flatMap((part) => {
      const old = before.filter((l) => l.part === part)
      const here = lifts.filter((l) => l.part === part)
      const fresh = here.filter((l) => now[lifts.indexOf(l)].span[0] === from)
      const left = without(old, here)
      const table = !part && on.some((f) => f.listed === true || (f.listed && fresh.length))
      if (rests.includes(part ?? 'lifts') || table || (!part && onlyWalks)) return []
      const written = (l) =>
        own.some((f) => f.kind === key && !f.wide && f.lift?.part === part && same(f.lift, l))
      if (part && !here.length && anew) return left.filter((l) => !written(l))
      if (!fresh.length || (!part && on.some((f) => f.more))) return left
      const met = fresh.filter((l) => old.some((o) => same(o, l))).length
      // A list of its own takes the place of the old one. One or two of many are a change.
      const list = fresh.length > old.length / 2 || (!met && (part || fresh.length > 1))
      const brief = !part && met === fresh.length && on.some((f) => f.brief && f.span[0] === from)
      if (!part && list && !brief)
        anew = now.some((f) => !f.lift.part && f.kind === key && !f.wide && f.span[0] === from)
      return list && !brief ? [] : left
    })
    if (rests.includes(true) && !now.some((f) => f.weeks && f.span[0] === from)) return
    const whole = [...goesOn, ...lifts]
    for (const { kg, name, text: words } of on.filter((f) => f.kg)) {
      const n = whole.indexOf(called(whole, name))
      const next = n >= 0 && heavier(whole[n], kg)
      if (next) whole[n] = next
      else lose(words)
    }
    const { every, weeks: ofEvery } = on.findLast((f) => f.every) ?? {}
    let shown = whole
    if (every) {
      // "Те же упражнения, но 4×12. Планка 3×50 сек": what has its own sets in that week keeps them.
      const written = (lift) =>
        !lift.part && ofEvery && String(now[lifts.indexOf(lift)]?.weeks) === String(ofEvery)
      const all = exercises(whole).every(written)
      const changed = whole.map((lift) => (!all && written(lift) ? lift : counted(lift, every)))
      changed.forEach((lift, n) => !lift && lose(`${whole[n].name} ${whole[n].volume}`))
      shown = changed.map((lift, n) => lift ?? whole[n])
    }
    // A lighter week is over with its last day, more sets stay.
    const lighter = every && exercises(whole).some((lift) => lift.sets > every.sets)
    base = lighter ? whole : shown
    known.set(from, shown)
    const percent = on.find((f) => f.percent)?.percent
    for (const lift of shown) {
      const said =
        percent && !lift.part
          ? { ...lift, note: joined(lift.note, `${/[\d–—-]+/.exec(percent)[0]} % от максимума`) }
          : lift
      const earlier = lines.find((l) => l.to === from - 1 && text(l.lift) === text(said))
      if (earlier) earlier.to = to
      else if (!lines.some((l) => l.from === from && text(l.lift) === text(said)))
        lines.push({ from, to, lift: said })
    }
  })
  return lines
}

// Two trainings of the first month and "Верх" and "Низ" of the second are two days of a week and not four:
// a kind that begins after another one has ended takes its place.
export function inOneRow(rows) {
  const first = (row) => Math.min(...row.lines.map((l) => l.from))
  const last = (row) => Math.max(...row.lines.map((l) => l.to))
  const done = []
  for (const row of rows) {
    const before =
      row.lines.length > 0 &&
      done.find((r) => r.lines.length && last(r) < first(row) && (!r.days.length || !row.days.length))
    if (!before) {
      done.push(row)
      continue
    }
    const called = (r) => r.title ?? (/^(?:[А-Г]|\d)$/.test(r.name) ? '' : r.name)
    const title = [called(before), called(row)].filter(Boolean).join(', ').slice(0, 40)
    if (title && title !== before.name) before.title = title
    before.lines = [...before.lines, ...row.lines]
    if (!before.days.length) before.days = row.days
  }
  return done
}
