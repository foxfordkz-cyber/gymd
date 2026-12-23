import React from 'react'
import { Check, ChevronRight, X } from 'lucide-react'
import { DayPlate } from './Plate'
import { Dial, NormPlate, Road } from './Scenes'
import Thumb from './Thumb'
import { findExercise } from './catalog'
import { Food } from './foodArt'
import './first.css'

const Week = () => (
  <svg viewBox="0 0 56 56" aria-hidden="true">
    {Array.from({ length: 7 }, (_, i) => (
      <rect
        key={i}
        x={3 + i * 7.3}
        y={i % 2 && i < 6 ? 12 : 26}
        width="5.6"
        height={i % 2 && i < 6 ? 32 : 18}
        rx="2"
        fill={i % 2 && i < 6 ? '#f5bd48' : '#d5dae1'}
      />
    ))}
  </svg>
)
// The first records of a diary, also for an answer that waits for one of them.
export const STEPS = {
  aim: [
    'Цель и норма',
    'Калории под рост, вес и цель',
    <NormPlate goals={{ protein: 30, fat: 15, carbs: 40 }} />,
  ],
  plan: ['План недели', 'Готовый, свой или от\u00a0ИИ', <Week />],
  weight: ['Первый вес', 'От него пойдёт график', <Dial kg={1} />],
  training: [
    'Первая тренировка',
    'Хватит одного подхода',
    <Thumb item={findExercise('Отжимания')} name="Отжимания" />,
  ],
  meal: ['Первая еда', 'Фото, штрихкод или пара нажатий', <Food of="rice" />],
}

// The way to a working diary. `open` holds an action for every step.
export default function FirstSteps({ steps, open, hide, first }) {
  const done = steps.filter((step) => step.done).length
  const next = steps.find((step) => !step.done)
  const Title = first ? 'h1' : 'h2'
  return (
    <section className="card first-steps">
      <div className="first-road">
        <Road part={Math.max(done / steps.length, 0.1)} />
        <Title>С чего начать</Title>
        <p>
          {done} из {steps.length}
        </p>
        <button className="icon" aria-label="Скрыть первые шаги" onClick={hide}>
          <X />
        </button>
      </div>
      <ol>
        {steps.map((step) => {
          const [title, hint, picture] = STEPS[step.id]
          return (
            <li key={step.id} className={step.done ? 'got' : step === next ? 'first-next' : undefined}>
              <button disabled={step.done} onClick={open[step.id]}>
                <span className="first-pic" aria-hidden="true">
                  {picture}
                </span>
                <span>
                  <b>{title}</b>
                  {step.done ? <span className="sr">есть</span> : <small>{hint}</small>}
                </span>
                {step.done ? <Check /> : <ChevronRight />}
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

const meals = (part, ...names) =>
  names.map((name) => ({ name, kcal: (100 * part) / names.length, protein: 3, fat: 1, carbs: 4 }))
const AIMS = [
  [
    'gain',
    'Набрать мышцы',
    'Еды чуть больше, сила растёт',
    meals(1, 'Плов', 'Куриное филе', 'Банан', 'Творог'),
  ],
  ['lose', 'Похудеть', 'Мягкий дефицит, белок бережёт мышцы', meals(0.75, 'Салат', 'Рыба', 'Гречка')],
  ['keep', 'Держать вес', 'Норма под твой день', meals(0.9, 'Суп', 'Хлеб', 'Яблоко')],
]

// An empty page of the goal asks one question.
export const AimChoice = ({ choose }) => (
  <section className="aim-choice">
    <h2>Чего хочется?</h2>
    {AIMS.map(([aim, title, hint, plate]) => (
      <button key={aim} className={'aim-' + aim} onClick={() => choose(aim)}>
        <span>
          <b>{title}</b>
          <small>{hint}</small>
        </span>
        <DayPlate meals={plate} goal={100} bare />
      </button>
    ))}
  </section>
)
