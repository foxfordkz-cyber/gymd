import React, { useState } from 'react'
import { Dumbbell, Wallet } from 'lucide-react'
import Chart, { short } from './Chart'
import { Filling, SmallPlate } from './Plate'
import { Glass, Medal, Moon, Peak } from './Scenes'
import { waterGoal } from './Shape'
import { stepGoal } from './Steps'
import Thumb from './Thumb'
import { findExercise } from './catalog'
import { clock, days, fields, fmt, lasting, monday, num, shift, total } from './day'
import { setMark } from './feel.js'
import { inWords, plural, records, streak, trainingDays } from './gym'
import { sameExercise, strengthNames, strengthProgress } from './lifting'
import { FeelMark, Legend } from './SetFeel'

const FOOD = { protein: 'chicken', fat: 'cheese', carbs: 'bread' }
const ICON = { minutes: Dumbbell, price: Wallet }

// One day of one number as the thing itself: a plate, a glass, a moon, or a ring around an icon.
function DayPicture({ metric, day, value, part, meals }) {
  if (metric === 'kcal') return <SmallPlate meals={meals} part={part} />
  if (metric === 'ml') return <Glass id={day} full={part} />
  if (metric === 'count') return <Peak part={part} />
  if (metric === 'sleep')
    return <span className="night-disc">{value != null && <Moon part={part} />}</span>
  if (FOOD[metric]) return <Filling of={FOOD[metric]} part={part} />
  const Icon = ICON[metric]
  return (
    <span className="ring-icon">
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="none" stroke="#e6eaef" strokeWidth="5" />
        <circle
          cx="24"
          cy="24"
          r="21"
          fill="none"
          stroke="#c8202f"
          strokeWidth="5"
          strokeDasharray={`${Math.min(1, part) * 132} 132`}
          transform="rotate(-90 24 24)"
        />
      </svg>
      <Icon />
    </span>
  )
}

function Daily({ items, date, types, goals }) {
  const metrics = Object.entries(fields).filter(([k]) =>
    types.includes(['sleep', 'weight'].includes(k) ? k : 'meals'),
  )
  if (types.includes('workouts')) metrics.push(['minutes', 'Тренировки, мин'])
  if (types.includes('steps')) metrics.push(['count', 'Шаги'])
  if (items.some((e) => e.type === 'water')) metrics.push(['ml', 'Вода, мл'])
  if (items.some((e) => e.price > 0)) metrics.push(['price', 'Траты на еду, ₸'])
  const [key, set] = useState(metrics[0]?.[0])
  const [picked, pick] = useState(null)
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
    return { day, value, meals: entries.filter((e) => e.type === 'meals') }
  })
  const known = data.filter((d) => d.value != null)
  const nums = known.map((d) => d.value)
  // A full picture is the goal of the day, without a goal it is the largest day.
  const goal = { ...goals, count: stepGoal(goals), ml: waterGoal(goals) }[key]
  const full = goal > 0 ? goal : Math.max(1, ...nums)
  const now = known.find((d) => d.day === picked) ?? known.at(-1)
  // Tenths tell something about kilograms and hours, not about 2094 kcal.
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length
  const average = num(key === 'weight' || mean < 100 ? mean : Math.round(mean))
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
      {!now ? (
        <p>На эти даты ещё нет записей.</p>
      ) : (
        <>
          <div className="daily-now" aria-live="polite">
            <div>
              <small>{fmt(now.day)}</small>
              <strong>{num(now.value)}</strong>
            </div>
            <div>
              <small>Среднее по дням с записями</small>
              <b>{average}</b>
            </div>
          </div>
          {key === 'weight' && known.length > 1 ? (
            <Chart
              points={known.map((d) => ({ date: d.day, value: d.value }))}
              selected={known.indexOf(now)}
              select={(i) => pick(known[i].day)}
              unit="кг"
              goal={goal}
              label="Вес за 14 дней"
            />
          ) : (
            key !== 'weight' && (
              <ul className="fortnight">
                {data.map(({ day, value, meals }) => (
                  <li key={day}>
                    <button
                      aria-pressed={day === now.day}
                      aria-label={`${fmt(day)}: ${value == null ? 'нет записи' : num(value)}`}
                      disabled={value == null}
                      onClick={() => pick(day)}
                    >
                      <small>{fmt(day, { weekday: 'short' })}</small>
                      <DayPicture
                        metric={key}
                        day={day}
                        value={value}
                        part={(value ?? 0) / full}
                        meals={meals}
                      />
                      <b>{value == null ? '—' : num(Math.round(value * 10) / 10)}</b>
                    </button>
                  </li>
                ))}
              </ul>
            )
          )}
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
  // The sets of a day with their marks, drawn under its best set.
  const marked = (date) =>
    items
      .filter((e) => e.type === 'workouts' && e.date === date && sameExercise(e.name, name))
      .flatMap((e) => e.setsData ?? [])
      .filter(setMark)
  const index = sessions[point] ? point : sessions.length - 1
  const current = sessions[index]
  const listed = sessions
    .map((s, i) => ({ ...s, now: i === index }))
    .reverse()
    .slice(0, all ? undefined : 5)
    .map((s) => ({ ...s, marks: marked(s.date) }))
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
        {listed.map((s) => (
          <li key={s.date} className={s.now ? 'current' : ''}>
            <span>{short(s.date)}</span>
            <b>
              <span>{inWords(s.best, seconds)}</span>
              {s.record && <em>рекорд</em>}
              {s.marks.length > 0 && (
                <span className="feel-marks">
                  {s.marks.map((set, n) => (
                    <FeelMark key={n} set={set} />
                  ))}
                </span>
              )}
            </b>
            <small>{s.volume ? num(s.volume) + ' кг объём' : s.sets + ' подх.'}</small>
          </li>
        ))}
      </ul>
      <Legend sets={listed.flatMap((s) => s.marks)} />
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
              <span className="won">
                <Thumb item={findExercise(r.name)} name={r.name} />
                {r.beaten && <Medal />}
              </span>
              <span>
                {r.name}
                <small>{fmt(r.date)}</small>
              </span>
              <strong>{inWords(r.best, r.seconds)}</strong>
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

export default function Progress({ items, date, today, types, goals }) {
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
        <Daily items={items} date={date} types={types} goals={goals} />
      </div>
    </div>
  )
}
