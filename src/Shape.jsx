import React, { useState } from 'react'
import { Droplet, Minus, Moon, Pencil, Plus, Ruler, Scale, Target } from 'lucide-react'
import Steps from './Steps'
import Chart, { short } from './Chart'
import { days, fmt, num, shift } from './day'
import { measures } from './nutrition'
import { young } from './norms'
import { Pending } from './OutboxView'

export const GLASS = 250
export const waterGoal = (goals) => goals.water || 2000
export const hours = (value) => {
  const minutes = Math.round(value * 60)
  return Math.floor(minutes / 60) + ' ч ' + (minutes % 60 ? (minutes % 60) + ' мин' : '')
}
export const litres = (ml) => (ml / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 })
const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + num(Math.abs(n))

const ranges = [
  [30, 'Месяц'],
  [90, '3 месяца'],
  [365, 'Год'],
]

function Weight({ rows, date, own, goal, edit }) {
  const [span, choose] = useState(90),
    [point, select] = useState(null)
  const points = rows
    .filter((e) => e.kg != null && e.date > shift(date, -span))
    .map((e) => ({ date: e.date, value: e.kg }))
  const index = point ?? points.length - 1
  const now = points[index]
  const change = now && now.value - points[0].value
  return (
    <section className="card shape-weight">
      <div className="card-head">
        <h2>Вес</h2>
        {own && (
          <button className="text-btn" onClick={() => edit('weight')}>
            <Scale />
            Записать
          </button>
        )}
      </div>
      <div className="tabs" role="group" aria-label="Период">
        {ranges.map(([n, name]) => (
          <button
            key={n}
            aria-pressed={span === n}
            onClick={() => {
              choose(n)
              select(null)
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {!now ? (
        <p className="empty">За этот период записей веса нет.</p>
      ) : (
        <>
          <div className="strength-now" aria-live="polite">
            <div>
              <small>{fmt(now.date)}</small>
              <strong>{num(now.value)} кг</strong>
              <Pending entry={rows.find((e) => e.date === now.date)} />
            </div>
            <div>
              {index > 0 && (
                <>
                  <small>с {short(points[0].date)}</small>
                  <b>{signed(change)} кг</b>
                </>
              )}
            </div>
          </div>
          {points.length > 1 ? (
            <Chart
              points={points}
              selected={index}
              select={select}
              unit="кг"
              goal={goal}
              label="График веса"
            />
          ) : (
            <p className="empty">График появится после второй записи.</p>
          )}
          {goal > 0 && points.length > 1 && (
            <p className="legend goal-legend">
              <span>
                <i />
                цель {num(goal)} кг
              </span>
            </p>
          )}
        </>
      )}
    </section>
  )
}

function Tape({ rows, own, edit }) {
  const known = Object.entries(measures)
    .map(([key, name]) => {
      const list = rows.filter((e) => e[key] != null)
      return { key, name, last: list.at(-1), first: list[0] }
    })
    .filter((m) => m.last)
  return (
    <section className="card tape">
      <div className="card-head">
        <h2>Замеры</h2>
        {own && (
          <button className="text-btn" onClick={() => edit('weight', { tape: true })}>
            <Ruler />
            Записать
          </button>
        )}
      </div>
      {!known.length && (
        <p className="empty">
          Измерь талию, грудь или руку сантиметром. Раз в две недели хватит, чтобы увидеть перемены,
          которых не видно по весу.
        </p>
      )}
      <ul>
        {known.map(({ key, name, last, first }) => (
          <li key={key}>
            <span>
              {name}
              <Pending entry={last} />
              <small>{short(last.date)}</small>
            </span>
            {first !== last && (
              <small>
                {signed(last[key] - first[key])} с {short(first.date)}
              </small>
            )}
            <strong>
              {num(last[key])} <small>см</small>
            </strong>
          </li>
        ))}
      </ul>
    </section>
  )
}

// A shaker that fills up during the day.
function Shaker({ share }) {
  const level = Math.min(1, share)
  return (
    <svg className="shaker" viewBox="0 0 96 152" aria-hidden="true">
      <defs>
        <clipPath id="cup">
          <path d="M14 40h68l-7 98a8 8 0 0 1-8 7H29a8 8 0 0 1-8-7Z" />
        </clipPath>
      </defs>
      <path className="cup" d="M14 40h68l-7 98a8 8 0 0 1-8 7H29a8 8 0 0 1-8-7Z" />
      <g clipPath="url(#cup)">
        <rect className="drink" x="0" y="40" width="96" height="106" style={{ '--level': level }} />
      </g>
      {[0.25, 0.5, 0.75].map((n) => (
        <path key={n} className="mark-line" d={`M60 ${145 - n * 105}h12`} />
      ))}
      <path
        className="lid"
        d="M10 26h76a4 4 0 0 1 4 4v8a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-8a4 4 0 0 1 4-4Z"
      />
      <path className="lid" d="M52 8h18a4 4 0 0 1 4 4v14H48V12a4 4 0 0 1 4-4Z" />
    </svg>
  )
}

function Water({ entry, ml, goal, own, drink }) {
  return (
    <section className="card water">
      <div className="card-head">
        <h2>Вода</h2>
      </div>
      <div className="water-now">
        <Shaker share={ml / goal} />
        <div>
          <strong>{litres(ml)} л</strong>
          <Pending entry={entry} />
          <small>
            {ml >= goal
              ? `Цель ${litres(goal)} л выполнена`
              : `Ещё ${litres(goal - ml)} л до цели ${litres(goal)} л`}
          </small>
          {own && (
            <div className="water-keys">
              <button className="primary" onClick={() => drink(GLASS)}>
                <Plus />
                Стакан
              </button>
              <button className="secondary" onClick={() => drink(500)}>
                <Plus />
                0,5 л
              </button>
              <button
                className="secondary"
                aria-label="Убрать стакан"
                disabled={!ml}
                onClick={() => drink(-GLASS)}
              >
                <Minus />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function Sleep({ rows, date, own, goal, edit }) {
  const [chosen, select] = useState(null)
  const nights = days(shift(date, -13), 14).map((d) => ({
    date: d,
    value: rows.find((e) => e.date === d)?.hours ?? null,
  }))
  const known = nights.filter((n) => n.value != null)
  const top = Math.max(goal || 8, ...known.map((n) => n.value))
  const now = nights.find((n) => n.date === chosen) ?? known.at(-1)
  return (
    <section className="card sleep-card">
      <div className="card-head">
        <h2>Сон</h2>
        {own && (
          <button className="text-btn" onClick={() => edit('sleep')}>
            <Moon />
            Записать
          </button>
        )}
      </div>
      {!known.length ? (
        <p className="empty">За две недели записей сна нет.</p>
      ) : (
        <>
          <div className="strength-now" aria-live="polite">
            <div>
              <small>{fmt(now.date)}</small>
              <strong>{now.value == null ? 'Нет записи' : hours(now.value)}</strong>
              <Pending entry={rows.find((e) => e.date === now.date)} />
            </div>
            <div>
              <small>в среднем</small>
              <b>{hours(known.reduce((sum, n) => sum + n.value, 0) / known.length)}</b>
            </div>
          </div>
          <div className="nights">
            {goal > 0 && <span className="goal" style={{ bottom: (goal / top) * 100 + '%' }} />}
            {nights.map((n) => (
              <button
                key={n.date}
                aria-pressed={n === now}
                aria-label={fmt(n.date) + ', ' + (n.value == null ? 'нет записи' : hours(n.value))}
                onClick={() => select(n.date)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && select(n.date)}
              >
                <i style={{ height: ((n.value ?? 0) / top) * 100 + '%' }} />
              </button>
            ))}
          </div>
          <div className="nights-dates">
            <span>{short(nights[0].date)}</span>
            {goal > 0 && <span>цель {num(goal)} ч</span>}
            <span>{short(date)}</span>
          </div>
        </>
      )}
    </section>
  )
}

function Norm({ goals, open }) {
  return (
    <section className="card norm-card">
      <div className="card-head">
        <h2>Норма на день</h2>
        <button className="text-btn" onClick={() => open('goals')}>
          <Pencil />
          Изменить
        </button>
      </div>
      {goals.kcal > 0 ? (
        <>
          <p className="energy">
            <b>{num(goals.kcal)}</b>
            <span>ккал</span>
          </p>
          <div className="macro-line">
            {[
              ['Белки', goals.protein],
              ['Жиры', goals.fat],
              ['Углеводы', goals.carbs],
            ].map(([name, grams]) => (
              <div key={name}>
                <small>{name}</small>
                <strong>
                  {grams ? num(grams) : '—'}
                  <small> г</small>
                </strong>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="empty">Посчитаю калории, белки, жиры и углеводы по росту, весу и цели.</p>
      )}
      <button className="secondary full" onClick={() => open('norm')}>
        <Target />
        {goals.kcal > 0 ? 'Посчитать заново' : 'Посчитать норму'}
      </button>
    </section>
  )
}

export default function Shape({ items, date, own, goals, types, record, drink, open }) {
  const rows = (type) => items.filter((e) => e.type === type && e.date <= date)
  const body = rows('weight')
  return (
    <div className="columns">
      <div className="col">
        {types.includes('weight') && (
          <>
            <Weight rows={body} date={date} own={own} goal={own ? goals.weight : null} edit={record} />
            <Tape rows={body} own={own} edit={record} />
          </>
        )}
        {own && !young(goals.about) && <Norm goals={goals} open={open} />}
      </div>
      <div className="col">
        {types.includes('meals') && (
          <Water
            entry={items.find((e) => e.type === 'water' && e.date === date)}
            ml={items.find((e) => e.type === 'water' && e.date === date)?.ml ?? 0}
            goal={waterGoal(own ? goals : {})}
            own={own}
            drink={drink}
          />
        )}
        {types.includes('steps') && (
          <Steps rows={rows('steps')} date={date} own={own} goal={goals.steps} open={open} />
        )}
        {types.includes('sleep') && (
          <Sleep
            rows={rows('sleep')}
            date={date}
            own={own}
            goal={own ? goals.sleep : null}
            edit={record}
          />
        )}
      </div>
    </div>
  )
}

export const WaterLine = ({ entry, ml, goal, own, drink, open }) => (
  <section className="card eaten water-line">
    <button className="eaten-open" onClick={open}>
      <span>
        <Droplet />
        Вода
        <Pending entry={entry} />
      </span>
      <strong>
        {litres(ml)}
        <small>из {litres(goal)} л</small>
      </strong>
      <span className="meter">
        <i style={{ transform: `scaleX(${Math.min(1, ml / goal)})` }} />
      </span>
    </button>
    {own && (
      <button className="glass" aria-label="Добавить стакан воды" onClick={() => drink(GLASS)}>
        <Plus />
        {GLASS} мл
      </button>
    )}
  </section>
)
