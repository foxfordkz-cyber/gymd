import React, { useEffect, useState } from 'react'
import { days, fields, fmt, num, shift, total } from './day'
import { strengthNames, strengthProgress } from './lifting'
import { ErrorMsg } from './Tools'
import './trends.css'

const short = (date) => fmt(date, { day: 'numeric', month: 'short' })
const setLabel = ({ kg, reps }) => (kg ? num(kg) + ' кг × ' + reps : reps + ' повт.')

function Daily({ items, date, types }) {
  const metrics = Object.entries(fields).filter(([k]) =>
    types.includes(['sleep', 'weight'].includes(k) ? k : 'meals'),
  )
  if (types.includes('workouts')) metrics.push(['minutes', 'Тренировки, мин'])
  const [key, set] = useState(metrics[0]?.[0])
  const data = days(shift(date, -13), 14).map((day) => {
    const entries = items.filter((e) => e.date === day)
    const value =
      key === 'weight'
        ? entries.find((e) => e.type === 'weight')?.kg
        : key === 'sleep'
          ? entries.find((e) => e.type === 'sleep')?.hours
          : entries.some((e) => e[key] != null)
            ? total(entries, key)
            : null
    return { day, value }
  })
  const nums = data.map((e) => e.value).filter((v) => v != null)
  const max = Math.max(1, ...nums)
  return (
    <>
      <label>
        Последние 14 дней
        <select value={key} onChange={(e) => set(e.target.value)}>
          {metrics.map(([k, name]) => (
            <option value={k} key={k}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {!nums.length ? (
        <p>На эти даты ещё нет записей.</p>
      ) : (
        <>
          <div className="tip">
            Среднее по дням с записями · <b>{num(nums.reduce((a, b) => a + b, 0) / nums.length)}</b>
          </div>
          {data.reverse().map(({ day, value }) => (
            <div key={day} className="bar">
              <span>{short(day)}</span>
              <i>
                <b style={{ width: ((value || 0) * 100) / max + '%' }} />
              </i>
              <b>{value == null ? '—' : num(value)}</b>
            </div>
          ))}
        </>
      )}
    </>
  )
}

const W = 340,
  H = 168,
  left = 38,
  right = 14,
  top = 14,
  bottom = 26

function Chart({ sessions, selected, select, unit }) {
  const time = (date) => Date.parse(date)
  const first = time(sessions[0].date),
    span = time(sessions.at(-1).date) - first
  const values = sessions.map((s) => s.value)
  const low = Math.min(...values),
    high = Math.max(...values),
    pad = Math.max((high - low) * 0.15, high * 0.02, 0.5)
  const x = (s) => left + ((time(s.date) - first) / span) * (W - left - right)
  const y = (v) => top + ((high + pad - v) / (high - low + 2 * pad)) * (H - top - bottom)
  const ticks = high === low ? [high] : [low, (low + high) / 2, high]
  const points = sessions.map((s) => [x(s), y(s.value)])
  return (
    <svg className="strength-chart" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="График прогресса">
      {ticks.map((v) => (
        <g key={v}>
          <line x1={left} x2={W - right} y1={y(v)} y2={y(v)} />
          <text x={left - 7} y={y(v) + 4} textAnchor="end">
            {num(Math.round(v))}
          </text>
        </g>
      ))}
      <text x={left} y={H - 6}>
        {short(sessions[0].date)}
      </text>
      <text x={W - right} y={H - 6} textAnchor="end">
        {short(sessions.at(-1).date)}
      </text>
      <polyline points={points.map((p) => p.map((n) => n.toFixed(1)).join()).join(' ')} />
      {sessions.map((s, i) => {
        const [cx, cy] = points[i]
        const from = i ? (points[i - 1][0] + cx) / 2 : 0
        const to = i < points.length - 1 ? (points[i + 1][0] + cx) / 2 : W
        return (
          <g
            key={s.date}
            role="button"
            tabIndex={0}
            aria-pressed={selected === i}
            aria-label={`${fmt(s.date)}, ${num(s.value)} ${unit}`}
            onClick={() => select(i)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && select(i)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return
              e.preventDefault()
              select(i)
            }}
          >
            <rect x={from} y={0} width={to - from} height={H} />
            <circle cx={cx} cy={cy} r={selected === i ? 6.5 : 4} />
          </g>
        )
      })}
    </svg>
  )
}

function Strength({ api, date, owner }) {
  const [items, load] = useState(null),
    [error, err] = useState(''),
    [chosen, choose] = useState(null),
    [point, select] = useState(null)
  useEffect(() => {
    let active = true
    api('history?from=' + shift(date, -364) + '&to=' + date + '&owner=' + owner)
      .then((h) => active && load(h.entries))
      .catch((e) => active && err(e.message))
    return () => {
      active = false
    }
  }, [date, owner])
  if (error) return <ErrorMsg value={error} />
  if (!items) return <p>Загружаю тренировки…</p>
  const names = strengthNames(items)
  if (!names.length) return <p>Отметь хотя бы один подход, и здесь появится прогресс по упражнению.</p>
  const name = chosen ?? names[0]
  const { loaded, sessions, unloaded } = strengthProgress(items, name)
  const index = point ?? sessions.length - 1
  const current = sessions[index]
  const unit = loaded ? 'кг' : 'повт.'
  return (
    <>
      <label>
        Упражнение
        <select
          value={name}
          onChange={(e) => {
            choose(e.target.value)
            select(null)
          }}
        >
          {names.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <div className="strength-now" aria-live="polite">
        <div>
          <small>{loaded ? 'Расчётный максимум' : 'Лучший подход'}</small>
          <strong>
            {num(current.value)} {unit}
          </strong>
        </div>
        <div>
          <small>{fmt(current.date)}</small>
          <b>{setLabel(current.best)}</b>
        </div>
      </div>
      {sessions.length > 1 ? (
        <Chart sessions={sessions} selected={index} select={select} unit={unit} />
      ) : (
        <p>Пока одна тренировка. График появится после второй.</p>
      )}
      <ul className="strength-list">
        {sessions
          .map((s, i) => (
            <li key={s.date} className={i === index ? 'current' : ''}>
              <span>{short(s.date)}</span>
              <b>
                <span>{setLabel(s.best)}</span>
                {s.record && <em>рекорд</em>}
              </b>
              <small>{s.volume ? num(s.volume) + ' кг объём' : s.sets + ' подх.'}</small>
            </li>
          ))
          .reverse()}
      </ul>
      <p className="small">
        Показан последний год, рекорды считаются за него же.
        {loaded &&
          ' Максимум на один повтор посчитан по лучшему подходу дня, повторы сверх 12 его не увеличивают. Это оценка, а не цель на следующую тренировку.'}
        {unloaded > 0 && ' Дней только со своим весом, без графика: ' + unloaded + '.'}
      </p>
    </>
  )
}

export default function Trends(props) {
  const lifts = props.types.includes('workouts')
  const [strength, show] = useState(false)
  return (
    <div className="stack">
      {lifts && (
        <div className="tabs">
          {['По дням', 'Силовые'].map((name, i) => (
            <button key={name} aria-pressed={strength === !!i} onClick={() => show(!!i)}>
              {name}
            </button>
          ))}
        </div>
      )}
      {strength ? <Strength {...props} /> : <Daily {...props} />}
    </div>
  )
}
