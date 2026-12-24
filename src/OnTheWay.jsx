import React, { useMemo, useState } from 'react'
import { ErrorMsg } from './Tools'
import WayRoad from './WayRoad'
import { PaceWords, goalName } from './GoalDay'
import { num } from './day'
import { dayName, planOn } from './deadline'
import { standing } from './standing'

function sentence(at, a, today) {
  const { state, off, aim, need, offer, until, kg, goal } = at
  const slow = aim === 'lose' ? off > 0 : off < 0
  if (a.rapid) return null
  if (state === 'none') return `Здесь появится твоё место. Не хватает взвешиваний: ${need}.`
  if (state === 'there') {
    // The check of the norm has its own button for this, otherwise the norm would stay as it was.
    if (a.proposal) return 'Цель достигнута, дальше остаётся держать вес.'
    return until === today
      ? 'Сегодня день цели, и она достигнута. Чтобы держать вес, выбери новую цель: норма пересчитается.'
      : 'Цель достигнута. Чтобы держать вес, выбери новую цель: норма пересчитается.'
  }
  if (state === 'today') {
    if (aim === 'keep') return 'Сегодня последний день срока. Вес можно держать дальше.'
    if (!kg) return 'Сегодня день цели. Взвесься, и увидишь, где ты.'
    return `Сегодня день цели. Осталось ${num(Math.abs(kg - goal))} кг, путь можно продолжить.`
  }
  if (state === 'over')
    return aim === 'keep'
      ? 'Срок прошёл. Вес можно держать дальше.'
      : `${dayName(until, today)} уже позади, а путь продолжается.`
  if (state === 'out') return 'Вес три недели держится в стороне от цели.'
  // The check of the norm has its own words and its own button below.
  if (a.proposal) return null
  if (state === 'floor') return offer && 'При наименьшей норме цель выйдет позже, и это нормально.'
  if (state === 'behind' && offer) return 'Три недели вес идёт медленнее плана, это не страшно.'
  if (state === 'ahead' && offer) return 'Три недели впереди плана, цель может быть раньше.'
  if (state === 'on') return aim === 'keep' ? 'Вес держится.' : 'Всё идёт по плану.'
  return slow
    ? 'Чуть позади плана. Неделя ничего не решает.'
    : 'Чуть впереди плана. Неделя ничего не решает.'
}

// The page of the goal while it has a date: the planned way and the place on it.
export default function OnTheWay({ items, goals, today, a, save, edit }) {
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  const at = useMemo(() => standing(items, goals, today, a), [items, goals, today, a])
  if (!at) return null
  const { aim, from, until, goal, kg, place, part, state, offer } = at
  const start = planOn(goals, from)
  const says = sentence(at, a, today)
  // The place by the plan. From the day of the goal on there is none, the flag stands there.
  const ended = ['today', 'over'].includes(state)
  const due = aim === 'keep' || !kg || state === 'there' || ended ? null : part
  // A date that came without a new one to offer, a kept weight that moved away, and a goal that is there
  // while nothing else asks about the norm: it is still the one of the way.
  const ask = !offer && (ended || state === 'out' || (state === 'there' && !a.proposal))
  async function move() {
    lock(true)
    err('')
    try {
      await save(offer)
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  return (
    <div className="way-card way-now-card">
      <WayRoad from={from} to={until} change={goal - start} place={place} due={due} />
      <div className="way-says">
        <strong>{goalName(aim, goal, until, today)}</strong>
        {aim !== 'keep' && !ended && (
          <p>
            {/* Counted from the start of the way, so the words stay those of the form. */}
            <PaceWords kg={start} aim={aim} pace={goals.pace} />
          </p>
        )}
        <ul className="way-key">
          {kg && <li className="me">Ты здесь, около {num(kg)} кг</li>}
          {due != null && Math.abs(place - due) > 0.06 && <li className="due">Место по плану</li>}
        </ul>
        {says && <p className="way-word">{says}</p>}
        {offer && !a.rapid && (
          <button className="secondary full" disabled={busy} onClick={move}>
            Перенести на {dayName(offer.until, today)}
          </button>
        )}
        {ask && (
          <button className="secondary full" onClick={() => edit()}>
            {ended ? 'Выбрать новую дату' : 'Выбрать новую цель'}
          </button>
        )}
        <ErrorMsg value={error} />
      </div>
    </div>
  )
}
