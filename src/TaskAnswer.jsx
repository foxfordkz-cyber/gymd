import React, { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Sources, plain, wordsOf } from './CardWords'
import { Amount, Picture } from './WeekTask.jsx'
import { ASKED, FACTS, openText } from './cardAnswer.js'
import { loadCards, loadedCards } from './cardLoad'
import { num } from './day'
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

function Task({ row, card, kg }) {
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
          {lift && (
            <small className="task-lift" translate="no">
              {lift}
            </small>
          )}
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
                <dd>{num(value)}</dd>
              </div>
            ))}
        </dl>
      )}
      <p className="task-why" translate="no">
        {words.why}
      </p>
      <dl className="task-goal">
        <dt>Засчитано, когда</dt>
        <dd translate="no">{plain(words.success)}</dd>
      </dl>
      <Sources card={card} />
    </>
  )
}

// At most three coaching cards for a question. The best one is open, the others wait under their name.
export default function TaskAnswer({ card: { cards }, items, today }) {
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
            <Task {...{ row, card, kg }} />
          </details>
        ) : (
          <section key={card.id}>
            <Task {...{ row, card, kg }} />
          </section>
        ),
      )}
    </div>
  )
}
