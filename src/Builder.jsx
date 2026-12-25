import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Minus, Plus, Search, X } from 'lucide-react'
import { macros, num } from './day'
import { Food } from './foodArt'
import { DayPlate } from './Plate'
import { ScanButton } from './PackScanner'
import Words, { HowMuch, Left, RowNotes, Usually, Wishes } from './Words'
import {
  MOST,
  findFoods,
  groupNames,
  keyOf,
  lookOf,
  mealOf,
  offer,
  ownFoods,
  picture,
  piecesOf,
  putOn,
  rowOf,
  shortName,
  stepFor,
  takeOff,
  titleOf,
  weighed,
} from './plateFoods'
import './builder.css'

const OWN = 'Мои'
const whole = (n) => num(Math.round(n))

function Shelf({ items, tap, recent, byHand, scan, asked }) {
  const own = useMemo(() => ownFoods(recent), [recent])
  const names = own.length > 2 ? [OWN, ...groupNames] : groupNames
  const [group, open] = useState(names[0])
  // Words that were not understood are looked for at once, the rest is found by hand.
  const [query, search] = useState(() => (asked && findFoods(asked.name).length ? asked.name : ''))
  const box = useRef(null)
  useEffect(() => {
    if (asked) box.current.scrollIntoView({ block: 'center' })
  }, [asked])
  const found = query.trim().length > 1
  const ids = found ? findFoods(query) : offer(group, own)
  return (
    <div className="shelf" ref={box}>
      {asked && (
        <p className="shelf-asked">
          Что это? <b translate="no">{asked.name || asked.text}</b>
        </p>
      )}
      <div className="pack-line">
        <label className="shelf-find">
          <Search aria-hidden="true" />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            maxLength={40}
            aria-label="Найти продукт"
            placeholder="Найти продукт"
            value={query}
            onChange={(e) => search(e.target.value)}
            // The keyboard says "Search", not "Save the meal".
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          />
          {query && (
            <button type="button" aria-label="Очистить поиск" onClick={() => search('')}>
              <X />
            </button>
          )}
        </label>
        <ScanButton open={scan} compact />
      </div>
      {!found && (
        <div className="shelf-groups" role="group" aria-label="Виды продуктов">
          {names.map((name) => (
            <button key={name} type="button" aria-pressed={group === name} onClick={() => open(name)}>
              {name}
            </button>
          ))}
        </div>
      )}
      {ids.length > 0 ? (
        // A new group starts from its first food.
        <div className="shelf-foods" key={found ? 'found' : group} role="group" aria-label="Продукты">
          {ids.map((id) => {
            const item = items.find((row) => row.id === id && !row.food)
            return (
              <button
                key={id}
                type="button"
                className={item && 'on'}
                aria-label={'Положить: ' + shortName(id)}
                disabled={!item && items.length >= MOST}
                onClick={() => {
                  tap(id)
                  // The next food is looked for from the start.
                  search('')
                }}
              >
                <Food of={picture(id)} />
                <span>{shortName(id)}</span>
                {item && <b>{piecesOf(item).split('\u00a0')[0] || whole(item.grams) + '\u00a0г'}</b>}
              </button>
            )
          })}
        </div>
      ) : (
        <div className="shelf-none">
          <p>Такого продукта в таблице нет. Его можно записать с упаковки.</p>
          <button type="button" className="secondary" onClick={() => byHand(query)}>
            Записать вручную
          </button>
        </div>
      )}
    </div>
  )
}

function Row({ item, change, words, scanFor }) {
  const { grams, said, food } = item
  const key = keyOf(item)
  const name = titleOf(item)
  const last = (Number(grams) || 0) <= stepFor(item)
  // The note below says the same in other words.
  const pieces = !food && !item.note && piecesOf(item)
  return (
    <li>
      <Food of={lookOf(item)} />
      <div>
        {said ? (
          <b>
            {said.head}
            {said.words && <span translate="no"> {said.words}</span>}
          </b>
        ) : (
          <b translate={food ? 'no' : undefined}>{name}</b>
        )}
        <small>
          {pieces && pieces + ' · '}
          {whole(rowOf(item).kcal)}&nbsp;ккал
        </small>
      </div>
      <button
        type="button"
        aria-label={(last ? 'Убрать: ' : 'Меньше: ') + name}
        onClick={() => change((items) => takeOff(items, key))}
      >
        {last ? <X /> : <Minus />}
      </button>
      <label>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          maxLength={6}
          aria-label={name + ', граммы'}
          value={String(grams).replace('.', ',')}
          onChange={(e) => {
            const typed = e.target.value.replace(',', '.')
            if (!/^\d{0,4}(\.\d?)?$/.test(typed)) return
            change((items) => items.map((row) => (keyOf(row) === key ? weighed(row, typed) : row)))
          }}
        />
        г
      </label>
      <button
        type="button"
        aria-label={'Больше: ' + name}
        onClick={() => change((items) => putOn(items, key))}
      >
        <Plus />
      </button>
      {words && (
        <RowNotes
          {...{ item, words, scanFor }}
          turn={(id) =>
            change((items) => items.map((row) => (keyOf(row) === key ? { ...row, id } : row)))
          }
        />
      )}
    </li>
  )
}

// The plate of one meal. The rim shows how much of the day's calories lies on it.
export default function Builder({
  items,
  groups = [],
  change,
  recent,
  day,
  byHand,
  scan,
  words,
  scanFor,
  claude,
  busy,
}) {
  const sum = mealOf(items)
  const goal = day?.goals.kcal
  const left = goal ? Math.round(goal - day.kcal - sum.kcal) : null
  const choosing = words?.choosing
  const list = (rows, name) => (
    <ul className="builder-rows" aria-label={name}>
      {rows.map((item) => (
        <Row key={keyOf(item)} {...{ item, change, words, scanFor }} />
      ))}
    </ul>
  )
  const rows =
    groups.length > 1
      ? groups.map(({ key, meal, day, rows }) => (
          <div key={key} className="builder-meal">
            <h3>
              {meal}
              {day && <small>{day}</small>}
            </h3>
            {list(rows, meal)}
          </div>
        ))
      : items.length > 0 && list(items, 'На тарелке')
  // What came out of a sentence stands right under it, what is tapped stands under the shelf.
  const spoken = !!words?.last || items.some(({ key }) => key)
  return (
    <div className="builder">
      <div className="builder-top" aria-live="polite" aria-atomic="true">
        <DayPlate meals={items.filter(({ grams }) => grams > 0).map(rowOf)} goal={goal} bare />
        <div>
          <strong>
            {whole(sum.kcal)}
            <small> ккал</small>
          </strong>
          <dl>
            {Object.entries(macros).map(([key, name]) => (
              <div key={key}>
                <dt>{name}</dt>
                <dd>{whole(sum[key])}&nbsp;г</dd>
              </div>
            ))}
          </dl>
        </div>
        <p>
          {!items.length
            ? 'Напиши или выбери, что ешь. Калории и БЖУ посчитаются сами.'
            : left == null
              ? 'Порция ' + whole(sum.grams) + '\u00a0г'
              : left >= 0
                ? 'После этого на сегодня останется ' + num(left) + '\u00a0ккал'
                : 'Это выше цели дня на ' + num(-left) + '\u00a0ккал'}
        </p>
      </div>
      {words && <Words words={words} />}
      {spoken && rows}
      {words && <HowMuch words={words} />}
      {words && <Wishes words={words} />}
      {words && <Usually words={words} />}
      {words && <Left {...{ words, scanFor, claude, busy }} />}
      <Shelf
        key={choosing?.key ?? 'shelf'}
        asked={choosing}
        scan={scan}
        items={items}
        tap={(id) => (choosing ? words.picked(id) : change((rows) => putOn(rows, id)))}
        recent={recent}
        byHand={byHand}
      />
      {!spoken && rows}
      {items.some(({ id, food }) => typeof id === 'string' && !food) && (
        <p className="ge-help">
          Готовое блюдо посчитано по обычному рецепту. Дома масла и мяса бывает больше.
        </p>
      )}
    </div>
  )
}
