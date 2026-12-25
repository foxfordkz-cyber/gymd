import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, RotateCcw, X } from 'lucide-react'
import { Sources, plain, wordsOf } from './CardWords'
import { HealthAsk } from './HealthSheet'
import { Dial, Glass, Moon, Peak, Person } from './Scenes'
import Strength from './Strength'
import Thumb from './Thumb'
import { ErrorMsg } from './Tools'
import { LIFTS, follow, outcome, ruleOf, runOf, weeksOf } from './cardFollow'
import { loadCards, loadedCards } from './cardLoad'
import {
  SLOTS,
  again,
  coachOnLift,
  finish,
  mustStayCalm,
  offers,
  raises,
  stopped,
  take,
  thisWeek,
  tick,
} from './cardWeek'
import { findExercise } from './catalog'
import { answerNow } from './coachNow'
import { Food } from './foodArt'
import { fmt, lasting, num, recall, remember } from './day'
import { plural } from './gym'
import { flagsOf, needsHealth } from './health'
import { ONLY_WORDS } from './pickCard'
import { shortDays, weekday } from './schedule'
import { SKILLS } from './signals'
import { takeBack, undoable } from './undo'
import { PLACES } from './wellbeing'

// THE DRAWING: every kind of task has its own thing that fills up.

// A plate of a barbell, only for exercises.
const Disc = ({ full }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="22" className={full ? 'disc filled' : 'disc'} />
    <circle cx="24" cy="24" r="15" className="disc-ring" />
    <circle cx="24" cy="24" r="4.5" fill="#fff" stroke="#c5cad1" />
  </svg>
)
const FOODS = {
  ...{ protein: 'chicken', meals: 'curd', greens: 'salad', fibre: 'buckwheat', calcium: 'yogurt' },
  ...{ iron: 'steak', fish: 'fish', salt: 'soup', sweets: 'chocolate', kcal: 'plov', logged: 'meal' },
  weekend: 'pastry',
}
const Dinner = ({ by }) => (
  <span className="food-pic">
    <Food of={FOODS[by] ?? 'plov'} />
  </span>
)
const Dish = ({ full, by }) => (
  <span className={'dish'} aria-hidden="true">
    {full && <Dinner by={by} />}
  </span>
)
const Scale = ({ full }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <rect x="4" y="6" width="40" height="38" rx="9" className={full ? 'scale filled' : 'scale'} />
    <path d="M12 24a12 12 0 0124 0z" fill="#fff" />
    {full && <path d="M24 24l5-8" stroke="#d9303c" strokeWidth="2.6" strokeLinecap="round" />}
  </svg>
)
const Tap = ({ full }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="21" className={full ? 'tap filled' : 'tap'} />
    {full && (
      <path
        d="M15 25l6.5 6.5L34 18"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )}
  </svg>
)
const Thing = ({ by, full, id }) => {
  if (LIFTS.includes(by)) return <Disc full={full} />
  if (by === 'sleep')
    return (
      <span className="night-disc">
        <Moon part={full ? 1 : 0} />
      </span>
    )
  if (by === 'water') return <Glass id={'task-' + id} full={full ? 1 : 0} />
  if (['steps', 'walkMore', 'cardio'].includes(by)) return <Peak part={full ? 1 : 0} />
  if (by === 'weigh') return <Scale full={full} />
  if (by in FOODS) return <Dish full={full} by={by} />
  return <Tap full={full} />
}
// Trainings and weigh-ins have no fixed weekday, so only their number is drawn. A thing of every day
// stands under its weekday.
const LOOSE = ['lift', 'training', 'cardio', 'weigh', 'fish', 'weekend']
function Things({ progress, id }) {
  const { rule, cells, need, made } = progress
  const loose = LOOSE.includes(rule.by) || (rule.by === 'tap' && need < 5)
  const list = loose
    ? Array.from({ length: need }, (_, i) => ({ state: i < made ? 'done' : 'ahead', key: i }))
    : cells.map((cell) => ({ ...cell, key: cell.date }))
  return (
    <ul
      className={`task-things ${loose ? '' : 'daily'}${rule.by === 'lift' ? 'on-bar' : ''}`}
      aria-hidden="true"
    >
      {list.map(({ state, date, key }, i) => (
        <li key={key} data-state={state} style={{ '--order': i }}>
          <Thing by={rule.by} full={state === 'done'} id={id + key} />
          {date && <small>{shortDays[weekday(date)]}</small>}
        </li>
      ))}
    </ul>
  )
}

// The picture of a task nobody took yet.
const Walk = () => (
  <svg viewBox="-24 -44 48 48" aria-hidden="true">
    <circle cx="13" cy="-32" r="6" fill="#f7b04a" />
    <path d="M-24-2h48v6h-48z" fill="#dc9a5e" />
    <g transform="translate(-3 -3)">
      <Person />
    </g>
  </svg>
)
export function Picture({ card, lift, kg }) {
  const { by } = ruleOf(card)
  const skill = card.when.find(({ signal }) => signal === 'wants')?.value
  const name = lift ?? card.task.exercise ?? SKILLS[skill]
  if (name && !['cardio', 'tap'].includes(by)) return <Thumb item={findExercise(name)} name={name} />
  if (by === 'weigh') return <Dial kg={kg} goal={null} />
  // Pain, illness and pregnancy get no exercise as a picture.
  const calm = card.task.kind === 'rest' || (by === 'tap' && card.id.startsWith('recovery-'))
  if (['steps', 'walkMore', 'cardio'].includes(by) || calm) return <Walk />
  if (by === 'sleep' || card.area === 'sleep')
    return (
      <span className="night-disc">
        <Moon part={1} />
      </span>
    )
  if (by === 'water') return <Glass id={'offer-' + card.id} full={0.8} />
  if (by in FOODS || card.task.kind === 'food' || card.id.startsWith('food-')) return <Dinner by={by} />
  return <Thumb item={findExercise(name ?? 'Отжимания')} name={name ?? 'Отжимания'} />
}

const DAYS = [
  'protein',
  'kcal',
  'meals',
  'logged',
  'fibre',
  'greens',
  'calcium',
  'iron',
  'salt',
  'sweets',
  'water',
  'sleep',
  'steps',
  'walkMore',
]
function Often({ card }) {
  const { by, need } = ruleOf(card)
  const weeks = weeksOf(card)
  return (
    <p className="task-often">
      {`${need} ${DAYS.includes(by) ? plural(need, 'день', 'дня', 'дней') : plural(need, 'раз', 'раза', 'раз')} в неделю, ${weeks} ${plural(weeks, 'неделя', 'недели', 'недель')}`}
    </p>
  )
}
export const Amount = ({ amount: { sets, reps, kg, timed } }) => (
  <b className="task-amount">
    {sets} × {timed ? lasting(reps) : reps}
    {kg > 0 && `, ${num(kg)} кг`}
  </b>
)

export function useTap() {
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const tap = (act) => async () => {
    lock(true)
    err('')
    try {
      await act()
    } catch (e) {
      if (alive.current) err(e.message)
    } finally {
      if (alive.current) lock(false)
    }
  }
  return { busy, error, tap }
}

// `unsure`: this card is not for everybody and nobody has asked yet. Then the tap asks first.
function Offer({ offer, kg, unsure, about, accept, other, off }) {
  const { card, lift, amount, plan, more } = offer
  const words = wordsOf(card)
  const { busy, error, tap } = useTap()
  const [asks, ask] = useState(false)
  return (
    <section className="card week-task" aria-labelledby={'task-' + card.id}>
      <div className="card-head">
        <h2>Задача недели</h2>
        {lift && <small>{lift}</small>}
      </div>
      <div className="task-top">
        <span className="task-picture">
          <Picture card={card} lift={lift} kg={kg} />
        </span>
        <div>
          <h3 id={'task-' + card.id} translate="no">
            {words.title}
          </h3>
          <Often card={card} />
        </div>
      </div>
      <p translate="no">{words.say}</p>
      {amount && (
        <p className="task-yours">
          <span>Твои числа</span>
          <Amount amount={amount} />
        </p>
      )}
      <p className="task-why" translate="no">
        {words.why}
      </p>
      <dl className="task-goal">
        <dt>Засчитано, когда</dt>
        <dd translate="no">{plain(words.success)}</dd>
      </dl>
      {plan && (
        <small className="task-plan">
          {plan.to
            ? `В плане станет ${plan.to.sets} × ${plan.to.reps} вместо ${plan.from.sets} × ${plan.from.reps}.`
            : 'В плане это упражнение станет первым.'}
        </small>
      )}
      {asks && unsure ? (
        <HealthAsk about={about} busy={busy} answer={(health) => tap(() => accept(health))()} />
      ) : (
        <div className="task-buttons">
          <button
            className="primary full"
            disabled={busy}
            onClick={unsure ? () => ask(true) : tap(() => accept())}
          >
            Взять в план
          </button>
          {more && (
            <button className="secondary" disabled={busy} onClick={tap(other)}>
              Другая
            </button>
          )}
          <button className="secondary" disabled={busy} onClick={tap(off)}>
            Убрать
          </button>
        </div>
      )}
      <ErrorMsg value={error} />
      <Sources card={card} />
    </section>
  )
}

const setText = ({ kg, reps }, timed) =>
  (kg > 0 ? `${num(kg)} кг × ` : '') + (timed ? lasting(reps) : String(reps))

// Why a taken task is silent today.
const WAITS = {
  rest: 'Сейчас важнее отдых, задача подождёт.',
  coach: 'Про это упражнение сейчас говорит тренер, задача подождёт.',
  fast: 'Во время Оразы эта задача подождёт.',
  closed: 'С твоими ответами о здоровье эта задача не подходит, её лучше убрать.',
}

function Running({ run, card, items, saved, today, waits, act }) {
  const words = wordsOf(card)
  const { busy, error, tap } = useTap()
  const [open, show] = useState(false)
  const [said, say] = useState(null)
  const progress = useMemo(
    () => follow(card, run, items, saved, today),
    [card, run, items, saved, today],
  )
  const { rule, week, weeks, over, made, need, total, asked, before, after, timed } = progress
  const reason = waits ?? (progress.paused ? 'rest' : null)
  const result = over ? (said ?? outcome(card, progress)) : null
  const ticked = run.ticks?.includes(today)
  return (
    <section className={'card week-task on-going'} aria-labelledby={'task-' + card.id}>
      <div className="card-head">
        <h2>Задача недели</h2>
        <small>
          {over ? 'Срок вышел' : weeks > 1 ? `Неделя ${week} из ${weeks}` : `До ${fmt(progress.end)}`}
        </small>
      </div>
      <h3 id={'task-' + card.id} translate="no">
        {words.title}
      </h3>
      {run.name && <small className="task-lift">{run.name}</small>}
      {reason && !over ? (
        <p>{WAITS[reason]}</p>
      ) : (
        <>
          {!over && <Things progress={progress} id={card.id} />}
          <p className="task-count">
            <b>{over ? `${total} из ${asked}` : `${Math.min(made, need)} из ${need}`}</b>
            <span>{over ? 'за весь срок' : 'на этой неделе'}</span>
          </p>
          {before && (
            <p className="task-result">
              <span>Было {setText(before, timed)}</span>
              {after && (
                <>
                  <ArrowRight />
                  <b>{over ? `стало ${setText(after, timed)}` : `сейчас ${setText(after, timed)}`}</b>
                </>
              )}
            </p>
          )}
          {rule.by === 'tap' && !over && (
            <button
              className={ticked ? 'secondary full' : 'primary full'}
              aria-pressed={!!ticked}
              disabled={busy}
              onClick={tap(() => act.tick(card.id))}
            >
              {ticked && <Check />}
              {ticked ? 'Сегодня сделано' : 'Отметить за сегодня'}
            </button>
          )}
        </>
      )}
      {result && (
        <div className={'task-verdict ' + result} role="status">
          {result === 'ask' ? (
            <>
              <b>Вышло так?</b>
              <p translate="no">{plain(words.success)}</p>
              <div className="task-buttons">
                <button className="primary" onClick={() => say('worked')}>
                  Да
                </button>
                <button className="secondary" onClick={() => say('not')}>
                  Пока нет
                </button>
              </div>
            </>
          ) : (
            <>
              <b>
                {result === 'worked'
                  ? 'Получилось'
                  : result === 'few'
                    ? 'Сделано мало, судить рано'
                    : 'Пока не вышло'}
              </b>
              <small>{result === 'worked' ? 'Следующий шаг' : 'Попробуй легче'}</small>
              <p translate="no">{plain(result === 'worked' ? words.next : words.else)}</p>
              <div className="task-buttons">
                <button
                  className="primary"
                  disabled={busy}
                  onClick={tap(() => act.finish(card.id, result === 'worked' ? 'worked' : 'not'))}
                >
                  Понятно
                </button>
                {result !== 'worked' && (
                  <button className="secondary" disabled={busy} onClick={tap(() => act.again(card.id))}>
                    <RotateCcw />
                    Ещё раз
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
      <ErrorMsg value={error} />
      {!result && (
        <button className="text-btn" aria-expanded={open} onClick={() => show(!open)}>
          {open ? 'Свернуть' : 'Что делать'}
        </button>
      )}
      {open && !result && (
        <div className="task-more">
          <p translate="no">{words.say}</p>
          <p className="task-why" translate="no">
            {words.why}
          </p>
          <dl className="task-goal">
            <dt>Дневник смотрит</dt>
            <dd translate="no">{plain(words.measure)}</dd>
            <dt>Засчитано, когда</dt>
            <dd translate="no">{plain(words.success)}</dd>
          </dl>
          <button className="text-btn" disabled={busy} onClick={tap(() => act.drop(card.id))}>
            <X />
            Убрать задачу
          </button>
          <Sources card={card} />
        </div>
      )}
    </section>
  )
}

// Nothing to take and nothing to count: a doctor decides. Without a card for it one sentence stands here.
const ForDoctor = ({ card, off }) => {
  const words = card && wordsOf(card)
  return (
    <section className="card week-task" aria-label="Сначала врач">
      {card ? (
        <>
          <h3 translate="no">{words.title}</h3>
          <p translate="no">{words.say}</p>
          <p className="task-why" translate="no">
            {words.why}
          </p>
          <Sources card={card} />
        </>
      ) : (
        <p>Про еду и вес сейчас лучше спросить врача: он учтёт то, чего дневник не видит.</p>
      )}
      <button className="text-btn" onClick={off}>
        Понятно
      </button>
    </section>
  )
}

// No card about a joint opens without this answer.
function AskPain({ pain, feel }) {
  const { busy, error, tap } = useTap()
  return (
    <section className="card week-task" aria-labelledby="ask-pain">
      <h3 id="ask-pain">{`${PLACES[pain.place].name}: насколько сильно болит?`}</h3>
      <Strength busy={busy} choose={(painLevel) => tap(() => feel({ date: pain.date, painLevel }))()} />
      <ErrorMsg value={error} />
    </section>
  )
}

// Once in the month of Ramadan, by the calendar of the phone.
function AskFasting({ month, save }) {
  const { busy, error, tap } = useTap()
  return (
    <section className="card week-task" aria-labelledby="ask-fasting">
      <h3 id="ask-fasting">Держишь Оразу?</h3>
      <p>
        До {fmt(month.until)} уберу советы про еду, воду и кофе днём. Последний день можно поменять:
        меню, «Здоровье и Ораза».
      </p>
      <div className="task-buttons">
        <button className="primary" disabled={busy} onClick={tap(() => save(month))}>
          Да
        </button>
        <button className="secondary" disabled={busy} onClick={tap(() => save({ ...month, off: true }))}>
          Нет
        </button>
      </div>
      <ErrorMsg value={error} />
    </section>
  )
}

// One card at a time, on the day and under «Прогресс». The next one comes with a tap and stays for the week.
export default function WeekTask({ items: now, ...props }) {
  // A glass of water is drawn at once, the choice of the cards follows it.
  return <Tasks items={useDeferredValue(now)} {...props} />
}
function Tasks({ items, saved, goals, today, id, hands }) {
  const [all, fill] = useState(loadedCards)
  const [kept, keep] = useState(() => (id ? recall('cards-' + id, null) : null))
  useEffect(() => {
    let active = true
    if (!all)
      loadCards().then(
        (next) => active && fill(next),
        () => {},
      )
    return () => {
      active = false
    }
  }, [all])
  const told = useMemo(() => answerNow({ items, goals, today, id }), [items, goals, today, id])
  const found = useMemo(
    () => all && offers({ items, saved, today, files: all.files, told, kept }),
    [all, items, saved, today, told, kept],
  )
  const save = (next) => {
    keep(next)
    if (id) remember('cards-' + id, next)
  }
  const now = thisWeek(kept, today)
  // Tasks that were taken stand first. A card that is gone from the files is no task any more, food for
  // somebody who should see a doctor neither.
  const runs = found
    ? (saved.cards?.on ?? []).flatMap((run) => {
        const card = all.cardById.get(run.id)
        return card && !(found.doctor && all.files.food.includes(card)) ? [{ run, card }] : []
      })
    : []
  // An older server keeps no strength of pain, so it is not asked for.
  const order = found ? found.order.filter((slot) => slot !== 'pain' || hands.feel) : []
  // A card that was put away does not bring the next one by itself.
  const gone = runs.length + now.off.length
  const room = Math.max(found?.first ? 1 : 0, 1 + (now.extra ?? 0) - gone)
  const visible = order.slice(0, room)
  // Only what stands on the page counts as shown and rests for four weeks afterwards.
  const seen =
    found &&
    SLOTS.map(
      (slot) => visible.includes(slot) && found[slot] && [slot, found[slot].card.id, found[slot].lift],
    )
  const key = JSON.stringify(seen)
  // The same two cards stay all week, whatever the diary says tomorrow.
  useEffect(() => {
    if (!found) return
    const next = { ...now, shown: { ...now.shown } }
    let changed = kept?.week !== now.week
    for (const row of seen) {
      if (!row) continue
      const [slot, card, lift] = row
      if (next[slot]?.id !== card) changed = true
      next[slot] = { id: card, lift }
      next.shown[card] = now.week
    }
    if (changed) save(next)
  }, [key, now.week])
  if (!found) return null

  const { signals } = found
  const kg = items.findLast((e) => e.type === 'weight' && e.kg)?.kg
  const calm = mustStayCalm({ items, saved, today, person: signals.person, told })
  const act = {
    tick: (card) => hands.saveGoals(tick(saved, card, today)),
    again: (card) => hands.saveGoals(again(saved, card, today)),
    finish: (card, how) => hands.saveGoals(finish(saved, card, how, today)),
    // A plan that this task changed goes back with it.
    drop: async (card) => {
      const undo = now.undo?.id === card && undoable(now.undo, goals, today) ? now.undo : null
      await hands.saveGoals(finish(saved, card, 'no', today))
      if (undo) await takeBack(undo, goals, today, hands)
    },
  }
  // With an answer about the health that closes this card only the answer is saved: another card comes.
  const accept = (offer) => async (answer) => {
    const { card, lift, plan, signals } = offer
    const health = answer && { ...answer, date: today }
    const known = { ...saved, ...(health && { health }) }
    const fits = !stopped(card, { person: { flags: flagsOf(known) } }, known, today)
    await hands.saveGoals({
      ...(health && { health }),
      ...(fits && take(saved, runOf(card, lift, signals.stepsPerDay, items, today))),
    })
    if (!plan || !fits) return
    save({
      ...now,
      undo: { kind: 'week', id: card.id, week: goals.week, since: goals.weekSince, now: plan.week },
    })
    await hands.saveWeek(plan.week)
  }
  const other = (offer) => () => hands.saveGoals(finish(saved, offer.card.id, 'no', today))
  const off = (slot) => async () => save({ ...now, off: [...now.off, slot] })

  const running = runs.map(({ run, card }) => {
    const waits =
      stopped(card, signals, saved, today) ??
      (calm && raises(card) ? 'rest' : coachOnLift(told, card, run.name) ? 'coach' : null)
    return <Running key={run.id + run.since} {...{ run, card, items, saved, today, waits, act }} />
  })
  const place = {
    pain: () => <AskPain key="pain" pain={found.pain} feel={hands.feel} />,
    fasting: () => (
      <AskFasting key="fasting" month={found.fasting} save={(fasting) => hands.saveGoals({ fasting })} />
    ),
    doctor: () => <ForDoctor key="doctor" card={found.advice} off={off('doctor')} />,
  }
  const offer = (slot) => {
    const { card } = found[slot]
    if (ONLY_WORDS.includes(card.id)) return <ForDoctor key={card.id} card={card} off={off(slot)} />
    return (
      <Offer
        key={slot + found[slot].card.id}
        offer={found[slot]}
        kg={kg}
        unsure={needsHealth(found[slot].card, saved)}
        about={saved.about}
        accept={accept(found[slot])}
        other={other(found[slot])}
        off={off(slot)}
      />
    )
  }
  return (
    <div className="week-tasks">
      {running}
      {visible.map((slot) => (place[slot] ? place[slot]() : offer(slot)))}
      {order.length > visible.length && (
        <button className="text-btn" onClick={() => save({ ...now, extra: gone + visible.length })}>
          Ещё одна задача
        </button>
      )}
    </div>
  )
}
