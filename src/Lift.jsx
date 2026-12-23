import React, { useMemo, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, ChevronLeft, Minus, Plus, Trash2 } from 'lucide-react'
import { Barbell, sideText } from './Barbell'
import Figure from './Figure'
import { RestBar, RestScreen, clock, prepareSound, useAwake } from './Rest'
import Technique from './Technique'
import { ErrorMsg } from './Tools'
import { findExercise } from './catalog'
import { unloaded } from './gear'
import { fmt, iso, num, recall, remember as keep } from './day'
import { newRecord, plates, plural, warmup } from './gym'
import { strengthSummary, targets } from './lifting'
import { inSeconds, repsBySet } from './schedule'

export const display = (n) => (n == null ? '' : String(n).replace('.', ','))
// Without a weight there is nothing to multiply: "20 повт.", not "0 × 20".
export const label = (s, timed = false) =>
  (s.kg > 0 ? display(s.kg) + ' × ' : '') + s.reps + (timed ? ' сек' : s.kg > 0 ? '' : ' повт.')
const read = (value) => Number(String(value).replace(',', '.'))
const fresh = () => ({ kg: '', reps: '', done: false })

// What the weight field means. The words in the name win over the usual equipment.
function equipment(name, item, planned) {
  const key = name.toLowerCase()
  if (/гантел|гир/.test(key)) return 'dumbbell'
  if (/тренаж|блок|смит|кроссовер/.test(key)) return 'machine'
  if (/штанг/.test(key)) return 'barbell'
  if (planned?.home || unloaded(key)) return 'body'
  // A planned exercise that names no equipment is done with the own weight.
  return item?.load ?? (planned && !/тяг|(^| )жим/.test(key) ? 'body' : 'machine')
}

function parseRow(row) {
  const kg = String(row.kg).trim().replace(',', '.'),
    reps = String(row.reps).trim()
  if (kg && (!/^\d*\.?\d+$/.test(kg) || Number(kg) > 5000))
    throw Error('Проверь вес в кг. Дробную часть можно ввести через запятую.')
  if (reps && (!/^\d+$/.test(reps) || Number(reps) < 1 || Number(reps) > 10000))
    throw Error('Введи целое число повторов от 1 до 10 000.')
  if (row.done && (!kg || !reps))
    throw Error('Для отметки заполни вес и повторы. Для своего веса укажи 0 кг.')
  return { kg: kg ? Number(kg) : null, reps: reps ? Number(reps) : null, done: row.done }
}
const quietly = (row) => {
  try {
    return parseRow(row)
  } catch {
    return { kg: null, reps: null, done: false }
  }
}

function RecordScreen({ win, name, bar, rest, close, timed }) {
  return (
    <section className="record-screen" aria-label="Новый рекорд">
      <p>{name}</p>
      <h3>Новый рекорд</h3>
      {bar && win.now.kg >= bar ? <Barbell kg={win.now.kg} bar={bar} /> : <div className="record-gap" />}
      <strong>
        {timed
          ? label(win.now, true)
          : win.now.kg > 0
            ? display(win.now.kg) + ' кг × ' + win.now.reps
            : label(win.now)}
      </strong>
      <p>
        Было {label(win.was, timed)}, {fmt(win.date)}
      </p>
      <button className="primary" onClick={close}>
        {rest.active && rest.big && rest.left > 0 ? 'К отдыху · ' + clock(rest.left) : 'Дальше'}
      </button>
    </section>
  )
}

function Warmup({ kg, bar }) {
  const sets = warmup(kg, bar)
  if (!sets.length) return null
  return (
    <details className="fold">
      <summary>
        Разминка
        <small>
          {sets.length} {plural(sets.length, 'подход', 'подхода', 'подходов')} до {display(kg)} кг
        </small>
      </summary>
      <ol className="warmup">
        {sets.map((set) => {
          const { list } = plates(set.kg, bar)
          return (
            <li key={set.kg}>
              <b>{label(set)}</b>
              <small>{list.length ? 'на сторону ' + sideText(list) : 'пустой гриф'}</small>
            </li>
          )
        })}
      </ol>
    </details>
  )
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
  aim,
  next: another,
}) {
  const [rows, setRows] = useState(() =>
    initial
      ? initial.setsData.map((s) => ({ ...s, kg: display(s.kg), reps: display(s.reps) }))
      : Array.from({ length: aim?.sets ?? 3 }, fresh),
  )
  const [record, remember] = useState(initial),
    [error, err] = useState(''),
    [busy, lock] = useState(false),
    [dirty, modify] = useState(false)
  const [message, tell] = useState(''),
    [confirm, ask] = useState(false),
    [win, celebrate] = useState(null),
    [lesson, teach] = useState(false),
    [bar, setBar] = useState(() => recall('bar', 20))
  const [note, annotate] = useState(initial?.note || '')
  const id = useRef(crypto.randomUUID()),
    unanswered = useRef(null),
    ticked = useRef(0),
    tapped = useRef(false),
    table = useRef(null)
  useAwake(date === iso())

  const item = findExercise(name)
  const kind = equipment(name, item, aim)
  const timed = inSeconds(aim, item)
  const guide = useMemo(() => targets(items, date, name, rows.length), [items, date, name, rows.length])
  const info = strengthSummary(rows.map(quietly))
  const canStep = guide.some((s) => s.suggestion?.reps > s.prior?.reps)
  const current = rows.findIndex((s) => !s.done)
  const best = useMemo(() => {
    const parsed = rows.map(quietly)
    return rows.map((row, i) => row.done && newRecord(items, date, name, parsed, i))
  }, [rows, items, date, name])

  // An empty field stands for the target, for the set before it or for the plan of the week.
  const planned = [],
    ladder = aim ? repsBySet(aim) : []
  rows.forEach((row, i) => {
    const hint = guide[i].suggestion ?? { ...planned[i - 1], ...(ladder[i] && { reps: ladder[i] }) }
    planned.push({
      kg: row.kg !== '' ? row.kg : display(hint?.kg ?? (kind === 'body' ? 0 : null)),
      reps: row.reps !== '' ? row.reps : display(hint?.reps || aim?.reps),
    })
  })
  const active = current < 0 ? rows.length - 1 : current
  const kg = planned[active].kg === '' ? NaN : read(planned[active].kg)
  const loaded = plates(Number.isFinite(kg) ? kg : bar, bar)

  function update(next) {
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
    const next = row.done ? { ...row, done: false } : { ...planned[i], done: true }
    const all = rows.map((r, j) => (i === j ? next : r))
    if (!(await save(all)) || !next.done) return
    ticked.current = Date.now()
    const parsed = all.map(quietly)
    celebrate(newRecord(items, date, name, parsed, i))
    const after = all.findIndex((r) => !r.done)
    if (date !== iso() || after < 0) return
    const target = guide[after].suggestion ?? {
      ...parsed[i],
      ...(ladder[after] && { reps: ladder[after] }),
    }
    const was = guide[after].prior
    rest.start({
      label: `Дальше подход ${after + 1} из ${all.length}`,
      text:
        target.kg > 0
          ? display(target.kg) + ' кг × ' + target.reps + (timed ? ' сек' : '')
          : target.reps + (timed ? ' сек' : ' повт.'),
      was: was && 'В прошлый раз ' + label(was, timed),
    })
  }
  function patch(i, vals) {
    update(rows.map((r, j) => (i === j ? { ...r, ...vals } : r)))
  }
  function step(field, delta) {
    const now = planned[active]
    const value = now[field] === '' ? NaN : read(now[field])
    const start = field === 'reps' ? 8 : kind === 'barbell' ? bar : 0
    const next = Number.isFinite(value) ? Math.round((value + delta) * 1000) / 1000 : start
    patch(active, { ...now, [field]: display(Math.min(5000, Math.max(field === 'reps' ? 1 : 0, next))) })
  }
  async function save(next, finish = false) {
    if (busy) return
    err('')
    tell('')
    try {
      const data = next.map(parseRow)
      if (!data.some((r) => r.reps != null || r.kg != null))
        throw Error('Введи вес или повторы хотя бы для одного подхода.')
      lock(true)
      guard.current = 'saving'
      // Repeating it unchanged is safe and tells what the diary holds now.
      let base = record
      if (unanswered.current) {
        base = await send(...unanswered.current)
        remember(base)
      }
      const body = {
        name,
        type: 'workouts',
        date,
        setsData: data,
        note,
        minutes: base?.minutes ?? null,
        ...(base ? { previous: base } : { clientId: id.current }),
      }
      const saved = await send(base ? 'entries/' + base.id : 'entries', body, base ? 'PUT' : 'POST')
      remember(saved)
      setRows(next)
      modify(false)
      guard.current = null
      store(saved)
      tell('Сохранено')
      if (finish) close()
      return true
    } catch (e) {
      err(e.message)
      guard.current = dirty || unanswered.current ? 'dirty' : null
      reload()
    } finally {
      lock(false)
    }
  }
  async function remove() {
    if (!confirm) {
      ask(true)
      return
    }
    lock(true)
    guard.current = 'saving'
    try {
      const result = await api('entries/' + record.id, { previous: record }, 'DELETE')
      guard.current = null
      if (!result.entry?.pending) store(record, true)
      close()
    } catch (e) {
      err(e.message)
      guard.current = dirty ? 'dirty' : null
      reload()
    } finally {
      lock(false)
    }
  }
  const type = () => table.current?.querySelectorAll('input')[active * 2]?.focus()
  const stride = kind === 'dumbbell' ? 1 : 2.5
  // Stands out only when every set is done.
  const onward = record && !dirty && (
    <button
      className={'onward ' + (current < 0 ? 'primary' : 'secondary')}
      disabled={busy}
      onClick={() => another(name)}
    >
      <span>
        Следующее упражнение
        {following && <small>{following}</small>}
      </span>
      <ArrowRight />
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
      {(aim?.volume || aim?.note) && (
        <p className="tip lift-plan">
          {aim.volume && <b>{aim.volume}</b>}
          {aim.note}
        </p>
      )}
      <fieldset disabled={busy}>
        <div className="dial">
          <button
            aria-label={'Меньше на ' + display(stride) + ' кг'}
            onClick={() => step('kg', -stride)}
          >
            <Minus />
          </button>
          <button className="dial-kg" aria-label="Ввести вес" onClick={type}>
            <strong>{planned[active].kg || '—'}</strong>
            <small>{kind === 'dumbbell' ? 'кг, одна гантель' : 'кг'}</small>
          </button>
          <button aria-label={'Больше на ' + display(stride) + ' кг'} onClick={() => step('kg', stride)}>
            <Plus />
          </button>
        </div>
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
        <div className="dial reps">
          <button
            aria-label={timed ? 'Меньше секунд' : 'Меньше повторов'}
            onClick={() => step('reps', -1)}
          >
            <Minus />
          </button>
          <span>
            <strong>{planned[active].reps || '—'}</strong>{' '}
            {timed ? 'сек' : plural(Number(planned[active].reps) || 0, 'повтор', 'повтора', 'повторов')}
          </span>
          <button
            aria-label={timed ? 'Больше секунд' : 'Больше повторов'}
            onClick={() => step('reps', 1)}
          >
            <Plus />
          </button>
        </div>
        <div className="sets" ref={table}>
          <div className="lift-grid lift-legend">
            <span />
            <span>Прошлый раз</span>
            <span>Кг</span>
            <span>{timed ? 'Сек' : 'Повт.'}</span>
            <span />
          </div>
          {rows.map((s, i) => {
            const { prior, suggestion } = guide[i]
            return (
              <div
                className={'lift-grid ' + (s.done ? 'logged' : current === i ? 'next-set' : '')}
                key={i}
              >
                <b>{i + 1}</b>
                {suggestion ? (
                  <button
                    className="hint"
                    aria-label={
                      'Подставить ориентир ' + label(suggestion, timed) + ' для подхода ' + (i + 1)
                    }
                    onClick={() =>
                      patch(i, {
                        kg: display(suggestion.kg),
                        reps: String(suggestion.reps),
                        done: false,
                      })
                    }
                  >
                    {label(prior, timed)}
                    {!s.done && suggestion.reps > prior.reps && <ArrowUpRight />}
                    {best[i] && <em>рекорд</em>}
                  </button>
                ) : (
                  <span className="hint">{best[i] ? <em>рекорд</em> : '—'}</span>
                )}
                {['kg', 'reps'].map((k) => (
                  <input
                    key={k}
                    aria-label={
                      (k === 'kg' ? 'Вес, кг' : timed ? 'Секунды' : 'Повторы') + ' · подход ' + (i + 1)
                    }
                    value={s[k]}
                    inputMode={k === 'kg' ? 'decimal' : 'numeric'}
                    maxLength={9}
                    placeholder={planned[i][k] || '–'}
                    // WebKit drops a selection made on focus once the finger lifts, and typing then
                    // mixes the old number with the new one. A tap selects on click instead.
                    onPointerDown={(e) => (tapped.current = document.activeElement !== e.target)}
                    onFocus={(e) => tapped.current || e.target.select()}
                    onClick={(e) => {
                      if (tapped.current) e.target.select()
                      tapped.current = false
                    }}
                    onChange={(e) => patch(i, { [k]: e.target.value })}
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
            )
          })}
          <div className="lift-tools">
            <button disabled={rows.length >= 20} onClick={() => update([...rows, fresh()])}>
              <Plus />
              Подход
            </button>
            <button
              disabled={rows.length === 1 || rows.at(-1).done}
              onClick={() => update(rows.slice(0, -1))}
            >
              <Minus />
              Убрать
            </button>
            <small role="status">
              {busy
                ? 'Сохраняю…'
                : dirty
                  ? 'Есть изменения'
                  : pending.rows.some((r) => r.id === pending.box.resolve(record?.id))
                    ? 'Ждёт отправки'
                    : message || (info.volume > 0 ? 'Поднято ' + num(info.volume) + ' кг' : '')}
            </small>
          </div>
        </div>
      </fieldset>
      <p className="lift-note">
        {aim &&
          !aim.volume &&
          `По плану ${aim.sets} ${plural(aim.sets, 'подход', 'подхода', 'подходов')} по ${aim.reps}${timed ? ' сек' : ''}. `}
        {guide.some((g) => g.prior)
          ? 'Серые цифры записываются сами. Если результат другой, впиши свои.' +
            (canStep
              ? ` Стрелка предлагает ещё ${timed ? 'одну секунду' : 'один повтор'}, если прошлые два раза было легко.`
              : '')
          : 'Начни со своих значений. Без отягощения введи 0 кг.'}
      </p>
      {kind === 'barbell' && <Warmup kg={kg} bar={bar} />}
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
      {current >= 0 && onward}
      <div className="lift-save">
        {rest.active && !rest.big && <RestBar rest={rest} open={() => rest.resize(true)} />}
        <ErrorMsg value={error} />
        {current >= 0 && (
          <button className="done" disabled={busy} onClick={() => toggle(current)}>
            <Check />
            Подход {current + 1} готов
          </button>
        )}
        {dirty && (
          <button className="secondary" disabled={busy} onClick={() => save(rows, true)}>
            Сохранить и закрыть
          </button>
        )}
        {current < 0 && onward}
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
      {win ? (
        <RecordScreen
          win={win}
          timed={timed}
          name={name}
          bar={kind === 'barbell' && bar}
          rest={rest}
          close={() => celebrate(null)}
        />
      ) : (
        rest.active && rest.big && <RestScreen rest={rest} />
      )}
    </div>
  )
}
