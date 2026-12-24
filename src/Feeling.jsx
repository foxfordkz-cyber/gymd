import React, { useState } from 'react'
import { ErrorMsg } from './Tools'
import { back, front } from './outline.js'
import { AFTER, MORNING, PLACES, SKIP } from './wellbeing'
import './feeling.css'

// One person in the colours of the scenes. A pose is the joints of the body: neck, hip and, for every
// limb, the joint in the middle and its end.
const POSES = {
  easy: {
    ...{ head: [32, 13], neck: [32, 24], hip: [32, 38] },
    legs: [
      [26, 47, 21, 56],
      [38, 47, 44, 56],
    ],
    arms: [
      [22, 20, 15, 9],
      [42, 20, 49, 9],
    ],
  },
  right: {
    ...{ head: [32, 13], neck: [32, 24], hip: [32, 39] },
    legs: [
      [29, 48, 28, 58],
      [35, 48, 36, 58],
    ],
    arms: [
      [22, 30, 28, 38],
      [42, 30, 36, 38],
    ],
  },
  hard: {
    ...{ head: [45, 25], neck: [38, 30], hip: [23, 37] },
    legs: [
      [27, 48, 21, 58],
      [32, 47, 30, 58],
    ],
    arms: [
      [38, 41, 28, 46],
      [43, 41, 33, 47],
    ],
  },
  strong: {
    ...{ head: [32, 13], neck: [32, 24], hip: [32, 39] },
    legs: [
      [28, 48, 25, 58],
      [36, 48, 39, 58],
    ],
    arms: [
      [20, 25, 21, 13],
      [44, 25, 43, 13],
    ],
  },
  soso: {
    ...{ head: [33, 15], neck: [32, 26], hip: [32, 40] },
    legs: [
      [30, 49, 29, 58],
      [35, 49, 35, 58],
    ],
    arms: [
      [25, 34, 26, 43],
      [39, 34, 38, 43],
    ],
  },
  empty: {
    ...{ head: [36, 32], neck: [28, 38], hip: [22, 53] },
    legs: [
      [37, 43, 42, 57],
      [39, 45, 46, 57],
    ],
    arms: [
      [33, 46, 42, 45],
      [35, 48, 44, 47],
    ],
  },
}
// The sun over the horizon is the strength of the morning.
const SUN = { strong: [50, 14, 9], soso: [51, 38, 9], empty: [55, 58, 8] }
const COAT = '#d9303c'

// Stands with the feet at the height 58. The drawings of a set put the same person on a hill.
export const Somebody = ({ pose }) => {
  const { head, neck, hip, legs, arms } = POSES[pose]
  const [x, y] = head
  const limb = ([a, b, c, d], [i, j]) => `M${i} ${j}L${a} ${b}L${c} ${d}`
  return (
    <>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {legs.map((leg, i) => (
          <path key={i} d={limb(leg, hip)} stroke={i ? '#17181b' : '#2c2f35'} strokeWidth="5" />
        ))}
        <path d={limb(arms[1], neck)} stroke="#b8202c" strokeWidth="4" />
        <path d={`M${neck}L${hip}`} stroke={COAT} strokeWidth="11" />
        <path d={limb(arms[0], neck)} stroke={COAT} strokeWidth="4" />
        {pose === 'hard' && <path d="M56 24l2 4M53 34l3 3" stroke="#2f62b5" strokeWidth="2.5" />}
      </g>
      <circle cx={x} cy={y} r="6" fill="#f0c39c" />
      <path d={`M${x - 6} ${y}c0-5 2-7 6-7s6 2 6 6z`} fill="#17181b" />
    </>
  )
}
const Figure = ({ pose }) => {
  const sun = SUN[pose]
  return (
    <svg className="felt-figure" viewBox="0 0 64 64" aria-hidden="true">
      {sun && <circle cx={sun[0]} cy={sun[1]} r={sun[2]} fill="#f7b04a" />}
      <path d="M0 58h64v6H0z" fill="#dc9a5e" />
      <Somebody pose={pose} />
    </svg>
  )
}

// Three answers in one row. A tap on the chosen one takes it back.
const Choice = ({ of, chosen, busy, choose, label }) => (
  <div className="felt-row" role="group" aria-label={label}>
    {Object.entries(of).map(([id, name]) => (
      <button
        key={id}
        disabled={busy}
        aria-pressed={chosen === id}
        onClick={() => choose(chosen === id ? null : id)}
      >
        <Figure pose={id} />
        {name}
      </button>
    ))}
  </div>
)

// Where the places are on the front and the back of the body map.
const DOTS = {
  neck: [[362, 292]],
  shoulder: [
    [246, 345],
    [478, 345],
  ],
  elbow: [
    [178, 535],
    [546, 535],
  ],
  wrist: [
    [118, 700],
    [606, 700],
  ],
  back: [[866, 590]],
  hip: [
    [268, 690],
    [456, 690],
  ],
  knee: [
    [294, 985],
    [430, 985],
  ],
  ankle: [
    [288, 1235],
    [436, 1235],
  ],
}
// The back view stands nearer than in the outline.
const NEARER = -220
export const PlaceMap = ({ place }) => (
  <svg className="place-map" viewBox="60 110 1070 1240" aria-hidden="true">
    {[front, back].map((parts, i) => (
      <g key={i} transform={i ? `translate(${NEARER})` : undefined}>
        {parts.map(([muscle, outlines]) =>
          outlines.map((d, j) => (
            <path key={muscle + j} d={d} className={muscle === 'hair' ? 'hair' : undefined} />
          )),
        )}
      </g>
    ))}
    {Object.entries(DOTS).flatMap(([id, list]) =>
      list.map(([x, y]) => (
        <circle
          key={x + ' ' + y}
          cx={x}
          cy={y}
          r={place === id ? 62 : 26}
          className={place === id ? 'hurts' : 'spot'}
        />
      )),
    )}
  </svg>
)

function useAnswer(answer) {
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  async function choose(patch) {
    lock(true)
    err('')
    try {
      await answer(patch)
      return true
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  return { busy, error, choose }
}

// Under the sum of a training. Nobody has to answer: «Готово» closes the page as before. Marks of the sets
// have answered already (`marked`): their answer is chosen, a tap changes it or takes it away.
export function AfterTraining({ felt, marked, answer, children }) {
  const { busy, error, choose } = useAnswer(answer)
  const [open, show] = useState(false)
  const pain = PLACES[felt?.pain] && felt.pain
  const asked = open || !!pain
  const byMarks = !felt?.after && marked
  return (
    <section className="feeling" aria-labelledby="after-title">
      <h4 id="after-title">Как прошла тренировка?</h4>
      <Choice
        of={AFTER}
        label="Как прошла тренировка?"
        chosen={felt?.after ?? marked}
        busy={busy}
        choose={(after) => choose({ after: after ?? (marked ? SKIP : null) })}
      />
      {byMarks && <small>Выбрано по отметкам подходов</small>}
      {!asked && (
        <button className="secondary full" onClick={() => show(true)}>
          Что-то болит
        </button>
      )}
      {asked && (
        <div className="places">
          <PlaceMap place={pain} />
          <div role="group" aria-label="Где болит?">
            {Object.entries(PLACES).map(([id, { name }]) => (
              <button
                key={id}
                disabled={busy}
                aria-pressed={pain === id}
                onClick={() => choose({ pain: pain === id ? null : id })}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      )}
      <ErrorMsg value={error} />
      {children}
    </section>
  )
}

// At the top of the day after a training. The answer stays as one line until the page is left, one that
// was given before is not shown again.
export function Morning({ felt, answer }) {
  const { busy, error, choose } = useAnswer(answer)
  const [step, go] = useState('ask')
  const chosen = felt?.morning
  if (chosen === SKIP || (chosen && step === 'ask')) return null
  if (chosen && step === 'done')
    return (
      <section className="card felt-line" aria-label="Самочувствие">
        <Figure pose={chosen} />
        <b>{MORNING[chosen]}</b>
        <button className="text-btn" onClick={() => go('again')}>
          Изменить
        </button>
      </section>
    )
  const save = async (morning) => (await choose({ morning })) && go('done')
  return (
    <section className="card feeling" aria-labelledby="morning-title">
      <div className="card-head">
        <h2 id="morning-title">Как сегодня силы?</h2>
        <button className="text-btn" disabled={busy} onClick={() => save(SKIP)}>
          Пропустить
        </button>
      </div>
      <Choice of={MORNING} label="Как сегодня силы?" chosen={chosen} busy={busy} choose={save} />
      <ErrorMsg value={error} />
    </section>
  )
}
