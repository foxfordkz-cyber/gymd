import React, { useRef, useState } from 'react'
import { ArrowRight, CalendarPlus, KeyRound, X } from 'lucide-react'
import { ErrorMsg } from './Tools'
import { fmt, shift } from './day'

// A pasted list becomes things to do. Claude reads it when it is connected, else every line is one thing.
export default function TaskList({ date, api, configured, connect, onAdded, close }) {
  const [text, input] = useState(''),
    [note, tell] = useState(''),
    [tasks, draft] = useState([]),
    [busy, set] = useState(false),
    [error, err] = useState('')
  const requestId = useRef(null)
  const update = (i, changes) => draft(tasks.map((t, j) => (i === j ? { ...t, ...changes } : t)))
  async function run(fn) {
    set(true)
    err('')
    try {
      await fn()
    } catch (e) {
      err(e.message)
    } finally {
      set(false)
    }
  }
  const read = (e) => {
    e.preventDefault()
    tell('')
    draft([])
    run(async () => {
      const r = await api('ai', { mode: 'plan', date, text })
      tell(r.answer || r.note || 'Проверь план перед сохранением.')
      requestId.current = crypto.randomUUID()
      draft((r.tasks || []).map((t) => ({ ...t, date: shift(date, t.offset) })))
    })
  }
  const apply = () =>
    run(async () => {
      await api('plan', {
        requestId: requestId.current,
        tasks: tasks.map((t) => ({ date: t.date, name: t.name.trim() })),
      })
      onAdded()
      close()
    })
  return (
    <div className="stack">
      <form className="stack" onSubmit={read}>
        <label>
          {'Дела с ' + fmt(date)}
          <textarea
            value={text}
            onChange={(e) => input(e.target.value)}
            rows={5}
            maxLength={2000}
            required
            placeholder={'Разминка 10 минут\nТяга блока 3 × 12\nРастяжка'}
          />
        </label>
        <p>
          {configured
            ? 'Текст плана и выбранная дата отправятся в Claude. Изменения появятся после подтверждения.'
            : 'Локальный режим. Напиши по одному пункту на строку, до 14 строк. Даты можно поменять.'}
        </p>
        {connect && (
          <button type="button" className="secondary" onClick={connect}>
            <KeyRound />
            Подключить Claude
          </button>
        )}
        <button className="primary" disabled={busy}>
          {busy ? 'Обрабатываю…' : 'Разобрать список'}
          <ArrowRight />
        </button>
      </form>
      {note && (
        <div className="tip answer" role="status">
          {note}
        </div>
      )}
      {tasks.map((t, i) => (
        <div className="draft" key={i}>
          <input
            aria-label={'Пункт ' + (i + 1)}
            maxLength={240}
            value={t.name}
            onChange={(e) => update(i, { name: e.target.value })}
          />
          <input
            type="date"
            aria-label={'Дата ' + (i + 1)}
            value={t.date}
            onChange={(e) => update(i, { date: e.target.value })}
          />
          <button
            className="icon"
            aria-label="Убрать из плана"
            onClick={() => draft(tasks.filter((_, j) => i !== j))}
          >
            <X />
          </button>
        </div>
      ))}
      <ErrorMsg value={error} />
      {tasks.length > 0 && (
        <button
          className="primary"
          disabled={busy || tasks.some((t) => !t.name.trim() || !t.date)}
          onClick={apply}
        >
          <CalendarPlus />
          Добавить в календарь · {tasks.length}
        </button>
      )}
    </div>
  )
}
