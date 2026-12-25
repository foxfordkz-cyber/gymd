import React, { useState } from 'react'
import { KeyRound, LockOpen, Users } from 'lucide-react'
import { fmt, iso, recall, remember } from './day'
import { named } from './kinds'

const clock = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })
const moment = (at) => `${fmt(iso(new Date(at)))}, ${clock.format(at)}`

// What the owner of a diary has to know before anything else on the day: somebody asks to read it, or a code
// has changed the password. The phone remembers what it has shown, so nobody can put it away elsewhere. Whoever
// came in with the code could also have opened the diary, so the card says who may read it now. `shares` is null
// until that is known.
export default function Notes({ me, asks, shares, open }) {
  const { resets = [], user } = me
  const key = 'resets-' + user.id
  const readers = shares?.filter(({ owner, types }) => owner === user.id && types.length)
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
            Если код вводил кто-то другой, он мог читать дневник и открыть его другим. Тогда смени пароль
            и проверь доступ.
          </p>
          {readers && (
            <p>
              <b>
                {readers.length
                  ? `Сейчас дневник открыт: ${readers.map((r) => `${r.name} (@${r.username})`).join(', ')}`
                  : 'Сейчас дневник никому не открыт.'}
              </b>
            </p>
          )}
          <p>Ключи для шагов удалены. Если шаги приходили с телефона сами, подключи его заново.</p>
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
      {asks.map(({ viewer, name, username, admin, types }) => (
        <section className="card notice" key={viewer} aria-label={`Запрос на доступ · ${name}`}>
          <h2>
            <LockOpen />
            Запрос на доступ · {name}
          </h2>
          <p>
            {admin ? 'Администратор' : 'Участник'} @{username} просит открыть: {named(types)}. Без твоего
            ответа ничего не откроется.
          </p>
          <button className="primary" onClick={() => open('access')}>
            Ответить
          </button>
        </section>
      ))}
    </>
  )
}
