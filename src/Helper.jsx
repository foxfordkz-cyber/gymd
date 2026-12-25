import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, KeyRound, ListPlus, MessagesSquare, Trash2 } from 'lucide-react'
import Body from './Body'
import AskBar from './AskBar'
import Conversation, { useTalk } from './Conversation'
import { AskTable } from './Pasted'
import { readPasted } from './pastedDay.js'
import { CoachPage, Summer, WorkMap } from './Coach.jsx'
import { preparePhoto } from './Editor'
import Figure from './Figure'
import { STEPS } from './FirstSteps'
import Moves, { moveOf } from './Moves'
import { PartThumb } from './Part'
import { Basket, DayPlate, Filling } from './Plate'
import { Person, RestDay, Road } from './Scenes'
import Suggest from './Suggest'
import Thumb from './Thumb'
import { ErrorMsg } from './Tools'
import { RestMap } from './Training'
import { AddFoods, Foods, LOOK, TooMuch } from './Vitamins'
import { findExercise, groupOf } from './catalog'
import { SETS, SMALL, sets, wayToSummer } from './coach.js'
import { days, monday, num, recall, remember, total } from './day'
import { dayName } from './deadline'
import { groupNames, joinNames, plural, trainingDays } from './gym'
import { facts } from './microText'
import { mealNow } from './nutrition'
import { useOutfit } from './outfit'
import {
  eating,
  lacks,
  muscles,
  questionsFor,
  reaches,
  restsToday,
  tired,
  training,
} from './questions.js'
import { amount, onDay, plannedOn } from './schedule'
import { young } from './norms'
import { SENT_WITH_QUESTION } from './sentToClaude'
import { talkOf } from './talk'
import { span } from './weekStory'
import './helper.css'

const QUESTIONS = {
  eat: 'Что мне съесть сейчас?',
  week: 'Как прошла моя неделя?',
  summer: 'Успею ли я к лету?',
  muscles: 'Какие мышцы отстают?',
  vitamins: 'Чего мне не хватает?',
  training: 'Что тренировать сегодня?',
  talk: 'Помощник',
}
export const titleOf = (id, goals, today) =>
  id === 'training' && restsToday(goals, today)
    ? 'Когда следующая тренировка?'
    : id === 'summer' && goals.weight && goals.until > today
      ? `Успею ли я к ${dayName(goals.until, today)}?`
      : QUESTIONS[id]

// THE TILES

const plate = ['Лосось', 'Рис', 'Помидор', 'Лимон'].map((name) => ({ name }))
const FLAGS = ['#c8202d', '#1d4c9f', '#edb51c', '#d9606a', '#5b7fd6', '#f0a63c', '#8d9199']

// Seven flags on a line, a coloured one for every day with a training.
const WeekFlags = ({ items, today }) => {
  const trained = trainingDays(items)
  const y = (x) => 14 + 14 * Math.sin((x / 160) * Math.PI)
  return (
    <svg viewBox="0 0 160 96" preserveAspectRatio="xMaxYMax slice">
      <circle cx="132" cy="58" r="11" fill="#f7b04a" />
      <path d="M-10 78L22 52l22 16 30-26 32 32 22-14 42 26v30H-10z" fill="#9db4d6" />
      <path d="M74 42l32 32 22-14 42 26v30H78c8-20 6-40-4-54z" fill="#86a1ca" />
      <path d="M-10 84c50-12 110 6 190-4v20H-10z" fill="#dc9a5e" />
      <path d="M0 14Q80 42 160 14" fill="none" stroke="#5c6068" strokeWidth="1.5" />
      {days(monday(today), 7).map((date, i) => {
        const x = 17 + i * 21
        return (
          <path
            key={date}
            d={`M${x - 8} ${y(x)}h16l-8 18z`}
            fill={trained.has(date) ? FLAGS[i] : '#fff'}
          />
        )
      })}
      <g transform="translate(80 88) scale(.95)">
        <Person />
      </g>
    </svg>
  )
}

const LAGGING = ['back', 'legs']
function TilePicture({ id, items, goals, today, next }) {
  const look = useOutfit()
  if (id === 'eat') return <DayPlate meals={plate} bare />
  if (id === 'week') return <WeekFlags items={items} today={today} />
  if (id === 'summer') return <Road part={0.55} />
  if (id === 'muscles')
    return <Body tone={(muscle) => (LAGGING.includes(groupOf(muscle)) ? 'main' : null)} />
  if (id === 'vitamins') return <Basket foods={['orange', 'carrot', 'milk', 'broccoli', 'fish']} />
  if (restsToday(goals, today)) return <RestDay />
  const part = plannedOn(goals, today)?.lifts.find((lift) => lift.name === next)?.part
  const move = part && moveOf(next, part)
  if (move) return <Moves id={move} still bare />
  return <Figure item={look(next) ?? findExercise('Отжимания')} still />
}

const Tiles = ({ list, open, goals, today, ...rest }) => (
  <div className="helper-tiles" role="group" aria-label="Готовые вопросы">
    {list.map((id) => (
      <button
        key={id}
        id={'ask-' + id}
        className={'helper-tile tone-' + id}
        onClick={(e) => open(id, e.currentTarget)}
      >
        <span className="helper-pic" aria-hidden="true">
          <TilePicture {...{ id, goals, today, ...rest }} />
        </span>
        <b>{titleOf(id, goals, today)}</b>
      </button>
    ))}
  </div>
)

// Names of muscles in the middle of a sentence.
const named = (names) => joinNames(names).toLowerCase()

// THE ANSWERS

function useSave() {
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  async function save(run) {
    lock(true)
    err('')
    try {
      await run()
      return true
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  return { busy, error, save }
}

const Verdict = ({ children }) => <h3 className="helper-verdict">{children}</h3>

// One record is missing: its picture, why it is needed and the button that adds it.
const Missing = ({ of, children, button, act }) => (
  <div className="helper-step">
    <div>
      <span className="helper-thing" aria-hidden="true">
        {STEPS[of][2]}
      </span>
      <p>{children}</p>
    </div>
    <button className="primary full" onClick={act}>
      {button}
    </button>
  </div>
)

function Eat({ items, goals, today, hands }) {
  const now = useMemo(
    () => ({
      history: items,
      meals: items.filter((e) => e.type === 'meals' && e.date === today),
    }),
    [items, today],
  )
  // The plate that was taken stays, although the day is already another one.
  const [kept, keep] = useState(null)
  const [taken, mark] = useState(false)
  const { busy, error, save } = useSave()
  const { history, meals } = kept ?? now
  const is = eating(goals, meals)
  const build = (
    <button className="primary full" onClick={hands.build}>
      Собрать тарелку
    </button>
  )
  if (is === 'aim')
    return (
      <>
        <Verdict>Сначала нужна норма на день.</Verdict>
        <Missing of="aim" button="Посчитать норму" act={hands.aim}>
          По ней видно, сколько еды осталось на сегодня.
        </Missing>
      </>
    )
  if (is === 'full')
    return (
      <>
        <DayPlate meals={meals} goal={goals.kcal} bare />
        <Verdict>На сегодня норма набрана.</Verdict>
        <p>
          В дневнике {num(Math.round(total(meals, 'kcal')))} из {num(goals.kcal)} ккал.
        </p>
      </>
    )
  if (is === 'young')
    return (
      <>
        <DayPlate meals={meals.length ? meals : plate} bare />
        <Verdict>Собери тарелку на свой вкус.</Verdict>
        <p>До 18 лет Gymd не считает норму калорий.</p>
        {build}
      </>
    )
  async function take(meal) {
    keep(now)
    if (
      await save(() => hands.write({ ...meal, type: 'meals', date: today }, null, crypto.randomUUID()))
    )
      mark(true)
    else keep(null)
  }
  return (
    <>
      <Suggest
        {...{ meals, history, goals, busy, taken }}
        put={take}
        otherwise={
          <>
            <DayPlate meals={meals} goal={goals.kcal} bare />
            <Verdict>Готовой тарелки под остаток дня нет.</Verdict>
            {build}
          </>
        }
      />
      <ErrorMsg value={error} />
    </>
  )
}

const REACH = {
  yes: 'Да, при таком темпе цель будет к лету.',
  maybe: 'Скорее да, но времени впритык.',
  part: 'К лету выйдет часть пути, цель будет позже.',
  there: 'Вес уже у цели.',
  flat: 'Пока не видно: вес стоит на месте.',
  least: 'Норма сейчас наименьшая, день цели пока неясен.',
  fast: 'Сначала темп: вес меняется слишком быстро.',
  old: 'Для ответа нужен свежий вес.',
  goal: 'Для ответа нужна цель по весу.',
  out: 'Вес три недели держится в стороне от цели.',
}
// The same answers for a goal with its own date.
const reachOn = (is, { goal, summer, today }) => {
  const day = dayName(summer, today)
  return (
    {
      yes: `Да, ${num(goal)} кг будет к ${day}.`,
      maybe: `По плану ${num(goal)} кг выйдет к ${day}.`,
      part: `К ${day} выйдет часть пути, ${num(goal)} кг будет позже.`,
    }[is] ?? REACH[is]
  )
}
function ToSummer({ items, goals, today, hands }) {
  const way = useMemo(() => wayToSummer(items, goals, today), [items, goals, today])
  if (young(goals.about))
    return (
      <>
        <Road part={0.5} />
        <Verdict>Цель по весу здесь не считается.</Verdict>
        <p>До 18 лет о весе лучше спросить врача. Тренировки, сон и шаги видны в «Прогрессе».</p>
      </>
    )
  if (!way)
    return (
      <>
        <Road part={0} />
        <Verdict>Дорога начинается с первого веса.</Verdict>
        <Missing of="weight" button="Записать вес" act={() => hands.record('weight')}>
          Нужна одна запись, от неё пойдёт путь к лету.
        </Missing>
      </>
    )
  const is = reaches(way)
  return (
    <>
      <Verdict>{way.dated ? reachOn(is, way) : REACH[is]}</Verdict>
      <Summer {...{ items, goals, today }} aim={hands.aim} />
      {is === 'old' && (
        <button className="primary full" onClick={() => hands.record('weight')}>
          Записать вес
        </button>
      )}
    </>
  )
}

function Lagging({ items, goals, today, id, hands }) {
  const found = useMemo(() => muscles(items, goals, today, new Date().getHours()), [items, goals, today])
  const { start, count, rows, planned } = found
  // What was added this week stays on the card as done, otherwise every tap would bring one more.
  const key = 'added-' + id
  const [added, add] = useState(() => {
    const kept = id && recall(key, null)
    return kept?.start === start ? kept.texts : {}
  })
  const { busy, error, save } = useSave()
  if (!rows)
    return (
      <>
        <WorkMap count={count} />
        <Verdict>По подходам пока судить рано.</Verdict>
        <Missing of="training" button="Начать тренировку" act={hands.start}>
          Нужна неделя с отмеченными подходами, хватит и одной тренировки по плану.
        </Missing>
      </>
    )
  const names = (list) => named(list.map(({ name }) => name))
  const weak = rows.filter((row) => row.weak)
  const short = rows.filter((row) => row.short)
  async function put({ id: group, step }) {
    if (!(await save(() => hands.saveWeek(step.week)))) return
    const texts = { ...added, [group]: { text: step.text, name: step.name } }
    add(texts)
    if (id) remember(key, { start, texts })
  }
  return (
    <>
      <small>Неделя {span(start)}</small>
      <WorkMap count={count} chosen={rows.map((row) => row.id)} />
      <div className="legend">
        <span>
          <i className="main" />
          от {SETS} подходов
        </span>
        <span>
          <i className="help" />
          от {SMALL}
        </span>
        <span>
          <i />
          меньше {SMALL}
        </span>
      </div>
      <Verdict>
        {weak.length
          ? `Мало подходов: ${names(weak)}.`
          : short.length
            ? `За неделю мало: ${names(short)}.`
            : `Ничего не отстаёт. Меньше всех: ${names(rows)}.`}
      </Verdict>
      <ul className="helper-steps">
        {rows.map((row) => {
          const done = added[row.id]
          const { name, text } = done ?? row.step ?? {}
          return (
            <li key={row.id} className="helper-step">
              <h4>
                {row.name}
                <small>
                  {row.short
                    ? `${sets(row.count)}, нужно от ${row.need}`
                    : `${sets(row.count)} за неделю`}
                </small>
              </h4>
              {row.enough && !done && (
                <p>В плане {sets(row.plan)}, этого хватит. Сделай тренировку целиком.</p>
              )}
              {name && (
                <div>
                  <span className="helper-thing">
                    <Thumb item={findExercise(name)} name={name} />
                  </span>
                  <p>{text}</p>
                </div>
              )}
              {done ? (
                <p className="coach-done" role="status">
                  <Check />
                  Стоит в плане
                </p>
              ) : (
                row.step && (
                  <button className="primary full" disabled={busy} onClick={() => put(row)}>
                    {row.step.button}
                  </button>
                )
              )}
            </li>
          )
        })}
      </ul>
      <ErrorMsg value={error} />
      {!planned && (
        <Missing of="plan" button="Составить план недели" act={() => hands.open('maker')}>
          Упражнения для этих мышц ставятся в план недели, а его пока нет.
        </Missing>
      )}
    </>
  )
}

function Lacks({ items, goals, today, hands }) {
  const found = useMemo(() => lacks(items, goals, today), [items, goals, today])
  // A written food changes the week at once. The answer stays while it is open.
  const [kept, keep] = useState(null)
  const [eaten, write] = useState([])
  const { busy, error, save } = useSave()
  const { missing, low, high, full, all, foods, where, days: counted } = kept ?? found
  if (missing)
    return (
      <>
        <Basket foods={[]} />
        <Verdict>
          {missing === 'person' ? 'Норма зависит от пола и возраста.' : 'Корзина пока пустая.'}
        </Verdict>
        {missing === 'person' ? (
          <Missing of="aim" button="Указать пол и возраст" act={() => hands.open('norm')}>
            Без них не видно, чего мало.
          </Missing>
        ) : (
          <Missing of="meal" button="Записать еду" act={hands.build}>
            {missing === 'names'
              ? 'Продукты в записях не узнаны. Собери одно блюдо из продуктов.'
              : 'Нужен хотя бы один день с едой за последнюю неделю.'}
          </Missing>
        )}
      </>
    )
  async function eat({ gives, ...food }) {
    keep(kept ?? found)
    const meal = { ...food, meal: mealNow(), type: 'meals', date: today }
    if (await save(() => hands.write(meal, null, crypto.randomUUID()))) write([...eaten, food.name])
  }
  const Name = ({ n }) => n.name.replace(/ \(.*/, '')
  return (
    <>
      {low.length ? (
        <>
          <Verdict>
            {low[0].is === 'low' ? 'Меньше всего в еде:' : 'Почти всё набрано, чуть мало:'}
          </Verdict>
          <ul className="helper-low">
            {low.map(({ n, part }, i) => (
              <li key={n.key}>
                <Filling of={LOOK[n.key]} part={part} order={i} />
                <b>
                  <Name n={n} />
                </b>
                <small>{num(Math.round(part * 100))}&nbsp;% нормы</small>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <Basket foods={full.map((key) => LOOK[key])} />
          <Verdict>Всё набрано.</Verdict>
        </>
      )}
      {high.map(({ n }) => (
        <TooMuch key={n.key} n={n}>
          Так выходит в среднем за день. {facts[n.key].much}
        </TooMuch>
      ))}
      {foods.length > 0 && (
        <>
          <h4>Что добавить</h4>
          <AddFoods {...{ foods, eat, busy, eaten }} />
        </>
      )}
      {where.map(({ n, foods }) => (
        <div key={n.key} className="helper-step">
          <h4>
            <Name n={n} />
          </h4>
          <Foods foods={foods} unit={n.unit} />
        </div>
      ))}
      <ErrorMsg value={error} />
      <small>
        Набрано {full.length} из {all}, в среднем за день. Дней с едой: {counted}.
      </small>
      {low.some(({ gap }) => gap) && (
        <small>Для части продуктов данных нет, на деле может быть больше.</small>
      )}
      <small>Это оценка по еде, а не анализ и не совет врача.</small>
    </>
  )
}

// The exercises of a training as drawings. `aim` tells the numbers of the plan.
const Lifts = ({ names, aim }) => (
  <ul className="helper-lifts">
    {names.map((name) => {
      const lift = aim(name)
      return (
        <li key={name}>
          {lift?.part ? (
            <PartThumb kind={lift.part} name={name} />
          ) : (
            <Thumb item={findExercise(name)} name={name} />
          )}
          <b>{name}</b>
          {lift && <small>{amount(lift) + (lift.pair ? ', суперсет' : '')}</small>}
        </li>
      )
    })}
  </ul>
)
const inDay = (day) => (name) => day.lifts.find((lift) => lift.name === name)

function Ahead({ ahead: { date, day }, items, today }) {
  const names = day.lifts.map(({ name }) => name)
  const still = tired(names, items, date)
  return (
    <>
      <p>
        Следующая {onDay(date, today)}: «{day.name}».
      </p>
      <Lifts names={names} aim={inDay(day)} />
      <div className="helper-step helper-rest">
        <h4>{still.length ? `К ней ещё не отдохнут: ${named(still)}` : 'К ней мышцы отдохнут'}</h4>
        <RestMap items={items} date={today} />
      </div>
    </>
  )
}

function Today({ items, goals, today, day, hands }) {
  const look = useOutfit()
  const { queue, name, entries, schedule, offer, aim } = day
  const is = training({ queue, entries, schedule, offer })
  if (is.kind === 'today') {
    const { next, open, left, started } = is
    const part = aim(next)?.part
    const move = part && moveOf(next, part)
    const item = look(next)
    const rest = left.filter((other) => other !== next)
    const done = queue.length - left.length
    return (
      <>
        <div className="helper-scene">
          {move ? <Moves id={move} bare /> : item ? <Figure item={item} /> : <Thumb name={next} />}
        </div>
        <Verdict>{name || groupNames(queue.map((name) => ({ name }))) || next}</Verdict>
        <p>
          {next}
          {aim(next) && `, ${amount(aim(next))}`}
        </p>
        <button className="primary full" onClick={() => (open ? hands.edit(open) : hands.launch(next))}>
          {started ? 'Продолжить' : 'Начать'}
          <small>{next}</small>
          <ArrowRight />
        </button>
        {rest.length > 0 && (
          <>
            <h4>Дальше</h4>
            <Lifts names={rest} aim={aim} />
          </>
        )}
        {done > 0 && (
          <small>
            Сделано {done} из {queue.length}
          </small>
        )}
      </>
    )
  }
  if (is.kind === 'offer') {
    const still = tired(offer.names, items, today)
    const button = (
      <button className="primary full" onClick={offer.start}>
        {offer.action}
        <ArrowRight />
      </button>
    )
    if (is.ahead && restsToday(goals, today)) {
      const { date, day: next } = is.ahead
      return (
        <>
          <Verdict>
            Следующая {onDay(date, today)}: «{next.name}».
          </Verdict>
          <Lifts names={next.lifts.map(({ name }) => name)} aim={inDay(next)} />
          <div className="helper-step">
            <h4>
              {offer.title}
              <small>{offer.note}</small>
            </h4>
            <p>
              {still.length
                ? `Ещё не сделана. Пока отдыхают: ${named(still)}.`
                : 'Ещё не сделана. Мышцы для неё отдохнули, можно сегодня.'}
            </p>
            {button}
          </div>
        </>
      )
    }
    return (
      <>
        <Verdict>{offer.title ?? groupNames(offer.names.map((name) => ({ name })))}</Verdict>
        <p>{offer.note}</p>
        <Lifts names={offer.names} aim={aim} />
        {button}
        <div className="helper-step helper-rest">
          <h4>{still.length ? `Ещё отдыхают: ${named(still)}` : 'Мышцы для неё отдохнули'}</h4>
          <RestMap items={items} date={today} />
        </div>
      </>
    )
  }
  if (is.kind === 'plan')
    return (
      <>
        <RestDay />
        <Verdict>Плана пока нет.</Verdict>
        <Missing of="plan" button="Составить план недели" act={() => hands.open('maker')}>
          Выбери дни недели, и ответ будет здесь каждый день.
        </Missing>
        <button className="secondary full" onClick={hands.start}>
          Начать без плана
        </button>
      </>
    )
  return (
    <>
      <RestDay />
      <Verdict>{is.kind === 'done' ? 'На сегодня всё сделано.' : 'Сегодня отдых.'}</Verdict>
      {is.ahead && <Ahead {...{ items, today }} ahead={is.ahead} />}
    </>
  )
}

const ANSWERS = {
  eat: Eat,
  week: ({ coach, hands }) => (
    <>
      <small>Неделя {span(coach.answer.start)}</small>
      <CoachPage coach={coach} close={hands.close} />
    </>
  ),
  summer: ToSummer,
  muscles: Lagging,
  vitamins: Lacks,
  training: Today,
}

// The tile grows into the paper of the answer, the answer itself appears on it.
function Paper({ id, from, children }) {
  const paper = useRef(null),
    body = useRef(null)
  useLayoutEffect(() => {
    paper.current.closest('.inner').scrollTop = 0
    body.current.focus({ preventScroll: true })
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const to = paper.current.getBoundingClientRect()
    const ease = 'cubic-bezier(0.22, 1, 0.36, 1)'
    if (from && to.width && to.height)
      paper.current.animate(
        [
          {
            transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
          },
          { transform: 'none' },
        ],
        { duration: 340, easing: ease },
      )
    body.current.animate(
      [
        { opacity: 0, transform: 'translateY(10px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 260, delay: from ? 120 : 0, easing: ease, fill: 'backwards' },
    )
  }, [])
  return (
    <div className={'helper-answer tone-' + id}>
      <div className="helper-paper" ref={paper} />
      <div className="helper-body" ref={body} tabIndex={-1} role="region" aria-labelledby="heading">
        {children}
      </div>
    </div>
  )
}

// What the conversation takes from here for its own answers.
const FOR_TALK = { ...ANSWERS, Lifts, inDay }

// Six questions as drawn tiles and a field for all others. `asked` is the open answer or the talk, `pick`
// opens another one or, without an id, the tiles again. `first` is a question from the page of the day.
export default function Helper({ asked, pick, first, id, items, goals, today, ready, ...rest }) {
  const { claude, connect, online, day, hands, coach } = rest
  const from = useRef(null),
    left = useRef(null)
  const talk = talkOf(id ?? 'demo', !id)
  const turns = useTalk(talk)
  // A question that came before the diary was read.
  const [waits, wait] = useState(null)
  const place = {
    diary: { goals, items, today, hour: new Date().getHours() },
    ...{ claude, online, id, day, coach, whole: ready.summer },
    ...{ minor: young(goals.about), account: id },
  }
  const ask = (text, more) => {
    from.current = left.current = null
    if (ready.eat) talk.ask(text, place, more)
    else wait({ text, more })
    if (asked !== 'talk') pick('talk')
  }
  // What another app has shared: a day of food goes to its card, everything else waits in the field.
  const [given, give] = useState(null)
  useEffect(() => {
    if (!first || first.asked) return
    first.asked = true
    const { text, shared, photo, ate } = first
    if (shared && (photo || !readPasted(text, place.diary))) give({ text, photo })
    else ask(text, { ate })
  }, [first])
  useEffect(() => {
    if (!waits || !ready.eat) return
    wait(null)
    talk.ask(waits.text, place, waits.more)
  }, [waits, ready.eat])
  // The answer is one step in the history of the browser, so its back button leads to the tiles.
  useEffect(() => {
    if (!asked) return
    history.scrollRestoration = 'manual'
    history.pushState({ helper: asked }, '')
    const back = () => pick()
    window.addEventListener('popstate', back)
    return () => {
      window.removeEventListener('popstate', back)
      // Closed or left by a button: the step goes as well.
      if (history.state?.helper) history.back()
    }
  }, [asked])
  // Back on the tiles the page stands where it stood.
  useLayoutEffect(() => {
    if (asked || !left.current) return
    const tile = document.getElementById('ask-' + left.current.id)
    if (tile) tile.closest('.inner').scrollTop = left.current.top
    tile?.focus({ preventScroll: true })
  }, [asked])
  function open(next, tile) {
    from.current = tile.getBoundingClientRect()
    left.current = { id: next, top: tile.closest('.inner').scrollTop }
    pick(next)
  }
  const bar = (
    <AskBar
      dock
      given={given}
      send={(text, image) => ask(text, { image })}
      busy={turns.at(-1)?.busy}
      stop={talk.stop}
      photo={claude && online && !place.minor && preparePhoto}
    />
  )
  const notYet = (
    <p>
      {online
        ? 'Загружаю дневник…'
        : 'Дневник ещё не загружен. Открой Gymd с интернетом, дальше ответы работают и без него.'}
    </p>
  )
  if (asked === 'talk')
    return (
      <div className="helper">
        <Conversation {...{ talk, place, hands, ask, connect }} answers={FOR_TALK} />
        {waits && (
          <div className="talk">
            <p className="talk-me" translate="no">
              {waits.text}
            </p>
            <div className="talk-it tone-muscles">{notYet}</div>
          </div>
        )}
        {bar}
      </div>
    )
  const Answer = ANSWERS[asked]
  if (Answer)
    return (
      <div className="helper">
        <Paper key={asked} id={asked} from={from.current}>
          {ready[asked] ? <Answer {...{ items, goals, today, id, day, hands, coach }} /> : notYet}
        </Paper>
        {bar}
      </div>
    )
  return (
    <div className="helper">
      {turns.length > 0 && (
        <button className="helper-back" onClick={() => pick('talk')}>
          <MessagesSquare />
          <span>
            <b>Вернуться к разговору</b>
            <small translate={turns.at(-1).chip ? undefined : 'no'}>{turns.at(-1).me}</small>
          </span>
          <ArrowRight />
        </button>
      )}
      <Tiles
        {...{ items, goals, today, open }}
        list={questionsFor(goals.about?.aim)}
        next={day.queue[0]}
      />
      <div className="helper-more">
        {claude && !place.minor && <small>{SENT_WITH_QUESTION}</small>}
        {turns.length > 0 && (
          <button className="text-btn" onClick={talk.clear}>
            <Trash2 />
            Удалить разговор
          </button>
        )}
        {!claude && connect && (
          <button className="text-btn" onClick={connect}>
            <KeyRound />
            Подключить Claude
          </button>
        )}
        <AskTable />
        <button className="text-btn" onClick={() => hands.open('plan')}>
          <ListPlus />
          Вставить список дел
        </button>
      </div>
      {bar}
    </div>
  )
}
