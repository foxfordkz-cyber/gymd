// How hard a set was: a hill to the flag. The steeper, the harder. Where it did not work out, the way stops
// before the flag. The same hill stands small in the history, there the dark part is what was done.
import React from 'react'
import { Minus, Plus } from 'lucide-react'
import { Somebody } from './Feeling'
import { inSeconds } from './catalog'
import { lasting } from './day'
import { plural } from './gym'
import { FEEL, LEFT, leftOf, outOf, setMark, workingSets } from './feel.js'
import './setFeel.css'

// `at` is where the person stands or sits, `flag` where the way ends.
const HILLS = {
  easy: { hill: 'M0 50 72 44v12H0z', at: [30, 47.5], flag: [58, 45], pose: 'easy' },
  right: { hill: 'M0 54C16 53 24 38 40 36l32-1v21H0z', at: [48, 36], flag: [65, 35], pose: 'right' },
  hard: { hill: 'M0 55l8-2 20-25 44-1v29H0z', at: [38, 27.8], flag: [65, 27], pose: 'hard' },
  failed: {
    hill: 'M0 55l10-2 10-12h16l14-19 22-1v35H0z',
    at: [27, 41],
    flag: [62, 21.5],
    pose: 'empty',
  },
}
const SIZE = 0.52
export const FeelArt = ({ of }) => {
  const { hill, at, flag, pose } = HILLS[of]
  const [x, y] = flag
  return (
    <svg className="feel-art" viewBox="0 0 72 56" aria-hidden="true">
      <path d="M0 0h72v56H0z" fill="#cfe0f2" />
      <path d={hill} fill="#dc9a5e" />
      <path d={`M${x} ${y + 1}V${y - 19}`} stroke="#5c6068" strokeWidth="2" />
      <path d={`M${x} ${y - 19}l-11 4 11 4z`} fill="#edb51c" />
      <g transform={`translate(${at[0] - 32 * SIZE} ${at[1] - 58 * SIZE}) scale(${SIZE})`}>
        <Somebody pose={pose} />
      </g>
    </svg>
  )
}

// The end of the slope for every mark, the higher the harder.
const TOP = { easy: 18, right: 13, hard: 7.5, failed: 7.5 }
export function FeelMark({ set }) {
  const mark = setMark(set)
  if (!mark) return null
  const top = TOP[mark]
  const part = mark === 'failed' ? (set.reps ?? 0) / set.aim : 1
  const x = 1 + 22 * part
  const y = 22 - (22 - top) * part
  const dot = Math.min(19.5, Math.max(4, x))
  return (
    <svg className={'feel-mark ' + mark} viewBox="0 0 24 24" role="img" aria-label={FEEL[mark]}>
      {part < 1 && <path className="ahead" d={`M1 22 23 ${top}V22z`} />}
      <path d={`M1 22 ${x} ${y}V22z`} />
      <circle cx={dot} cy={22 - ((22 - top) * (dot - 1)) / 22 - 4} r="3" />
    </svg>
  )
}

// What the small hills mean, only those that are on the page.
export function Legend({ sets }) {
  const marks = sets.map(setMark)
  const seen = Object.keys(FEEL).filter((id) => marks.includes(id))
  if (!seen.length) return null
  return (
    <ul className="feel-legend">
      {seen.map((id) => (
        <li key={id}>
          <FeelMark set={sets[marks.indexOf(id)]} />
          <span aria-hidden="true">{FEEL[id]}</span>
        </li>
      ))}
    </ul>
  )
}

// "8 из 12", "40 сек из 1 мин".
export const howFar = (set, timed) =>
  timed ? lasting(set.reps ?? 0) + ' из ' + lasting(set.aim) : outOf(set)

// At the end of a training: every exercise with its marks. `rows` are the records that have some.
export function MarkedSets({ rows }) {
  if (!rows.length) return null
  return (
    <section className="marked-sets" aria-label="Как прошли подходы">
      <ul>
        {rows.map((row) => {
          const stopped = workingSets(row).filter((set) => setMark(set) === 'failed')
          return (
            <li key={row.id}>
              <span>
                {row.name}
                {stopped.length > 0 && (
                  <small>{stopped.map((set) => howFar(set, inSeconds(row))).join(', ')}</small>
                )}
              </span>
              <span className="feel-marks">
                {workingSets(row).map((set, i) =>
                  setMark(set) ? <FeelMark key={i} set={set} /> : set.done && <i key={i} />,
                )}
              </span>
            </li>
          )
        })}
      </ul>
      <Legend sets={rows.flatMap((row) => row.setsData)} />
    </section>
  )
}

// "0–1", "2–3", "4+": how many more repetitions a mark stands for.
const range = (mark) => (mark === 'easy' ? '4+' : LEFT[mark].join('–'))

// Four answers under a set and on the screen of the rest. Nobody has to tap here. `set` holds numbers,
// `say` gets the mark, `count` one step of «Сколько вышло», `more` one of «Ещё смогу».
export function SetFeel({ index, set, timed, busy, say, count, more, children }) {
  const mark = setMark(set)
  const left = leftOf(set)
  const unsure = !timed && LEFT[mark]
  return (
    <section className="set-feel" aria-label={`Как прошёл подход ${index + 1}?`}>
      <div className="feel-choice">
        {Object.entries(FEEL).map(([id, name]) => (
          <button
            key={id}
            disabled={busy}
            aria-pressed={mark === id}
            aria-description={!timed && LEFT[id] ? `Можно было ещё ${range(id)}` : undefined}
            onClick={() => say(id)}
          >
            <FeelArt of={id} />
            {name}
            {!timed && LEFT[id] && <small aria-hidden="true">ещё {range(id)}</small>}
          </button>
        ))}
      </div>
      {unsure && (
        <div className="feel-count reserve" role="group" aria-label="Сколько ещё можно было">
          <span>В запасе</span>
          <button aria-label="Меньше" disabled={busy || left === 0} onClick={() => more(-1)}>
            <Minus />
          </button>
          <output>
            <strong>{left ?? range(mark)}</strong>
            <small>
              {plural(left ?? LEFT[mark].at(mark === 'easy' ? 0 : 1), 'повтор', 'повтора', 'повторов')}
            </small>
          </output>
          <button aria-label="Больше" disabled={busy || left === 10} onClick={() => more(1)}>
            <Plus />
          </button>
        </div>
      )}
      {mark === 'failed' && (
        <div className="feel-count" role="group" aria-label="Сколько вышло">
          <span>Сколько вышло</span>
          <button aria-label="Меньше" disabled={busy || !set.reps} onClick={() => count(-1)}>
            <Minus />
          </button>
          <output>
            <strong>{timed ? lasting(set.reps ?? 0) : (set.reps ?? 0)}</strong>
            <small>из {timed ? lasting(set.aim) : set.aim}</small>
          </output>
          <button
            aria-label="Больше"
            disabled={busy || (set.reps ?? 0) + (timed ? 5 : 1) >= set.aim}
            onClick={() => count(1)}
          >
            <Plus />
          </button>
        </div>
      )}
      {children}
    </section>
  )
}
