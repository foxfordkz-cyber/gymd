import React, { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { FoodPic } from './Plate'
import { ErrorMsg } from './Tools'
import { num } from './day'
import { readFood } from './foodText'
import { makeEntry, mealNow } from './nutrition'
import { mealOf, nameOf, rowOf, titleOf } from './plateFoods'
import { knownMeals } from './useWords'
import './say.css'

const kcalOf = (item) => num(Math.round(rowOf(item).kcal)) + '\u00a0ккал'

// A sentence on the page of the food: one field and one tap. What it was read as stands under the field
// before the tap, and nothing that was not understood goes into the diary without a word.
export default function Say({ items, date, packs, foods, add, open }) {
  const [text, type] = useState('')
  const [error, err] = useState('')
  const [busy, lock] = useState(false)
  const entry = useRef(null)
  const field = useRef(null)
  const meal = mealNow()
  const mine = useMemo(
    () => ({ packs: packs ?? [], foods: foods ?? [], meals: knownMeals(items, date, meal) }),
    [packs, foods, items, date, meal],
  )
  const { eaten, asked, rest, ask = [] } = useMemo(() => readFood(text, mine), [text, mine])
  const { rows } = eaten
  // Nothing is written while a word or a weight is open.
  const clean = !rest.length && !ask.length
  // The field is one line high and grows with the sentence.
  useLayoutEffect(() => {
    const { style } = field.current
    style.height = ''
    const { scrollHeight, clientHeight, offsetHeight } = field.current
    if (scrollHeight > clientHeight) style.height = scrollHeight + offsetHeight - clientHeight + 'px'
  }, [text])
  const questions = asked.rows.map(titleOf).join(', ')
  const clear = () => {
    type('')
    entry.current = null
  }
  async function put() {
    lock(true)
    err('')
    try {
      // A second try after a lost answer is the same record.
      entry.current ??= crypto.randomUUID()
      await add(makeEntry('meals', date, { ...mealOf(rows), name: nameOf(rows), meal }), entry.current)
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
    if (text.trim() && !rows.length && !asked.rows.length && !rest.length && !ask.length)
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
          onChange={(e) => {
            type(e.target.value)
            err('')
            entry.current = null
          }}
          onKeyDown={onEnter}
        />
      </label>
      {(rows.length > 0 || rest.length > 0 || ask.length > 0 || questions) && (
        <div className="say-read" aria-live="polite">
          {rows.length > 0 && (
            <ul>
              {rows.map((item, i) => (
                <li key={i}>
                  <FoodPic name={titleOf(item)} />
                  <b translate={item.food ? 'no' : undefined}>{titleOf(item)}</b>
                  <span>{num(item.grams) + '\u00a0г · ' + kcalOf(item)}</span>
                </li>
              ))}
            </ul>
          )}
          {rows.some(({ note }) => note?.usual || note?.unknown) && (
            <p>Где вес не назван, взята обычная порция.</p>
          )}
          {rest.length > 0 && (
            <p>
              Не понято: <b translate="no">{rest.map((row) => row.text).join(', ')}</b>
            </p>
          )}
          {ask.length > 0 && (
            <p>
              Сколько это в граммах? <b translate="no">{ask.map((row) => row.text).join(', ')}</b>
            </p>
          )}
          {questions && rows.length > 0 && clean && (
            <p>
              Об этом ты спрашиваешь, в запись не войдёт: <b>{questions}</b>
            </p>
          )}
          <div className="say-keys">
            {rows.length > 0 && clean ? (
              <>
                <button type="button" className="primary" disabled={busy} onClick={put}>
                  {'Записать ' + num(Math.round(mealOf(rows).kcal)) + '\u00a0ккал'}
                </button>
                <button type="button" className="secondary" onClick={() => open(text, clear)}>
                  Поправить
                </button>
              </>
            ) : (
              <button type="button" className="primary" onClick={() => open(text, clear)}>
                Положить на тарелку
              </button>
            )}
          </div>
        </div>
      )}
      <ErrorMsg value={error} />
    </section>
  )
}
