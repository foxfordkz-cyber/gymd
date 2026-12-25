import React, { useMemo, useState } from 'react'
import { Bookmark, Pencil, Plus } from 'lucide-react'
import { FoodPic } from './Plate'
import { ErrorMsg } from './Tools'
import { num } from './day'
import { mealDraft, mealNow, usualMeals } from './nutrition'
import { dishCalled, dishesFirst } from './ownDishes'
import './food.css'

// Own dishes and what is eaten often go into the diary with one tap, in the usual portion.
const SHOWN = 4
export default function Usual({ items, dishes, date, today, add, change }) {
  const [busy, lock] = useState(null)
  const [error, err] = useState('')
  const meal = mealNow()
  const [all, open] = useState(false)
  const own = useMemo(() => dishesFirst(dishes, items, date, meal), [dishes, items, date, meal])
  const often = useMemo(
    () =>
      usualMeals(items, date, meal, 60)
        .map((row) => row.meal)
        .filter(({ name }) => !dishCalled(dishes, name)),
    [dishes, items, date, meal],
  )
  // Half of the places stay for what is eaten often, as long as there is something.
  const first = all ? own.length : SHOWN - Math.min(often.length, SHOWN / 2)
  const mine = own.slice(0, first)
  const rows = [...mine, ...often.slice(0, Math.max(SHOWN - mine.length, all ? SHOWN / 2 : 0))]
  if (!rows.length) return null
  async function put(row) {
    lock(row.name)
    err('')
    try {
      await add({ ...row, meal })
    } catch (e) {
      err(e.message)
    } finally {
      lock(null)
    }
  }
  return (
    <section className="card usual">
      <div className="card-head">
        <h2>{own.length ? 'Мои блюда' : 'Часто ешь'}</h2>
        <small>{date === today ? 'Плюс запишет сразу' : 'Плюс запишет на этот день'}</small>
      </div>
      {rows.map((row, i) => (
        <div key={row.name} className="record">
          <FoodPic name={row.name} />
          <div>
            <b>
              {row.name}
              {i < mine.length && <Bookmark className="usual-mine" aria-label="Моё блюдо" />}
            </b>
            <small>
              {[
                row.grams && num(row.grams) + '\u00a0г',
                num(Math.round(row.kcal)) + '\u00a0ккал',
                'Б\u00a0' + num(row.protein),
              ]
                .filter(Boolean)
                .map((text, i, { length }) => (
                  <React.Fragment key={i}>
                    <span className="whole">
                      {text}
                      {i < length - 1 && ' ·'}
                    </span>{' '}
                  </React.Fragment>
                ))}
            </small>
          </div>
          <button
            className="icon"
            aria-label={'Другая порция: ' + row.name}
            onClick={() =>
              change({ ...mealDraft(row), meal, ...(i < mine.length && { dish: row.name }) })
            }
          >
            <Pencil />
          </button>
          <button
            className="icon usual-add"
            aria-label={'Записать ' + row.name}
            disabled={busy != null}
            onClick={() => put(row)}
          >
            <Plus />
          </button>
        </div>
      ))}
      {own.length > mine.length && (
        <button className="text-btn" onClick={() => open(true)}>
          Все мои блюда: {own.length}
        </button>
      )}
      <ErrorMsg value={error} />
    </section>
  )
}
