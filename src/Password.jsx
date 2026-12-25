import React, { useState } from 'react'
import { ErrorMsg } from './Tools'

export default function Password({ save }) {
  const [error, err] = useState(''),
    [busy, set] = useState(false)
  async function submit(e) {
    e.preventDefault()
    set(true)
    err('')
    try {
      await save(Object.fromEntries(new FormData(e.target)))
    } catch (ex) {
      err(ex.message)
      set(false)
    }
  }
  return (
    <form className="stack" onSubmit={submit}>
      <label>
        Текущий пароль
        <input name="current" type="password" required maxLength={128} autoComplete="current-password" />
      </label>
      <label>
        Новый пароль
        <input
          name="password"
          type="password"
          required
          minLength={10}
          maxLength={128}
          placeholder="Не меньше 10 символов"
          autoComplete="new-password"
        />
      </label>
      <ErrorMsg value={error} />
      <button disabled={busy} className="primary">
        Сохранить пароль
      </button>
    </form>
  )
}
