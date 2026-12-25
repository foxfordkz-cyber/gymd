import React, { useEffect, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { Sources, plain, wordsOf } from './CardWords'
import { Amount, Picture, useTap } from './WeekTask.jsx'
import { ErrorMsg } from './Tools'
import { ASKED, FACTS, openText } from './cardAnswer.js'
import { runOf } from './cardFollow'
import { loadCards, loadedCards } from './cardLoad'
import { MOST_TASKS, take } from './cardWeek'
import { num } from './day'
import { DOCTOR_CARDS } from './pickCard'
import { latestWeight } from './weight'

// What only the person knows is said with the card, never guessed.
const Open = ({ open }) =>
  open.length > 0 && (
    <ul className="task-open">
      {open
        .filter(({ signal }) => ASKED[signal])
        .map((w) => (
          <li key={w.signal + w.op}>{openText(w)}</li>
        ))}
    </ul>
  )

// The task then stands on the day and the diary follows it. A skill that was chosen here brings its next
// steps as tasks of the week.
function Take({ row, card, items, goals, today, hands }) {
  const { busy, error, tap } = useTap()
  const on = goals.cards?.on ?? []
  if (on.some(({ id }) => id === card.id))
    return (
      <p className="task-taken">
        <Check />
        Теперь это задача недели
      </p>
    )
  if (on.length >= MOST_TASKS) return <small>У тебя уже две задачи недели.</small>
  const run = runOf(card, row.lift, row.steps, items, today)
  return (
    <>
      <button
        className="secondary full"
        disabled={busy}
        onClick={tap(() => hands.saveGoals(take(goals, run)))}
      >
        Взять задачу
      </button>
      <ErrorMsg value={error} />
    </>
  )
}

function Task({ row, card, kg, ...more }) {
  const { lift, amount, facts, open } = row
  const words = wordsOf(card)
  return (
    <>
      <div className="task-top">
        <span className="task-picture">
          <Picture card={card} lift={lift} kg={kg} />
        </span>
        <div>
          <h4 translate="no">{words.title}</h4>
          {lift && <small className="task-lift">{lift}</small>}
        </div>
      </div>
      <Open open={open} />
      <p translate="no">{words.say}</p>
      {amount && (
        <p className="task-yours">
          <span>Твои числа</span>
          <Amount amount={amount} />
        </p>
      )}
      {facts.length > 0 && (
        <dl className="task-facts">
          {facts
            .filter(({ signal }) => FACTS[signal])
            .map(({ signal, value }) => (
              <div key={signal}>
                <dt>{FACTS[signal]}</dt>
                <dd>{(value < 0 ? '−' : '') + num(Math.abs(value))}</dd>
              </div>
            ))}
        </dl>
      )}
      <p className="task-why" translate="no">
        {words.why}
      </p>
      {/* What a doctor decides is no task of the diary. */}
      {!DOCTOR_CARDS.includes(card.id) && (
        <>
          <dl className="task-goal">
            <dt>Засчитано, когда</dt>
            <dd translate="no">{plain(words.success)}</dd>
          </dl>
          <Take {...{ row, card, ...more }} />
        </>
      )}
      <Sources card={card} />
    </>
  )
}

// At most three coaching cards for a question. The best one is open, the others wait under their name.
export default function TaskAnswer({ card: { cards }, items, goals, today, hands }) {
  const [all, fill] = useState(loadedCards)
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
  if (!all) return null
  const kg = latestWeight(items, today)?.kg
  const rows = cards.flatMap((row) => {
    const card = all.cardById.get(row.id)
    return card ? [{ row, card }] : []
  })
  return (
    <div className="task-answer">
      {rows.map(({ row, card }, i) =>
        i ? (
          <details key={card.id}>
            <summary>
              <span translate="no">{wordsOf(card).title}</span>
              <ChevronDown />
            </summary>
            <div>
              <Task {...{ row, card, kg, items, goals, today, hands }} />
            </div>
          </details>
        ) : (
          <section key={card.id}>
            <Task {...{ row, card, kg, items, goals, today, hands }} />
          </section>
        ),
      )}
    </div>
  )
}
