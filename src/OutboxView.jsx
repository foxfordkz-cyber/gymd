import React, { useState } from 'react'
import { Clock3, ChevronDown } from 'lucide-react'
import { inSeconds } from './catalog'
import { fmt, labels, lasting, money, num } from './day'
import { FEEL, setMark } from './feel.js'
import { inWords } from './gym'
import { measures } from './nutrition'
import { t } from './lang'
import { AFTER, MORNING, PLACES } from './wellbeing'
import './outbox.css'

export function Pending({ entry }) {
  return entry?.pending ? <Clock3 className="pending" aria-label="Ждёт отправки" role="img" /> : null
}

function describe(e) {
  const title = e.name || { water: 'Вода', feeling: 'Самочувствие' }[e.type] || labels[e.type]
  const timed = inSeconds(e)
  const amount = (reps) => (reps == null ? '—' : timed ? lasting(reps) : reps)
  // Without a weight there is nothing to multiply.
  const set = ({ kg, reps }) =>
    kg === 0 && reps != null
      ? inWords({ kg, reps }, timed)
      : (kg == null ? '—' : num(kg)) + ' × ' + amount(reps)
  const sets = e.setsData
    ?.filter((s) => s.done || s.kg != null || s.reps != null)
    .map((s) => {
      const mark = setMark(s)
      if (mark === 'failed') return set({ ...s, reps: s.reps ?? 0 }) + ' из ' + amount(s.aim)
      return (
        (s.warm ? 'разминка ' : s.done ? '' : 'план ') +
        set(s) +
        (mark ? ' (' + FEEL[mark].toLowerCase() + (s.left != null ? ', ещё ' + s.left : '') + ')' : '')
      )
    })
    .join(', ')
  return [
    title,
    sets,
    !sets && e.sets && e.sets + ' подх.',
    !sets && e.reps && (timed ? lasting(e.reps) : e.reps + ' повт.'),
    e.minutes && num(e.minutes) + ' мин',
    e.note,
    e.kg != null && !sets && num(e.kg) + ' кг',
    ...Object.entries(measures).map(([key, title]) => e[key] && title + ' ' + num(e[key]) + ' см'),
    e.hours && num(e.hours) + ' ч',
    e.ml != null && e.ml + ' мл',
    AFTER[e.after],
    MORNING[e.morning],
    PLACES[e.pain]?.name,
    e.meal,
    e.grams && num(e.grams) + ' г',
    e.kcal != null && num(e.kcal) + ' ккал',
    e.type === 'meals' && 'Б ' + num(e.protein) + ' · Ж ' + num(e.fat) + ' · У ' + num(e.carbs),
    e.price != null && money(e.price),
    e.type === 'tasks' && (e.done ? 'сделано' : 'в плане'),
  ]
    .filter(Boolean)
    .join(' · ')
}

function Waiting({ row, box, api, reload, pick }) {
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  const [current, compare] = useState(null)
  const { body, previous, version } = row
  async function act(action) {
    if (
      action === 'discard' &&
      !window.confirm(t('Убрать эту запись с телефона? Данные на сервере останутся как есть.'))
    )
      return
    if (
      action === 'replace' &&
      !window.confirm(
        t(
          row.deleted
            ? 'Удалить эту запись на сервере?'
            : 'Заменить запись на сервере версией с телефона?',
        ),
      )
    )
      return
    lock(true)
    err('')
    try {
      if (action === 'compare') {
        const { entries } = await api('day?date=' + previous.date)
        const other = entries.find((e) => e.id === row.id)
        if (!other) throw Error('На эту дату записи уже нет.')
        compare(other)
      } else {
        await box.decide(version, action, action === 'replace' ? current : null)
        compare(null)
        reload()
      }
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const button = (action, text) => (
    <button className="text-btn" disabled={busy} onClick={() => act(action)}>
      {text}
    </button>
  )
  return (
    <li>
      <button className="text-btn" onClick={() => pick(body.date)}>
        <span>
          <span>{fmt(body.date)}</span> · {row.deleted && <span>Удаление · </span>}
          <span>{describe(body)}</span>
        </span>
      </button>
      {row.error && <p role="alert">{row.error.message}</p>}
      {row.error?.status === 409 && previous && !current && button('compare', 'Сравнить с сервером')}
      {current && (
        <>
          <p>На сервере · {describe(current)}</p>
          {button('replace', row.deleted ? 'Удалить версию на сервере' : 'Заменить версию на сервере')}
        </>
      )}
      <div>
        {button('retry', 'Повторить')}
        {button('discard', 'Убрать с телефона')}
      </div>
      {error && <p role="alert">{error}</p>}
    </li>
  )
}

export function OutboxLine({ rows, online, problem, ...props }) {
  const blocked = rows.some((row) => row.error)
  return (
    <>
      {problem && (
        <p role="alert" className="tip">
          {problem}
        </p>
      )}
      {rows.length ? (
        <details className="outbox">
          <summary className="note-line">
            <span aria-live="polite">
              <Clock3 />
              Ждут отправки · {rows.length}
            </span>
            <span>
              {blocked ? 'Проверь' : !online ? 'Нет сети' : 'Подробнее'} <ChevronDown />
            </span>
          </summary>
          <ul>
            {!online && <li>Отправятся сами, когда появится связь.</li>}
            {blocked && (
              <li>
                Отправка остановлена. Проверь запись с ошибкой. Нажми на дату, чтобы найти её в дневнике.
              </li>
            )}
            {rows.map((row) => (
              <Waiting key={row.version} row={row} {...props} />
            ))}
          </ul>
        </details>
      ) : (
        !online && (
          <div className="note-line" role="status">
            Нет сети · записи останутся на телефоне
          </div>
        )
      )}
    </>
  )
}
