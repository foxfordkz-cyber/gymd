import React, { useMemo, useState } from 'react'
import { Minus, Plus, Search, X } from 'lucide-react'
import { macros, num } from './day'
import { Food } from './foodArt'
import { plural } from './gym'
import { DayPlate } from './Plate'
import {
  MOST,
  findFoods,
  groupNames,
  mealOf,
  offer,
  ownFoods,
  picture,
  pieceOf,
  putOn,
  rowOf,
  shortName,
  stepOf,
  takeOff,
} from './plateFoods'
import './builder.css'

const OWN = 'Мои'
const whole = (n) => num(Math.round(n))

// "2 яйца", "3 ломтика": only while the grams are whole pieces.
function piecesOf({ id, grams }) {
  const piece = pieceOf(id)
  const count = piece && Math.round((Number(grams) / piece[0]) * 10) / 10
  if (!count || !Number.isInteger(count)) return ''
  return count + '\u00a0' + plural(count, ...piece[1])
}

function Shelf({ items, tap, recent, byHand }) {
  const own = useMemo(() => ownFoods(recent), [recent])
  const names = own.length > 2 ? [OWN, ...groupNames] : groupNames
  const [group, open] = useState(names[0])
  const [query, search] = useState('')
  const found = query.trim().length > 1
  const ids = found ? findFoods(query) : offer(group, own)
  return (
    <div className="shelf">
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
            const item = items.find((row) => row.id === id)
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

function Row({ item, change }) {
  const { id, grams } = item
  const name = shortName(id)
  const last = (Number(grams) || 0) <= stepOf(id)
  const pieces = piecesOf(item)
  return (
    <li>
      <Food of={picture(id)} />
      <div>
        <b>{name}</b>
        <small>
          {pieces && pieces + ' · '}
          {whole(rowOf(item).kcal)}&nbsp;ккал
        </small>
      </div>
      <button
        type="button"
        aria-label={(last ? 'Убрать: ' : 'Меньше: ') + name}
        onClick={() => change((items) => takeOff(items, id))}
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
            change((items) => items.map((row) => (row.id === id ? { ...row, grams: typed } : row)))
          }}
        />
        г
      </label>
      <button
        type="button"
        aria-label={'Больше: ' + name}
        onClick={() => change((items) => putOn(items, id))}
      >
        <Plus />
      </button>
    </li>
  )
}

// The plate of one meal. The rim shows how much of the day's calories lies on it.
export default function Builder({ items, change, recent, day, byHand }) {
  const sum = mealOf(items)
  const goal = day?.goals.kcal
  const left = goal ? Math.round(goal - day.kcal - sum.kcal) : null
  return (
    <div className="builder">
      <div className="builder-top" aria-live="polite" aria-atomic="true">
        <DayPlate meals={items.map(rowOf)} goal={goal} bare />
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
            ? 'Нажимай на то, что ешь. Калории и БЖУ посчитаются сами.'
            : left == null
              ? 'Порция ' + whole(sum.grams) + '\u00a0г'
              : left >= 0
                ? 'После этого на сегодня останется ' + num(left) + '\u00a0ккал'
                : 'Это выше цели дня на ' + num(-left) + '\u00a0ккал'}
        </p>
      </div>
      <Shelf
        items={items}
        tap={(id) => change((rows) => putOn(rows, id))}
        recent={recent}
        byHand={byHand}
      />
      {items.length > 0 && (
        <ul className="builder-rows" aria-label="На тарелке">
          {items.map((item) => (
            <Row key={item.id} item={item} change={change} />
          ))}
        </ul>
      )}
      {items.some(({ id }) => typeof id === 'string') && (
        <p className="ge-help">
          Готовое блюдо посчитано по обычному рецепту. Дома масла и мяса бывает больше.
        </p>
      )}
    </div>
  )
}
