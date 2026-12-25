import React, { useMemo, useState } from 'react'
import { ChevronRight, CircleHelp, Pencil } from 'lucide-react'
import { Dial, NormPlate } from './Scenes'
import KiloDial from './KiloDial'
import { DayPlate } from './Plate'
import { ErrorMsg } from './Tools'
import { AimChoice } from './FirstSteps'
import { knowsAim } from './newDiary'
import { fmt, num, shift } from './day'
import { assessment, canUndo, foodDay, onPlan } from './weight'
import { doctor, lossNote, normFacts, readyAnswer, strengthNote } from './normFacts'
import Forecast, { grams } from './Forecast'
import OnTheWay from './OnTheWay'
import { goalName } from './GoalDay'
import WeightCharts from './WeightCharts'
import './weight.css'

export function FoodMark({ date, goals, meals, save, rest }) {
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  const mark = goals.foodDays?.[date] ?? null
  if (!meals.length && mark == null) return null
  const counted = foodDay(meals, mark, rest ?? Infinity) != null
  const status = counted ? 'День войдёт в расчёт.' : 'День не войдёт в расчёт.'
  async function markDay(complete) {
    lock(true)
    err('')
    try {
      await save({ foodDay: { date, complete } })
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  return (
    <section className="card food-mark">
      <div className="food-mark-head">
        <DayPlate meals={meals} goal={goals.kcal} bare />
        <div>
          <b>Еда за {fmt(date)}</b>
          <p>{mark == null ? 'Если вся еда в дневнике, выбери «Всё».' : status}</p>
        </div>
      </div>
      <div className="tabs" role="group" aria-label="Полнота дневника">
        {[
          [null, 'Авто'],
          [true, 'Всё'],
          [false, 'Часть'],
        ].map(([value, title]) => (
          <button
            key={title}
            disabled={busy || (value === true && !meals.length)}
            aria-pressed={mark === value}
            onClick={() => markDay(value)}
          >
            {title}
          </button>
        ))}
      </div>
      {mark == null && <small>{status}</small>}
      <ErrorMsg value={error} />
    </section>
  )
}

function Explain({ goals, a, api, today, claude }) {
  const [answer, set] = useState('')
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  async function ask() {
    lock(true)
    err('')
    try {
      set((await api('ai', { mode: 'norm', date: today })).answer)
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  return (
    <details className="fold explain">
      <summary>
        <CircleHelp />
        Откуда норма и БЖУ
      </summary>
      <div className="explain-plate">
        <NormPlate goals={goals} />
        <dl>
          {[
            ['Белки', goals.protein],
            ['Жиры', goals.fat],
            ['Углеводы', goals.carbs],
          ].map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{num(value || 0)} г</dd>
            </div>
          ))}
        </dl>
      </div>
      {goals.until > today && goals.weight && (
        <p>Норма под цель: {goalName(goals.about.aim, goals.weight, goals.until, today)}.</p>
      )}
      {(answer || readyAnswer(normFacts(goals, a))).split('\n').map((line) => (
        <p key={line}>{line}</p>
      ))}
      {claude && (
        <button className="secondary full" disabled={busy} onClick={ask}>
          {busy ? 'Жду ответ…' : 'Объяснить с Claude'}
        </button>
      )}
      {claude && <p>В Claude отправятся числа нормы, средние калории и названия твоих продуктов.</p>}
      <ErrorMsg value={error} />
    </details>
  )
}

function Cycle({ about, save }) {
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  async function toggle(cycle) {
    lock(true)
    err('')
    try {
      await save({ about: { ...about, cycle } })
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  return (
    <div>
      <label className="check">
        <input
          type="checkbox"
          checked={about.cycle === true}
          disabled={busy}
          onChange={(e) => toggle(e.target.checked)}
        />
        Учитывать цикл
      </label>
      {about.cycle && (
        <small>Сравниваем одинаковые дни с разницей в 28 дней. Настройку видишь только ты.</small>
      )}
      <ErrorMsg value={error} />
    </div>
  )
}

function Review({ goals, a, save, today }) {
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  const { end, proposal, spend, confidence, rate, needFood, needWeight } = a
  const review = goals.review?.date === end ? goals.review : null
  async function choose(accept) {
    lock(true)
    err('')
    try {
      await save({ decision: accept === null ? { undo: true } : { accept, end, kcal: proposal.kcal } })
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const first = goals.weightSince && shift(goals.weightSince, a.required * 7)
  const waiting = first && today < first
  const note = a.unstable
    ? 'Вес заметно колеблется. До следующей сверки оставь норму без изменений.'
    : strengthNote(a) || lossNote(a)
  return (
    <>
      <div className="weekly-spend">
        {rate != null && !a.unstable && !a.limited && <b>По дневнику {grams(rate)}</b>}
        <small>Расход ≈ {num(spend)} ккал/день</small>
        {a.trust > 0 && !a.unstable && <small>Уверенность {confidence}</small>}
      </div>
      {rate == null && (
        <div className="tip">
          <b>Пока мало данных</b>
          <p>Каждую неделю отмечай питание хотя бы за 5 дней и вес хотя бы за 3 дня.</p>
          <small>За {a.required > 2 ? '6 недель' : '2 недели'} не хватает записей</small>
          {needFood > 0 && <p>Дней питания · {needFood}</p>}
          {needWeight > 0 && <p>Взвешиваний · {needWeight}</p>}
        </div>
      )}
      {note && <p className="tip">{note}</p>}
      {proposal ? (
        <div className="proposal">
          <p>{proposal.reason}</p>
          <button className="primary full" disabled={busy} onClick={() => choose(true)}>
            Поменять на {num(proposal.kcal)} ккал
          </button>
          <button className="secondary full" disabled={busy} onClick={() => choose(false)}>
            Оставить норму
          </button>
          <ErrorMsg value={error} />
        </div>
      ) : review ? (
        <>
          <small role="status">
            {review.accepted && goals.kcal
              ? 'Новая норма · ' + num(goals.kcal) + ' ккал'
              : 'Норма без изменений'}
          </small>
          {canUndo(goals, today) && (
            <button className="text-btn" disabled={busy} onClick={() => choose(null)}>
              Вернуть {num(review.before.kcal)} ккал
            </button>
          )}
          <ErrorMsg value={error} />
        </>
      ) : (
        goals.pace > 0 &&
        (waiting || rate != null) && (
          <small>
            {waiting ? 'Сверим новую цель' : 'Следующая сверка'} · {fmt(waiting ? first : shift(end, 7))}
          </small>
        )
      )}
    </>
  )
}

function Journey({ items, goals, kg, today, steady }) {
  const { weight, weightSince } = goals
  if (!kg || !weight)
    return (
      <div className="blank">
        <Dial kg={kg} goal={weight} />
        <p>{kg ? `Сейчас ${num(kg)} кг. Выбери цель по весу.` : 'Укажи вес, чтобы начать.'}</p>
      </div>
    )
  const start = items.reduce(
    (first, row) =>
      row.type === 'weight' &&
      row.kg &&
      row.date >= weightSince &&
      row.date <= today &&
      (!first || row.date < first.date)
        ? row
        : first,
    null,
  )
  const plan = steady ? onPlan(start, goals, today) : null
  return (
    <>
      <KiloDial from={start?.kg ?? kg} kg={kg} goal={weight} plan={plan} />
      {plan != null && <small className="kilo-key">По плану на сегодня {num(plan)} кг</small>}
      <div className="two">
        {[
          ['Сейчас', kg],
          ['Цель', weight],
        ].map(([label, value]) => (
          <div className="measure" key={label}>
            <span>{label}</span>
            <strong>{num(value)} кг</strong>
          </div>
        ))}
      </div>
    </>
  )
}

// The page of the day says when the goal waits for an answer.
export function GoalNote({ items, goals, today, open }) {
  const { proposal, last, n } = useMemo(() => assessment(items, goals, today), [items, goals, today])
  if (n.reason === 'young' || (goals.weight && !proposal)) return null
  return (
    <button className="card goal-note" onClick={open}>
      <span aria-hidden="true">
        <Dial kg={last?.kg} goal={goals.weight} />
      </span>
      <span>
        <b>{proposal ? `Новая норма ${num(proposal.kcal)} ккал?` : 'Задай цель по весу'}</b>
        <small>{proposal ? proposal.reason : 'Калории и БЖУ посчитаются под неё.'}</small>
      </span>
      <ChevronRight />
    </button>
  )
}

export default function WeightGoal({ items, goals, today, save, edit, api, claude }) {
  const a = useMemo(() => assessment(items, goals, today), [items, goals, today])
  const { last, n } = a
  if (n.reason === 'young')
    return (
      <p className="card">
        {a.rapid
          ? doctor
          : 'До 18 лет Gymd не считает калории и цель по весу. Об этом лучше спросить врача.'}
      </p>
    )
  const kg = last?.kg
  if (!knowsAim(goals)) return <AimChoice choose={edit} />
  const dated = goals.until && goals.weight && !n.reason
  return (
    <>
      <section className="card eaten weight-goal">
        <div className="card-head">
          <h2>Цель по весу</h2>
          <button className="text-btn" onClick={() => edit()}>
            <Pencil />
            {goals.weight ? 'Изменить цель' : 'Задать цель'}
          </button>
        </div>
        {dated ? (
          <OnTheWay {...{ items, goals, today, a, save, edit }} />
        ) : (
          <Journey {...{ items, goals, kg, today }} steady={!a.limited && !a.checkFood && !n.thin} />
        )}
        {last && last.date !== today && <small>Последний вес · {fmt(last.date)}</small>}
        {a.rapid ? (
          <p className="tip">{doctor}</p>
        ) : n.reason ? (
          kg && <small>Заполни данные для расчёта нормы.</small>
        ) : (
          <>
            {n.thin && <p>При таком весе дефицит не предлагаю.</p>}
            {!dated && (
              <Forecast
                kg={kg}
                weight={goals.weight}
                pace={goals.pace}
                aim={n.aim}
                today={today}
                review={a}
              />
            )}
            <Review a={a} goals={goals} save={save} today={today} />
          </>
        )}
        {!n.reason && (goals.about.sex !== 'm' || goals.about.cycle) && (
          <Cycle about={goals.about} save={save} />
        )}
      </section>
      {!n.reason && !a.rapid && goals.kcal > 0 && (
        <Explain key={JSON.stringify(normFacts(goals, a))} {...{ goals, a, api, today, claude }} />
      )}
      {last && <WeightCharts weeks={a.weeks} goal={goals.weight} />}
    </>
  )
}
