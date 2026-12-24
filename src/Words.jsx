import React, { useState } from 'react'
import { Barcode, LoaderCircle, Sparkles, X } from 'lucide-react'
import { onPlate } from './micro'
import { otherForm } from './foodText'
import { noteOf } from './useWords'
import { num } from './day'
import { titleOf } from './plateFoods'
import './words.css'

const shown = (value) => (typeof value === 'number' ? String(value).replace('.', ',') : (value ?? ''))
const onEnter = (done) => (e) => {
  if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
  // Enter reads the sentence, it does not save the meal.
  e.preventDefault()
  done()
}

// The sentence. After reading the field is free for more, and the sentence stands under it.
export default function Words({ words }) {
  const { text, type, read, last, again } = words
  return (
    <div className="words">
      <label className="ge-label">
        Напиши, что ешь
        <textarea
          rows="2"
          maxLength={560}
          enterKeyHint="done"
          value={text}
          placeholder="2 яйца, кофе с молоком и банан"
          onChange={(e) => type(e.target.value)}
          onKeyDown={onEnter(() => text.trim() && read())}
        />
      </label>
      {(text.trim() || !last) && (
        <button type="button" className="primary" disabled={!text.trim()} onClick={read}>
          Положить на тарелку
        </button>
      )}
      {last && !text.trim() && (
        <p className="words-last">
          <span translate="no">{last.text}</span>
          <button type="button" onClick={again}>
            Изменить
          </button>
        </p>
      )}
    </div>
  )
}

// What a row was counted as, and how to put it right.
export function RowNotes({ item, words, scanFor, turn }) {
  const { id, said, own, food, claude, vague, label, asked } = item
  const other = !food && otherForm(id)
  const note = noteOf(item)
  const key = item.key
  const share = (Number(item.grams) || 0) / 100
  if (words.packing && words.packing.target === key)
    return <PackForm key={words.packing.at} words={words} />
  const pack = key && (vague || label)
  if (!said && !note && !own && !claude && !asked && !(other && key)) return null
  return (
    <div className="row-notes">
      {said && !food && <p>{'Считаю как «' + onPlate(id).name + '»'}</p>}
      {own && <p>Твой продукт</p>}
      {note && <p>{note}</p>}
      {asked && <p>Об этом ты спрашиваешь. Убери, если не съешь.</p>}
      {claude && <p>{claude}</p>}
      {((other && key) || pack) && (
        <div>
          {other && key && (
            <button type="button" onClick={() => turn(other)}>
              {onPlate(other).name + ', ' + num(Math.round(onPlate(other).kcal * share)) + '\u00a0ккал'}
            </button>
          )}
          {pack && (
            <>
              {!label && (
                <button type="button" onClick={() => scanFor(key)}>
                  <Barcode aria-hidden="true" />
                  Штрихкод
                </button>
              )}
              <button type="button" onClick={() => words.open(key)}>
                С упаковки
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

// A food whose weight nobody eats, «курица 100-1500 г»: it waits for the grams and is not on the plate.
export function HowMuch({ words }) {
  if (!words.unsure.length) return null
  return (
    <section className="words-left" aria-label="Сколько?">
      <strong>Сколько?</strong>
      <ul>
        {words.unsure.map((row) => (
          <Grams key={row.key} {...{ words, row }} />
        ))}
      </ul>
    </section>
  )
}
function Grams({ words, row }) {
  const [grams, type] = useState('')
  const [error, warn] = useState('')
  function done() {
    try {
      words.weighed(row, grams)
    } catch (e) {
      warn(e.message)
    }
  }
  return (
    <li>
      <b translate="no">{row.text}</b>
      <button type="button" className="words-drop" aria-label="Убрать" onClick={() => words.drop(row)}>
        <X />
      </button>
      <p>Такой вес похож на опечатку. Напиши граммы.</p>
      <div className="words-grams">
        <label>
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            maxLength={6}
            aria-label={titleOf(row.row) + ', граммы'}
            value={grams}
            onChange={(e) => {
              type(e.target.value)
              warn('')
            }}
            onKeyDown={onEnter(done)}
          />
          г
        </label>
        <button type="button" onClick={done}>
          Положить на тарелку
        </button>
      </div>
      {error && (
        <p className="ge-error" role="alert">
          {error}
        </p>
      )}
    </li>
  )
}

// What nobody understood, in the words of the person.
export function Left({ words, scanFor, claude, busy }) {
  const { left, packing, open, drop, choose, choosing, ask } = words
  if (!left.length) return null
  return (
    <section className="words-left" aria-label="Не понято">
      <strong>Не понято</strong>
      <ul>
        {left.map((row) => (
          <li key={row.key}>
            <b translate="no">{row.text}</b>
            <button type="button" className="words-drop" aria-label="Убрать" onClick={() => drop(row)}>
              <X />
            </button>
            {packing?.target === row.key ? (
              <PackForm key={packing.at} words={words} />
            ) : (
              <div>
                <button type="button" aria-pressed={choosing === row} onClick={() => choose(row)}>
                  Выбрать из списка
                </button>
                <button type="button" onClick={() => scanFor(row.key)}>
                  <Barcode aria-hidden="true" />
                  Штрихкод
                </button>
                <button type="button" onClick={() => open(row.key)}>
                  С упаковки
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {claude && (
        <button type="button" className="secondary" onClick={ask}>
          {busy === 'ai' ? <LoaderCircle className="ge-spin" /> : <Sparkles />}
          {busy === 'ai' ? 'Оцениваем порцию…' : 'Спросить Claude только об этом'}
        </button>
      )}
    </section>
  )
}

// The numbers of the pack for 100 g. They are kept with the meal as an own product.
function PackForm({ words }) {
  const { packing, keep, cancel } = words
  const [values, set] = useState(packing.values)
  const [error, warn] = useState('')
  function done() {
    try {
      keep(values)
    } catch (e) {
      warn(e.message)
    }
  }
  const field = (key, label, more) => (
    <label className="ge-label">
      {label}
      <input
        type="text"
        inputMode={key === 'name' ? 'text' : 'decimal'}
        autoComplete="off"
        maxLength={key === 'name' ? 120 : 8}
        value={shown(values[key])}
        onChange={(e) => {
          const { value } = e.target
          set((old) => ({ ...old, [key]: value }))
          warn('')
        }}
        onKeyDown={onEnter(done)}
        {...more}
      />
    </label>
  )
  return (
    <div className="pack-form" role="group" aria-label="С упаковки на 100 г">
      <strong>С упаковки на 100 г</strong>
      {packing.hint && <p>{packing.hint}</p>}
      {field('name', 'Название', { translate: 'no' })}
      <div>
        {field('kcal', 'Калории, ккал')}
        {field('protein', 'Белки, г')}
        {field('fat', 'Жиры, г')}
        {field('carbs', 'Углеводы, г')}
      </div>
      {packing.ownGrams && field('grams', 'Вес порции, г')}
      <p>Продукт сохранится вместе с едой. В следующий раз хватит этих же слов.</p>
      {error && (
        <p className="ge-error" role="alert">
          {error}
        </p>
      )}
      <div>
        <button type="button" className="secondary" onClick={cancel}>
          Отмена
        </button>
        <button type="button" className="primary" onClick={done}>
          Запомнить
        </button>
      </div>
    </div>
  )
}
