import React, { useState, useEffect, useRef } from 'react'
import {
  Check,
  Plus,
  Minus,
  Timer,
  Trash2,
  ChevronRight,
  Dumbbell,
  Activity,
  ArrowUpRight,
} from 'lucide-react'
import { lastWorkout, sameExercise, strengthSummary, targets } from './lifting'
import { fmt, iso, num } from './day'
import { ErrorMsg } from './Tools'
import './lift.css'

const popular = [
  'Жим лёжа',
  'Приседания',
  'Становая тяга',
  'Тяга верхнего блока',
  'Жим ногами',
  'Подтягивания',
  'Жим гантелей сидя',
  'Ягодичный мост',
]
const display = (n) => (n == null ? '' : String(n).replace('.', ','))
const label = (s) => display(s.kg) + ' × ' + s.reps
const fresh = () => ({ kg: '', reps: '', done: false })
const recentNames = (items, date) => [
  ...new Set(
    items
      .filter((e) => e.date <= date && e.type === 'workouts' && (e.setsData || e.sets))
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((e) => e.name)
      .concat(popular),
  ),
]
export function LiftPicker({ items, date, start, other }) {
  const [name, change] = useState('')
  const last = name ? null : lastWorkout(items, date)
  const choices = recentNames(items, date).filter(
    (n) =>
      n.toLowerCase().replaceAll('ё', 'е').includes(name.trim().toLowerCase().replaceAll('ё', 'е')) &&
      !last?.names.some((x) => sameExercise(x, n)),
  )
  const today = (n) =>
    strengthSummary(
      items.find((e) => e.type === 'workouts' && e.date === date && sameExercise(e.name, n))?.setsData,
    ).completed
  return (
    <div className="lift-picker">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) start(name.trim())
        }}
      >
        <label>
          Название упражнения
          <input
            maxLength={120}
            placeholder="Найти или ввести своё"
            value={name}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        {name.trim() && !choices.includes(name.trim()) && (
          <button className="primary full">
            <Plus />
            Добавить «{name.trim()}»
          </button>
        )}
      </form>
      {last && (
        <section className="repeat">
          <h3>Как в прошлый раз · {fmt(last.date)}</h3>
          {last.names.map((n) => {
            const done = today(n)
            return (
              <button key={n} className={done ? 'started' : ''} onClick={() => start(n)}>
                {done ? <Check /> : <Dumbbell />}
                <span>
                  {n}
                  {done > 0 && <small>Сегодня · {done} подх.</small>}
                </span>
                <ChevronRight />
              </button>
            )
          })}
          <h3>Другие упражнения</h3>
        </section>
      )}
      {!name && (
        <button className="other" onClick={other}>
          <Activity />
          Кардио или запись по времени
          <ChevronRight />
        </button>
      )}
      {choices.map((n) => {
        const prior = targets(items, date, n, 1)[0].prior
        return (
          <button key={n} onClick={() => start(n)}>
            <Dumbbell />
            <span>
              {n}
              {prior && (
                <small>
                  {fmt(prior.date)} · {label(prior)} в первом подходе
                </small>
              )}
            </span>
            <ChevronRight />
          </button>
        )
      })}
    </div>
  )
}
export function WorkoutList({ entries, own, edit, start }) {
  return (
    <section className="paper workouts">
      <div className="row">
        <h2>
          <Dumbbell />
          Тренировки
        </h2>
        {own && (
          <button className="round" aria-label="Добавить · Тренировки" onClick={start}>
            <Plus />
          </button>
        )}
      </div>
      {!entries.length && (
        <p className="empty">
          {own
            ? 'Выбери упражнение и отмечай каждый подход по ходу тренировки.'
            : 'Записей за этот день нет.'}
        </p>
      )}
      {entries.map((e) => {
        const summary = strengthSummary(e.setsData)
        const text = e.setsData
          ? [
              summary.completed + ' из ' + e.setsData.length + ' подх.',
              summary.volume > 0 && num(summary.volume) + ' кг объём',
            ]
          : [
              e.sets && e.sets + ' подх.',
              e.reps && e.reps + ' повт.',
              e.kg != null && display(e.kg) + ' кг',
            ]
        const Wrapper = own ? 'button' : 'div'
        return (
          <Wrapper key={e.id} className="session-line" onClick={own ? () => edit(e) : undefined}>
            <span>
              <b>{e.name}</b>
              <small>
                {[...text, e.minutes && e.minutes + ' мин', e.note].filter(Boolean).join(' · ')}
              </small>
              {e.setsData && (
                <span className="set-tags">
                  {e.setsData.map((s, i) => (
                    <span className={s.done ? 'finished' : ''} key={i}>
                      {s.done ? label(s) : '№' + (i + 1) + ' —'}
                    </span>
                  ))}
                </span>
              )}
            </span>
            {own && <ChevronRight />}
          </Wrapper>
        )
      })}
    </section>
  )
}

function Rest({ deadline, until, start }) {
  const [now, time] = useState(Date.now)
  useEffect(() => {
    if (!deadline) return
    time(Date.now())
    const tick = () => time(Date.now())
    const id = setInterval(tick, 500)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [deadline])
  const left = Math.max(0, Math.ceil((deadline - now) / 1000))
  return (
    <div className="lift-rest">
      <Timer />
      <strong>
        {deadline
          ? left
            ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
            : 'Время вышло'
          : 'Отдых'}
      </strong>
      {deadline ? (
        <>
          <button onClick={() => until(Math.max(Date.now(), deadline) + 30000)}>+30 с</button>
          <button onClick={() => until(0)}>Стоп</button>
        </>
      ) : (
        <>
          {[60, 90, 120].map((n) => (
            <button key={n} onClick={() => start(n)}>
              {n} с
            </button>
          ))}
        </>
      )}
    </div>
  )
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
export function Lift({ items, date, name, initial, api, store, reload, close, guard, next: another }) {
  const [rows, setRows] = useState(() =>
    initial
      ? initial.setsData.map((s) => ({ ...s, kg: display(s.kg), reps: display(s.reps) }))
      : Array.from({ length: 3 }, fresh),
  )
  const [record, remember] = useState(initial),
    [error, err] = useState(''),
    [busy, lock] = useState(false),
    [dirty, modify] = useState(false)
  const [message, tell] = useState(''),
    [deadline, until] = useState(0),
    [restSeconds, setRest] = useState(90),
    [confirm, ask] = useState(false)
  const [note, annotate] = useState(initial?.note || '')
  const id = useRef(crypto.randomUUID()),
    unanswered = useRef(null),
    ticked = useRef(0),
    tapped = useRef(false)
  const guide = targets(items, date, name, rows.length)
  const info = strengthSummary(
    rows.map((r) => {
      try {
        return parseRow(r)
      } catch {
        return null
      }
    }),
  )
  const canStep = guide.some((s) => s.suggestion?.reps > s.prior?.reps)
  const current = rows.findIndex((s) => !s.done)
  function update(next) {
    setRows(next)
    modify(true)
    guard.current = 'dirty'
    tell('')
    err('')
    ask(false)
  }
  function rest(seconds) {
    setRest(seconds)
    until(Date.now() + seconds * 1000)
  }
  // Remember a request whose answer never arrived. The server may have stored it.
  async function send(...call) {
    unanswered.current = call
    try {
      const { entry } = await api(...call)
      unanswered.current = null
      return entry
    } catch (e) {
      if (!e.unsure) unanswered.current = null
      throw e
    }
  }
  // Ticking an untouched row logs the target its placeholders show.
  async function toggle(i) {
    const { suggestion } = guide[i]
    const row = rows[i]
    // The second half of a double tap must not undo the set.
    if (row.done && Date.now() - ticked.current < 600) return
    const shown = !row.done && row.kg === '' && row.reps === '' && suggestion
    const next = shown
      ? { kg: display(suggestion.kg), reps: String(suggestion.reps), done: true }
      : { ...row, done: !row.done }
    const all = rows.map((r, j) => (i === j ? next : r))
    const saved = await save(all)
    if (saved && next.done) ticked.current = Date.now()
    if (saved && next.done && date === iso() && all.some((r) => !r.done)) rest(restSeconds)
  }
  function patch(i, vals) {
    update(rows.map((r, j) => (i === j ? { ...r, ...vals } : r)))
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
      await api('entries/' + record.id, {}, 'DELETE')
      guard.current = null
      store(record, true)
      close()
    } catch (e) {
      err(e.message)
      guard.current = dirty ? 'dirty' : null
      reload()
    } finally {
      lock(false)
    }
  }
  return (
    <div className="lift">
      <div className="lift-total">
        <div>
          <small>Подходы</small>
          <b>
            {info.completed} / {rows.length}
          </b>
        </div>
        <div>
          <small>Повторы</small>
          <b>{info.reps}</b>
        </div>
        <div>
          <small>Объём</small>
          <b>{num(info.volume)} кг</b>
        </div>
      </div>
      <div className="lift-grid lift-legend">
        <span>№</span>
        <span>Ориентир</span>
        <span>Кг</span>
        <span>Повторы</span>
        <span>Готово</span>
      </div>
      <fieldset disabled={busy}>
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
                  aria-label={'Подставить ориентир ' + label(suggestion) + ' для подхода ' + (i + 1)}
                  onClick={() =>
                    patch(i, { kg: display(suggestion.kg), reps: String(suggestion.reps), done: false })
                  }
                >
                  <strong>
                    {label(suggestion)}
                    {suggestion.reps > prior.reps && <ArrowUpRight />}
                  </strong>
                  <small>Было {label(prior)}</small>
                </button>
              ) : (
                <span className="hint">
                  {i && rows[i - 1].kg !== '' && rows[i - 1].reps !== '' ? (
                    <button onClick={() => patch(i, { ...rows[i - 1], done: false })}>Как №{i}</button>
                  ) : (
                    '—'
                  )}
                </span>
              )}
              {['kg', 'reps'].map((k) => (
                <input
                  key={k}
                  aria-label={(k === 'kg' ? 'Вес, кг' : 'Повторы') + ' · подход ' + (i + 1)}
                  value={s[k]}
                  inputMode={k === 'kg' ? 'decimal' : 'numeric'}
                  maxLength={9}
                  placeholder={suggestion ? display(suggestion[k]) : '–'}
                  // Safari drops a selection made on focus once the finger lifts, and typing then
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
            Убрать последний
          </button>
        </div>
      </fieldset>
      <ErrorMsg value={error} />
      <p className="lift-note">
        {guide.some((g) => g.prior)
          ? 'Серые цифры — ориентир. Сделал так же — жми галочку, иначе впиши своё. ' +
            (canStep ? 'Стрелка предлагает ещё один повтор, если прошлые два раза было легко.' : '')
          : 'Начни со своих значений. Для упражнения без отягощения введи 0 кг.'}
      </p>
      <Rest deadline={deadline} until={until} start={rest} />
      <details>
        <summary>Заметка и история</summary>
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
        {guide.map(
          ({ prior }, i) =>
            prior && (
              <p key={i}>
                №{i + 1} · {fmt(prior.date)} · {display(prior.kg)} кг × {prior.reps}
              </p>
            ),
        )}
        {record && (
          <button className="danger" disabled={busy} onClick={remove}>
            <Trash2 />
            {confirm ? 'Подтвердить удаление' : 'Удалить упражнение'}
          </button>
        )}
      </details>
      {record && !dirty && (
        <button className="secondary full" disabled={busy} onClick={another}>
          Следующее упражнение
          <ChevronRight />
        </button>
      )}
      <div className="lift-save">
        <small role="status">
          {busy ? 'Сохраняю…' : dirty ? 'Есть изменения' : message || 'Галочка сохраняет подход'}
        </small>
        <button
          className="primary"
          disabled={busy}
          onClick={() => (record && !dirty ? close() : save(rows, true))}
        >
          {record && !dirty ? 'В дневник' : 'Сохранить'}
        </button>
      </div>
    </div>
  )
}
