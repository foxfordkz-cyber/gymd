import React from 'react'
import { ArrowRight, ArrowRightCircle, Check, ListPlus, Pencil, Plus, Repeat } from 'lucide-react'
import { shift } from './day'
import { Pending } from './OutboxView'

// A weekly habit without a mark has no id yet. Its pencil opens the habit, not the mark.
export default function Tasks({ tasks, overdue, date, edit, editHabit, save, open, busy }) {
  const done = tasks.filter((t) => t.done).length
  return (
    <section className="card tasks">
      <div className="card-head">
        <h2>
          План на день
          {tasks.length > 0 && (
            <small>
              {done} из {tasks.length}
            </small>
          )}
        </h2>
        <button className="icon" aria-label="Новый пункт" onClick={() => edit('tasks')}>
          <Plus />
        </button>
      </div>
      {!tasks.length && (
        <p className="empty">
          Добавь дело на сегодня или на каждую неделю. Выполненное можно отмечать здесь.
        </p>
      )}
      {tasks.map((t) => (
        <div className="record" key={t.habit ?? t.id}>
          <button
            className={'task ' + (t.done ? 'done' : '')}
            role="checkbox"
            aria-checked={t.done}
            disabled={busy}
            onClick={() => save(t, { done: !t.done })}
          >
            <span>{t.done && <Check />}</span>
            {t.name}
          </button>
          <Pending entry={t} />
          {!t.done && !t.habit && (
            <button
              disabled={busy}
              className="icon"
              title="На следующий день"
              aria-label={'На следующий день · ' + t.name}
              onClick={() => save(t, { date: shift(date, 1) })}
            >
              <ArrowRightCircle />
            </button>
          )}
          <button
            className="icon"
            aria-label={'Изменить ' + t.name}
            onClick={() => editHabit(t) || edit('tasks', t)}
          >
            {t.habit ? <Repeat /> : <Pencil />}
          </button>
        </div>
      ))}
      {overdue.length > 0 && (
        <details className="missed">
          <summary>Осталось со вчера · {overdue.length}</summary>
          <p>Перенеси на сегодня то, что ещё актуально.</p>
          {overdue.map((t) => (
            <div key={t.id} className="record">
              <div>{t.name}</div>
              <button className="text-btn" disabled={busy} onClick={() => save(t, { date })}>
                Перенести <ArrowRight />
              </button>
            </div>
          ))}
        </details>
      )}
      <button className="text-btn" onClick={() => open('plan')}>
        <ListPlus />
        Вставить список дел
      </button>
    </section>
  )
}
