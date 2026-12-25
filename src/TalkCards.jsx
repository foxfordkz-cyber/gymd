import React, { Suspense, lazy } from 'react'
import { Minus, Plus, X } from 'lucide-react'
import { days, fmt, money, monday, num, shift, total } from './day'
import { Food } from './foodArt'
import { titleOf } from './foodSaid.js'
import { compared, weekOf } from './mayEat.js'
import { DayPlate, FoodPic, MacroRings, SmallPlate } from './Plate'
import { stepOf } from './plateFoods'
import { receipt } from './products'
import { dayNames, planChange, plannedOn, shortDays, weekday } from './schedule'
import { Dial, Glasses, Moon, NightCity, NormPlate, Peaks, Person, RestDay, Road } from './Scenes'
import { Coins, Receipt } from './Shelf'
import { GOAL, setText } from './alone.js'
import { completedSets, sameExercise, strengthProgress } from './lifting'
import { weightWay } from './weightWay.js'
import WayRoad from './WayRoad'
import { MarkedSets } from './SetFeel'
import { dayName, planOn } from './deadline.js'
import { isWay } from './goalTalk.js'
import { standing } from './standing.js'
import { latestWeight } from './weight.js'

// The coaching cards come with the first question about them.
const TaskAnswer = lazy(() => import('./TaskAnswer.jsx').catch(() => ({ default: () => null })))
const TasksCard = ({ card, place, hands }) => (
  <Suspense fallback={null}>
    <TaskAnswer {...{ card, hands }} items={place.items} goals={place.goals} today={place.today} />
  </Suspense>
)

// One picture for one answer. Everything here is drawn from the diary on this phone.

const whole = (n) => num(Math.round(n))

// --- the plate that fills up ---

const ROUND = 2 * Math.PI * 109
// The day as it is, and on its rim in black what the asked food adds. Above the norm the rim goes on inside.
function MorePlate({ is, eaten, wanted }) {
  const goal = is.goal || is.after || 1
  const from = Math.min(1, is.before / goal)
  const to = is.after / goal
  const arc = (r, a, b) => {
    const round = 2 * Math.PI * r
    return {
      ...{ cx: 170, cy: 134, r, fill: 'none', transform: `rotate(${a * 360 - 90} 170 134)` },
      strokeDasharray: `${Math.max(0, b - a) * round} ${round}`,
    }
  }
  // The new foods lie on the plate without a share of its rim, the black arc is theirs.
  const more = [...eaten.filter((_, i) => !is.written[i]), ...wanted]
  return (
    <span className="talk-plate">
      <DayPlate
        meals={[...is.meals, ...more.map((row) => ({ name: titleOf(row), kcal: 0 }))]}
        goal={is.goal}
        bare
      />
      {is.goal > 0 && (
        <svg viewBox="48 12 244 244" aria-hidden="true">
          <circle
            className="talk-more"
            {...arc(109, from, Math.min(1, to))}
            stroke="#17181b"
            strokeWidth="12"
            style={{ '--all': ROUND }}
          />
          {to > 1 && (
            <circle
              className="talk-more"
              {...arc(97, 0, Math.min(1, to - 1))}
              stroke="#edb51c"
              strokeWidth="8"
              style={{ '--all': ROUND }}
            />
          )}
        </svg>
      )}
    </span>
  )
}

// A food with its weight. Two keys change the portion, and the answer counts anew at once.
const Portion = ({ row, note, change, drop }) => {
  const step = (row.id != null && !row.food && stepOf(row.id)) || (row.grams > 150 ? 50 : 10)
  const name = titleOf(row)
  return (
    <li>
      <FoodPic name={name} />
      <div>
        <b>{name}</b>
        {note && <small>{note}</small>}
      </div>
      <div className="talk-grams">
        {change && (
          <button
            aria-label={(row.grams <= step && drop ? 'Убрать: ' : 'Меньше: ') + name}
            disabled={row.grams <= step && !drop}
            onClick={() => (row.grams <= step ? drop() : change(Math.max(step, row.grams - step)))}
          >
            {row.grams <= step && drop ? <X /> : <Minus />}
          </button>
        )}
        <span>{whole(row.grams)}&nbsp;г</span>
        {change && (
          <button
            aria-label={'Больше: ' + name}
            onClick={() => change(Math.min(5000, row.grams + step))}
          >
            <Plus />
          </button>
        )}
      </div>
    </li>
  )
}

export function EatCard({ card, change }) {
  const { eaten = [], wanted = card.rows, is } = card
  const put = (list, i, grams) =>
    list.map((row, at) => (at === i ? { ...row, grams, usual: false, guess: false } : row))
  const noted = (row) => (row.guess ? 'примерно' : row.usual ? 'обычная порция' : null)
  return (
    <>
      {is && <MorePlate is={is} eaten={eaten} wanted={wanted} />}
      <ul className="talk-foods">
        {eaten.map((row, i) => (
          <Portion
            key={'ate' + i}
            row={row}
            note={is.written[i] ? 'уже в дневнике' : 'уже съедено'}
            change={change && !is.written[i] && ((grams) => change(put(eaten, i, grams), wanted))}
          />
        ))}
        {wanted.map((row, i) => (
          <Portion
            key={i}
            row={row}
            note={noted(row)}
            change={change && ((grams) => change(eaten, put(wanted, i, grams)))}
            drop={
              wanted.length > 1 &&
              (() =>
                change(
                  eaten,
                  wanted.filter((_, at) => at !== i),
                ))
            }
          />
        ))}
      </ul>
    </>
  )
}

// --- foods of a day and of a week ---

function DayCard({ card, place }) {
  const { items, goals, today } = place
  const meals = items.filter((e) => e.type === 'meals' && e.date === card.date)
  const shown = meals.slice(-6)
  return (
    <>
      <DayPlate meals={meals} goal={goals.kcal} bare />
      {card.date === today && meals.length > 0 && (
        <MacroRings sum={(key) => total(meals, key)} goals={goals} />
      )}
      {card.date !== today && meals.length > 0 && (
        <ul className="talk-foods">
          {shown.map((meal, i) => (
            <li key={meal.id ?? i}>
              <FoodPic name={meal.name} />
              <div>
                <b>{meal.name}</b>
                <small>{meal.meal}</small>
              </div>
              <span>{whole(meal.kcal)}&nbsp;ккал</span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function WeekCard({ place: { items, goals, today } }) {
  const { days } = weekOf(items, today, goals.kcal)
  return (
    <ul className="talk-week" aria-label="Еда за семь дней">
      {days.map(({ date, meals, kcal }) => (
        <li key={date} aria-current={date === today ? 'date' : undefined}>
          <span>{shortDays[weekday(date)]}</span>
          <SmallPlate meals={meals} part={goals.kcal ? (kcal ?? 0) / goals.kcal : 0} />
          <small>{kcal == null ? '—' : num(kcal)}</small>
        </li>
      ))}
    </ul>
  )
}

// Two dishes next to each other, each on its own plate: the rim is its share of the day.
function PairCard({ card, place: { goals } }) {
  return (
    <ul className={'talk-pair' + (card.rows.length < 2 ? ' one' : '')}>
      {compared(card.rows).map((row, i) => (
        <li key={i}>
          <DayPlate meals={[row]} goal={goals.kcal || 2000} bare />
          <b>{row.name}</b>
          <strong>
            {whole(row.kcal)}
            <small> ккал</small>
          </strong>
          <small>
            {whole(row.grams)}&nbsp;г, белка {whole(row.protein)}&nbsp;г
          </small>
        </li>
      ))}
    </ul>
  )
}

// --- trainings ---

function PlannedDay({ card, place, answers: { Lifts, inDay } }) {
  const day = plannedOn(place.goals, card.date)
  if (!day) return <RestDay />
  return <Lifts names={day.lifts.map(({ name }) => name)} aim={inDay(day)} />
}

// Every day with this exercise is one stair, the person stands on the last one.
function Stairs({ card, place: { items } }) {
  const progress = strengthProgress(items, card.name)
  const list = progress.sessions.slice(-7)
  if (!list.length) return null
  const top = Math.max(...list.map(({ value }) => value))
  const low = Math.min(...list.map(({ value }) => value))
  const wide = 336 / list.length
  const high = (value) => (top === low ? 62 : 34 + ((value - low) / (top - low)) * 62)
  const rows = items.filter(
    (e) => e.type === 'workouts' && e.date === list.at(-1).date && sameExercise(e.name, card.name),
  )
  const sets = rows.flatMap(completedSets)
  return (
    <>
      <svg className="talk-stairs" viewBox="0 0 350 170" aria-hidden="true">
        <path d="M0 162h350" stroke="#c5cad1" strokeWidth="2" />
        {list.map(({ date, value, best }, i) => {
          const h = high(value)
          const now = i === list.length - 1
          return (
            <g key={date} className="stair" style={{ '--order': i }}>
              <rect
                x={7 + i * wide}
                y={162 - h}
                width={wide + 0.5}
                height={h}
                fill={now ? '#c8202d' : '#8d9199'}
              />
              <text
                x={7 + (i + 0.5) * wide}
                y={156}
                textAnchor="middle"
                fill="#fff"
                fontSize="17"
                fontWeight="700"
              >
                {progress.seconds ? best.reps : progress.loaded ? num(best.kg) : best.reps}
              </text>
            </g>
          )
        })}
        <g
          transform={`translate(${7 + (list.length - 0.5) * wide} ${161 - high(list.at(-1).value)}) scale(1.35)`}
        >
          <Person />
        </g>
      </svg>
      <div className="talk-ends">
        <small>{fmt(list[0].date)}</small>
        {list.length > 1 && <small>{fmt(list.at(-1).date)}</small>}
      </div>
      {sets.length > 0 && (
        <ul className="talk-sets" aria-label="Подходы в последний раз">
          {sets.map((set, i) => (
            <li key={i}>{setText(set, progress)}</li>
          ))}
        </ul>
      )}
    </>
  )
}

// --- weight, habits, money ---

// The road of the goal page, with the place of the person on it.
function DatedWay({ at: { from, until, kg, goal, place, part, state, aim }, goals, today }) {
  const start = planOn(goals, from)
  const due = aim === 'keep' || !kg || ['there', 'today', 'over'].includes(state) ? null : part
  return (
    <>
      <WayRoad from={from} to={until} change={goal - start} place={place} due={due} />
      <div className="talk-ends">
        <span>
          <small>сейчас</small>
          <b>{kg ? kilos(kg) : '–'}</b>
        </span>
        <span>
          <small>цель</small>
          <b>{kilos(goal)}</b>
        </span>
        <span>
          <small>дата</small>
          <b>{dayName(until, today)}</b>
        </span>
      </div>
    </>
  )
}

function WeightCard({ place: { items, goals, today } }) {
  const is = weightWay(items, goals, today)
  if (!is) return <Dial kg={0} />
  const { last, rows } = is
  const first = rows
    .filter((e) => e.date >= (goals.weightSince ?? shift(today, -28)))
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  const start = first?.kg ?? last.kg
  if (!goals.weight) return <Dial kg={last.kg} />
  const at = goals.until && standing(items, goals, today)
  if (at) return <DatedWay at={at} goals={goals} today={today} />
  const way = goals.weight - start
  const part = way ? Math.max(0, Math.min(1, (last.kg - start) / way)) : 1
  return (
    <>
      <Road part={part} />
      <div className="talk-ends">
        <span>
          <small>начало</small>
          <b>{num(start)}&nbsp;кг</b>
        </span>
        <span>
          <small>сейчас</small>
          <b>{num(last.kg)}&nbsp;кг</b>
        </span>
        <span>
          <small>цель</small>
          <b>{num(goals.weight)}&nbsp;кг</b>
        </span>
      </div>
    </>
  )
}

const seven = (items, type, key, today) =>
  days(shift(today, -6), 7).map((date) => ({
    date,
    value: items.find((e) => e.type === type && e.date === date)?.[key] ?? null,
  }))
const Letters = ({ list, say = num }) => (
  <ul className="talk-days">
    {list.map(({ date, value }) => (
      <li key={date}>
        <span>{shortDays[weekday(date)]}</span>
        <small>{value == null ? '—' : say(value)}</small>
      </li>
    ))}
  </ul>
)
function SleepCard({ place: { items, goals, today } }) {
  const nights = seven(items, 'sleep', 'hours', today)
  return (
    <div className="talk-night">
      <NightCity
        nights={nights}
        goal={goals.sleep}
        top={Math.max(...nights.map((n) => n.value ?? 0))}
        chosen={today}
      />
      <Letters list={nights} />
    </div>
  )
}
function StepsCard({ place: { items, goals, today } }) {
  const goal = goals.steps || 8000
  const week = seven(items, 'steps', 'count', today)
  return (
    <>
      <Peaks
        week={week.map(({ date, value }) => ({ day: date, count: value }))}
        goal={goal}
        top={Math.max(goal, ...week.map(({ value }) => value ?? 0))}
        chosen={today}
      />
      <Letters list={week} say={(n) => num(Math.round(n / 100) / 10) + 'к'} />
    </>
  )
}
const waterOf = ({ items, today }) => items.find((e) => e.type === 'water' && e.date === today)?.ml ?? 0
const WaterCard = ({ place }) => <Glasses ml={waterOf(place)} goal={place.goals.water || 2000} />

function MoneyCard({ place: { items, goals, today } }) {
  const is = receipt(items, { dates: days(monday(today), 7), today, budget: goals.budget ?? 0 })
  return (
    <>
      {goals.budget > 0 && <Coins gone={is.coins} />}
      <Receipt {...is} budget={goals.budget ?? 0} />
    </>
  )
}
// The shorter the bar, the cheaper its protein.
const CheapCard = ({ card: { foods } }) => (
  <ul className="talk-foods talk-cheap">
    {foods.map((food) => (
      <li key={food.name}>
        <FoodPic name={food.name} />
        <div>
          <b>{food.name}</b>
          <i style={{ width: `${Math.max(12, (food.per / foods.at(-1).per) * 100)}%` }} />
        </div>
        <span>{money(Math.round(food.per))}</span>
      </li>
    ))}
  </ul>
)

// --- what waits for a tap ---

const NOTE = {
  water: ['Вода', (n) => num(n / 1000) + '\u00a0л'],
  weight: ['Вес', (n) => num(n) + '\u00a0кг'],
  sleep: ['Сон', (n) => num(n) + '\u00a0ч'],
  steps: ['Шаги', num],
}
export const noteText = ({ note, value }) =>
  note === 'water' && value < 1000
    ? `Вода, ${value}\u00a0мл`
    : `${NOTE[note][0]}, ${NOTE[note][1](value)}`

function NoteCard({ card: { note, value }, place, saved }) {
  const { goals } = place
  if (note === 'water')
    return (
      <Glasses
        ml={waterOf(place) + (saved ? 0 : value)}
        goal={Math.max(goals.water || 2000, waterOf(place) + value)}
      />
    )
  if (note === 'weight') return <Dial kg={value} goal={goals.weight} />
  if (note === 'sleep') return <Moon part={value / (goals.sleep || 8)} />
  return (
    <Peaks
      week={seven(place.items, 'steps', 'count', place.today).map((d) => ({
        day: d.date,
        count: d.date === place.today ? value : d.value,
      }))}
      goal={goals.steps || 8000}
      top={Math.max(goals.steps || 8000, value)}
      chosen={place.today}
    />
  )
}

// Also the training that gives its day away: a tap must not take anything that nobody has seen.
// What changes is counted from the plan of this phone, whatever the offer says about itself.
function PlanCard({ card, saved, place: { goals }, answers: { Lifts, inDay } }) {
  const { week } = card
  const { changed, was = [] } = saved ? card : planChange(goals.week, week)
  return changed.map((at) => (
    <div key={at} className="helper-step talk-planned">
      <h4>
        {dayNames[at]}
        <small>{week[at] ? week[at].name : 'Отдых'}</small>
        {was[at] && was[at] !== week[at]?.name && <s>{was[at]}</s>}
      </h4>
      {week[at]?.lifts.length > 0 && (
        <Lifts names={week[at].lifts.map(({ name }) => name)} aim={inDay(week[at])} />
      )}
    </div>
  ))
}

const GOAL_PICTURE = {
  water: (value) => <Glasses ml={value} goal={value} />,
  sleep: () => <Moon part={1} />,
  kcal: (_, goals) => <NormPlate goals={goals} />,
  protein: () => <Food of="chicken" />,
}
// A goal of the weight carries its date, its pace and the food for it. They are shown as one change.
function WeightAimCard({ patch, goals, items, today }) {
  const kg = latestWeight(items, today)?.kg
  const weight = patch.weight ?? goals.weight
  const { until } = patch
  const lines = [
    ['Вес', kilos, goals.weight, weight],
    ['Дата', (date) => (date ? dayName(date, today) : 'без даты'), goals.until, until],
    ['Норма', (n) => num(n) + '\u00a0ккал', goals.kcal, patch.kcal],
  ].filter(([, , , now]) => now !== undefined)
  return (
    <>
      {until ? <WayRoad from={today} to={until} change={weight - kg} /> : <Dial kg={kg} goal={weight} />}
      <ul className="talk-way">
        {lines.map(([name, say, old, now]) => (
          <li key={name}>
            <small>{name}</small>
            {old != null && old !== now && <s>{say(old)}</s>}
            <strong>{say(now)}</strong>
          </li>
        ))}
      </ul>
    </>
  )
}
const kilos = (n) => num(n) + '\u00a0кг'

function GoalCard({ card: { patch, was }, place: { goals, items, today } }) {
  if (isWay(patch)) return <WeightAimCard {...{ patch, items, today }} goals={{ ...goals, ...was }} />
  return Object.entries(patch).map(([key, value]) => {
    const [name, say] = GOAL[key]
    const old = was ? was[key] : goals[key]
    return (
      <div key={key} className="talk-goal">
        {GOAL_PICTURE[key]?.(value, goals)}
        <p>
          <small>{name}</small>
          {old > 0 && old !== value && <s>{say(old)}</s>}
          <strong>{say(value)}</strong>
        </p>
      </div>
    )
  })
}

// The hills of the marks, one line for every exercise.
function SetsCard({ card: { of }, place: { items } }) {
  const rows = of.flatMap(({ date, name }) =>
    items.filter((e) => e.type === 'workouts' && e.date === date && e.name === name && e.setsData),
  )
  return <MarkedSets rows={rows} />
}

const OWN = {
  ...{ day: DayCard, week: WeekCard, pair: PairCard, exercise: Stairs, weight: WeightCard },
  ...{ sleep: SleepCard, steps: StepsCard, water: WaterCard, money: MoneyCard, cheap: CheapCard },
  ...{ note: NoteCard, plan: PlanCard, goal: GoalCard, rest: RestDay, sets: SetsCard },
  tasks: TasksCard,
}
// The big answers of the ready questions stand in the talk as they are.
const READY = {
  idea: 'eat',
  coach: 'week',
  muscles: 'muscles',
  vitamins: 'vitamins',
  training: 'training',
}

export function Card({ card, place, answers, saved, hands }) {
  if (card.kind === 'training' && card.date) return <PlannedDay {...{ card, place, answers }} />
  const Own = OWN[card.kind]
  if (Own) return <Own {...{ card, place, answers, saved, hands }} />
  const Ready = answers[READY[card.kind]]
  if (!Ready) return null
  const { goals, items, today, id, day, coach } = place
  if (card.kind === 'coach' && !coach) return <p>Загружаю дневник…</p>
  return <Ready {...{ goals, items, today, id, day, coach, hands }} meal={card.meal} />
}
export const isReady = (card) => !!READY[card?.kind] && !card.date
