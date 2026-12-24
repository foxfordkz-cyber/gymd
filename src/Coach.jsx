import React, { useMemo, useState } from 'react'
import { Check, Target } from 'lucide-react'
import Body from './Body'
import { Back, Turn, UndoLine } from './Change'
import Forecast from './Forecast'
import { Filling, FoodPic, SmallPlate } from './Plate'
import { Dial, Moon, NormPlate, Peak, Person, TapeBody } from './Scenes'
import Thumb from './Thumb'
import { ErrorMsg } from './Tools'
import { findExercise, groupOf } from './catalog'
// With the extension: Windows takes "./coach" for this very file.
import { SETS, SMALL, coach, coachWeek, wayToSummer } from './coach.js'
import { days, fmt, num, recall, remember, shift } from './day'
import { dayName } from './deadline'
import { plural, trainingDays } from './gym'
import { mealDraft, mealNow } from './nutrition'
import { takeBack, undoable } from './undo'
import { assessment } from './weight'
import { span } from './weekStory'
import './coach.css'

// What the button of a step does. `hands` are the functions of the page. The answer is what `takeBack`
// needs, for the steps that can be taken back.
async function follow(step, today, goals, hands) {
  const { kind } = step
  if (kind === 'week') {
    await hands.saveWeek(step.week)
    return { kind, week: goals.week, since: goals.weekSince, now: step.week }
  }
  if (kind === 'norm') {
    await hands.saveGoals({ decision: step.decision })
    return { kind }
  }
  if (kind === 'ease') {
    await hands.saveGoals({ ease: step.ease })
    return { kind }
  }
  if (kind === 'habit') {
    const habit = { ...step.habit, id: crypto.randomUUID(), since: today }
    await hands.saveGoals({ habits: [...hands.habits, habit] })
    return { kind, id: habit.id }
  }
  if (kind === 'tasks') {
    for (const task of step.tasks)
      await hands.write({ type: 'tasks', done: false, ...task }, null, crypto.randomUUID())
    return
  }
  if (kind === 'about') return hands.aim()
  if (kind === 'plan') return hands.open('maker')
  if (kind === 'train' && step.date === today) return hands.train(step.day)
  hands.pick(step.date ?? today)
  if (kind === 'train') return hands.go('day')
  if (kind === 'plate') return hands.go('food')
  if (kind === 'eat') return hands.build()
  if (kind === 'weigh') return hands.record('weight')
  hands.edit('meals', { ...mealDraft(step.meal), meal: mealNow() })
}
// These are done with the tap itself. The answer then stays as it was until the next week, otherwise a
// new step would follow every tap.
const AT_ONCE = ['week', 'norm', 'habit', 'tasks', 'ease']
// These cannot wait for the next week.
const NOW = ['fast', 'pain', 'tired']

// The answer that stays all week after its button was pressed, or the fresh one.
const stays = (kept, fresh, start, goals, today) =>
  kept?.start === start &&
  !NOW.includes(fresh.topic) &&
  (undoable(kept.undo, goals, today) || kept.undo?.kind !== 'ease')
// What the coach says now, for the parts of the page that must not contradict it.
export function answerNow({ items, goals, today, id }) {
  const start = coachWeek(today, new Date().getHours())
  const fresh = coach(items, goals, start, today)
  const kept = id ? recall('coach-' + id, null) : null
  return stays(kept, fresh, start, goals, today) ? kept : fresh
}

// The answer for the last full week. `on` is false while nobody looks at it or records are missing.
export function useCoach({ on, items, goals, today, id, hands }) {
  const start = coachWeek(today, new Date().getHours())
  const [kept, keep] = useState(() => (id ? recall('coach-' + id, null) : null))
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  const fresh = useMemo(
    () => (on ? coach(items, goals, start, today) : null),
    [on, items, goals, start, today],
  )
  if (!fresh) return null
  const back = undoable(kept?.undo, goals, today)
  const same = stays(kept, fresh, start, goals, today)
  const answer = same ? kept : fresh
  const save = (next) => {
    keep(next)
    if (id) remember('coach-' + id, next)
  }
  async function act() {
    lock(true)
    err('')
    try {
      const undo = await follow(answer.step, today, goals, hands)
      if (!AT_ONCE.includes(answer.step.kind)) return
      const { week, decision, ease, ...step } = answer.step
      save({ ...answer, step: { ...step, over: true }, ...(undo && { undo }) })
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const undo =
    same && back
      ? async () => {
          await takeBack(kept.undo, goals, today, hands)
          save(null)
        }
      : null
  return { answer, act, undo, busy, error, items, goals }
}

const Night = ({ part }) => (
  <span className="night-disc">
    <Moon part={part} />
  </span>
)

// An exercise in a ring that fills with the trainings of the plan.
const Ring = ({ part, name }) => (
  <span className="coach-ring">
    <svg viewBox="0 0 80 80" aria-hidden="true">
      <circle cx="40" cy="40" r="37" />
      <circle cx="40" cy="40" r="37" pathLength="100" strokeDasharray={`${part * 100} 100`} />
    </svg>
    <Thumb item={findExercise(name)} name={name} />
  </span>
)

// The muscles of a week, `count` holds the sets of every group.
export const WorkMap = ({ count, chosen }) => (
  <Body
    chosen={chosen}
    label="Мышцы, которые работали на этой неделе"
    tone={(muscle) => {
      const sets = count[groupOf(muscle)] ?? 0
      return sets >= SETS ? 'main' : sets >= SMALL ? 'help' : null
    }}
  />
)

function SignPicture({ sign, items, goals, start }) {
  const { id, part, group, count } = sign
  if (id === 'weight')
    return <Dial kg={sign.kg} goal={goals.weight} span={Math.max(5, off(sign, goals))} />
  if (id === 'waist') return <TapeBody known={['waist']} half />
  if (id === 'protein') return <Filling of="chicken" part={part} />
  if (id === 'steps') return <Peak part={part} />
  if (id === 'sleep') return <Night part={part} />
  if (id === 'muscle') return <WorkMap count={count} chosen={group} />
  const week = items.filter((e) => e.date >= start && e.date <= shift(start, 6))
  if (id === 'food') {
    const meals = week.filter((e) => e.type === 'meals')
    const last = meals.at(-1)?.date
    return <SmallPlate meals={meals.filter((e) => e.date === last)} part={part} />
  }
  const row = week.findLast((e) => e.type === 'workouts' && findExercise(e.name))
  const plan = (goals.week ?? []).flatMap((day) => day?.lifts ?? []).find((l) => findExercise(l.name))
  return <Ring part={Math.min(1, part || 0)} name={(row ?? plan)?.name ?? 'Отжимания'} />
}
const off = ({ kg }, { weight }) => (kg && weight ? Math.abs(weight - kg) * 1.2 : 0)

const Walk = () => (
  <svg viewBox="-24 -44 48 48" aria-hidden="true">
    <circle cx="13" cy="-32" r="6" fill="#f7b04a" />
    <path d="M-24-2h48v6h-48z" fill="#dc9a5e" />
    <g transform="translate(-3 -3)">
      <Person />
    </g>
  </svg>
)
function StepPicture({ step, goals, kg }) {
  const { kind, name, meal, habit } = step
  if (['week', 'train', 'plan'].includes(kind)) {
    const known = name ?? step.day?.name ?? 'Отжимания'
    return <Thumb item={findExercise(known)} name={known} />
  }
  if (kind === 'meal') return <FoodPic name={meal.name} />
  if (kind === 'tasks') return <FoodPic name="масло" />
  if (kind === 'weigh') return <Dial kg={kg} goal={goals.weight} />
  if (kind === 'habit') return /лечь/i.test(habit.name) ? <Night part={1} /> : <Walk />
  return goals.kcal > 0 ? <NormPlate goals={goals} /> : <Dial kg={kg} />
}

const Sign = ({ sign, low, ...rest }) => (
  <li className={'coach-sign' + (low && sign.low ? ' low' : '')}>
    <SignPicture sign={sign} {...rest} />
    <span>
      <small>{sign.name}</small>
      <b>{sign.value}</b>
      <small>{sign.note}</small>
    </span>
  </li>
)

// The sentence, three signs and one step. The same on the card and on the page of the story.
function Answer({ coach: { answer, act, busy, error, items, goals }, Title = 'h3', leave, undo }) {
  const { verdict, signs, step, start, topic } = answer
  const kg = items.findLast((e) => e.type === 'weight' && e.kg)?.kg
  return (
    <>
      <Title className="coach-verdict">{verdict}</Title>
      {answer.note && <p className="doctor">{answer.note}</p>}
      {signs.length > 0 && (
        <ul className="coach-signs">
          {signs.map((sign) => (
            <Sign key={sign.id} {...{ sign, items, goals, start }} low={topic !== 'early'} />
          ))}
        </ul>
      )}
      <div className="coach-step">
        <div>
          {!step.turn && (
            <span className="coach-thing">
              <StepPicture step={step} goals={goals} kg={kg} />
            </span>
          )}
          <p>{step.text}</p>
        </div>
        {step.turn && <Turn turn={step.turn} />}
        {!step.button ? null : step.over || step.done ? (
          <div className="coach-over">
            <p className="coach-done" role="status">
              <Check />
              {step.over ? 'Сделано, следующий шаг через неделю' : 'На сегодня записано'}
            </p>
            {undo && <Back act={undo} />}
          </div>
        ) : (
          <button
            className="primary full"
            disabled={busy}
            onClick={() => {
              // What is done with the tap says so right here, everything else opens another page.
              if (!AT_ONCE.includes(step.kind)) leave?.()
              act()
            }}
          >
            {step.button}
          </button>
        )}
        <ErrorMsg value={error} />
      </div>
    </>
  )
}

export const CoachPage = ({ coach, close }) => (
  <Answer coach={coach} Title="h2" leave={close} undo={coach.undo} />
)

export function CoachCard({ coach }) {
  return (
    <>
      <section className="card coach" aria-labelledby="coach-title">
        <div className="card-head">
          <h2 id="coach-title">Что дальше</h2>
          <small>{span(coach.answer.start)}</small>
        </div>
        <Answer coach={coach} />
      </section>
      {coach.undo && <UndoLine undo={coach.undo} />}
    </>
  )
}

// THE WAY TO SUMMER
const LEFT = 16,
  RIGHT = 318,
  TOP = 62,
  LOW = 146

const why = {
  diary: () => 'Так выйдет, если темп останется между планом и нынешним. Расчёт приблизительный.',
  plan: () => 'Пока только по плану. Свой темп дневник покажет через две недели взвешиваний.',
  flat: () => 'Вес пока стоит, поэтому прогноза нет.',
  least: () => 'Норма сейчас наименьшая, поэтому прогноза пока нет. Его покажут вес и дневник еды.',
  fast: () => 'Вес меняется слишком быстро, по такому темпу прогноз не строю.',
  old: ({ last }) => `Последний вес записан ${fmt(last.date)}. Взвесься, и прогноз вернётся.`,
  goal: () => 'Выбери цель по весу, и здесь появятся план и прогноз.',
  there: () => 'Вес у цели, дальше остаётся его держать.',
  out: () => 'Вес ушёл от цели. Её можно выбрать заново.',
}

function SummerRoad({ way }) {
  const { from, today, summer, plan, real, records, kg, low, high } = way
  const all = [...plan, ...real].map((p) => p.kg).concat(kg, low ?? kg, high ?? kg)
  const middle = (Math.min(...all) + Math.max(...all)) / 2
  const half = Math.max(1, (Math.max(...all) - Math.min(...all)) / 2)
  const x = (date) =>
    LEFT +
    ((Date.parse(date) - Date.parse(from)) / (Date.parse(summer) - Date.parse(from))) * (RIGHT - LEFT)
  const y = (value) => (TOP + LOW) / 2 - ((value - middle) / half) * ((LOW - TOP) / 2)
  const line = (points) => points.map((p) => `${x(p.date).toFixed(1)} ${y(p.kg).toFixed(1)}`).join('L')
  // Without a goal the road is flat: it leads nowhere yet.
  const road = plan.length
    ? plan
    : [
        { date: from, kg },
        { date: summer, kg },
      ]
  const [endX, endY] = [x(summer), y(road.at(-1).kg)]
  const ground = `M-10 ${y(road[0].kg).toFixed(1)}L${line(road)}L360 ${endY.toFixed(1)}`
  const walked = [...real, { date: today, kg }].filter((p, i, list) => !i || p.date > list[i - 1].date)
  const heightAt = (date) => {
    const next = walked.findIndex((p) => p.date >= date)
    if (next < 1) return walked.at(next)?.kg ?? kg
    const [a, b] = [walked[next - 1], walked[next]]
    return (
      a.kg +
      ((b.kg - a.kg) * (Date.parse(date) - Date.parse(a.date))) /
        (Date.parse(b.date) - Date.parse(a.date))
    )
  }
  return (
    <svg className="summer-road" viewBox="0 0 350 200" aria-hidden="true">
      <circle cx="292" cy="30" r="17" fill="#f7b04a" />
      <path d="M-10 132l60-44 30 20 46-52 54 60 40-36 50 44 40-26 60 48v60H-10z" fill="#b3c6e2" />
      <path d="M126 56l54 60 40-36 50 44 40-26 60 48v60H130c14-36 12-78-4-110z" fill="#9db4d6" />
      <path d={`${ground}V210H-10z`} fill="#dc9a5e" />
      <path d={`${ground}V210H-10z`} fill="#c67f43" transform="translate(0 30)" />
      {low != null && (
        <path
          className="summer-range"
          d={`M${x(today)} ${y(kg)}L${endX} ${y(high)}V${y(low)}z`}
          fill="#fff"
          opacity=".6"
        />
      )}
      <path d={ground} fill="none" stroke="#a5622d" strokeWidth="14" strokeLinejoin="round" />
      <path d={ground} fill="none" stroke="#e9b98a" strokeWidth="10" strokeLinejoin="round" />
      {plan.length > 0 && (
        <path d={'M' + line(plan)} fill="none" stroke="#fff" strokeWidth="1.6" strokeDasharray="6 6" />
      )}
      <path d={`M${endX} ${endY}v-40`} stroke="#17181b" strokeWidth="3" strokeLinecap="round" />
      <path d={`M${endX + 1} ${endY - 40}l22 8-22 8z`} fill="#d9303c" />
      <path d={'M' + line(walked)} className="summer-real under" />
      <path d={'M' + line(walked)} className="summer-real" />
      {records.map(({ date }) => (
        <g key={date} transform={`translate(${x(date)} ${y(heightAt(date)) + 13})`}>
          <circle r="4" fill="#f0ae1e" />
          <circle r="2" fill="#ffd467" />
        </g>
      ))}
      <g transform={`translate(${x(today)} ${y(kg)})`}>
        <Person />
      </g>
    </svg>
  )
}

export function Summer({ items, goals, today, aim }) {
  const way = useMemo(() => wayToSummer(items, goals, today), [items, goals, today])
  const review = useMemo(() => assessment(items, goals, today), [items, goals, today])
  if (!way) return null
  const { from, summer, kg, low, high, records } = way
  const day = way.dated ? dayName(summer, today) : fmt(summer)
  const left = Math.floor((Date.parse(summer) - Date.parse(today)) / 6048e5)
  const at = (date) =>
    ((LEFT +
      ((Date.parse(date) - Date.parse(from)) / (Date.parse(summer) - Date.parse(from))) *
        (RIGHT - LEFT)) /
      350) *
    100
  // Not more than seven names, counted back from June.
  const firsts = days(from, 400).filter((date) => date.endsWith('-01') && date <= summer)
  const step = Math.ceil(firsts.length / 7)
  const months = firsts.filter((_, i) => (firsts.length - 1 - i) % step === 0)
  const range = low === high ? num(low) : `${num(low)}–${num(high)}`
  return (
    <section className="card summer">
      <div className="card-head">
        <h2>{way.dated ? 'Путь к ' + day : 'Путь к лету'}</h2>
        <small>
          {/* The heading of a dated goal names the day already. */}
          {!way.dated
            ? `До ${day} ${left} ${plural(left, 'неделя', 'недели', 'недель')}`
            : left
              ? `Осталось ${left} ${plural(left, 'неделя', 'недели', 'недель')}`
              : 'Осталось меньше недели'}
        </small>
      </div>
      <SummerRoad way={way} />
      <div className="summer-months" aria-hidden="true">
        {months.map((date, i, list) => (
          <small
            key={date}
            style={{ left: at(date) + '%' }}
            className={(list.length - 1 - i) % 2 ? 'odd' : ''}
          >
            {fmt(date, { month: 'short' }).replace('.', '')}
          </small>
        ))}
      </div>
      <dl>
        <div>
          <dt>Сейчас</dt>
          <dd>{num(kg)} кг</dd>
        </div>
        {low != null && (
          <div>
            <dt>К {day}</dt>
            <dd>{range} кг</dd>
          </div>
        )}
      </dl>
      <p>{why[way.why](way)}</p>
      {low != null && (
        <>
          {!way.dated && <b className="summer-goal">Цель {num(goals.weight)} кг</b>}
          <Forecast
            kg={kg}
            weight={goals.weight}
            aim={way.aim}
            pace={goals.pace}
            today={today}
            // Without food in the diary the lowest norm says nothing yet about the pace.
            review={way.dated && review.limited && review.feasible == null ? null : review}
            until={way.dated ? goals.until : null}
          />
        </>
      )}
      <ul className="summer-key" aria-label="Что на дороге">
        {way.plan.length > 0 && <li className="plan">План</li>}
        <li>Вес</li>
        {records.length > 0 && <li className="won">Неделя с рекордом</li>}
      </ul>
      {way.why === 'goal' && (
        <button className="secondary full" onClick={aim}>
          <Target />
          Выбрать цель
        </button>
      )}
    </section>
  )
}
