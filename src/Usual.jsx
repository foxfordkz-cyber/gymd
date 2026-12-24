import React, { useMemo, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { FoodPic } from './Plate'
import { ErrorMsg } from './Tools'
import { num } from './day'
import { mealDraft, mealNow, usualMeals } from './nutrition'
import './food.css'

// What is eaten often goes into the diary with one tap, in the usual portion.
export default function Usual({ items, date, today, add, change }) {
  const [busy, lock] = useState(null)
  const [error, err] = useState('')
  const meal = mealNow()
  const rows = useMemo(() => usualMeals(items, date, meal), [items, date, meal])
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
        <h2>Часто ешь</h2>
        <small>{date === today ? 'Плюс запишет сразу' : 'Плюс запишет на этот день'}</small>
      </div>
      {rows.map(({ meal: row }) => (
        <div key={row.name} className="record">
          <FoodPic name={row.name} />
          <div>
            <b>{row.name}</b>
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
            onClick={() => change({ ...mealDraft(row), meal })}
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
      <ErrorMsg value={error} />
    </section>
  )
}
