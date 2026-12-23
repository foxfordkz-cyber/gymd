import React, { useState } from 'react'
import Chart, { short } from './Chart'
import { clock, days, fields, fmt, lasting, monday, num, shift, total } from './day'
import { inWords, plural, records, streak, trainingDays } from './gym'
import { strengthNames, strengthProgress } from './lifting'

function Daily({ items, date, types }) {
  const metrics = Object.entries(fields).filter(([k]) =>
    types.includes(['sleep', 'weight'].includes(k) ? k : 'meals'),
  )
  if (types.includes('workouts')) metrics.push(['minutes', 'Тренировки, мин'])
  if (types.includes('steps')) metrics.push(['count', 'Шаги'])
  if (items.some((e) => e.type === 'water')) metrics.push(['ml', 'Вода, мл'])
  if (items.some((e) => e.price > 0)) metrics.push(['price', 'Траты на еду, ₸'])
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
    <section className="card daily">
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
          <p>
            Среднее по дням с записями <b>{num(nums.reduce((a, b) => a + b, 0) / nums.length)}</b>
          </p>
          {data.reverse().map(({ day, value }) => (
            <div key={day} className="bar">
              <span>{short(day)}</span>
              <i>
                <b style={{ transform: `scaleX(${(value || 0) / max})` }} />
              </i>
              <b>{value == null ? '—' : num(value)}</b>
            </div>
          ))}
        </>
      )}
    </section>
  )
}

function Strength({ items, name, choose }) {
  const [point, select] = useState(null),
    [all, show] = useState(false)
  const names = strengthNames(items)
  const { loaded, sessions, unloaded, seconds, older } = strengthProgress(items, name)
  const index = point ?? sessions.length - 1
  const current = sessions[index]
  const held = seconds && !loaded
  const words = held ? lasting : (n) => num(n) + (loaded ? ' кг' : ' повт.')
  return (
    <section className="card strength">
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
          <small>
            {!loaded ? 'Лучший подход' : seconds ? 'Самый большой вес' : 'Расчётный максимум'}
          </small>
          <strong>{words(current.value)}</strong>
        </div>
        <div>
          <small>{fmt(current.date)}</small>
          <b>{inWords(current.best, seconds)}</b>
        </div>
      </div>
      {sessions.length > 1 ? (
        <Chart
          points={sessions}
          selected={index}
          select={select}
          show={words}
          tick={held && Math.max(...sessions.map((s) => s.value)) >= 120 ? clock : undefined}
        />
      ) : (
        <p>Пока одна тренировка. График появится после второй.</p>
      )}
      <ul className="strength-list">
        {sessions
          .map((s, i) => (
            <li key={s.date} className={i === index ? 'current' : ''}>
              <span>{short(s.date)}</span>
              <b>
                <span>{inWords(s.best, seconds)}</span>
                {s.record && <em>рекорд</em>}
              </b>
              <small>{s.volume ? num(s.volume) + ' кг объём' : s.sets + ' подх.'}</small>
            </li>
          ))
          .reverse()
          .slice(0, all ? undefined : 5)}
      </ul>
      {sessions.length > 5 && !all && (
        <button className="text-btn" onClick={() => show(true)}>
          Показать все {sessions.length}
        </button>
      )}
      <p className="small">
        Показан последний год, рекорды считаются за него же.
        {loaded &&
          !seconds &&
          ' Максимум на один повтор посчитан по лучшему подходу дня, повторы сверх 12 его не увеличивают. Это оценка, а не цель на следующую тренировку.'}
        {unloaded > 0 && ' Дней только со своим весом, без графика: ' + unloaded + '.'}
        {older > 0 &&
          ` Здесь записано и время, и повторы, их не сравнить. В график не вошли дни с ${seconds ? 'повторами' : 'временем'}: ${older}.`}
      </p>
    </section>
  )
}

// Twelve weeks, one plate for every training.
function Weeks({ items, today }) {
  const all = trainingDays(items)
  const weeks = Array.from({ length: 12 }, (_, i) => shift(monday(today), (i - 11) * 7)).map(
    (start) => ({
      start,
      count: days(start, 7).filter((d) => all.has(d)).length,
    }),
  )
  const row = streak(items, today)
  const total = weeks.reduce((sum, w) => sum + w.count, 0)
  return (
    <section className="card weeks">
      <div className="weeks-head">
        <strong>{row}</strong>
        <span>
          {plural(row, 'неделя', 'недели', 'недель')} подряд
          <small>
            {total
              ? `${total} ${plural(total, 'тренировка', 'тренировки', 'тренировок')} за 12 недель`
              : 'Одной тренировки в неделю хватит, чтобы ряд не прервался'}
          </small>
        </span>
      </div>
      <ul
        className="stacks"
        aria-label="Тренировки по неделям"
        style={{ '--tallest': Math.max(4, ...weeks.map((w) => w.count)) }}
      >
        {weeks.map(({ start, count }, i) => (
          <li key={start} className={i === 11 ? 'now' : ''}>
            <span className="stack-plates" aria-hidden="true">
              {Array.from({ length: count }, (_, j) => (
                <i key={j} />
              ))}
            </span>
            <small>
              <span className="sr">
                Неделя с {fmt(start)}: {count}
              </span>
              <span aria-hidden="true">{i % 3 === 2 ? short(start) : ''}</span>
            </small>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Records({ items, open }) {
  const [all, show] = useState(false)
  const wall = records(items)
  if (!wall.length) return null
  return (
    <section className="card records">
      <div className="card-head">
        <h2>Личные рекорды</h2>
      </div>
      <ul>
        {wall.slice(0, all ? undefined : 6).map((r) => (
          <li key={r.name}>
            <button onClick={() => open(r.name)}>
              <i className={r.beaten ? 'beaten' : ''} aria-hidden="true" />
              <span>
                {r.name}
                <small>{fmt(r.date)}</small>
              </span>
              <strong>
                {r.best.kg && !r.seconds
                  ? num(r.best.kg) + ' × ' + r.best.reps
                  : inWords(r.best, r.seconds)}
              </strong>
            </button>
          </li>
        ))}
      </ul>
      {wall.length > 6 && !all && (
        <button className="text-btn" onClick={() => show(true)}>
          Показать все {wall.length}
        </button>
      )}
    </section>
  )
}

export default function Progress({ items, date, today, types }) {
  const [chosen, choose] = useState(null)
  const names = types.includes('workouts') ? strengthNames(items) : []
  const name = names.includes(chosen) ? chosen : names[0]
  return (
    <div className="columns">
      {types.includes('workouts') && (
        <div className="col">
          <Weeks items={items} today={today} />
          {name && (
            <Records
              items={items}
              open={(next) => {
                choose(next)
                document.querySelector('.strength')?.scrollIntoView({ block: 'center' })
              }}
            />
          )}
        </div>
      )}
      <div className="col">
        {name && <Strength key={name} items={items} name={name} choose={choose} />}
        {types.includes('workouts') && !name && (
          <section className="card">
            <p className="empty">Отметь хотя бы один подход, и здесь появятся рекорды и график.</p>
          </section>
        )}
        <Daily items={items} date={date} types={types} />
      </div>
    </div>
  )
}
