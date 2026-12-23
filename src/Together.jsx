import React, { useEffect, useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { fmt, monday } from './day'
import { plural } from './gym'
import { Road } from './Scenes'
import { COATS, flagAt, news, weekOf } from './sharedWeek.js'
import './together.css'

const inWeek = (count) =>
  `${count} ${plural(count, 'тренировка', 'тренировки', 'тренировок')} на этой неделе`

const Row = ({ name, coat, week, count }) => (
  <>
    <span className="mate" style={{ background: coat }} aria-hidden="true">
      {[...name][0]?.toUpperCase()}
    </span>
    <span className="mate-week">
      <b>{name}</b>
      <span className="mate-days" aria-hidden="true">
        {week.map(({ date, done, today }) => (
          <i
            key={date}
            className={today ? 'today' : undefined}
            style={done ? { background: coat } : undefined}
          >
            {fmt(date, { weekday: 'narrow' })}
          </i>
        ))}
      </span>
      <small className="sr">{inWeek(count)}</small>
    </span>
  </>
)

// Everybody who opened their trainings to this person, on one road to the flag of the week.
export default function Together({ me, people, items, goal, planned, today, api, open }) {
  const mates = people.filter((p) => p.id !== me.id && p.types?.includes('workouts')).slice(0, 3)
  const who = mates.map((p) => p.id).join()
  const [weeks, put] = useState(null)
  useEffect(() => {
    if (!who) return put(null)
    let latest = 0
    const load = async () => {
      const request = ++latest
      try {
        const all = await Promise.all(
          who
            .split(',')
            .map((id) =>
              api(`history?from=${monday(today)}&to=${today}&owner=${id}`).then((h) => [
                id,
                h.types.includes('workouts') ? h.entries : null,
              ]),
            ),
        )
        if (request === latest) put(Object.fromEntries(all))
      } catch {
        if (request === latest) put(null)
      }
    }
    const back = () => document.hidden || load()
    load()
    document.addEventListener('visibilitychange', back)
    return () => {
      latest++
      document.removeEventListener('visibilitychange', back)
    }
  }, [who, today])
  const mine = useMemo(() => weekOf(items, today), [items, today])
  if (!weeks || !mates.every((p) => weeks[p.id])) return null
  const friends = mates.map((p, i) => ({ ...p, ...weekOf(weeks[p.id], today), coat: COATS[i + 1] }))
  const flag = flagAt(
    goal,
    [mine, ...friends].map(({ count }) => count),
  )
  return (
    <section className="card together">
      <h2>Вместе</h2>
      <p>{news(mine, friends, planned)}</p>
      <div className="together-road">
        <Road
          part={mine.count / flag}
          others={friends.map(({ count, coat }) => ({ part: count / flag, coat }))}
        />
      </div>
      <ul>
        <li>
          <Row name={me.name} coat={COATS[0]} {...mine} />
        </li>
        {friends.map((friend) => (
          <li key={friend.id}>
            <button
              onClick={() => open(friend.id)}
              aria-label={`Открыть дневник: ${friend.name}, ${inWeek(friend.count)}`}
            >
              <Row {...friend} />
              <ChevronRight />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
