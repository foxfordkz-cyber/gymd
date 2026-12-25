import React, { useEffect, useState } from 'react'
import { ArrowLeftRight, Copy, KeyRound, UserPlus } from 'lucide-react'
import { labels } from './day'
import { ErrorMsg } from './Tools'

// The own password, and who may read whose diary. Both are opened a few times a year.
export function Password({ save }) {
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

function OneTimeCode({ code, note, link }) {
  const [copied, mark] = useState('')
  const copy = (kind, value) => () =>
    navigator.clipboard.writeText(value).then(
      () => mark(kind),
      () => mark(''),
    )
  return (
    <div className="tip stack">
      <p>{note}</p>
      <code>{code}</code>
      <button className="secondary" onClick={copy('code', code)}>
        <Copy />
        {copied === 'code' ? 'Код скопирован' : 'Копировать код'}
      </button>
      {link && (
        <button className="secondary" onClick={copy('link', link)}>
          <Copy />
          {copied === 'link' ? 'Ссылка скопирована' : 'Копировать ссылку с кодом'}
        </button>
      )}
    </div>
  )
}

export function Privacy({ api, me, directory, reload }) {
  const { people, shares } = directory
  const [invite, setInvite] = useState(null),
    [reset, setReset] = useState(null)
  const [owner, setOwner] = useState(me.user.id),
    [selected, setViewer] = useState(null)
  const viewer =
    people.find((p) => p.id === selected && p.id !== owner)?.id ?? people.find((p) => p.id !== owner)?.id
  const [busy, set] = useState(false),
    [error, err] = useState(''),
    [message, msg] = useState('')
  const current = shares.find((p) => p.owner === owner && p.viewer === viewer)?.types || []
  const [choices, choose] = useState(current)
  const saved = JSON.stringify(current)
  useEffect(() => {
    choose(JSON.parse(saved))
  }, [owner, viewer, saved])
  useEffect(() => {
    msg('')
    err('')
  }, [owner, viewer])
  async function run(fn) {
    set(true)
    err('')
    msg('')
    try {
      await fn()
    } catch (e) {
      err(e.message)
    } finally {
      set(false)
    }
  }
  const open = ({ id, viewer, name, types }) => (
    <div className="tip" key={id ?? viewer}>
      {name} · {types.map((k) => labels[k]).join(', ')}
    </div>
  )
  function options(except) {
    return people
      .filter((p) => p.id !== except)
      .map((p) => (
        <option key={p.id} value={p.id}>
          {p.name} (@{p.username})
        </option>
      ))
  }
  return (
    <div className="stack">
      <p>
        Доступ только для чтения. Каждый видит свой план и цели только в личном дневнике. Администратор
        управляет доступом к остальным разделам за все дни.
      </p>
      <p>Отметки подходов видишь только ты.</p>
      {me.user.admin ? (
        <>
          <button
            disabled={busy}
            className="primary"
            onClick={() =>
              run(async () => {
                setInvite(await api('invites', {}))
              })
            }
          >
            <UserPlus />
            Создать приглашение
          </button>
          {invite && (
            <OneTimeCode
              key={invite.invite}
              code={invite.invite}
              link={`${location.origin}/#invite=${invite.invite}`}
              note="Передай код или ссылку лично. Они действуют одни сутки для одной регистрации."
            />
          )}
          {people.length > 1 ? (
            <>
              <h3>Кто что видит</h3>
              <label>
                Чей дневник
                <select
                  disabled={busy}
                  value={owner}
                  onChange={(e) => {
                    if (e.target.value === viewer) setViewer(owner)
                    setOwner(e.target.value)
                  }}
                >
                  {options()}
                </select>
              </label>
              <button
                disabled={busy}
                className="text-btn"
                onClick={() => {
                  setOwner(viewer)
                  setViewer(owner)
                }}
              >
                <ArrowLeftRight />
                Поменять местами
              </button>
              <label>
                Кому открыт
                <select disabled={busy} value={viewer} onChange={(e) => setViewer(e.target.value)}>
                  {options(owner)}
                </select>
              </label>
              <div className="two">
                {['meals', 'sleep', 'weight', 'workouts', 'steps'].map((k) => (
                  <label key={k} className="check">
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={choices.includes(k)}
                      onChange={(e) =>
                        choose(e.target.checked ? [...choices, k] : choices.filter((x) => x !== k))
                      }
                    />
                    {labels[k]}
                  </label>
                ))}
              </div>
              <p>
                Согласуй доступ со вторым человеком. Для взаимного просмотра настрой оба направления.
                Чтобы закрыть доступ, сними все отметки.
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api('shares', { owner, viewer, types: choices })
                    await reload()
                    msg('Настройки обновлены')
                  })
                }
              >
                Сохранить доступ
              </button>
              {shares
                .filter((p) => p.types.length)
                .map((p) => (
                  <div key={p.owner + p.viewer} className="tip">
                    {people.find((x) => x.id === p.owner)?.name} →{' '}
                    {people.find((x) => x.id === p.viewer)?.name} ·{' '}
                    {p.types.map((k) => labels[k]).join(', ')}
                  </div>
                ))}
              <h3>Забытый пароль</h3>
              {people
                .filter((p) => p.id !== me.user.id)
                .map((p) => (
                  <button
                    key={p.id}
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const { code } = await api('resets', { user: p.id })
                        setReset({ code, name: p.name, username: p.username })
                      })
                    }
                  >
                    <KeyRound />
                    Код для сброса · {p.name}
                  </button>
                ))}
              {reset && (
                <OneTimeCode
                  key={reset.code}
                  code={reset.code}
                  note={`Передай код лично · ${reset.name}, логин ${reset.username}. Он действует одни сутки и сработает один раз.`}
                />
              )}
            </>
          ) : (
            <p>После регистрации второго участника здесь появятся настройки доступа.</p>
          )}
        </>
      ) : (
        <>
          <h3>Кто видит твой дневник</h3>
          {shares.length === 0 && <p>Сейчас никто.</p>}
          {shares.map(open)}
          {people.length > 1 && <h3>Чьи дневники открыты тебе</h3>}
          {people.filter((p) => p.id !== me.user.id).map(open)}
        </>
      )}
      <ErrorMsg value={error} />
      {message && <p role="status">{message}</p>}
    </div>
  )
}
