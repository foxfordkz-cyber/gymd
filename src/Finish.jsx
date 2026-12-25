import React, { useMemo, useState } from 'react'
import { Share2 } from 'lucide-react'
import Body from './Body'
import { AfterTraining } from './Feeling'
import { ErrorMsg } from './Tools'
import { findExercise } from './catalog'
import { fmt, num } from './day'
import { guessAfter, setMark } from './feel.js'
import { daySummary, groupNames, plural } from './gym'
import { label } from './Lift'
import { partOfEntry } from './parts'
import PutOffList from './PutOffList'
import { MarkedSets } from './SetFeel'
import { drawDay, sharePicture } from './share'
import { needConnection } from './api'

export const dayTone = (rows) => {
  const main = new Set(),
    help = new Set()
  for (const row of rows) {
    const item = findExercise(row.name)
    item?.main.forEach((m) => main.add(m))
    item?.help.forEach((m) => help.add(m))
  }
  return (m) => (main.has(m) ? 'main' : help.has(m) ? 'help' : null)
}
// A warm-up and cardio name the day only when nothing else was done.
export const dayName = ({ rows }) => {
  const lifts = rows.filter((row) => !partOfEntry(row))
  const all = lifts.length ? lifts : rows
  return groupNames(all, 3) || all[0]?.name || 'Тренировка'
}

// `feel` saves an answer about this training, `children` is what the coach says to it, `later` tells what was
// put off.
export default function Finish({ items, date, close, felt, feel, later, children }) {
  const day = useMemo(() => daySummary(items, date), [items, date])
  const workouts = useMemo(
    () => items.filter((e) => e.type === 'workouts' && e.date === date),
    [items, date],
  )
  const [busy, set] = useState(false),
    [error, err] = useState(''),
    [message, tell] = useState('')
  const minutes = day.rows.reduce((sum, row) => sum + (row.minutes ?? 0), 0)
  const lifts = day.rows.filter((row) => !partOfEntry(row)).length
  const facts = [
    lifts && [lifts, plural(lifts, 'упражнение', 'упражнения', 'упражнений')],
    day.sets && [day.sets, plural(day.sets, 'подход', 'подхода', 'подходов')],
    day.volume && [num(Math.round(day.volume)), 'кг поднято'],
    minutes && [num(minutes), 'минут'],
  ].filter(Boolean)
  async function share() {
    if (!navigator.onLine) return err(needConnection)
    set(true)
    err('')
    tell('')
    try {
      const picture = await drawDay({
        title: dayName(day),
        date: fmt(date),
        facts,
        day,
        tone: dayTone(day.rows),
      })
      tell(await sharePicture(picture, 'gymd-' + date + '.png'))
    } catch (e) {
      err(e.message)
    } finally {
      set(false)
    }
  }
  return (
    <div className="finish">
      <h3>{dayName(day)}</h3>
      <dl className="facts">
        {facts.map(([value, name]) => (
          <div key={name}>
            <dd>{value}</dd>
            <dt>{name}</dt>
          </div>
        ))}
      </dl>
      {day.records.length > 0 && (
        <ul className="new-records">
          {day.records.map((r) => (
            <li key={r.name}>
              <span>
                <small>Новый рекорд</small>
                {r.name}
              </span>
              <strong>{label(r, r.seconds)}</strong>
            </li>
          ))}
        </ul>
      )}
      <PutOffList {...later} />
      <MarkedSets rows={workouts.filter((e) => e.setsData?.some(setMark))} />
      {feel && (
        <AfterTraining felt={felt} marked={guessAfter(workouts)} answer={feel}>
          {children}
        </AfterTraining>
      )}
      {day.groups.length > 0 && (
        <Body label="Мышцы, которые сегодня работали" tone={dayTone(day.rows)} />
      )}
      <ErrorMsg value={error} />
      {message && <p role="status">{message}</p>}
      <div className="finish-keys">
        <button className="primary" onClick={share} disabled={busy}>
          <Share2 />
          {busy ? 'Рисую…' : 'Поделиться картинкой'}
        </button>
        <button className="secondary" onClick={close}>
          Готово
        </button>
      </div>
    </div>
  )
}
