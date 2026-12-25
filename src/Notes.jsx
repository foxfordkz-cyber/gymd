import React, { useState } from 'react'
import { KeyRound, LockOpen, Users } from 'lucide-react'
import { fmt, iso, labels, recall, remember } from './day'

const clock = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })
const moment = (at) => `${fmt(iso(new Date(at)))}, ${clock.format(at)}`

// What the owner of a diary has to know before anything else on the day: somebody asks to read it, or a code
// has changed the password. The phone remembers what it has shown, so nobody can put it away elsewhere.
export default function Notes({ id, resets = [], asks, open }) {
  const key = 'resets-' + id
  const [seen, see] = useState(() => recall(key, 0))
  const fresh = resets.filter((at) => at > seen)
  return (
    <>
      {fresh.length > 0 && (
        <section className="card notice" aria-label="Смена пароля по коду">
          <h2>
            <KeyRound />
            Пароль меняли по коду администратора
          </h2>
          <ul>
            {fresh.map((at) => (
              <li key={at}>{moment(at)}</li>
            ))}
          </ul>
          <p>
            Если код вводил кто-то другой, он мог читать дневник. Тогда смени пароль и проверь, кому
            открыт доступ.
          </p>
          <button className="secondary" onClick={() => open('password')}>
            <KeyRound />
            Сменить пароль
          </button>
          <button className="secondary" onClick={() => open('access')}>
            <Users />
            Проверить доступ
          </button>
          <button
            className="text-btn"
            onClick={() => {
              remember(key, fresh.at(-1))
              see(fresh.at(-1))
            }}
          >
            Это моя смена пароля
          </button>
        </section>
      )}
      {asks.map(({ viewer, name, types }) => (
        <section className="card notice" key={viewer} aria-label={`Запрос на доступ · ${name}`}>
          <h2>
            <LockOpen />
            Запрос на доступ · {name}
          </h2>
          <p>
            Просят открыть: {types.map((k) => labels[k]).join(', ')}. Без твоего ответа ничего не
            откроется.
          </p>
          <button className="primary" onClick={() => open('access')}>
            Ответить
          </button>
        </section>
      ))}
    </>
  )
}
