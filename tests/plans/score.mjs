// Compares what the reader made of a plan with what a person expects.
//   node tests/plans/score.mjs            both groups, field by field
//   node tests/plans/score.mjs shown -v   one group, with every difference
//   node tests/plans/score.mjs shown --src=../other/src   another version of the reader
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { aside } from './aside.mjs'
import { expected } from './read.mjs'
import { shown } from './shown.mjs'

export const FIELDS = ['days', 'exercises', 'sets', 'amount', 'weight', 'side', 'rest', 'parts', 'shown']
const FAILURE = /отказ|макс|max|amrap|failure|шегіне|шаршағанша/i
const SIDE = /ног|рук|сторон|leg|side|arm|each|аяқ|жақ|қол|кол/i

// The words of a plan and of the diary without the differences that nobody sees.
const even = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[–—]/g, '-')
    .replace(/\s*-\s*/g, '-')
    .replace(/[^\p{L}\d+.,-]+/gu, ' ')
    .trim()

// `modules` holds readWeek, inDiaryWords, findExercise and exercise of one version.
export function score(plans, { readWeek, inDiaryWords, findExercise, exercise }) {
  const total = Object.fromEntries(FIELDS.map((f) => [f, { right: 0, all: 0 }]))
  const wrong = []
  for (const { id, text, want } of plans) {
    const plan = expected(want)
    const got = inDiaryWords(readWeek(text))
    const mark = (field, ok, what) => {
      total[field].all++
      if (ok) total[field].right++
      else wrong.push(`${id} · ${field}: ${what}`)
    }
    const same = (a, b) =>
      exercise(a) === exercise(b) || (!!findExercise(a) && findExercise(a).id === findExercise(b)?.id)
    const words = ({ name, volume, note, said }) =>
      [name, volume, note, said].filter(Boolean).join(' | ')
    const left = [...got.days]
    plan.days.forEach((day, i) => {
      const at = left.findIndex((d) => d.days.join() === day.on.join())
      mark(
        'days',
        at >= 0,
        `${day.on.join() || 'day ' + (i + 1)}, got ${got.days.map((d) => d.days.join()).join(' / ')}`,
      )
      const real = at >= 0 ? left.splice(at, 1)[0] : { lifts: [] }
      const lifts = real.lifts.filter((l) => !l.part)
      for (const { name, sets, amount, kg, side, rest } of day.lifts) {
        const n = lifts.findIndex((l) => same(l.name, name))
        const lift = n >= 0 ? lifts.splice(n, 1)[0] : null
        const said = lift
          ? `${name}: ${lift.sets}×${lift.reps}${lift.sec ? 's' : ''} ${words(lift)}`
          : name
        mark('exercises', !!lift, said)
        mark('sets', lift?.sets === sets, `${sets}, ${said}`)
        mark('amount', !!lift && right(lift, amount), `${amount}, ${said}`)
        const visible = even(lift && words(lift))
        if (kg)
          mark('weight', new RegExp(`(?:^|[^\\d])${kg} ?(?:кг|kg)`).test(visible), `${kg}, ${said}`)
        if (side) mark('side', !!lift && SIDE.test(`${lift.volume} ${lift.note}`), said)
        if (rest)
          mark(
            'rest',
            new RegExp(`(?:^|\\D)${even(rest)}(?!\\d)`).test(even(lift?.note)),
            `${rest}, ${said}`,
          )
      }
      // What the plan does not have is wrong too.
      for (const lift of lifts) mark('exercises', false, 'not in the plan: ' + words(lift))
      const parts = real.lifts.filter((l) => l.part)
      for (const { kind, minutes } of day.parts) {
        const n = parts.findIndex((p) => p.part === kind && (p.minutes ?? null) === minutes)
        mark(
          'parts',
          n >= 0,
          `${kind} ${minutes}, got ${parts.map((p) => p.part + ' ' + p.minutes).join(', ')}`,
        )
        if (n >= 0) parts.splice(n, 1)
      }
      for (const part of parts) mark('parts', false, 'not in the plan: ' + words(part))
    })
    for (const day of left) mark('days', false, 'not in the plan: ' + day.name)
    const all = even(
      [
        ...got.days.flatMap((d) => [d.name, ...d.lifts.map(words)]),
        ...got.things.map((t) => t.name),
        ...got.skipped,
        ...(got.unread ?? []),
        got.note,
      ].join(' | '),
    )
    for (const piece of plan.shown) mark('shown', all.includes(even(piece)), piece)
  }
  return { total, wrong }
}

function right(lift, amount) {
  const seconds = amount.endsWith('s')
  const told = seconds ? amount.slice(0, -1) : amount
  const seen = even(lift.volume)
  if (amount === 'max') return FAILURE.test(`${lift.volume} ${lift.note}`)
  if (told.includes('/')) {
    const list = told.split('/')
    return lift.reps === +list[0] && seen.replace(/\D+/g, '/').includes(list.join('/'))
  }
  const [from, to] = told.split('-')
  if (!!lift.sec !== seconds || lift.reps !== +from) return false
  return !to || seen.includes(`${from}-${to}`)
}

export async function load(src) {
  const from = (file) => import(pathToFileURL(path.resolve(src, file)))
  const [week, kazakh, catalog, lifting] = await Promise.all(
    ['weekText.js', 'kazakhPlan.js', 'catalog.js', 'lifting.js'].map(from),
  )
  return { ...week, ...kazakh, ...catalog, ...lifting }
}

export const share = ({ right, all }) =>
  `${right}/${all}` + (all ? ` ${Math.round((100 * right) / all)}%` : '')

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const src =
    args.find((a) => a.startsWith('--src='))?.slice(6) ?? path.join(import.meta.dirname, '../../src')
  const modules = await load(src)
  for (const [name, plans] of Object.entries({ shown, aside })) {
    if (args.some((a) => a in { shown, aside }) && !args.includes(name)) continue
    const { total, wrong } = score(plans, modules)
    console.log(`${name}, ${plans.length} plans`)
    for (const field of FIELDS) console.log(' ', field.padEnd(10), share(total[field]))
    const all = Object.values(total).reduce(
      (sum, t) => ({ right: sum.right + t.right, all: sum.all + t.all }),
      { right: 0, all: 0 },
    )
    console.log(' ', 'all'.padEnd(10), share(all))
    if (args.includes('-v')) for (const line of wrong) console.log('  -', line)
  }
}
