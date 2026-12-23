import React, { useMemo, useState } from 'react'
import { Check, Plus, RefreshCw } from 'lucide-react'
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

// A ready plate for what is left of the day. One idea at a time, the next one is a tap away. `taken` says
// that it is written down, `otherwise` stands here when no plate fits.
export default function Suggest({ meals, history, goals, put, busy, taken, otherwise = null }) {
  const meal = mealNow()
  const [at, next] = useState(0)
  const found = useMemo(
    () => suggest({ meals, history, goals, meal, year: new Date().getFullYear() }),
    [meals, history, goals, meal],
  )
  if (!found?.ideas.length) return otherwise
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
      {taken ? (
        <p className="coach-done" role="status">
          <Check />
          Записано в дневник
        </p>
      ) : (
        <div className="suggest-keys">
          <button className="primary" disabled={busy} onClick={() => put({ ...idea, meal: kind })}>
            <Plus />
            Беру
          </button>
          {ideas.length > 1 && (
            <button className="secondary" disabled={busy} onClick={() => next(at + 1)}>
              <RefreshCw />
              Другое
            </button>
          )}
        </div>
      )}
    </section>
  )
}
