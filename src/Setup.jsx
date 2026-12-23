import React, { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { ErrorMsg } from './Tools'
import { WeekChoice, firstChoice, weekOf } from './WeekPlan'
import { num } from './day'
import { norm } from './norms'
import { number } from './nutrition'
import { plannedDays, weekPatch } from './schedule'

const aims = [
  ['lose', 'Похудеть', 'Примерно на 15% меньше, чем тратишь'],
  ['keep', 'Держать вес', 'Столько же, сколько тратишь'],
  ['gain', 'Набрать', 'Примерно на 10% больше, чем тратишь'],
]
const comma = (v) => String(v ?? '').replace('.', ',')

function Pills({ list, value, change, label }) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {list.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => change(id)}>
          {name}
        </button>
      ))}
    </div>
  )
}

function Result({ result, ask }) {
  if (result.reason === 'empty')
    return (
      <div className="tip stack">
        <p>Чтобы посчитать норму калорий, нужны пол, возраст, рост и вес.</p>
        <button type="button" className="secondary" onClick={ask}>
          Заполнить
        </button>
      </div>
    )
  if (result.reason === 'young')
    return (
      <p className="tip">
        Калории не считаю: формула сделана для взрослых. Пока растёшь, урезать еду самому не стоит, лучше
        спросить врача. План тренировок и дневник работают и без нормы.
      </p>
    )
  return (
    <div className="norm" aria-live="polite">
      <strong>
        {num(result.kcal)} <small>ккал в день</small>
      </strong>
      <dl>
        {[
          ['Белки', result.protein],
          ['Жиры', result.fat],
          ['Углеводы', result.carbs],
        ].map(([name, grams]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{num(grams)} г</dd>
          </div>
        ))}
      </dl>
      <p>
        {result.thin && result.aim === 'keep'
          ? 'Вес ниже нормы для роста, поэтому дефицит не предлагаю. '
          : ''}
        Формула Миффлина и Сан-Жеора, ошибается в среднем на 10%. Через две недели сверь с весом и
        поправь в целях. При болезни, беременности и приёме лекарств норму подбирает врач.
      </p>
    </div>
  )
}

// The first minutes: who you are, which days you train, what you want. Every step can be skipped.
export default function Setup({ goals, kg, today, only, save }) {
  const year = Number(today.slice(0, 4))
  const about = goals.about ?? {}
  const steps = only === 'norm' ? ['about', 'aim'] : ['about', 'week', 'aim']
  const [step, go] = useState(0),
    [values, set] = useState({
      sex: about.sex ?? null,
      age: about.born ? String(year - about.born) : '',
      height: comma(about.height),
      kg: comma(kg),
      aim: about.aim ?? 'keep',
    }),
    [choice, change] = useState(() => firstChoice(goals)),
    [error, err] = useState(''),
    [busy, lock] = useState(false)
  const put = (patch) => {
    set({ ...values, ...patch })
    err('')
  }
  const read = () => ({
    sex: values.sex,
    age: number(values.age, 'Возраст', 10, 100, { optional: true, integer: true }),
    height: number(values.height, 'Рост', 100, 250, { optional: true }),
    kg: number(values.kg, 'Вес', 25, 400, { optional: true }),
  })
  const name = steps[step]
  const untouched = !values.sex && !values.age && !values.height && !values.kg
  const trainings =
    only === 'norm' ? plannedDays(goals).length || goals.perWeek || 0 : choice.days.length
  // The numbers were checked when the first step was left.
  const result = name === 'aim' ? norm({ ...read(), aim: values.aim, trainings }) : null

  async function submit(e) {
    e.preventDefault()
    err('')
    try {
      const { age, height, kg: weight } = read()
      if (step < steps.length - 1) return go(step + 1)
      lock(true)
      const { kcal, protein, fat, carbs } = result
      await save({
        goals: {
          about: { sex: values.sex, born: age && year - age, height, aim: values.aim },
          ...(result.reason ? {} : { kcal, protein, fat, carbs }),
          ...(only === 'norm' || !choice.days.length ? {} : weekPatch(goals, weekOf(choice), today)),
        },
        kg: weight !== kg ? weight : null,
      })
    } catch (ex) {
      err(ex.message)
      lock(false)
    }
  }
  const input = (key, label, placeholder) => (
    <label>
      {label}
      <input
        inputMode="decimal"
        maxLength={6}
        autoComplete="off"
        placeholder={placeholder}
        value={values[key]}
        onChange={(e) => put({ [key]: e.target.value })}
      />
    </label>
  )
  return (
    <form className="stack setup" onSubmit={submit}>
      <div className="setup-steps" role="img" aria-label={`Шаг ${step + 1} из ${steps.length}`}>
        {steps.map((s, i) => (
          <i key={s} className={i <= step ? 'on' : ''} />
        ))}
      </div>
      {name === 'about' && (
        <>
          <div>
            <h3>О тебе</h3>
            <p>По этим числам посчитаю норму калорий. Их видишь только ты.</p>
          </div>
          <Pills
            label="Пол"
            list={[
              ['m', 'Мужской'],
              ['f', 'Женский'],
            ]}
            value={values.sex}
            change={(sex) => put({ sex })}
          />
          <div className="three">
            {input('age', 'Возраст', '20')}
            {input('height', 'Рост, см', '175')}
            {input('kg', 'Вес, кг', '70')}
          </div>
        </>
      )}
      {name === 'week' && <WeekChoice choice={choice} change={change} />}
      {name === 'aim' && (
        <>
          <div>
            <h3>Чего хочешь</h3>
          </div>
          <div className="routines" role="group" aria-label="Цель">
            {aims.map(([id, title, note]) => (
              <button
                key={id}
                type="button"
                className="routine"
                aria-pressed={values.aim === id}
                onClick={() => put({ aim: id })}
              >
                <b>{title}</b>
                {!result.reason && <small>{note}</small>}
              </button>
            ))}
          </div>
          <Result result={result} ask={() => go(0)} />
        </>
      )}
      <ErrorMsg value={error} />
      <div className="session-keys">
        {step > 0 && (
          <button type="button" className="secondary" onClick={() => go(step - 1)}>
            Назад
          </button>
        )}
        <button className="primary" disabled={busy}>
          {step < steps.length - 1 ? (
            <>
              {name === 'about' && untouched ? 'Пропустить' : 'Дальше'}
              <ArrowRight />
            </>
          ) : (
            <>
              <Check />
              Готово
            </>
          )}
        </button>
      </div>
    </form>
  )
}
