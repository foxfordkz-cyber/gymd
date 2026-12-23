import React, { useState } from 'react'
import { ArrowRight, Plus, Target, Trash2 } from 'lucide-react'
import { days, monday, money, num, total } from './day'
import { number } from './nutrition'
import { AT_ONCE, basics, packProtein, portion, proteinPrice, shelf, spent } from './products.js'
import { ErrorMsg } from './Tools'

// What is left to the daily protein and which of the usual products closes it for less money.
export function Protein({ meals, goals, eat, edit, aim }) {
  const left = goals.protein ? Math.ceil(goals.protein - total(meals, 'protein')) : null
  const need = left > 0 ? Math.min(left, AT_ONCE) : AT_ONCE
  const rows = shelf(goals.foods)
  const priced = rows.filter((food) => proteinPrice(food) != null).length
  return (
    <section className="card protein">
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
      {rows.map((food) => {
        const one = portion(food, need)
        const cost = proteinPrice(food)
        return (
          <div className="record" key={food.index ?? food.name}>
            <button className="food-open" onClick={() => edit(food)}>
              <b>{food.name}</b>
              <small>
                {one.pieces ? one.pieces + ' шт' : num(one.grams) + ' г'} · {num(one.protein)} г белка
              </small>
              <small>{cost == null ? 'Впиши цену' : '100 г белка за ' + money(cost)}</small>
            </button>
            {one.price != null && <span>{money(one.price)}</span>}
            <button
              className="icon"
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
        {priced > 1
          ? 'Сверху самый дешёвый белок. '
          : priced
            ? ''
            : 'Впиши цену из магазина, и станет видно, какой белок дешевле. '}
        Плюс записывает порцию в дневник.
      </p>
    </section>
  )
}

// Appears only after the first price or a budget. Without them nobody is asked about money.
export function Money({ items, date, budget }) {
  const week = days(monday(date), 7)
  const sum = spent(items.filter((e) => week.includes(e.date)))
  if (!budget && !sum) return null
  const today = spent(items.filter((e) => e.date === date))
  const left = budget - sum
  return (
    <section className="card money">
      <div className="card-head">
        <h2>Деньги на еду за неделю</h2>
      </div>
      <div className="energy">
        <b>{num(Math.round(sum))}</b>
        <span>
          {budget > 0 ? 'из ' + money(budget) : '₸'}
          {budget > 0 && (
            <small>{left < 0 ? 'Сверх бюджета ' + money(-left) : 'Осталось ' + money(left)}</small>
          )}
        </span>
      </div>
      {budget > 0 && (
        <div className="meter wide">
          <i style={{ transform: `scaleX(${Math.min(1, sum / budget)})` }} />
        </div>
      )}
      <p className="hint">
        {today ? 'За этот день ' + money(today) + '. ' : ''}Считается только еда, у которой указана цена.
      </p>
    </section>
  )
}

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
