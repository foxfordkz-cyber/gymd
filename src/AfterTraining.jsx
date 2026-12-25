import React, { useState } from 'react'
import { Choice, useAnswer } from './Feeling'
import Strength from './Strength'
import { ErrorMsg } from './Tools'
import { PlaceMap } from './later'
import { AFTER, PLACES, SKIP } from './wellbeing'

// Under the sum of a training. Nobody has to answer: «Готово» closes the page as before. Marks of the sets
// have answered already (`marked`): their answer is chosen, a tap changes it or takes it away.
export default function AfterTraining({ felt, marked, answer, children }) {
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
                onClick={() => choose({ pain: pain === id ? null : id, painLevel: null })}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      )}
      {/* In the chest it does not matter how strong it is. */}
      {pain && pain !== 'chest' && (
        <>
          <h4>Насколько сильно болит?</h4>
          <Strength
            level={felt.painLevel ?? undefined}
            busy={busy}
            choose={(painLevel) => choose({ painLevel })}
          />
        </>
      )}
      <ErrorMsg value={error} />
      {children}
    </section>
  )
}
