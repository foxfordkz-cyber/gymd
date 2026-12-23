import React, { useMemo, useState } from 'react'
import { ChevronDown, Leaf } from 'lucide-react'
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
  week,
} from './micro'
import { facts } from './microText'
import './food.css'

const listed = (foods, unit) =>
  foods.map((f) => `${f.name} ${num(f.grams)}\u00a0г (${num(f.amount)}\u00a0${unit})`).join(', ')

function Row({ n, sum, norm, is, eaten, gap }) {
  const [open, toggle] = useState(false)
  const value = sum[n.key]
  const { why, low, much } = facts[n.key]
  // Sodium has only an upper level: a percent of that would look like a norm.
  const goal = norm?.aim
  const percent = goal ? Math.round((value / goal) * 100) : null
  const from = givers(n, eaten)
  return (
    <div className={'micro-row' + (is === 'high' ? ' high' : '')}>
      <button aria-expanded={open} onClick={() => toggle(!open)}>
        <span>{n.name}</span>
        <b>{percent == null ? `${num(value)}\u00a0${n.unit}` : `${num(percent)}\u00a0%`}</b>
        <ChevronDown />
        {percent != null && (
          <i className="meter">
            <i style={{ transform: `scaleX(${Math.min(1, value / goal)})` }} />
          </i>
        )}
      </button>
      {open && (
        <div className="micro-more">
          <p>
            <b>
              {num(value)}
              {norm?.aim ? ` из ${num(norm.aim)}` : ''} {n.unit}
            </b>
            {norm?.most && ` · верхний предел ${num(norm.most)} ${n.unit}`}
            {n.of && norm?.most && `, считается только ретинол: ${num(sum[n.of])} ${n.unit}`}
          </p>
          <p>{why}</p>
          {is === 'high' && much && <p>{much} Один такой день не страшен.</p>}
          {is === 'low' && low && <p>{low}</p>}
          {from.length > 0 && <p>Из твоей еды: {listed(from, n.unit)}.</p>}
          {(is === 'low' || is === 'near') && <p>Где много: {listed(sources(n, norm), n.unit)}.</p>}
          {gap && <p>Для части продуктов данных нет, на деле может быть больше.</p>}
        </div>
      )}
    </div>
  )
}

export default function Vitamins({ items, date, today, goals, ask }) {
  const { about } = goals
  const [open, toggle] = useState(false)
  const [span, choose] = useState('day')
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
        return { n, norm, is: state(n, now.sum, norm), gap: now.gaps[n.key] > 0 }
      })
    : []
  const normed = rows.some((r) => r.norm)
  const going = span === 'day' && date === today
  const of = (...states) =>
    rows
      .filter((r) => states.includes(r.is))
      .sort(
        (a, b) =>
          now.sum[a.n.key] / (a.norm?.aim ?? Infinity) - now.sum[b.n.key] / (b.norm?.aim ?? Infinity),
      )
  const counted = now?.eaten.size > 0
  // The advice for today knows what is left of the calories and the protein of this person.
  const rest = (key) => (going && goals[key] ? goals[key] - total(meals, key) : null)
  const left = { kcal: rest('kcal'), protein: rest('protein') }
  const more = counted && normed ? advice(now.sum, about, year, { left }) : []
  const groups = normed
    ? [
        ['Слишком много', of('high')],
        [going ? 'Пока мало' : 'Мало', of('low')],
        ['Почти норма', of('near')],
        ['Хватает', of('enough')],
      ]
    : [['', rows]]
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
          {counted && (
            <>
              <p className="micro-note">
                {span === 'week'
                  ? `В среднем за день, дней с едой: ${mean.days}. Неделя важнее одного дня.`
                  : 'Один день мало что значит, смотри и за 7 дней.'}
              </p>
              {!normed && (
                <button className="secondary full" onClick={ask}>
                  Указать пол и возраст для процентов
                </button>
              )}
              {more.length > 0 && (
                <div className="tip micro-tip">
                  <b>Что добавить</b>
                  {more.map((f) => (
                    <span key={f.name}>
                      {f.name}, {f.grams}&nbsp;г · {num(f.kcal)}&nbsp;ккал
                      {f.gives.length > 0 && <small>{f.gives.join(', ')}</small>}
                    </span>
                  ))}
                </div>
              )}
              {groups
                .filter(([, list]) => list.length)
                .map(([title, list]) => (
                  <section key={title} className="micro-group">
                    {title && <h3>{title}</h3>}
                    {list.map((r) => (
                      <Row key={r.n.key} {...r} sum={now.sum} eaten={now.eaten} />
                    ))}
                  </section>
                ))}
            </>
          )}
          {span === 'day' && counted && (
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
                      {m.name}:{' '}
                      {parts
                        .map(({ id, grams }) => `${foodById(id).name} ${num(grams)}\u00a0г`)
                        .join(', ')}
                      .
                    </p>
                  )
                )
              })}
              <p>
                Продукты угаданы по названию, калориям и БЖУ. Состав взят из таблиц USDA, нормы и пределы
                из таблиц Health Canada. Йода в этих таблицах нет.
              </p>
            </details>
          )}
          {counted && <p className="micro-note">Это оценка по еде, а не анализ и не совет врача.</p>}
        </>
      )}
    </details>
  )
}
