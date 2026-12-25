import React, { useRef, useState } from 'react'
import {
  Bell,
  Dumbbell,
  Footprints,
  HeartPulse,
  MessageCircle,
  PawPrint,
  Scale,
  Trash2,
  Undo2,
  Users,
  Utensils,
} from 'lucide-react'
import { request } from './api'
import ExportData from './Export'
import { forgetPhone } from './forgetPhone'
import { ErrorMsg } from './Tools'

const GOES = [
  [Utensils, 'Еда, траты и свои продукты'],
  [Dumbbell, 'Тренировки, отметки подходов и план недели'],
  [Scale, 'Вес, замеры, сон, вода и шаги'],
  [HeartPulse, 'Самочувствие, дела и цели'],
  [Users, 'Доступ: кто видит твой дневник и чьи видишь ты'],
  [Footprints, 'Ключи, по которым телефон присылает шаги'],
  [Bell, 'Напоминания и вход на всех телефонах'],
  [PawPrint, 'Питомец. Общий останется у второго человека'],
  [MessageCircle, 'Разговор с помощником, он хранится только на телефоне'],
]

const nobody = async () => !(await request('me')).user

export default function Leave({ api, id, needed, left }) {
  // The answer to the deletion was lost on the way. Perhaps the diary is already gone.
  const lost = useRef(false)
  const [error, err] = useState(''),
    [busy, set] = useState(false),
    [sure, be] = useState(false)
  async function submit(e) {
    e.preventDefault()
    if (!sure) return be(true)
    const { password } = Object.fromEntries(new FormData(e.target))
    set(true)
    err('')
    try {
      if (!lost.current || !(await nobody()))
        await api('account', { password }, 'DELETE').catch(async (ex) => {
          lost.current = !!ex.unsure
          if (!ex.unsure || !(await nobody())) throw ex
        })
      left()
      forgetPhone(id, { deleted: true })
    } catch (ex) {
      err(ex.message)
      be(false)
      set(false)
    }
  }
  return (
    <div className="stack">
      <p>Сначала сохрани свои записи. После удаления их не вернуть.</p>
      <ExportData api={api} />
      <h3>Что исчезнет</h3>
      <ul className="goes">
        {GOES.map(([Icon, text]) => (
          <li key={text}>
            <Icon />
            {text}
          </li>
        ))}
      </ul>
      <p>
        В копиях базы дневник ещё останется: у Cloudflare до 30 дней, у администратора в последних 14
        копиях.
      </p>
      <p>
        Фото еды сайт не хранит. Если дневник открыт и на другом телефоне, сначала нажми там «Выйти»: так
        с него уйдёт и то, что он помнит сам.
      </p>
      {needed ? (
        <p className="tip">
          Ты администратор. Пока на сайте есть другие люди, ему нельзя остаться без администратора,
          поэтому удалить этот дневник сейчас нельзя.
        </p>
      ) : (
        <form className="stack" onSubmit={submit} onChange={() => be(false)}>
          <label>
            Пароль
            <input
              name="password"
              type="password"
              required
              maxLength={128}
              placeholder="Введи пароль"
              autoComplete="current-password"
            />
          </label>
          <ErrorMsg value={error} />
          {/* The way back stands where the first button was: a double tap must not delete a diary. */}
          {sure && !busy && (
            <button type="button" className="secondary" onClick={() => be(false)}>
              <Undo2 />
              Оставить дневник
            </button>
          )}
          <button key={sure ? 'sure' : 'first'} className="danger" disabled={busy}>
            <Trash2 />
            {busy ? 'Удаляю…' : sure ? 'Да, удалить навсегда' : 'Удалить дневник'}
          </button>
        </form>
      )}
    </div>
  )
}
