import React, { useMemo, useState } from 'react'
import { ChevronDown, Leaf, Plus, TriangleAlert } from 'lucide-react'
import { Disc, FoodPic, NutrientBar } from './Discs'
import { num, shift, total } from './day'
import {
  advice,
  count,
  foodById,
  givers,
  nutrients,
  partsOf,
  reference,
  sources,
  state,
  usesFor,
  week,
} from './micro'
import { facts } from './microText'
import './food.css'

const SIGNS = {
  ...{ a: 'A', c: 'C', d: 'D', e: 'E', k: 'K', b1: 'B1', b2: 'B2', b6: 'B6', b9: 'B9', b12: 'B12' },
  ...{ ca: 'Ca', fe: 'Fe', mg: 'Mg', zn: 'Zn', potassium: 'K+', se: 'Se', fiber: 'Кл', na: 'Na' },
}
const PAINT = { muscle: 'blue', energy: 'yellow', bone: 'ink', shield: 'steel', belly: 'blue' }
const amount = (n) => num(n >= 100 ? Math.round(n) : n)
const short = (name) => name.replace(/^Витамин /, 'Вит. ').replace(/ \(.*/, '')

const Foods = ({ foods, unit }) => (
  <ul className="micro-foods">
    {foods.map((f) => (
      <li key={f.name}>
        <FoodPic name={f.name} />
        <span>
          {f.name}
          <small>
            {num(f.grams)}&nbsp;г · {amount(f.amount)}&nbsp;{unit}
          </small>
        </span>
      </li>
    ))}
  </ul>
)

function Detail({ n, norm, is, gap, now }) {
  const value = now.sum[n.key]
  const { why, low, much } = facts[n.key]
  const from = givers(n, now.eaten)
  const wanting = is === 'low' || is === 'near'
  return (
    <div className="micro-detail">
      <h4>{n.name}</h4>
      <p className="micro-amount">
        <b>{amount(value)}</b> {norm?.aim ? `из ${num(norm.aim)} ` : ''}
        {n.unit}
      </p>
      <p>{why}</p>
      {is === 'high' && much && <p>Один такой день обычно не страшен. {much}</p>}
      {is === 'low' && low && <p>{low}</p>}
      {norm?.most && (
        <p className="micro-note">
          Верхний предел {num(norm.most)} {n.unit}
          {n.of ? `, считается только ретинол: ${amount(now.sum[n.of])} ${n.unit}` : ''}.
        </p>
      )}
      {from.length > 0 && (
        <>
          <h5>Из твоей еды</h5>
          <Foods foods={from} unit={n.unit} />
        </>
      )}
      {wanting && (
        <>
          <h5>Где много</h5>
          <Foods foods={sources(n, norm)} unit={n.unit} />
        </>
      )}
      {gap && <p className="micro-note">Для части продуктов данных нет, на деле может быть больше.</p>}
    </div>
  )
}

function How({ day, meals }) {
  return (
    <details className="micro-how">
      <summary>Как посчитан состав</summary>
      {day.unknown.length > 0 && (
        <p>Не узнано и не посчитано: {day.unknown.map((m) => m.name).join(', ')}.</p>
      )}
      {day.rough.length > 0 && <p>Очень примерно: {day.rough.map((m) => m.name).join(', ')}.</p>}
      {meals.map((m) => {
        const parts = partsOf(m)?.parts ?? []
        return (
          parts.length > 0 && (
            <p key={m.id}>
              <b>{m.name}:</b>{' '}
              {parts
                .map(({ id, grams }) => `${foodById(id).name.toLowerCase()} ${num(grams)}\u00a0г`)
                .join(', ')}
              .
            </p>
          )
        )
      })}
      <p>
        Продукты угаданы по названию, калориям и БЖУ. Состав взят из таблиц USDA, нормы и пределы из
        таблиц Health Canada. Йода в этих таблицах нет.
      </p>
    </details>
  )
}

export default function Vitamins({ items, date, today, goals, ask, eat }) {
  const { about } = goals
  const [open, toggle] = useState(false)
  const [span, choose] = useState('day')
  const [picked, pick] = useState(null)
  const meals = useMemo(() => items.filter((e) => e.type === 'meals' && e.date === date), [items, date])
  const any = useMemo(
    () => items.some((e) => e.type === 'meals' && e.date <= date && e.date > shift(date, -7)),
    [items, date],
  )
  const day = useMemo(() => (open ? count(meals) : null), [open, meals])
  const mean = useMemo(() => (open ? week(items, date) : null), [open, items, date])
  if (!any) return null

  const now = span === 'day' ? day : mean
  const year = Number(date.slice(0, 4))
  const rows = now
    ? nutrients.map((n) => {
        const norm = reference(n, about, year)
        const value = now.sum[n.key]
        return {
          n,
          norm,
          is: state(n, now.sum, norm),
          gap: now.gaps[n.key] > 0,
          // Sodium has only an upper level: a percent of that would look like a norm.
          part: norm?.aim ? value / norm.aim : null,
        }
      })
    : []
  const by = new Map(rows.map((r) => [r.n.key, r]))
  const normed = rows.some((r) => r.norm)
  const counted = now?.eaten.size > 0
  const going = span === 'day' && date === today
  const groups = usesFor(about?.aim).map((use) => ({ ...use, rows: use.keys.map((key) => by.get(key)) }))
  const aimed = rows.filter((r) => r.part != null)
  const full = aimed.filter((r) => r.part >= 0.995).length
  const high = rows.filter((r) => r.is === 'high')
  // The advice for today knows what is left of the calories and the protein of this person.
  const rest = (key) => (going && goals[key] ? goals[key] - total(meals, key) : null)
  const left = { kcal: rest('kcal'), protein: rest('protein') }
  const more = counted && normed ? advice(now.sum, about, year, { left }) : []
  return (
    <details className="micro" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>
        <Leaf />
        Витамины и минералы
        <ChevronDown />
      </summary>
      {open && (
        <>
          <div className="tabs" role="group" aria-label="За какое время">
            {[
              ['day', 'За день'],
              ['week', 'За 7 дней'],
            ].map(([id, title]) => (
              <button key={id} aria-pressed={span === id} onClick={() => choose(id)}>
                {title}
              </button>
            ))}
          </div>
          {!counted && (
            <p className="empty">
              {span === 'day' && !meals.length
                ? 'За этот день еды нет. Посмотри за 7 дней.'
                : 'Продукты в записях не узнаны. Назови их в блюде, например «Гречка с курицей».'}
            </p>
          )}
          {counted && normed && (
            <div className="micro-stage">
              <NutrientBar
                key={span}
                plates={groups.flatMap((g) =>
                  g.rows
                    .filter((r) => r?.part != null)
                    .map((r) => ({
                      key: r.n.key,
                      part: r.part,
                      paint: r.is === 'high' ? 'red' : PAINT[g.id],
                    })),
                )}
              />
              <p>
                <b>
                  {full} из {aimed.length}
                </b>{' '}
                {going ? 'уже набрано' : 'набрано'}
              </p>
              <small>
                {span === 'week'
                  ? `В среднем за день, дней с едой: ${mean.days}`
                  : 'Один день мало что значит, смотри и неделю'}
              </small>
            </div>
          )}
          {counted && !normed && (
            <button className="secondary full" onClick={ask}>
              Указать пол и возраст для процентов
            </button>
          )}
          {high.map((r) => (
            <p key={r.n.key} className="micro-high">
              <TriangleAlert />
              <span>
                <b>Много: {r.n.name.toLowerCase().replace(/ [a-z]\d*$/, (s) => s.toUpperCase())}.</b>{' '}
                Один такой день обычно не страшен. {facts[r.n.key].much}
              </span>
            </p>
          ))}
          {more.length > 0 && (
            <>
              <h3>Что добавить</h3>
              <div className="micro-add">
                {more.map((f) => (
                  <button key={f.name} onClick={() => eat(f)} aria-label={'Записать: ' + f.name}>
                    <FoodPic name={f.name} />
                    <b>{f.name}</b>
                    <small>
                      {f.grams}&nbsp;г · {num(Math.round(f.kcal))}&nbsp;ккал
                    </small>
                    <small>{f.gives.map(short).join(', ')}</small>
                    <Plus />
                  </button>
                ))}
              </div>
            </>
          )}
          {counted &&
            groups.map((g) => {
              const chosen = g.rows.find((r) => r.n.key === picked)
              return (
                <section key={g.id} className="micro-group">
                  <h3>{g.name}</h3>
                  <div className="micro-discs">
                    {g.rows.map((r, i) => (
                      <button
                        key={r.n.key}
                        className={r.is === 'high' ? 'high' : undefined}
                        aria-expanded={picked === r.n.key}
                        onClick={() => pick(picked === r.n.key ? null : r.n.key)}
                      >
                        <Disc
                          part={r.is === 'high' ? 1 : (r.part ?? 0)}
                          paint={r.is === 'high' ? 'red' : PAINT[g.id]}
                          label={SIGNS[r.n.key]}
                          order={i}
                        />
                        <span>{short(r.n.name)}</span>
                        <b>
                          {r.part == null
                            ? `${num(Math.round(now.sum[r.n.key]))}\u00a0${r.n.unit}`
                            : `${num(Math.round(r.part * 100))}\u00a0%`}
                        </b>
                      </button>
                    ))}
                  </div>
                  {chosen && <Detail {...chosen} now={now} />}
                </section>
              )
            })}
          {span === 'day' && counted && <How day={day} meals={meals} />}
          {counted && <p className="micro-note">Это оценка по еде, а не анализ и не совет врача.</p>}
        </>
      )}
    </details>
  )
}
