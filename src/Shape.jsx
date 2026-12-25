import React, { useState } from 'react'
import { Droplet, Minus, Moon, Pencil, Plus, Ruler, Scale, Target } from 'lucide-react'
import Steps from './Steps'
import Chart, { short } from './Chart'
import { days, fmt, num, shift } from './day'
import { measures } from './nutrition'
import { young } from './norms'
import { Pending } from './OutboxView'
import { Dial, Glasses, Moon as NightSky, NightCity, NormPlate, Waves } from './Scenes'
import { TapeBody } from './later'

export const GLASS = 250
export const waterGoal = (goals) => goals.water || 2000
export const hours = (value) => {
  const minutes = Math.round(value * 60)
  return Math.floor(minutes / 60) + ' ч ' + (minutes % 60 ? (minutes % 60) + ' мин' : '')
}
const hundredths = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
export const litres = (ml) => hundredths.format(ml / 1000)
const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + num(Math.abs(n))

const ranges = [
  [30, 'Месяц'],
  [90, '3 месяца'],
  [365, 'Год'],
]

function Weight({ rows, date, own, goal, edit }) {
  const [span, choose] = useState(90),
    [point, select] = useState(null)
  const start = shift(date, -span)
  const points = rows
    .filter((e) => e.kg != null && e.date > start)
    .map((e) => ({ date: e.date, value: e.kg }))
  // Water and salt move the weight every day, the mean of the last seven days shows where it goes.
  const trend = points.map(({ date }) => {
    const from = shift(date, -7)
    const near = points.filter((p) => p.date <= date && p.date > from)
    return near.reduce((sum, p) => sum + p.value, 0) / near.length
  })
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
        <div className="blank">
          <Dial />
          <p className="empty">За этот период записей веса нет.</p>
        </div>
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
              trend={points.length > 6 ? trend : undefined}
              label="График веса"
            />
          ) : (
            <p className="empty">График появится после второй записи.</p>
          )}
          {points.length > 1 && (goal > 0 || points.length > 6) && (
            <p className="legend goal-legend">
              {points.length > 6 && (
                <span>
                  <i className="trend" />
                  среднее за 7 дней
                </span>
              )}
              {goal > 0 && (
                <span>
                  <i />
                  цель {num(goal)} кг
                </span>
              )}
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
        <div className="blank">
          <TapeBody known={['chest', 'arm', 'waist']} half />
          <p className="empty">
            Измерь талию, грудь или руку сантиметром. Раз в две недели хватит, чтобы увидеть перемены,
            которых не видно по весу.
          </p>
        </div>
      )}
      <div className={known.length ? 'taped' : undefined}>
        {known.length > 0 && <TapeBody known={known.map((m) => m.key)} />}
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
      </div>
    </section>
  )
}

function Water({ entry, ml, goal, own, drink }) {
  return (
    <section className="card water">
      <div className="card-head">
        <h2>Вода</h2>
      </div>
      <div className="water-now">
        <div>
          <strong>{litres(ml)} л</strong>
          <Pending entry={entry} />
          <small>
            {ml >= goal
              ? `Цель ${litres(goal)} л выполнена`
              : `Ещё ${litres(goal - ml)} л до цели ${litres(goal)} л`}
          </small>
          <Glasses ml={ml} goal={goal} size={GLASS} />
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
    <section className="card sleep-card night">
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
        <div className="blank">
          <NightSky part={1} />
          <p className="empty">За две недели записей сна нет.</p>
        </div>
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
            <NightCity nights={nights} goal={goal} top={top} chosen={now.date} />
            {nights.map((n) => (
              <button
                key={n.date}
                aria-pressed={n === now}
                aria-label={fmt(n.date) + ', ' + (n.value == null ? 'нет записи' : hours(n.value))}
                onClick={() => select(n.date)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && select(n.date)}
              />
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
          <div className="table-top">
            <NormPlate goals={goals} />
          </div>
          <div className="macro-line">
            {[
              ['Белки', goals.protein, 'red'],
              ['Жиры', goals.fat, 'yellow'],
              ['Углеводы', goals.carbs, 'blue'],
            ].map(([name, grams, color]) => (
              <div key={name}>
                <small className={'key ' + color}>{name}</small>
                <strong>
                  {grams ? num(grams) : '—'}
                  <small> г</small>
                </strong>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="blank">
          <NormPlate goals={{ protein: 3, fat: 1, carbs: 3 }} />
          <p className="empty">Посчитаю калории, белки, жиры и углеводы по росту, весу и цели.</p>
        </div>
      )}
      <button className="secondary full" onClick={() => open('norm')}>
        <Target />
        {goals.kcal > 0 ? 'Посчитать заново' : 'Посчитать норму'}
      </button>
    </section>
  )
}

export default function Shape({ items, date, own, goals, types, record, drink, open, road }) {
  const rows = (type) => items.filter((e) => e.type === type && e.date <= date)
  const body = rows('weight')
  return (
    <div className="columns">
      <div className="col">
        {types.includes('weight') && (
          <>
            <Weight rows={body} date={date} own={own} goal={own ? goals.weight : null} edit={record} />
            {road}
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
    <Waves part={ml / goal} />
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
    </button>
    {own && (
      <button className="glass" aria-label="Добавить стакан воды" onClick={() => drink(GLASS)}>
        <Plus />
        {GLASS} мл
      </button>
    )}
  </section>
)
