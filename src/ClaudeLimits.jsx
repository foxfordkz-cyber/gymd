import React, { useEffect, useState } from 'react'
import { num } from './day'
import { read } from './Drag'
import { ErrorMsg } from './Tools'

const dollars = (n) =>
  n > 0 && n < 0.01 ? 'меньше 0,01\u00a0$' : num(Math.round(n * 100) / 100) + '\u00a0$'

// A glass jar of coins: how much of the limit is gone. It follows the number while that is being typed.
function Jar({ id, spent, limit }) {
  const full = limit > 0 ? Math.min(1, spent / limit) : spent > 0 ? 1 : 0
  const top = 104 - 74 * full
  return (
    <svg className="jar" viewBox="0 0 96 112" width="96" aria-hidden="true">
      <clipPath id={'jar-' + id}>
        <path d="M20 26h56q10 8 10 20v48q0 12-12 12H22q-12 0-12-12V46q0-12 10-20z" />
      </clipPath>
      <g clipPath={`url(#jar-${id})`}>
        <path d="M0 0h96v112H0z" fill="#eef0f2" />
        {full > 0 && (
          <g fill="#edb51c" stroke="#b98512" strokeWidth="1.5">
            {Array.from({ length: Math.ceil((106 - top) / 7) }, (_, row) =>
              [14, 37, 60, 83].map((x) => (
                <ellipse key={x} cx={x + (row % 2) * 8 - 4} cy={104 - row * 7} rx="12" ry="5" />
              )),
            )}
          </g>
        )}
      </g>
      <path
        d="M20 26h56q10 8 10 20v48q0 12-12 12H22q-12 0-12-12V46q0-12 10-20z"
        fill="none"
        stroke="#5c6068"
        strokeWidth="3"
      />
      <rect x="16" y="10" width="64" height="14" rx="4" fill="#c8202d" />
    </svg>
  )
}

// The money of a calendar month. The administrator pays, so the administrator says how much.
export default function ClaudeLimits({ api, saved }) {
  const [is, set] = useState(null),
    [typed, type] = useState({}),
    [busy, lock] = useState(false),
    [error, err] = useState('')
  useEffect(() => {
    api('ai-cost').then(set, (e) => err(e.message))
  }, [api])
  const limits = { person: read(typed.person), all: read(typed.all) }
  async function submit(e) {
    e.preventDefault()
    lock(true)
    err('')
    try {
      const body = {}
      for (const id of ['person', 'all']) body[id] = typed[id] == null ? is.limits[id] : limits[id]
      if (Object.values(body).includes(null)) throw new Error('Впиши лимит числом, например 3 или 2,5.')
      await api('ai-limits', body, 'PUT')
      saved()
    } catch (ex) {
      err(ex.message)
      lock(false)
    }
  }
  if (!is) return <ErrorMsg value={error} />
  return (
    <form className="stack" onSubmit={submit}>
      <p>Сколько долларов можно потратить на Claude за календарный месяц.</p>
      <div className="two jars">
        {[
          ['person', 'Один человек, $'],
          ['all', 'Все вместе, $'],
        ].map(([id, name]) => (
          <div key={id}>
            <Jar id={id} spent={is.month[id]} limit={typed[id] == null ? is.limits[id] : limits[id]} />
            <label>
              {name}
              <input
                inputMode="decimal"
                autoComplete="off"
                maxLength={7}
                defaultValue={num(is.limits[id])}
                onChange={(e) => type({ ...typed, [id]: e.target.value })}
              />
            </label>
            <small>
              {id === 'all'
                ? `Потрачено ${dollars(is.month.all)}`
                : `Самый большой расход ${dollars(is.month.person)}`}
            </small>
          </div>
        ))}
      </div>
      <p className="small">
        Когда лимит закончится, Claude не отвечает до первого числа. Дневник и готовые ответы работают
        дальше. Ноль выключает Claude. В день один человек тратит не больше {dollars(is.limit)}.
      </p>
      <ErrorMsg value={error} />
      <button className="primary" disabled={busy}>
        Сохранить лимиты
      </button>
    </form>
  )
}
