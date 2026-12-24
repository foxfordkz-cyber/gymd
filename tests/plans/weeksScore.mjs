// Compares what the reader made of a plan that changes by week with what a person expects.
//   node tests/plans/weeksScore.mjs            both groups, field by field
//   node tests/plans/weeksScore.mjs aside -v   one group, with every difference
//
//   weeks 8 | 3               how many weeks, trainings a week when the text says only a number
//   until 05-31               the last day
//   = А | 0,2                 a kind of day, its weekdays. "-" is a kind without a name
//   1-2 ~cardio | 15 | 2@5/2 11@5.5/5-6     weeks, minutes and stages: minutes @ km/h / incline
//   1 ~cardio | 24 | 8*1run+2walk           the same eight times
//   1-4 ~cool | 5 | moves 4   stretches or joints one after another
//   1 Планка | 3 | 30s        an exercise with sets, repetitions or seconds, then the percent
//   steps 1 | 5000            steps a day
//   ! words                   must be visible somewhere, also under "not understood"
import { pathToFileURL } from 'node:url'
import { weeksAside } from './weeksAside.mjs'

export const today = '2026-12-24'
export const FIELDS = ['weeks', 'days', 'lines', 'amount', 'stages', 'moves', 'steps', 'shown']
const pair = (s) => s.split('-').map(Number)
const stage = (s) => {
  const [, min, way] = /^([\d.]+)(run|walk)$/.exec(s) ?? []
  if (min) return { sec: min * 60, way }
  const [time, pace] = s.split('@')
  const [kmh, up] = pace.split('/')
  return { sec: time * 60, kmh: pair(kmh), ...(up && { up: pair(up) }) }
}
const stagesOf = (s) =>
  s.split(' ').flatMap((piece) => {
    const [, times, list] = /^(\d+)\*(.+)$/.exec(piece) ?? [null, 1, piece]
    return Array.from({ length: +times }, () => list.split('+').map(stage)).flat()
  })

export function expected(want) {
  const plan = { kinds: [], steps: [], shown: [] }
  for (const row of want.trim().split('\n')) {
    const [head, ...cells] = row.split('|').map((s) => s.trim())
    if (head.startsWith('!')) plan.shown.push(row.slice(1).trim())
    else if (head.startsWith('weeks '))
      Object.assign(plan, { weeks: +head.slice(6), perWeek: cells[0] === '-' ? null : +cells[0] })
    else if (head.startsWith('until ')) plan.until = '2027-' + head.slice(6)
    else if (head.startsWith('=')) {
      const name = head.slice(1).trim()
      plan.kinds.push({
        name: name === '-' ? '' : name,
        days: cells[0] ? cells[0].split(',').map(Number) : [],
        lines: [],
      })
    } else if (head.startsWith('steps ')) {
      const [from, to = from] = pair(head.slice(6))
      plan.steps.push({ from, to, count: +cells[0] })
    } else {
      const [, weeks, name] = /^([\d-]+) (.+)$/.exec(head)
      const [from, to = from] = pair(weeks)
      const line = { from, to, name }
      if (name.startsWith('~')) {
        line.minutes = cells[0] === '-' ? null : +cells[0]
        if (cells[1]?.startsWith('moves')) line.moves = +cells[1].slice(6)
        else if (cells[1]) line.stages = stagesOf(cells[1])
      } else Object.assign(line, { sets: +cells[0], reps: cells[1], percent: cells[2] })
      plan.kinds.at(-1).lines.push(line)
    }
  }
  return plan
}

const even = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[–—]/g, '-')
    .replace(/[^\p{L}\d+.,-]+/gu, ' ')
    .trim()
const inWeek = (n) => (line) => line.from <= n && (line.to ?? line.from) >= n
const alike = (want, got) =>
  want.length === got?.length &&
  want.every(
    (s, i) =>
      s.sec === got[i].sec &&
      (!s.way || s.way === got[i].way) &&
      (!s.kmh || s.kmh.join() === got[i].kmh?.join()) &&
      (!s.up || s.up.join() === (got[i].up ?? [0]).join()),
  )

export function scoreWeeks(plans, { readCourse, findExercise, exercise }) {
  const total = Object.fromEntries(FIELDS.map((f) => [f, { right: 0, all: 0 }]))
  const wrong = []
  const same = (a, b) =>
    exercise(a) === exercise(b) || (!!findExercise(a) && findExercise(a).id === findExercise(b)?.id)
  for (const { id, text, want } of plans) {
    const plan = expected(want)
    const got = readCourse(text, today) ?? { kinds: [], steps: [], skipped: [], unread: [] }
    const mark = (field, ok, what) => {
      total[field].all++
      if (ok) total[field].right++
      else wrong.push(`${id} · ${field}: ${what}`)
    }
    mark('weeks', got.weeks === plan.weeks, `${plan.weeks}, got ${got.weeks}`)
    if (plan.perWeek)
      mark('weeks', got.perWeek === plan.perWeek, `${plan.perWeek} a week, got ${got.perWeek}`)
    if (plan.until) mark('weeks', got.until === plan.until, `until ${plan.until}, got ${got.until}`)
    const left = [...got.kinds]
    for (const kind of plan.kinds) {
      const at = left.findIndex(
        (k) => k.days.join() === kind.days.join() && (!kind.name || k.name === kind.name),
      )
      const about = `${kind.name || 'kind'} ${kind.days.join()}`
      mark(
        'days',
        at >= 0,
        `${about}, got ${got.kinds.map((k) => k.name + ' ' + k.days.join()).join(' / ')}`,
      )
      const lines = at >= 0 ? [...left.splice(at, 1)[0].lines] : []
      const used = new Set()
      for (const line of kind.lines) {
        const weeks = Array.from({ length: line.to - line.from + 1 }, (_, i) => line.from + i)
        const part = line.name.startsWith('~') && line.name.slice(1)
        const found = weeks.map((n) =>
          lines.find(
            (l) =>
              inWeek(n)(l) &&
              !used.has(n + ' ' + lines.indexOf(l)) &&
              (part
                ? l.lift.part === part && !!l.lift.moves === !!line.moves
                : !l.lift.part && same(l.lift.name, line.name)),
          ),
        )
        found.forEach((l, i) => l && used.add(weeks[i] + ' ' + lines.indexOf(l)))
        const of = `${about}, week ${line.from}-${line.to} ${line.name}`
        const lifts = found.map((l) => l?.lift)
        const every = (test) => lifts.every((lift) => lift && test(lift))
        const seen = JSON.stringify(lifts[0])
        mark(
          'lines',
          every(() => true),
          of,
        )
        if (part) {
          mark(
            'amount',
            every((l) => (l.minutes ?? null) === line.minutes),
            `${of} ${line.minutes}, ${seen}`,
          )
          if (line.stages)
            mark(
              'stages',
              every((l) => alike(line.stages, l.stages)),
              `${of}, ${seen}`,
            )
          if (line.moves)
            mark(
              'moves',
              every((l) => l.moves?.length === line.moves),
              `${of}, ${seen}`,
            )
        } else {
          const seconds = line.reps.endsWith('s')
          mark(
            'amount',
            every((l) => l.sets === line.sets && !!l.sec === seconds && l.reps === parseInt(line.reps)),
            `${of} ${line.sets} ${line.reps}, ${seen}`,
          )
          if (line.percent)
            mark(
              'amount',
              every((l) => `${l.volume} ${l.note}`.includes(line.percent)),
              `${of} ${line.percent} %, ${seen}`,
            )
        }
      }
      // What the plan does not have is wrong too.
      for (const line of lines)
        for (let n = line.from; n <= (line.to ?? line.from); n++)
          if (!used.has(n + ' ' + lines.indexOf(line)))
            mark('lines', false, `${about}, not in the plan: week ${n} ${JSON.stringify(line.lift)}`)
    }
    for (const kind of left) mark('days', false, `not in the plan: ${kind.name} ${kind.days.join()}`)
    for (const { from, to, count } of plan.steps)
      mark(
        'steps',
        got.steps?.some((s) => s.from === from && (s.to ?? s.from) === to && s.count === count),
        `${from}-${to} ${count}, got ${JSON.stringify(got.steps)}`,
      )
    const words = ({ name, volume, note, moves = [] }) =>
      [name, volume, note, ...moves.flatMap((m) => [m.name, m.tip])].filter(Boolean).join(' | ')
    const all = even(
      [
        got.note,
        ...got.kinds.flatMap((k) => k.lines.map(({ lift }) => words(lift))),
        ...(got.skipped ?? []),
        ...(got.unread ?? []),
      ].join(' | '),
    )
    for (const piece of plan.shown) mark('shown', all.includes(even(piece)), piece)
  }
  return { total, wrong }
}

export async function load() {
  const [course, catalog, lifting] = await Promise.all(
    ['courseText.js', 'catalog.js', 'lifting.js'].map((file) => import('../../src/' + file)),
  )
  return { ...course, ...catalog, ...lifting }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const modules = await load()
  const { weeksShown } = await import('./weeksShown.mjs')
  for (const [name, plans] of Object.entries({ shown: weeksShown, aside: weeksAside })) {
    if (args.some((a) => ['shown', 'aside'].includes(a)) && !args.includes(name)) continue
    const { total, wrong } = scoreWeeks(plans, modules)
    const clean = plans.filter(({ id }) => !wrong.some((w) => w.startsWith(id + ' ')))
    console.log(`${name}: ${clean.length} of ${plans.length} plans without a fault`)
    for (const field of FIELDS)
      console.log(' ', field.padEnd(8), `${total[field].right}/${total[field].all}`)
    const sum = (key) => Object.values(total).reduce((n, t) => n + t[key], 0)
    console.log(' ', 'all'.padEnd(8), `${sum('right')}/${sum('all')}`)
    if (args.includes('-v')) for (const line of wrong) console.log('  -', line)
  }
}
