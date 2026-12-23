import React, { useMemo, useState } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import { num } from './day'
import { mealNow } from './nutrition'
import { DayPlate } from './Plate'
import { called, rowOf } from './plateFoods'
import { suggest } from './nextMeal'
import './builder.css'

const whole = (n) => num(Math.round(n))
const kinds = { Завтрак: 'завтрак', Обед: 'обед', Ужин: 'ужин', Перекус: 'перекус' }

// "Витамин C" inside a sentence, never broken before the letter.
const small = (name) => name[0].toLowerCase() + name.slice(1).replace(' ', '\u00a0')

// What this plate does for the goal of the person, in one sentence.
function outcome({ left, idea, goals }) {
  const kcal = Math.round(left.kcal - idea.kcal)
  const fed = left.protein > 0 && Math.round(left.protein - idea.protein) <= 0
  const rest =
    kcal > 0
      ? goals.about?.aim === 'lose'
        ? `в запасе останется ${num(kcal)}\u00a0ккал`
        : `до нормы останется ${num(kcal)}\u00a0ккал`
      : 'дневная норма набрана'
  return fed ? `Белок на сегодня закрыт, ${rest}.` : rest[0].toUpperCase() + rest.slice(1) + '.'
}

// A ready plate for what is left of the day. One idea at a time, the next one is a tap away.
export default function Suggest({ meals, history, goals, put }) {
  const meal = mealNow()
  const [at, next] = useState(0)
  const found = useMemo(
    () => suggest({ meals, history, goals, meal, year: new Date().getFullYear() }),
    [meals, history, goals, meal],
  )
  if (!found?.ideas.length) return null
  const { kind, left, ideas } = found
  const { gives, ...idea } = ideas[at % ideas.length]
  return (
    <section className="card suggest">
      <div className="card-head">
        <h2>Что съесть на {kinds[kind]}</h2>
      </div>
      <div className="suggest-plate" key={idea.name} aria-live="polite">
        <DayPlate meals={idea.parts.map(rowOf)} goal={goals.kcal} bare />
        <div>
          <strong>
            {whole(idea.kcal)}
            <small> ккал</small>
          </strong>
          <ul>
            {idea.parts.map((item) => (
              <li key={item.id}>
                <em>{called(item).replace(' подсолнечное', '')}</em>{' '}
                <span>{whole(item.grams)}&nbsp;г</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p>
        <b>Белка {whole(idea.protein)}&nbsp;г.</b> {outcome({ left, idea, goals })}
        {gives.length > 0 && ` Ещё тут много: ${gives.map(small).join(', ')}.`}
      </p>
      <div className="suggest-keys">
        <button className="primary" onClick={() => put({ ...idea, meal: kind })}>
          <Plus />
          Беру
        </button>
        {ideas.length > 1 && (
          <button className="secondary" onClick={() => next(at + 1)}>
            <RefreshCw />
            Другое
          </button>
        )}
      </div>
    </section>
  )
}
