import React from 'react'
import { Plus } from 'lucide-react'
import { Barbell, sideText } from './Barbell'
import { display, label } from './Lift'
import { clock, fmt } from './day'
import { inWords, plates, plural, warmup } from './gym'

// What the set screen shows now and then. It arrives with the drawn body, see src/later.jsx.
export function RecordScreen({ win, name, bar, rest, timed, close }) {
  return (
    <section className="record-screen" aria-label="Новый рекорд">
      <p>{name}</p>
      <h3>Новый рекорд</h3>
      {bar && win.now.kg >= bar ? <Barbell kg={win.now.kg} bar={bar} /> : <div className="record-gap" />}
      <strong>{inWords(win.now, timed)}</strong>
      <p>
        Было {label(win.was, timed)}, {fmt(win.date)}
      </p>
      <button className="primary" onClick={close}>
        {rest.active && rest.big && rest.left > 0 ? 'К отдыху · ' + clock(rest.left) : 'Дальше'}
      </button>
    </section>
  )
}

export function Warmup({ kg, bar, add }) {
  const sets = warmup(kg, bar)
  if (!sets.length) return null
  return (
    <details className="fold">
      <summary>
        Разминка
        <small>
          {sets.length} {plural(sets.length, 'подход', 'подхода', 'подходов')} до {display(kg)} кг
        </small>
      </summary>
      <ol className="warmup">
        {sets.map((set) => {
          const { list } = plates(set.kg, bar)
          return (
            <li key={set.kg}>
              <b>{label(set)}</b>
              <small>{list.length ? 'на сторону ' + sideText(list) : 'пустой гриф'}</small>
            </li>
          )
        })}
      </ol>
      {add && (
        <button className="secondary full" onClick={() => add(sets.length)}>
          <Plus />
          Добавить к подходам
        </button>
      )}
    </details>
  )
}
