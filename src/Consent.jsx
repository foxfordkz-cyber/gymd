import React, { useState } from 'react'
import { BookOpen, Database, Download, MessageCircle, ShieldCheck } from 'lucide-react'
import { CONSENT } from './consent.js'
import { ErrorMsg } from './Tools'

// The short text. Every sentence repeats a fact of src/Rules.jsx.
const SHORT = [
  [
    BookOpen,
    'Что хранится',
    'Имя, логин и твои записи: еда, траты, тренировки, сон, вес, замеры, вода, шаги, дела, самочувствие, цели. Фото не хранятся.',
  ],
  [Database, 'Где', 'На серверах Cloudflare за пределами Казахстана.'],
  [
    MessageCircle,
    'Claude',
    'Фото еды, вопрос помощнику или просьба о плане уходят компании Anthropic в США, когда ты нажимаешь кнопку. С ними уходят нужные для ответа записи, без имени и логина.',
  ],
  [
    ShieldCheck,
    'Администратор',
    'Он может создать код для нового пароля и попросить открыть ему или другому человеку твой дневник. Без твоего согласия на сайте дневник не откроется. Сервер принадлежит ему, поэтому прочитать базу он технически может.',
  ],
  [
    Download,
    'Забрать и удалить',
    'В профиле можно в любой день скачать все записи одним файлом или удалить дневник.',
  ],
]

// The fields of a form: two separate ticks, nothing is ticked beforehand. The version travels with them, so
// nobody can agree to a text that was not on the screen.
export default function Consent() {
  return (
    <div className="consent">
      <ul>
        {SHORT.map(([Icon, name, text]) => (
          <li key={name}>
            <Icon />
            <div>
              <b>{name}</b>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ul>
      <a href="#rules">Правила и данные подробно</a>
      <label className="check">
        <input type="checkbox" name="adult" required />
        Мне 18 лет или больше
      </label>
      <label className="check">
        <input type="checkbox" name="agree" required />
        <span>Даю согласие хранить и обрабатывать мои записи так, как здесь написано</span>
      </label>
      <input type="hidden" name="consent" value={CONSENT} />
    </div>
  )
}

// Who has had a diary before there was this text sees it once. The diary works without an answer.
export function ConsentSheet({ save }) {
  const [error, err] = useState(''),
    [busy, set] = useState(false)
  async function submit(e) {
    e.preventDefault()
    set(true)
    err('')
    try {
      await save({ adult: true, agree: true, consent: new FormData(e.target).get('consent') })
    } catch (ex) {
      err(ex.message)
      set(false)
    }
  }
  return (
    <form className="stack" onSubmit={submit}>
      <p>
        Теперь у сайта есть правила. Прочитай их и ответь. Дневник работает и без ответа, он ждёт в
        профиле.
      </p>
      <Consent />
      <ErrorMsg value={error} />
      <button className="primary" disabled={busy}>
        Сохранить ответ
      </button>
    </form>
  )
}
