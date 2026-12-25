import React, { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { FoodPic } from './Plate'
import { ErrorMsg } from './Tools'
import { iso, num } from './day'
import { readFood } from './foodText'
import { dayName, mealsOf, otherDay } from './mealGroups'
import { makeEntry, mealNow, usualMeals } from './nutrition'
import { mealOf, nameOf, rowOf, titleOf } from './plateFoods'
import { knownMeals } from './useWords'
import { Always } from './Words'
import './say.css'

const kcalOf = (item) => num(Math.round(rowOf(item).kcal)) + '\u00a0ккал'

// A sentence on the page of the food: one field and one tap. What it was read as stands under the field
// before the tap, and nothing that was not understood goes into the diary without a word.
export default function Say({ items, date, packs, foods, add, open }) {
  const [text, type] = useState('')
  const [error, err] = useState('')
  const [busy, lock] = useState(false)
  // The usual meals that were chosen for «завтрак как обычно», and which meals of the sentence are saved.
  const [usual, take] = useState({})
  const ids = useRef({})
  const saved = useRef(new Set())
  const field = useRef(null)
  const meal = mealNow()
  const mine = useMemo(
    () => ({ packs: packs ?? [], foods: foods ?? [], meals: knownMeals(items, date, meal) }),
    [packs, foods, items, date, meal],
  )
  const read = useMemo(() => readFood(text, mine), [text, mine])
  const { eaten, asked, rest, ask = [], skipped = [] } = read
  const { rows } = eaten
  const of = (why) => ask.filter((one) => one.why === why)
  const [unsure, bought, always] = [of('amount'), of('bought'), of('usual')]
  const page = { date, today: iso(), meal }
  const groups = mealsOf(rows, page)
  const other = otherDay(rows, page)
  const known = always.map((one) => usualMeals(items, date, one.meal ?? meal, 3).map((row) => row.meal))
  const chosen = always.flatMap((one, i) =>
    usual[i] ? [{ ...usual[i], meal: one.meal ?? meal, key: 'usual ' + i }] : [],
  )
  // Nothing is written while a word, a weight or a usual meal is open.
  const clean = !rest.length && !unsure.length && chosen.length === always.length
  const ready = clean && rows.length + chosen.length > 0
  const kcal = mealOf(rows).kcal + chosen.reduce((sum, row) => sum + row.kcal, 0)
  // One meal without a name needs no heading.
  const headed = groups.length > 1 || !!other || rows.some((row) => row.meal)
  // The field is one line high and grows with the sentence.
  useLayoutEffect(() => {
    const { style } = field.current
    style.height = ''
    const { scrollHeight, clientHeight, offsetHeight } = field.current
    if (scrollHeight > clientHeight) style.height = scrollHeight + offsetHeight - clientHeight + 'px'
  }, [text])
  const questions = asked.rows.map(titleOf).join(', ')
  const clear = () => change('')
  function change(next) {
    type(next)
    err('')
    take({})
    ids.current = {}
    saved.current.clear()
  }
  // `there` says whether the day of the sentence is meant or the day of the page.
  async function put(there) {
    lock(true)
    err('')
    try {
      const meals = [
        ...mealsOf(rows, { ...page, there }).map((group) => ({
          ...{ ...mealOf(group.rows), name: nameOf(group.rows) },
          ...{ meal: group.meal, date: group.date, key: group.key },
        })),
      ].map(({ date: on, key, ...row }) => ({ key, entry: makeEntry('meals', on, row) }))
      // A usual meal is written as it was, without counting it again.
      for (const { key, ...row } of chosen) meals.push({ key, entry: { ...row, type: 'meals', date } })
      for (const { key, entry } of meals) {
        if (saved.current.has(key)) continue
        // A second try after a lost answer is the same record.
        ids.current[key] ??= crypto.randomUUID()
        await add(entry, ids.current[key])
        saved.current.add(key)
      }
      clear()
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  function onEnter(e) {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
    // Enter closes the keyboard and shows what was read. Only the button writes.
    e.preventDefault()
    e.target.blur()
    if (text.trim() && ![rows, asked.rows, rest, ask, skipped].some((list) => list.length))
      err('Не вижу еды. Напиши, например: 2 яйца и кофе с молоком.')
  }
  return (
    <section className="card say">
      <label>
        Напиши, что ешь
        <textarea
          ref={field}
          rows="1"
          maxLength={560}
          enterKeyHint="done"
          value={text}
          placeholder="2 яйца, кофе и банан"
          onChange={(e) => change(e.target.value)}
          onKeyDown={onEnter}
        />
      </label>
      {[rows, asked.rows, rest, ask, skipped].some((list) => list.length) && (
        <div className="say-read" aria-live="polite">
          {groups.map((group) => (
            <Fragment key={group.key}>
              {headed && (
                <h3>
                  {group.meal}
                  {group.date !== date && <small>{dayName(group.date, page.today)}</small>}
                </h3>
              )}
              <ul>
                {group.rows.map((item, i) => (
                  <li key={i}>
                    <FoodPic name={titleOf(item)} />
                    <b translate={item.food ? 'no' : undefined}>{titleOf(item)}</b>
                    <span>{num(item.grams) + '\u00a0г · ' + kcalOf(item)}</span>
                  </li>
                ))}
              </ul>
            </Fragment>
          ))}
          {always.map((one, i) => (
            <Always
              key={i}
              {...{ one, rows: known[i], chosen: usual[i] }}
              choose={(row) => take({ ...usual, [i]: row })}
            />
          ))}
          {rows.some(({ note }) => note?.usual || note?.unknown) && (
            <p>Где вес не назван, взята обычная порция.</p>
          )}
          {rest.length > 0 && (
            <p>
              Не понято: <b translate="no">{rest.map((row) => row.text).join(', ')}</b>
            </p>
          )}
          {unsure.length > 0 && (
            <p>
              Сколько это в граммах? <b translate="no">{unsure.map((row) => row.text).join(', ')}</b>
            </p>
          )}
          {skipped.length > 0 && (
            <p>
              Не съедено, не записываю: <b translate="no">{skipped.map((row) => row.text).join(', ')}</b>
            </p>
          )}
          {bought.length > 0 && (
            <p>
              Куплено, но не съедено, не записываю:{' '}
              <b translate="no">{bought.map((row) => row.text).join(', ')}</b>
            </p>
          )}
          {ready && other && <p>На какой день записать?</p>}
          {questions && ready && (
            <p>
              Об этом ты спрашиваешь, в запись не войдёт: <b>{questions}</b>
            </p>
          )}
          <div className="say-keys">
            {ready ? (
              <>
                {other ? (
                  <div className="say-days">
                    <button type="button" className="primary" disabled={busy} onClick={() => put(true)}>
                      {dayName(other, page.today)}
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      disabled={busy}
                      onClick={() => put(false)}
                    >
                      {dayName(date, page.today)}
                    </button>
                  </div>
                ) : (
                  <button type="button" className="primary" disabled={busy} onClick={() => put(true)}>
                    {'Записать ' + num(Math.round(kcal)) + '\u00a0ккал'}
                  </button>
                )}
                <button type="button" className="secondary" onClick={() => open(text, clear)}>
                  Поправить
                </button>
              </>
            ) : (
              [rows, asked.rows, rest, ask].some((list) => list.length) && (
                <button type="button" className="primary" onClick={() => open(text, clear)}>
                  Положить на тарелку
                </button>
              )
            )}
          </div>
        </div>
      )}
      <ErrorMsg value={error} />
    </section>
  )
}
