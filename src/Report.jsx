import React, { useState } from 'react'
import { Send } from 'lucide-react'
import { browser, version } from './faults'
import { ErrorMsg } from './Tools'

const LONGEST = 600

// The own words of a person. What goes with them stands on the screen, nothing else is sent.
export default function Report({ api, name, sent }) {
  const [words, write] = useState(''),
    [busy, lock] = useState(false),
    [error, err] = useState('')
  const where = { version: version(), browser: browser() }
  async function submit(e) {
    e.preventDefault()
    lock(true)
    err('')
    try {
      await api('problems', { words, ...where })
      sent()
    } catch (ex) {
      err(ex.message)
      lock(false)
    }
  }
  return (
    <form className="stack" onSubmit={submit}>
      <label>
        Что случилось
        <textarea
          rows={5}
          required
          maxLength={LONGEST}
          value={words}
          onChange={(e) => write(e.target.value)}
          placeholder="Например: нажимаю «Сохранить» в весе, и ничего не происходит"
        />
      </label>
      <section className="letter" aria-label="Что уйдёт администратору">
        <h3>Уйдёт администратору</h3>
        <blockquote translate="no">{words.trim() || '…'}</blockquote>
        <dl>
          <div>
            <dt>Имя</dt>
            <dd translate="no">{name}</dd>
          </div>
          <div>
            <dt>Версия сайта</dt>
            <dd translate="no">{where.version}</dd>
          </div>
          <div>
            <dt>Браузер</dt>
            <dd translate="no">{where.browser}</dd>
          </div>
        </dl>
      </section>
      <p className="small">
        Больше ничего не отправляется: ни записей, ни снимка экрана. Через 90 дней сообщение удаляется.
      </p>
      <ErrorMsg value={error} />
      <button className="primary" disabled={busy || !words.trim()}>
        <Send />
        Отправить
      </button>
    </form>
  )
}
