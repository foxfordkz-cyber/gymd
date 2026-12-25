import React, { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { ErrorMsg } from './Tools'
import { WeekChoice, firstChoice, weekOf } from './WeekPlan'
import { num, shift } from './day'
import { ageOf, daysAt, minimumWeight, norm, paces } from './norms'
import { HealthAsk } from './HealthSheet'
import { weightForDoctor } from './health'
import { firstWeight } from './newDiary'
import Forecast, { percent } from './Forecast'
import GoalDay, { WeightAim } from './GoalDay'
import { plan } from './deadline'
import { number } from './nutrition'
import { plannedDays, weekPatch } from './schedule'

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

// What the norm cannot be counted without. The weight and the height alone say nothing.
const NEEDED = { sex: 'Выбери пол', age: 'Впиши возраст', height: 'Впиши рост', kg: 'Впиши вес' }

function Result({ result, missing, ask }) {
  if (result.reason === 'empty')
    return (
      <div className="tip stack">
        <p>Чтобы посчитать норму калорий, нужны пол, возраст, рост и вес.</p>
        {missing.map((key) => (
          <p key={key}>
            <strong>{NEEDED[key]}</strong>
          </p>
        ))}
        <button type="button" className="secondary" onClick={ask}>
          Заполнить
        </button>
      </div>
    )
  if (result.reason === 'young')
    return (
      <p className="tip">
        Калории не считаю: формула сделана для взрослых. Пока растёшь, урезать еду самостоятельно не
        стоит, лучше спросить врача. План тренировок и дневник работают и без нормы.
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
        Это расчёт по формуле Миффлина и Сан-Жеора. Через две недели сверим с дневником.
      </p>
    </div>
  )
}

// The first minutes: who you are, which days you train, what you want. Every step can be skipped.
export default function Setup({ goals, kg, today, only, wish, save }) {
  const year = Number(today.slice(0, 4))
  const about = goals.about ?? {}
  const steps = only === 'norm' ? ['about', 'aim'] : ['about', 'week', 'aim']
  // Everything about the person is known: the goal is one screen, the first step waits behind the pencil.
  const known = only === 'norm' && about.sex && about.height && kg && ageOf(about, year) >= 18
  const [step, go] = useState(known ? 1 : 0),
    [values, set] = useState({
      sex: about.sex ?? null,
      age: about.born ? String(year - about.born) : '',
      height: comma(about.height),
      kg: comma(kg),
      wanted: comma(goals.weight),
      pace: goals.pace,
      until: goals.until > today ? goals.until : null,
    }),
    [choice, change] = useState(() => firstChoice(goals)),
    [sample, offer] = useState(null),
    [said, answer] = useState(null),
    [error, err] = useState(''),
    [asked, mark] = useState(false),
    [busy, lock] = useState(false)
  const missing = Object.keys(NEEDED).filter((key) => !values[key]?.trim())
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
  const body = name === 'aim' ? read() : {}
  const wanted = Number(values.wanted.replace(',', '.'))
  const aim = !wanted || wanted === body.kg ? 'keep' : wanted < body.kg ? 'lose' : 'gain'
  // What somebody has said about the health goes before the goal: then a doctor decides about losing weight.
  const health = said ?? goals.health
  const held = aim === 'lose' && weightForDoctor({ health })
  const way =
    !held && values.until && plan({ ...body, trainings }, wanted || body.kg, today, values.until)
  const usual = paces[aim].includes(values.pace) ? values.pace : (paces[aim][1] ?? 0)
  const pace = way ? way.pace : usual
  const result = norm({ ...body, ...(held ? { aim: 'keep' } : { aim, pace }), trainings })
  // The chosen pace can need less food than the minimum allows, then the real pace is shown.
  const days = result.limited ? daysAt(body.kg, wanted, result.rate) : null
  const review = result.limited && {
    limited: true,
    feasible: result.rate,
    eta: days && shift(today, days),
  }
  const lowest = Math.ceil(minimumWeight(body.height) * 10) / 10
  const tooLow = wanted > 0 && wanted < minimumWeight(body.height)

  async function submit(e) {
    e.preventDefault()
    err('')
    try {
      const { age, height, kg: weight } = read()
      // Someone who came for the norm needs all four. In the first minutes the second tap goes on without it.
      if (name === 'about' && missing.length && (only === 'norm' || (!untouched && !asked))) {
        mark(true)
        const form = e.currentTarget
        return form.elements[missing.find((key) => key !== 'sex')]?.focus()
      }
      if (step < steps.length - 1) {
        // The aim was chosen with one tap, so its number is already there to be changed.
        if (steps[step + 1] === 'aim' && !values.wanted && !sample) {
          const first = firstWeight(weight, wish, height ? minimumWeight(height) : 0)
          offer(first)
          if (first) put({ wanted: comma(first) })
        }
        return go(step + 1)
      }
      const typed =
        result.reason || held ? null : number(values.wanted, 'Желаемый вес', 25, 400, { optional: true })
      const until = result.reason || held ? null : values.until
      // A weight is kept until a day as well.
      const target = typed ?? (until ? weight : null)
      if (target && tooLow) throw Error('Цель ниже ИМТ 18,5.')
      if (until && !way.ok) throw Error('Выбери другую дату или вес.')
      lock(true)
      const { kcal, protein, fat, carbs } = result
      await save({
        goals: {
          about: { sex: values.sex, born: age && year - age, height, aim: result.aim ?? 'keep' },
          weight: target,
          pace: target ? pace : null,
          ...((until || goals.until) && { until }),
          ...(said && { health: { ...said, date: today } }),
          ...(result.reason
            ? { kcal: null, protein: null, fat: null, carbs: null }
            : { kcal, protein, fat, carbs }),
          ...(only === 'norm' || !choice.days.length ? {} : weekPatch(goals, weekOf(choice), today)),
        },
        kg: weight !== kg ? weight : null,
      })
    } catch (ex) {
      err(ex.message)
      lock(false)
    }
  }
  const lacks = (key) => asked && missing.includes(key)
  const input = (key, label, placeholder) => (
    <label>
      {label}
      <input
        name={key}
        aria-invalid={lacks(key) || undefined}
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
    <form className={'stack setup' + (name === 'aim' ? ' way-form' : '')} onSubmit={submit}>
      {!known && (
        <div className="setup-steps" role="img" aria-label={`Шаг ${step + 1} из ${steps.length}`}>
          {steps.map((s, i) => (
            <i key={s} className={i <= step ? 'on' : ''} />
          ))}
        </div>
      )}
      {name === 'about' && (
        <>
          <div>
            <h3>О тебе</h3>
            <p>Новый вес запишу за сегодня. Рост, возраст и пол видишь только ты.</p>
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
            {input('age', 'Возраст')}
            {input('height', 'Рост, см')}
            {input('kg', 'Вес, кг')}
          </div>
          {asked && missing.length > 0 && (
            <div role="alert" className="error">
              {missing.map((key) => (
                <div key={key}>{NEEDED[key]}</div>
              ))}
            </div>
          )}
        </>
      )}
      {name === 'week' && <WeekChoice choice={choice} change={change} />}
      {name === 'aim' && (
        <>
          {!result.reason && (
            <>
              <WeightAim
                kg={body.kg}
                wanted={wanted}
                least={minimumWeight(body.height)}
                set={(n) => put({ wanted: comma(n) })}
                number={input('wanted', 'Желаемый вес, кг', comma(body.kg))}
                edit={() => go(0)}
              />
              {sample != null && wanted === sample && <p>Число для примера, поставь своё.</p>}
              {tooLow ? (
                <div className="tip stack">
                  <p>Цель ниже ИМТ 18,5. Минимум {num(lowest)} кг.</p>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => put({ wanted: comma(lowest) })}
                  >
                    Поставить {num(lowest)} кг
                  </button>
                </div>
              ) : held ? (
                <p className="tip">
                  Снижение веса сейчас решает врач. Норма ниже такая, чтобы вес держался, цель пока не
                  ставлю.
                </p>
              ) : (
                <GoalDay
                  body={{ ...body, trainings }}
                  wanted={wanted}
                  until={values.until}
                  today={today}
                  least={result.least}
                  take={(patch) =>
                    put('wanted' in patch ? { ...patch, wanted: comma(patch.wanted) } : patch)
                  }
                >
                  {aim === 'keep' ? (
                    <p>Держать текущий вес</p>
                  ) : (
                    <>
                      <h3>{aim === 'lose' ? 'Снижение' : 'Набор'} за неделю</h3>
                      <Pills
                        label="Темп"
                        list={paces[aim].map((v) => [v, percent(v)])}
                        value={pace}
                        change={(pace) => put({ pace })}
                      />
                      <Forecast
                        kg={body.kg}
                        weight={wanted}
                        aim={aim}
                        pace={pace}
                        today={today}
                        review={review}
                      />
                    </>
                  )}
                </GoalDay>
              )}
            </>
          )}
          {/* Once, and only with a goal of the weight. */}
          {!result.reason && aim !== 'keep' && !health && (
            <HealthAsk about={{ sex: values.sex }} answer={answer} />
          )}
          {(result.reason || !(tooLow || way)) && (
            <Result
              result={result}
              missing={missing}
              ask={() => {
                mark(true)
                go(0)
              }}
            />
          )}
          {way?.ok && !tooLow && !result.reason && (
            <details className="fold way-norm">
              <summary>Норма {num(result.kcal)} ккал в день</summary>
              <Result result={result} />
            </details>
          )}
          {/* Never inside the fold: it matters before the goal is saved. */}
          {!result.reason && !tooLow && (!way || way.ok) && (
            <p className="tip">При болезни, беременности и приёме лекарств норму подбирает врач.</p>
          )}
        </>
      )}
      <ErrorMsg value={error} />
      <div className="session-keys">
        {step > 0 && !known && (
          <button type="button" className="secondary" onClick={() => go(step - 1)}>
            Назад
          </button>
        )}
        <button className="primary" disabled={busy}>
          {step < steps.length - 1 ? (
            <>
              {name !== 'about' || only === 'norm' || !missing.length
                ? 'Дальше'
                : untouched
                  ? 'Пропустить'
                  : asked
                    ? 'Дальше без нормы'
                    : 'Дальше'}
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
