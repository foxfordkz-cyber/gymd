import React, { useEffect, useRef, useState } from 'react'
import { ArrowRight, BookOpen, KeyRound, ShieldCheck } from 'lucide-react'
import { Barbell, Mark } from './Barbell'
import { ErrorMsg } from './Tools'
import Language from './Language'
import { Consent } from './later'
import { request, sandbox } from './api'
import { finishSignOut } from './offlineSession'
import { sharedWaits } from './shared.js'

export const Logo = () => (
  <div className="logo">
    <Mark />
    gymd
  </div>
)

// A link like /#invite=code opens registration with the code filled in.
// Browsers do not send the part after # to any server.
const LINK = /^#invite=([\w-]{16,256})$/
const invited = LINK.exec(location.hash)?.[1]
if (invited) history.replaceState(null, '', location.pathname + location.search)

export default function Auth({ enter, warning, farewell }) {
  const [mode, setMode] = useState(invited ? 'register' : 'login'),
    [error, err] = useState(warning),
    [notice, tell] = useState(farewell),
    [busy, set] = useState(false),
    form = useRef(null)
  // Something was shared from another app. It stays on this phone until the sign-in.
  const [waits, wait] = useState(false)
  useEffect(() => {
    sharedWaits().then(wait)
  }, [])
  const register = mode === 'register',
    reset = mode === 'reset'
  function change(next) {
    setMode(next)
    err('')
    tell('')
  }
  // The other language opens the page anew, the invitation has to be there again.
  function keepCode() {
    const link = '#invite=' + form.current?.elements.invite?.value.trim()
    if (LINK.test(link)) history.replaceState(null, '', link)
  }
  async function submit(e) {
    e.preventDefault()
    set(true)
    err('')
    tell('')
    try {
      await finishSignOut()
      const body = Object.fromEntries(new FormData(e.target))
      for (const tick of ['adult', 'agree']) body[tick] &&= true
      const me = await request(mode, body)
      if (reset) {
        change('login')
        tell('Пароль обновлён. Войди с новым паролем.')
        set(false)
        return
      }
      enter({ me, api: request })
    } catch (e) {
      err(e.message)
      set(false)
    }
  }
  return (
    <main className="auth">
      <section className="poster">
        <header>
          <Logo />
          <Language before={keepCode} />
        </header>
        <h1>
          Дневник <br />
          тренировок
        </h1>
        <Barbell kg={142.5} bar={20} />
      </section>
      <section className="auth-side">
        <div className="sign">
          <h2>{register ? 'Новый дневник' : reset ? 'Новый пароль' : 'С возвращением'}</h2>
          <p>
            {register
              ? 'Введи личный код, чтобы создать профиль.'
              : reset
                ? 'Код для сброса создаёт администратор. Он действует одни сутки.'
                : 'Записывай подходы, питание, сон и вес.'}
          </p>
          {waits && <p role="status">Отправленное из другого приложения откроется после входа.</p>}
          <div className="tabs">
            {[
              ['login', 'Войти'],
              ['register', 'По приглашению'],
            ].map(([m, name]) => (
              <button key={m} aria-pressed={mode === m} disabled={busy} onClick={() => change(m)}>
                {name}
              </button>
            ))}
          </div>
          <form className="stack" onSubmit={submit} key={mode} ref={form}>
            {(register || reset) && (
              <label>
                {reset ? 'Код для сброса' : 'Код приглашения'}
                <input
                  name={reset ? 'code' : 'invite'}
                  defaultValue={register ? invited : undefined}
                  required
                  autoComplete="off"
                  maxLength="256"
                  placeholder="Вставь одноразовый код"
                />
              </label>
            )}
            {register && (
              <label>
                Имя
                <input name="name" maxLength="48" placeholder="Как тебя называть?" />
              </label>
            )}
            <label>
              Логин
              <input
                name="username"
                required
                autoComplete="username"
                placeholder={register ? 'Латинские буквы, цифры, . _ -' : 'Твой логин'}
                autoCapitalize="none"
                minLength="3"
                maxLength="32"
              />
            </label>
            <label>
              {reset ? 'Новый пароль' : 'Пароль'}
              <input
                type="password"
                name="password"
                required
                minLength="10"
                maxLength="128"
                placeholder={register || reset ? 'Не меньше 10 символов' : 'Введи пароль'}
                autoComplete={register || reset ? 'new-password' : 'current-password'}
              />
            </label>
            {register && <Consent />}
            <ErrorMsg value={error} />
            {notice && <p role="status">{notice}</p>}
            <button className="primary" disabled={busy}>
              {busy ? 'Подожди…' : register ? 'Создать дневник' : reset ? 'Сохранить пароль' : 'Войти'}
              <ArrowRight />
            </button>
          </form>
          {mode === 'login' && (
            <button className="text-btn" disabled={busy} onClick={() => change('reset')}>
              <KeyRound />
              Есть код для сброса пароля
            </button>
          )}
          <button className="secondary" disabled={busy} onClick={() => enter(sandbox())}>
            <BookOpen />
            Попробовать демо без входа
          </button>
          <a className="secondary" href="#rules">
            <ShieldCheck />
            Правила и данные
          </a>
        </div>
      </section>
    </main>
  )
}
