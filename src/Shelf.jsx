import React, { useState } from 'react'
import { ArrowRight, Plus, Target, Trash2 } from 'lucide-react'
import { days, fmt, monday, money, num, total } from './day'
import { Food } from './foodArt'
import { picturesOf } from './foodPictures'
import { number } from './nutrition'
import {
  AT_ONCE,
  COINS,
  basics,
  packProtein,
  portion,
  proteinPrice,
  receipt,
  shelf,
} from './products.js'
import { ErrorMsg } from './Tools'
import './shelf.css'

// Five eggs are drawn as five eggs, a weight as one picture.
function Portion({ name, pieces }) {
  const count = pieces || 1
  return (
    <span className="food-pic pieces" style={{ '--side': Math.ceil(Math.sqrt(count)) }}>
      {Array.from({ length: count }, (_, i) => (
        <Food key={i} of={picturesOf(name)[0]} />
      ))}
    </span>
  )
}

// What is left to the daily protein and which of the usual products closes it for less money.
export function Protein({ meals, goals, eat, edit, aim }) {
  const left = goals.protein ? Math.ceil(goals.protein - total(meals, 'protein')) : null
  const need = left > 0 ? Math.min(left, AT_ONCE) : AT_ONCE
  const rows = shelf(goals.foods)
  const priced = rows.filter((food) => proteinPrice(food) != null).length
  return (
    <section className="card protein usual">
      <div className="card-head">
        <h2>Чем добрать белок</h2>
        <button className="text-btn" onClick={() => edit()}>
          <Plus />
          Продукт
        </button>
      </div>
      {left == null ? (
        <button className="text-btn" onClick={aim}>
          <Target />
          Задать норму белка <ArrowRight />
        </button>
      ) : left > 0 ? (
        <p className="gap">
          <b>{num(left)} г</b> до нормы{left > AT_ONCE ? `, порции ниже по ${AT_ONCE} г белка` : ''}
        </p>
      ) : (
        <p className="gap">
          <b>Норма набрана</b>
        </p>
      )}
      {rows.map((food, i) => {
        const one = portion(food, need)
        const cost = proteinPrice(food)
        return (
          <div className="record" key={food.index ?? food.name}>
            <Portion name={food.name} pieces={one.pieces} />
            <button className="food-open" onClick={() => edit(food)}>
              <b>{food.name}</b>
              <small>
                {one.pieces ? one.pieces + '\u00a0шт' : num(one.grams) + '\u00a0г'} · {num(one.protein)}
                {'\u00a0'}г белка
              </small>
              {cost == null ? (
                <small>Впиши цену</small>
              ) : (
                <small className="worth-line">
                  <i className={'price-tag' + (priced > 1 && i === 0 ? ' best' : '')}>
                    {money(one.price)}
                  </i>
                  100&nbsp;г белка за&nbsp;{money(Math.round(cost))}
                </small>
              )}
            </button>
            <button
              className="icon usual-add"
              aria-label={`Записать ${food.name}, ${num(one.grams)} г`}
              onClick={() => {
                const { pieces, price, ...meal } = one
                eat({ name: food.name, ...meal, ...(price == null ? {} : { price }) })
              }}
            >
              <Plus />
            </button>
          </div>
        )
      })}
      <p className="hint">
        {priced > 1 ? 'Сверху самый дешёвый белок. ' : priced ? '' : 'Впиши цену для сравнения. '}
        Плюс записывает порцию в дневник.
      </p>
    </section>
  )
}

export const Coins = ({ gone }) => (
  <div className="coins" aria-hidden="true">
    {Array.from({ length: COINS }, (_, i) => (
      <Coin key={i} gone={i >= COINS - gone} />
    ))}
  </div>
)

export const Receipt = ({ lines, more, sum, budget, proteinPrice }) => (
  <div className="receipt">
    {lines.length ? (
      <ul>
        {lines.map(({ name, count, price }) => (
          <li key={name}>
            <Food of={picturesOf(name)[0]} />
            <span>
              {name}
              {count > 1 && <small> ×&nbsp;{count}</small>}
            </span>
            <b>{money(price)}</b>
          </li>
        ))}
        {more && (
          <li>
            <span>Ещё {more.count}</span>
            <b>{money(more.price)}</b>
          </li>
        )}
      </ul>
    ) : (
      <p>На этой неделе еды с ценой нет.</p>
    )}
    <p className="receipt-sum">
      <span>Итого</span>
      <b>
        {num(sum)}&nbsp;<small>₸</small>
      </b>
    </p>
    <small>
      {budget > 0 && `Из ${money(budget)}. `}
      {proteinPrice != null && `100\u00a0г белка вышли в ${money(Math.round(proteinPrice))}. `}
      Учтена еда с ценой.
    </small>
    <svg className="receipt-edge" viewBox="0 0 240 6" preserveAspectRatio="none" aria-hidden="true">
      <path d={'M0 0h240' + 'l-5 6l-5-6'.repeat(24) + 'z'} fill="#fff" />
    </svg>
  </div>
)

// Appears only after the first price or a budget. Without them nobody is asked about money.
export function Money({ items, date, today, budget, aim }) {
  const dates = days(monday(date), 7)
  const { lines, more, sum, left, ahead, perDay, coins, proteinPrice } = receipt(items, {
    dates,
    today,
    budget,
  })
  if (!budget && !sum) return null
  return (
    <section className="card money">
      <div className="card-head">
        <h2>Деньги на еду</h2>
        <small>{span(dates)}</small>
      </div>
      {budget > 0 && (
        <>
          <Coins gone={coins} />
          <p className="money-left">
            {left < 0 ? (
              <>
                Сверх бюджета <b>{money(-left)}</b>
              </>
            ) : (
              <>
                Осталось <b>{money(left)}</b>
                {perDay > 0 &&
                  `, это по ${money(perDay)} ${ahead > 1 ? 'в день, начиная с завтра' : 'на воскресенье'}`}
              </>
            )}
          </p>
        </>
      )}
      <Receipt {...{ lines, more, sum, budget, proteinPrice }} />
      {!budget && (
        <button className="text-btn" onClick={aim}>
          <Target />
          Задать бюджет недели <ArrowRight />
        </button>
      )}
    </section>
  )
}

const span = (dates) => {
  const [first, last] = [dates[0], dates[6]]
  const month = first.slice(0, 7) === last.slice(0, 7) ? undefined : 'short'
  return `${fmt(first, { day: 'numeric', month })} – ${fmt(last, { day: 'numeric', month: month ?? 'long' })}`
}

const Coin = ({ gone }) => (
  <svg viewBox="0 0 24 24" className={gone ? 'gone' : undefined}>
    <circle cx="12" cy="12" r="11" />
    <circle cx="12" cy="12" r="8" />
    <path d="M8 7.5h8M8 10.5h8M12 10.5V17" />
  </svg>
)

const text = (n) => (n == null ? '' : String(n).replace('.', ','))
const parts = [
  ['protein', 'Белки'],
  ['fat', 'Жиры'],
  ['carbs', 'Углеводы'],
]

function read(v) {
  const name = v.name.trim()
  if (!name) throw new Error('Введи название продукта.')
  const price = number(v.price, 'Цена', 0, 10_000_000, { optional: true })
  const food = {
    name,
    price,
    grams: number(v.grams, 'Вес упаковки', 1, 100000, { optional: price == null }),
    piece: v.piece ?? null,
    protein: number(v.protein, 'Белки', 0.1, 100),
    fat: number(v.fat, 'Жиры', 0, 100),
    carbs: number(v.carbs, 'Углеводы', 0, 100),
  }
  if (food.protein + food.fat + food.carbs > 100.5)
    throw new Error('На 100 г продукта БЖУ не может быть больше 100 г. Проверь этикетку.')
  return food
}

export function Product({ food, goal, save, remove }) {
  const fill = (f) => ({
    name: f?.name ?? '',
    piece: f?.piece,
    price: text(f?.price),
    grams: text(f?.grams),
    ...Object.fromEntries(parts.map(([k]) => [k, text(f?.[k])])),
  })
  const [v, set] = useState(() => fill(food))
  const [error, err] = useState(''),
    [busy, lock] = useState(false)
  let ready
  try {
    ready = read(v)
  } catch {
    /* The message appears after the button is pressed. */
  }
  const cost = ready && proteinPrice(ready)
  const change = (key) => (e) => {
    set({ ...v, [key]: e.target.value })
    err('')
  }
  async function run(work) {
    err('')
    lock(true)
    try {
      await work()
    } catch (e) {
      err(e.message)
      lock(false)
    }
  }
  const field = (key, label, more) => (
    <label key={key}>
      {label}
      <input
        value={v[key]}
        onChange={change(key)}
        inputMode="decimal"
        maxLength={12}
        autoComplete="off"
        {...more}
      />
    </label>
  )
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        run(() => save(read(v)))
      }}
    >
      {!food && (
        <label>
          Взять из списка
          <select
            defaultValue=""
            onChange={(e) => {
              set({ ...fill(basics[e.target.value]), price: v.price })
              err('')
            }}
          >
            <option value="">Свой продукт</option>
            {basics.map((f, i) => (
              <option key={f.name} value={i}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {field('name', 'Название', { inputMode: 'text', maxLength: 60, placeholder: 'Творог 5%' })}
      <div className="two">
        {field('price', 'Цена, ₸', { placeholder: '1000' })}
        {field('grams', 'Вес упаковки, г', { placeholder: '400' })}
      </div>
      {v.piece > 0 && <p>10 яиц без скорлупы весят около 500 г.</p>}
      <div className="three">{parts.map(([key, label]) => field(key, label))}</div>
      <p>БЖУ на 100 г. Сверь с этикеткой, у марок они отличаются.</p>
      {cost != null && (
        <div className="worth" aria-live="polite">
          <strong>
            {num(Math.round(cost))} <small>₸ за 100 г белка</small>
          </strong>
          <p>
            В упаковке {num(packProtein(ready))} г белка
            {goal > 0 && `, это ${num(packProtein(ready) / goal)} дневной нормы`}.
          </p>
        </div>
      )}
      <ErrorMsg value={error} />
      <button className="primary" disabled={busy}>
        Сохранить продукт
      </button>
      {remove && (
        <button type="button" className="danger" disabled={busy} onClick={() => run(remove)}>
          <Trash2 />
          Убрать из списка
        </button>
      )}
    </form>
  )
}
