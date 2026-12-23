import React from 'react'
import { ArrowRight, Pencil, Target } from 'lucide-react'
import { macros, money, num, total } from './day'
import { young } from './norms'
import { Pending } from './OutboxView'
import { DayPlate, FoodPic, MacroRings } from './Plate'

const share = (n, target) => (target ? Math.min(1, n / target) : 0)

// Protein, fat and carbohydrates of a day against the goal. `sum` tells the grams of each.
export const Macros = ({ sum, goals }) => (
  <div className="macro-line">
    {Object.entries(macros).map(([k, name]) => (
      <div key={k}>
        <small>{name}</small>
        <strong>
          {num(sum(k))}
          <small>{goals[k] ? ' из ' + num(goals[k]) : ''} г</small>
        </strong>
        {goals[k] > 0 && (
          <div className="meter">
            <i style={{ transform: `scaleX(${share(sum(k), goals[k])})` }} />
          </div>
        )}
      </div>
    ))}
  </div>
)

export function Summary({ meals, goals, edit, children }) {
  const kcal = total(meals, 'kcal')
  const left = Math.round(goals.kcal - kcal)
  return (
    <section className="card summary">
      <div className="card-head">
        <h2>Питание за день</h2>
        {edit && (
          <button className="text-btn" onClick={edit}>
            <Target />
            Цели
          </button>
        )}
      </div>
      <div className="energy">
        <b>{num(Math.round(kcal))}</b>
        <span>
          {goals.kcal ? 'из ' + num(goals.kcal) + ' ' : ''}ккал
          {goals.kcal > 0 && (
            <small>{left < 0 ? 'Сверх цели ' + num(-left) : 'Осталось ' + num(left)}</small>
          )}
        </span>
      </div>
      <div className="table-top">
        <DayPlate meals={meals} goal={goals.kcal} />
        {!meals.length && <p>Пока пусто</p>}
      </div>
      <MacroRings sum={(k) => total(meals, k)} goals={goals} />
      {edit && !goals.kcal && !young(goals.about) && (
        <button onClick={edit} className="text-btn">
          Задать дневную цель <ArrowRight />
        </button>
      )}
      {children}
    </section>
  )
}

export function Meals({ entries, own, edit }) {
  return (
    <section className="card meals">
      <div className="card-head">
        <h2>Приёмы пищи</h2>
      </div>
      {!entries.length && (
        <p className="empty">
          {own ? 'Добавь блюдо и укажи размер порции.' : 'Нет записей за этот день.'}
        </p>
      )}
      {entries.map((e) => (
        <div key={e.id} className="record">
          <FoodPic name={e.name} />
          <div>
            <b>{e.name}</b>
            <Pending entry={e} />
            <small>
              {[
                e.meal,
                e.grams && num(e.grams) + ' г',
                // No line break between a letter and its number.
                `Б\u00a0${num(e.protein)} · Ж\u00a0${num(e.fat)} · У\u00a0${num(e.carbs)}`,
                e.price > 0 && money(e.price),
              ]
                .filter(Boolean)
                .join(' · ')}
            </small>
          </div>
          <span>{num(Math.round(e.kcal))} ккал</span>
          {own && (
            <button className="icon" aria-label={'Изменить ' + e.name} onClick={() => edit('meals', e)}>
              <Pencil />
            </button>
          )}
        </div>
      ))}
    </section>
  )
}
