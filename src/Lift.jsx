import React, { Fragment, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  Flag,
  Flame,
  Minus,
  Plus,
  Timer,
  Trash2,
} from 'lucide-react'
import { Barbell, sideText } from './Barbell'
import Figure from './Figure'
import { RestBar, RestScreen, prepareSound, useAwake } from './Rest'
import { FeelMark, SetFeel, howFar } from './SetFeel'
import { ErrorMsg } from './Tools'
import { inSeconds, isTimed, plannedInSeconds, wasUnknown, weighed } from './catalog'
import { LONGEST, clock, goesOn, lasting, num, recall, remember as keep, seconds, stretch } from './day'
import { FEEL, leftOf, passed, setMark, stepLeft, stepMark, tapMark, typeOut } from './feel.js'
import { unloaded } from './gear'
import { inWords, newRecord, plates, plural, warmup } from './gym'
import { Hold, RecordScreen, Technique, Warmup } from './later'
import { fromPlan, nextInSeconds, sameExercise, strengthSummary, targets } from './lifting'
import { useOutfit } from './outfit'
import { nextTurn } from './pairs.js'
import { askedLeft, askedWarm, otherWords } from './planWords.js'
import { repsBySet } from './schedule'

export const display = (n) => (n == null ? '' : String(n).replace('.', ','))
// "60 × 8", "24 × 40 сек". Without a weight there is nothing to multiply: "20 повт.", "40 сек".
export const label = (s, timed) =>
  (s.kg > 0 ? display(s.kg) + ' × ' : '') +
  (timed ? lasting(s.reps) : s.reps + (s.kg > 0 ? '' : ' повт.'))
// The same for a set that did not work out: "60 × 8 из 12".
export const came = (s, timed) =>
  setMark(s) !== 'failed' ? label(s, timed) : (s.kg > 0 ? display(s.kg) + ' × ' : '') + howFar(s, timed)
// A time in a field: "40" or "1:30". Text that is not a time stays as it was typed.
const tidy = (value) => {
  const n = seconds(value)
  return n >= 60 ? clock(n) : Number.isNaN(n) ? value : String(n)
}
const read = (value) => Number(String(value).replace(',', '.'))
const fresh = () => ({ kg: '', reps: '', done: false })
const warming = () => ({ ...fresh(), warm: true })
const NOTHING = { prior: null, suggestion: null }

// What the weight field means. The words in the name win over the usual equipment.
function equipment(name, item, planned) {
  const key = name.toLowerCase()
  if (/гантел|гир/.test(key)) return 'dumbbell'
  if (item?.timed) return item.load
  if (/тренаж|блок|смит|кроссовер/.test(key)) return 'machine'
  if (/штанг/.test(key)) return 'barbell'
  if (planned?.home || unloaded(key)) return 'body'
  // A planned exercise that names no equipment is done with the own weight.
  return item?.load ?? (planned && !/тяг|(^| )жим/.test(key) ? 'body' : 'machine')
}

function parseRow(row, timed) {
  const kg = String(row.kg).trim().replace(',', '.'),
    typed = String(row.reps).trim(),
    reps = timed && typed ? String(seconds(typed)) : typed
  if (kg && (!/^\d*\.?\d+$/.test(kg) || Number(kg) > 5000))
    throw Error('Проверь вес в кг. Дробную часть можно ввести через запятую.')
  if (reps && (!/^\d+$/.test(reps) || Number(reps) < 1 || Number(reps) > LONGEST))
    throw Error(
      timed ? 'Введи время в секундах или как 1:30.' : 'Введи целое число повторов от 1 до 10 000.',
    )
  if (row.done && kg && !reps)
    throw Error(timed ? 'Для отметки введи время.' : 'Для отметки введи повторы.')
  if (row.done && !kg)
    throw Error(
      timed
        ? 'Для отметки заполни вес и время. Без веса укажи 0 кг.'
        : 'Для отметки заполни вес и повторы. Для своего веса укажи 0 кг.',
    )
  const set = { kg: kg ? Number(kg) : null, reps: reps ? Number(reps) : null, done: row.done }
  // Every set says its mark, `null` for none: the server keeps the marks that an older page leaves out.
  const marked = { ...set, feel: row.feel, ...(row.feel === 'failed' && { aim: row.aim }) }
  if (row.warm) return { ...set, feel: null, warm: true }
  const left = leftOf({ ...marked, left: row.left })
  return setMark(marked) ? { ...marked, ...(left !== null && { left }) } : { ...set, feel: null }
}
const quietly = (timed) => (row) => {
  try {
    return parseRow(row, timed)
  } catch {
    return { kg: null, reps: null, done: false }
  }
}

export function Lift({
  pending,
  items,
  date,
  name,
  initial,
  api,
  store,
  reload,
  close,
  guard,
  rest,
  following,
  last,
  aim,
  careful,
  next: another,
  // The exercises of the superset with their sets, and the way to one of them.
  pair = [],
  turnTo,
}) {
  // A set with a weight must not change the drawing in the middle of the training.
  const look = useOutfit()
  const [item] = useState(() => look(name))
  // A record goes on the way it was begun. One that does not say it, of an exercise that only the plan
  // knows, follows the plan.
  const [timed] = useState(() =>
    initial
      ? inSeconds(initial) ||
        !!(initial.sec === undefined && aim?.sec && (!isTimed(name) || wasUnknown(name)))
      : nextInSeconds(items, date, name, aim),
  )
  const inReps = !timed
  // The numbers of the plan, if it counts the same way, and what stands there without any.
  const quota = aim && plannedInSeconds(aim) === timed ? aim : null
  const usual = timed ? (item?.aim?.[1] ?? 30) : null
  const shown = (reps) => (timed ? tidy(display(reps)) : display(reps))
  const [rows, setRows] = useState(() =>
    initial
      ? initial.setsData.map((s) => ({
          ...s,
          kg: display(s.kg),
          reps: shown(s.reps),
          goal: timed && s.reps < quota?.reps ? quota.reps : null,
        }))
      : [
          ...Array.from({ length: askedWarm(aim) }, warming),
          ...Array.from({ length: aim?.sets ?? item?.aim?.[0] ?? 3 }, fresh),
        ],
  )
  // Warm-up sets stand above and are not counted: `place` is the number of a working set, from 0.
  const working = rows.filter((s) => !s.warm).length
  const place = (i) => (rows[i].warm ? -1 : rows.slice(0, i).filter((s) => !s.warm).length)
  // The set that is being timed: { row, from, total } and `held` after the end.
  const [hold, time] = useState(null)
  const [record, setRecord] = useState(initial),
    [error, err] = useState(''),
    [busy, lock] = useState(false),
    [dirty, modify] = useState(false)
  const [message, tell] = useState(''),
    [confirm, ask] = useState(false),
    [win, celebrate] = useState(null),
    [lesson, teach] = useState(false),
    // Does this training have a weight? «Добавить вес» answers 'now'.
    [weighted, weigh] = useState(() => !!initial?.setsData.some((s) => s.kg > 0)),
    [bar, setBar] = useState(() => recall('bar', 20))
  const [note, annotate] = useState(initial?.note || ''),
    // Marks are saved one after another by the `save` of the first tap. What is typed meanwhile is here.
    noted = useRef(note)
  // The set whose choice of marks is open. While its rest goes on, coming back opens it again.
  const rested = rest.active && rest.next?.set?.name === name ? rest.next.set.row : null
  const [marking, mark] = useState(rested)
  // Counts the taps that ask for the choice: on a hill, or the tick of the last set. Only they move the page.
  const [calls, bringUp] = useReducer((n) => n + 1, 0)
  const id = useRef(crypto.randomUUID()),
    unanswered = useRef(null),
    // The record as the diary holds it now, and the marks that are still on their way there.
    stored = useRef(initial),
    wanted = useRef(null),
    sending = useRef(null),
    typing = useRef(0),
    here = useRef(true),
    choice = useRef(null),
    ticked = useRef(0),
    tapped = useRef(false),
    table = useRef(null),
    dial = useRef(null)
  useAwake(goesOn(date))

  // An exercise in seconds that names no equipment is a pose, like one of a plan.
  const kind = equipment(name, item, aim || timed)
  const guide = useMemo(
    () =>
      fromPlan(
        targets(items, date, name, working, inReps, careful),
        ...[items, date, name, quota, careful],
      ),
    [items, date, name, working, inReps, quota, careful],
  )
  const guideOf = (i) => guide[place(i)] ?? NOTHING
  // Sets that were counted the other way are not a target.
  const recounted = items.some(
    (e) =>
      (e.inReps || e.sec !== undefined) &&
      inSeconds(e) !== timed &&
      e.date <= date &&
      sameExercise(e.name, name),
  )
  // "RIR 1-2" of a plan in plain words. The same number twice is said once.
  const others = pair.filter((m) => !sameExercise(m.name, name)).map((m) => `«${m.name}»`)
  const spare = [...new Set((inReps && askedLeft(aim)) || [])]
  const later = inReps && nextInSeconds(items, date, name, aim)
  const info = strengthSummary(rows.map(quietly(timed)))
  const told = guide.find((s) => s.by)
  const canStep = !told && guide.some((s) => s.suggestion?.reps > s.prior?.reps)
  // A warm-up that was left out stays behind once the real sets have begun.
  const current = rows.findIndex((s, i) => !passed(s) && !(s.warm && rows.slice(i).some(passed)))
  const best = useMemo(() => {
    const parsed = rows.map(quietly(timed))
    return rows.map((row, i) => row.done && newRecord(items, date, name, parsed, i, inReps))
  }, [rows, items, date, name, timed, inReps])

  // An empty field stands for the target, for the set before it or for the plan of the week.
  // A set that was stopped early (`goal` is what it aimed at) does not make the next one shorter.
  const planned = [],
    // What a set is meant to be, whatever is written in its field.
    meant = [],
    ladder = quota ? repsBySet(quota) : []
  const before = (i) => (rows[i - 1]?.warm ? undefined : i - 1)
  rows.forEach((row, i) => {
    const reps = ladder[place(i)] || rows[before(i)]?.goal
    const hint = guideOf(i).suggestion ?? { ...planned[before(i)], ...(reps && { reps }) }
    const target = hint?.reps || quota?.reps || usual
    meant.push(row.goal || (timed ? seconds(target) : Number(target)) || 0)
    planned.push({
      kg:
        row.kg !== ''
          ? row.kg
          : display(hint?.kg ?? (kind === 'body' || (timed && !weighed(name)) ? 0 : null)),
      reps: row.reps !== '' ? row.reps : shown(target),
    })
  })
  // Half, 70 and 85 per cent of the first working set, for the barbell with plates that can be put on.
  const heavy = rows.findIndex((s) => !s.warm)
  const lighter = read(planned[heavy].kg)
  const easier = kind === 'barbell' ? warmup(lighter, bar) : warmup(lighter, 0).slice(1)
  const warms = rows.filter((s) => s.warm).length
  rows.forEach((row, i) => {
    if (!row.warm) return
    const { kg, reps } = easier[Math.floor((i * easier.length) / warms)] ?? {
      kg: kind === 'barbell' ? bar : kind === 'body' || (timed && !weighed(name)) ? 0 : null,
      reps: Math.ceil((meant[heavy] || 10) / 2),
    }
    meant[i] = 0
    planned[i] = {
      kg: row.kg !== '' ? row.kg : display(kg),
      reps: row.reps !== '' ? row.reps : timed ? shown(Math.ceil(meant[heavy] / 2)) : display(reps),
    }
  })
  const advice = otherWords(aim?.note, ...(spare.length ? ['left'] : []), ...(warms ? ['warm'] : []))
  const active = current < 0 ? rows.length - 1 : current
  // The big numbers. A set that gave nothing has 0 there and not the plan.
  const stopped = rows[active].feel === 'failed'
  const dialed =
    stopped && rows[active].reps === '' ? { ...planned[active], reps: '0' } : planned[active]
  const kg = planned[active].kg === '' ? NaN : read(planned[active].kg)
  const loaded = plates(Number.isFinite(kg) ? kg : bar, bar)

  // A mark may arrive after the exercise was closed. Then the guard belongs to another one.
  function protect(state) {
    if (here.current) guard.current = state
  }
  function remember(entry) {
    stored.current = entry
    setRecord(entry)
  }
  function update(next) {
    typing.current++
    setRows(next)
    modify(true)
    guard.current = 'dirty'
    tell('')
    err('')
    ask(false)
  }
  // Remember a request whose answer never arrived. The server may have stored it.
  async function send(...call) {
    unanswered.current = call
    try {
      const { entry, failure } = await api(...call)
      unanswered.current = null
      if (failure && entry?.pending && navigator.onLine) {
        remember(entry)
        throw Error(failure.message + ' Запись ждёт отправки.')
      }
      return entry
    } catch (e) {
      if (!e.unsure) unanswered.current = null
      throw e
    }
  }
  // Ticking a row logs what its fields show, including the grey numbers.
  async function toggle(i) {
    const row = rows[i]
    // The second half of a double tap must not undo the set.
    if (row.done && Math.abs(Date.now() - ticked.current) < 600) return
    prepareSound()
    const { kg, reps } = planned[i]
    const plain = { ...row, feel: null, aim: null, kept: null }
    if (plain.left != null) plain.left = null
    const next = row.done
      ? { ...plain, done: false }
      : { ...plain, kg, reps: timed ? tidy(reps) : reps, done: true }
    const all = rows.map((r, j) => (i === j ? next : r))
    if (!(await save(all))) return
    mark(next.done && !next.warm ? i : null)
    if (!next.done) return
    ticked.current = Date.now()
    // The bar gets its next plates now, that is rest enough.
    if (next.warm) return
    const parsed = all.map(quietly(timed))
    const best = newRecord(items, date, name, parsed, i, inReps)
    celebrate(best)
    const turn = turnAfter(all)
    if (turn && turn.name !== name) {
      if (!turn.rest) return best ? undefined : turning.current(turn.name)
      if (goesOn(date))
        rest.start({
          label: `Дальше подход ${turn.set}`,
          text: turn.name,
          set: { name, row: i },
        })
      return
    }
    const after = all.findIndex((r) => !passed(r) && !r.warm)
    if (after < 0) bringUp()
    if (!goesOn(date) || after < 0) return
    const target = guideOf(after).suggestion ?? {
      ...parsed[i],
      reps: ladder[place(after)] || next.goal || parsed[i].reps,
    }
    const was = guideOf(after).prior
    rest.start({
      label: `Дальше подход ${place(after) + 1} из ${working}`,
      text: inWords(target, timed),
      was: was && 'В прошлый раз ' + label(was, timed),
      set: { name, row: i },
    })
  }
  // Whose set comes next in the superset. The own sets are those on the screen.
  const turnAfter = (all) => {
    const own = all.filter((s) => !s.warm)
    const mine = { name, sets: own.length, done: own.filter(passed).length }
    return nextTurn(
      pair.map((m) => (sameExercise(m.name, name) ? mine : m)),
      name,
    )
  }
  const turn = !dirty && !rows[active].warm && turnAfter(rows)
  // Before the first set it does not matter who begins.
  const other = turn && turn.name !== name && rows.some((s) => !s.warm && passed(s)) ? turn : null
  // A mark is seen at once and saved behind it. Of quick taps only the last one travels.
  const count = (row) => (timed ? seconds(row.reps) : Number(row.reps)) || 0
  function put(i, change) {
    const { reps, ...set } = change({ ...rows[i], reps: count(rows[i]) })
    const next = rows.map((r, j) => (i === j ? { ...set, reps: reps ? shown(reps) : '' } : r))
    setRows(next)
    wanted.current = next
    sending.current ??= (async () => {
      while (wanted.current) {
        const all = wanted.current
        wanted.current = null
        if (await save(all, false, true)) continue
        modify(true)
        protect('dirty')
      }
      sending.current = null
    })()
  }
  const feelOf = (i) => (
    <SetFeel
      index={place(i)}
      set={quietly(timed)(rows[i])}
      timed={timed}
      busy={busy}
      say={(feel) => {
        put(i, (set) => tapMark(set, feel, meant[i], timed))
        bringUp()
      }}
      count={(way) => put(i, (set) => stepMark(set, way, timed))}
      more={(way) => put(i, (set) => stepLeft(set, way))}
    />
  )
  function patch(i, vals) {
    update(rows.map((r, j) => (i === j ? typeOut(r, vals) : r)))
  }
  function step(field, delta) {
    const now = dialed
    if (field === 'reps' && timed) {
      const n = seconds(now.reps)
      return patch(active, {
        ...now,
        reps: tidy(stretch(n > 0 || (stopped && n === 0) ? n : usual, delta)),
      })
    }
    const value = now[field] === '' ? NaN : read(now[field])
    const start = field === 'reps' ? 8 : kind === 'barbell' ? bar : 0
    const next = Number.isFinite(value) ? Math.round((value + delta) * 1000) / 1000 : start
    const least = field === 'reps' && !stopped ? 1 : 0
    patch(active, { ...now, [field]: display(Math.min(5000, Math.max(least, next))) })
  }
  // The clock works with what the fields show. The tap also allows the sound at the end.
  function start(row = active, total = seconds(planned[row].reps)) {
    if (!(total >= 1 && total <= LONGEST)) return err('Введи время в секундах или как 1:30.')
    prepareSound()
    rest.stop()
    err('')
    guard.current ??= 'dirty'
    time({ row, from: Date.now(), total })
  }
  function stop(held) {
    // A tap by mistake leaves the set as it was.
    if (held < 1) {
      guard.current = dirty ? 'dirty' : null
      return time(null)
    }
    time({ ...hold, held })
    patch(hold.row, { ...planned[hold.row], reps: tidy(held), goal: hold.total, done: false })
  }
  // `calm` is the way of a mark: the fields stay open and what is typed meanwhile stays unsaved.
  async function save(next, finish = false, calm = false) {
    if (busy) return
    err('')
    tell('')
    const typed = typing.current
    try {
      let data = next.map((row) => parseRow(row, timed))
      // Once a record has warm-up sets or «Ещё смогу», every set says both, or the server would think that
      // a page from before has forgotten them.
      if ([...data, ...(stored.current?.setsData ?? [])].some((s) => s.warm || s.left != null))
        data = data.map((s) => ({ ...s, warm: !!s.warm, left: s.left ?? null }))
      if (!data.some((r) => r.reps != null || r.kg != null))
        throw Error(
          `Введи ${light ? '' : 'вес или '}${timed ? 'время' : 'повторы'} хотя бы для одного подхода.`,
        )
      if (!calm) {
        lock(true)
        // The tick shows with the tap, the answer comes later. An error takes it back.
        setRows(next)
        await sending.current
        guard.current = 'saving'
      }
      // Repeating it unchanged is safe and tells what the diary holds now.
      let base = stored.current
      if (unanswered.current) {
        base = await send(...unanswered.current)
        remember(base)
      }
      const body = {
        name,
        type: 'workouts',
        date,
        setsData: data,
        note: noted.current,
        minutes: base?.minutes ?? null,
        // Said where the name alone does not tell it, or tells the opposite.
        ...((timed || isTimed(name)) && { sec: timed }),
        ...(base ? { previous: base } : { clientId: id.current }),
      }
      const saved = await send(base ? 'entries/' + base.id : 'entries', body, base ? 'PUT' : 'POST')
      remember(saved)
      if (!calm || typed === typing.current) {
        modify(false)
        protect(null)
      }
      store(saved)
      tell('Сохранено')
      if (finish) close()
      return true
    } catch (e) {
      if (!calm) setRows(rows)
      err(e.message)
      protect(dirty || unanswered.current ? 'dirty' : null)
      reload()
    } finally {
      if (!calm) lock(false)
    }
  }
  async function remove() {
    if (!confirm) {
      ask(true)
      return
    }
    lock(true)
    await sending.current
    guard.current = 'saving'
    try {
      const { current: last } = stored
      const result = await api('entries/' + last.id, { previous: last }, 'DELETE')
      guard.current = null
      if (!result.entry?.pending) store(last, true)
      close()
    } catch (e) {
      err(e.message)
      guard.current = dirty ? 'dirty' : null
      reload()
    } finally {
      lock(false)
    }
  }
  const addWarm = (count) =>
    update([...rows.slice(0, warms), ...Array.from({ length: count }, warming), ...rows.slice(warms)])
  // The next warm-up set goes first, then the last working one.
  const extra = rows[active].warm && !rows[active].done ? active : rows.length - 1
  const type = (field) => table.current?.querySelectorAll(`input[data-field=${field}]`)[active]?.focus()
  // With the own weight alone the repetitions or the time take the big numbers. A weight that was
  // written down now or last time brings the kilograms back.
  const light = kind === 'body' && !weighted && !guide.some(({ prior }) => prior?.kg > 0)
  const turning = useRef(turnTo)
  turning.current = turnTo
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])
  // Under the last set of an exercise the choice may lie behind the button at the bottom. After every other
  // set the page stays where it is, also when the rest is over: most people go on without a mark.
  const resting = rest.active && rest.big
  useEffect(() => {
    if (calls) choice.current?.scrollIntoView({ block: 'nearest' })
  }, [calls])
  // The button is gone after the tap, the keyboard goes on with the weight.
  useEffect(() => {
    if (weighted === 'now') dial.current?.focus({ preventScroll: true })
  }, [weighted])
  const length = timed ? seconds(dialed.reps) : NaN
  const unit = !timed
    ? plural(Number(dialed.reps) || 0, 'повтор', 'повтора', 'повторов')
    : length >= 60
      ? 'мин'
      : 'сек'
  const [less, more] = timed
    ? ['Меньше времени', 'Больше времени']
    : ['Меньше повторов', 'Больше повторов']
  const minutes = timed && planned.some((row) => seconds(row.reps) >= 60)
  const stride = kind === 'dumbbell' ? 1 : 2.5
  // Stands out only when every set is done.
  const onward = record && !dirty && (
    <button
      className={'onward ' + (current < 0 ? 'primary' : 'secondary')}
      disabled={busy}
      onClick={() => another(name)}
    >
      <span>
        {last ? 'Итог тренировки' : 'Следующее упражнение'}
        {following && <small>{following}</small>}
      </span>
      {last ? <Flag /> : <ArrowRight />}
    </button>
  )
  return (
    <div className="lift">
      {kind === 'barbell' ? (
        <Barbell kg={Number.isFinite(kg) ? kg : bar} bar={bar} />
      ) : (
        item && (
          <div className="lift-figure">
            <Figure item={item} />
          </div>
        )
      )}
      {item && (
        <button className="lesson" onClick={() => teach(true)}>
          {kind === 'barbell' && <Figure item={item} still />}
          Как делать
        </button>
      )}
      {(aim?.volume || advice || others.length > 0 || spare.length > 0) && (
        <div className="tip lift-plan">
          {aim?.volume && <b>{aim.volume}</b>}
          {others.length > 0 && <p>Суперсет: по очереди с {others.join(', ')}.</p>}
          {advice && <p>{advice}</p>}
          {spare.length > 0 && (
            <p>
              {spare.at(-1)
                ? `Заканчивай подход, когда сил осталось ещё на ${spare.join('–')} ${plural(spare.at(-1), 'повтор', 'повтора', 'повторов')}.`
                : 'Делай повторы, пока получается.'}
            </p>
          )}
        </div>
      )}
      <fieldset disabled={busy}>
        {light ? (
          <div className="dial">
            <button aria-label={less} onClick={() => step('reps', -1)}>
              <Minus />
            </button>
            <button
              className="dial-kg"
              aria-label={timed ? 'Ввести время' : 'Ввести повторы'}
              onClick={() => type('reps')}
            >
              <strong>{dialed.reps || '—'}</strong>
              <small>{unit}</small>
            </button>
            <button aria-label={more} onClick={() => step('reps', 1)}>
              <Plus />
            </button>
          </div>
        ) : (
          <div className="dial">
            <button
              aria-label={'Меньше на ' + display(stride) + ' кг'}
              onClick={() => step('kg', -stride)}
            >
              <Minus />
            </button>
            <button ref={dial} className="dial-kg" aria-label="Ввести вес" onClick={() => type('kg')}>
              <strong>{planned[active].kg || '—'}</strong>
              <small>{kind === 'dumbbell' ? 'кг, одна гантель' : 'кг'}</small>
            </button>
            <button
              aria-label={'Больше на ' + display(stride) + ' кг'}
              onClick={() => step('kg', stride)}
            >
              <Plus />
            </button>
          </div>
        )}
        {kind === 'barbell' && (
          <div className="side">
            <span>
              {loaded.list.length
                ? 'На сторону ' + sideText(loaded.list)
                : kg < bar
                  ? 'Легче пустого грифа'
                  : 'Пустой гриф'}
              {loaded.rest > 0 && '. Ещё ' + num(loaded.rest) + ' кг блинами не набрать'}
            </span>
            <select
              aria-label="Вес грифа"
              value={bar}
              onChange={(e) => {
                setBar(Number(e.target.value))
                keep('bar', Number(e.target.value))
              }}
            >
              {[20, 15, 10].map((n) => (
                <option key={n} value={n}>
                  Гриф {n} кг
                </option>
              ))}
            </select>
          </div>
        )}
        {!light && (
          <div className="dial reps">
            <button aria-label={less} onClick={() => step('reps', -1)}>
              <Minus />
            </button>
            <span>
              <strong>{dialed.reps || '—'}</strong> {unit}
            </span>
            <button aria-label={more} onClick={() => step('reps', 1)}>
              <Plus />
            </button>
          </div>
        )}
        {light && (
          <button className="text-btn lift-weight" onClick={() => weigh('now')}>
            <Plus />
            Добавить вес
          </button>
        )}
        {told && current >= 0 && <p className="lift-why">{told.reason}</p>}
        {timed && current >= 0 && goesOn(date) && (
          <button className="primary full time-key" onClick={() => start()}>
            <Timer />
            Засечь
          </button>
        )}
        <div className={'sets' + (timed ? ' timed' : '') + (light ? ' light' : '')} ref={table}>
          <div className="lift-grid lift-legend">
            <span />
            <span>Прошлый раз</span>
            {!light && <span>Кг</span>}
            <span>{!timed ? 'Повт.' : minutes ? 'Время' : 'Сек'}</span>
            <span />
          </div>
          {rows.map((s, i) => {
            const { prior, suggestion } = guideOf(i)
            const over = passed(s)
            const said = over && setMark(quietly(timed)(s))
            return (
              <Fragment key={i}>
                <div className={'lift-grid ' + (over ? 'logged' : current === i ? 'next-set' : '')}>
                  <b>{s.warm ? <Flame /> : place(i) + 1}</b>
                  {s.warm ? (
                    <span className="hint">Разминка</span>
                  ) : over ? (
                    <button
                      className="hint said"
                      aria-expanded={marking === i}
                      aria-label={`Как прошёл подход ${place(i) + 1}?` + (said ? ' ' + FEEL[said] : '')}
                      onClick={() => {
                        mark(marking === i ? null : i)
                        bringUp()
                      }}
                    >
                      {said ? <FeelMark set={quietly(timed)(s)} /> : <i className="feel-open" />}
                      {prior && <span>{label(prior, timed)}</span>}
                      {best[i] && <em>рекорд</em>}
                    </button>
                  ) : suggestion ? (
                    <button
                      className="hint"
                      aria-label={
                        'Подставить ориентир ' +
                        label(suggestion, timed) +
                        ' для подхода ' +
                        (place(i) + 1)
                      }
                      onClick={() =>
                        patch(i, {
                          kg: display(suggestion.kg),
                          reps: shown(suggestion.reps),
                          done: false,
                        })
                      }
                    >
                      {label(prior, timed)}
                      {suggestion.reps > prior.reps && <ArrowUpRight />}
                      {best[i] && <em>рекорд</em>}
                    </button>
                  ) : (
                    <span className="hint">{best[i] ? <em>рекорд</em> : '—'}</span>
                  )}
                  {(light ? ['reps'] : ['kg', 'reps']).map((k) => (
                    <input
                      key={k}
                      data-field={k}
                      aria-label={
                        (k === 'kg' ? 'Вес, кг' : timed ? 'Время' : 'Повторы') + ' · подход ' + (i + 1)
                      }
                      value={s[k]}
                      inputMode={k === 'kg' ? 'decimal' : 'numeric'}
                      maxLength={9}
                      placeholder={over && k === 'reps' ? '0' : planned[i][k] || '–'}
                      // WebKit drops a selection made on focus once the finger lifts, and typing then
                      // mixes the old number with the new one. A tap selects on click instead.
                      onPointerDown={(e) => (tapped.current = document.activeElement !== e.target)}
                      onFocus={(e) => tapped.current || e.target.select()}
                      onClick={(e) => {
                        if (tapped.current) e.target.select()
                        tapped.current = false
                      }}
                      onChange={(e) => patch(i, { [k]: e.target.value })}
                      // "90" becomes "1:30" when the typing is over.
                      onBlur={() =>
                        timed &&
                        k === 'reps' &&
                        s.reps !== tidy(s.reps) &&
                        setRows(rows.map((r, j) => (i === j ? { ...r, reps: tidy(r.reps) } : r)))
                      }
                    />
                  ))}
                  <button
                    className="tick"
                    aria-pressed={s.done}
                    aria-label={(s.done ? 'Снять отметку · подход ' : 'Выполнить подход ') + (i + 1)}
                    onClick={() => toggle(i)}
                  >
                    <Check />
                  </button>
                </div>
                {over && !s.warm && marking === i && !resting && (
                  <div className="feel-under" ref={choice}>
                    {feelOf(i)}
                  </div>
                )}
              </Fragment>
            )
          })}
          <div className="lift-tools">
            <button disabled={rows.length >= 20} onClick={() => update([...rows, fresh()])}>
              <Plus />
              Подход
            </button>
            <button
              disabled={extra === rows.length - 1 && (working === 1 || passed(rows.at(-1)))}
              onClick={() => update(rows.filter((_, i) => i !== extra))}
            >
              <Minus />
              Убрать
            </button>
            <button
              disabled={rows.length >= 20 || rows.some((s) => !s.warm && passed(s))}
              onClick={() => addWarm(1)}
            >
              <Plus />
              Разминка
            </button>
            <small role="status">
              {busy
                ? 'Сохраняю…'
                : dirty
                  ? 'Есть изменения'
                  : pending.rows.some((r) => r.id === pending.box.resolve(record?.id))
                    ? 'Ждёт отправки'
                    : message ||
                      (info.volume > 0 && !timed ? 'Поднято ' + num(info.volume) + ' кг' : '')}
            </small>
          </div>
        </div>
      </fieldset>
      <p className="lift-note">
        {quota &&
          !quota.volume &&
          `По плану ${quota.sets} ${plural(quota.sets, 'подход', 'подхода', 'подходов')} по ${timed ? lasting(quota.reps) : quota.reps}${quota.kg ? ` с весом ${display(quota.kg)} кг` : ''}. `}
        {guide.some((g) => g.prior)
          ? 'Серые цифры записываются сами. Если результат другой, впиши свои.' +
            (canStep
              ? ` Стрелка предлагает ${timed ? 'чуть дольше' : 'ещё один повтор'}, если прошлые два раза было легко.`
              : '')
          : timed
            ? light
              ? 'Поставь своё время и нажми «Засечь».'
              : 'Поставь свой вес и время, потом нажми «Засечь».'
            : 'Начни со своих значений.' + (kind === 'body' ? '' : ' Без отягощения введи 0 кг.')}
        {recounted &&
          (timed
            ? ' Раньше здесь записывались повторы. Они остались в дневнике, но в ориентир не идут.'
            : ' Раньше здесь записывалось время. Оно осталось в дневнике, но в ориентир не идёт.')}
        {later && ' Эта запись сделана в повторах, время считается со следующей тренировки.'}
      </p>
      {kind === 'barbell' && (
        <Warmup
          kg={rows[active].warm ? lighter : kg}
          bar={bar}
          add={!warms && !rows.some(passed) && rows.length <= 16 ? addWarm : null}
        />
      )}
      <details className="fold">
        <summary>Заметка{record && ' и удаление'}</summary>
        <textarea
          aria-label="Заметка"
          maxLength={500}
          rows={2}
          disabled={busy}
          placeholder="Как прошли подходы?"
          value={note}
          onChange={(e) => {
            annotate(e.target.value)
            noted.current = e.target.value
            update(rows)
          }}
        />
        {record && (
          <button className="danger" disabled={busy} onClick={remove}>
            <Trash2 />
            {confirm ? 'Подтвердить удаление' : 'Удалить упражнение'}
          </button>
        )}
      </details>
      {current >= 0 && !other && onward}
      <div className="lift-save">
        {rest.active && !rest.big && <RestBar rest={rest} open={() => rest.resize(true)} />}
        <ErrorMsg value={error} />
        {other ? (
          <button className="onward primary" disabled={busy} onClick={() => turnTo(other.name)}>
            <span>
              Дальше подход {other.set}
              <small>{other.name}</small>
            </span>
            <ArrowRight />
          </button>
        ) : (
          current >= 0 && (
            <button className="done" disabled={busy} onClick={() => toggle(current)}>
              <Check />
              {rows[current].warm
                ? `Разминка ${current + 1} готова`
                : `Подход ${place(current) + 1} готов`}
            </button>
          )
        )}
        {dirty && (
          <button className="secondary" disabled={busy} onClick={() => save(rows, true)}>
            Сохранить и закрыть
          </button>
        )}
        {current < 0 && !other && onward}
      </div>
      {lesson && (
        <section className="lesson-screen" aria-label={'Техника · ' + item.name}>
          <button className="back" onClick={() => teach(false)}>
            <ChevronLeft />
            Назад к подходам
          </button>
          <h3>{item.name}</h3>
          <Technique item={item} />
        </section>
      )}
      {hold && (
        <Hold
          hold={hold}
          label={
            rows[hold.row].warm
              ? `Разминка ${hold.row + 1} из ${warms}`
              : `Подход ${place(hold.row) + 1} из ${working}`
          }
          end={stop}
          again={() => start(hold.row, hold.total)}
          save={() => {
            time(null)
            toggle(hold.row)
          }}
          close={() => time(null)}
        />
      )}
      {win ? (
        <RecordScreen
          win={win}
          timed={timed}
          name={name}
          bar={kind === 'barbell' && bar}
          rest={rest}
          close={() => {
            celebrate(null)
            if (other && !other.rest) turnTo(other.name)
          }}
        />
      ) : (
        resting && (
          <RestScreen rest={rest} onward={other && (() => turnTo(other.name))}>
            {rested !== null && rows[rested] && passed(rows[rested]) && (
              <>
                {feelOf(rested)}
                <ErrorMsg value={error} />
              </>
            )}
          </RestScreen>
        )
      )}
    </div>
  )
}
