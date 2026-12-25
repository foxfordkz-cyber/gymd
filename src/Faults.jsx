import React, { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { fmt, iso } from './day'
import { ErrorMsg } from './Tools'

// Only the administrator: what people wrote, and which faults the site has noticed itself.
export default function Faults({ api }) {
  const [is, set] = useState(null),
    [busy, lock] = useState(false),
    [error, err] = useState('')
  useEffect(() => {
    api('faults').then(set, (e) => err(e.message))
  }, [api])
  async function remove(id) {
    lock(true)
    err('')
    try {
      await api('problems', { id }, 'DELETE')
      set({ ...is, problems: is.problems.filter((row) => row.id !== id) })
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  if (!is) return <ErrorMsg value={error} />
  return (
    <div className="stack">
      <h3>Сообщения людей</h3>
      {!is.problems.length && <p>Сообщений нет.</p>}
      {is.problems.map(({ id, name, at, words, version, browser }) => (
        <article className="letter" key={id}>
          <h3>
            <span translate="no">{name}</span>
            <small>{fmt(iso(new Date(at)))}</small>
          </h3>
          <blockquote translate="no">{words}</blockquote>
          <small translate="no">
            {version} · {browser}
          </small>
          <button className="secondary" disabled={busy} onClick={() => remove(id)}>
            <Trash2 />
            Убрать сообщение
          </button>
        </article>
      ))}
      <h3>Ошибки сайта за 30 дней</h3>
      {!is.faults.length && <p>Ошибок не было.</p>}
      {is.faults.length > 0 && (
        <ul className="faults">
          {is.faults.map((row) => (
            <li key={Object.values(row).join()}>
              <b translate="no">{row.kind}</b>
              <span>×{row.count}</span>
              <small translate="no">
                {row.screen} · {row.version} · {row.browser}
              </small>
              <small>{fmt(row.date)}</small>
            </li>
          ))}
        </ul>
      )}
      <p className="small">
        Ошибка: класс или запрос с номером ответа. Дальше экран, версия сайта и браузер. Чья она, сайт не
        записывает.
      </p>
      <ErrorMsg value={error} />
    </div>
  )
}
