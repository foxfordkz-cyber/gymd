import React, { useEffect, useState } from 'react'
import { ArrowLeftRight, Copy, KeyRound, Lock, LockOpen, Send, UserPlus } from 'lucide-react'
import { labels } from './day'
import { KINDS, named } from './kinds'
import { ErrorMsg } from './Tools'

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

const Kinds = ({ list, chosen, change, busy }) => (
  <div className="two">
    {list.map((k) => (
      <label key={k} className="check">
        <input
          type="checkbox"
          disabled={busy}
          checked={chosen.includes(k)}
          onChange={(e) => change(e.target.checked ? [...chosen, k] : chosen.filter((x) => x !== k))}
        />
        {labels[k]}
      </label>
    ))}
  </div>
)

const Face = ({ name }) => (
  <span className="mate" aria-hidden="true" translate="no">
    {[...name][0]?.toUpperCase()}
  </span>
)

// The only way to open a diary: its owner reads who asks for what and says yes here.
function Question({ name, username, admin, types, busy, answer }) {
  const [chosen, choose] = useState(types)
  return (
    <section className="question stack" aria-label={`Запрос на доступ · ${name}`}>
      <div className="reader">
        <Face name={name} />
        <h3>Запрос на доступ · {name}</h3>
        <span>
          @{username} · {admin ? 'Администратор' : 'Участник'}
        </span>
      </div>
      <p>
        {admin
          ? 'Это администратор. Он просит открыть ему твои записи за все дни.'
          : 'Администратор просит открыть этому человеку твои записи за все дни. Имя может быть любым, поэтому проверь логин.'}
      </p>
      <p>Отмеченное можно будет читать, но не менять. Закрыть доступ можно здесь в любой день.</p>
      <Kinds list={types} chosen={chosen} change={choose} busy={busy} />
      <button className="primary" disabled={busy || !chosen.length} onClick={() => answer(chosen)}>
        <LockOpen />
        Открыть доступ
      </button>
      <button className="secondary" disabled={busy} onClick={() => answer([])}>
        <Lock />
        Не открывать
      </button>
    </section>
  )
}

export default function Access({ api, me, directory, reload }) {
  const { people, shares, asks = [] } = directory
  const self = me.user.id
  const nameOf = (id) => people.find((p) => p.id === id)?.name
  const loginOf = (id) => people.find((p) => p.id === id)?.username
  const [invite, setInvite] = useState(null),
    [reset, setReset] = useState(null)
  const [owner, setOwner] = useState(self),
    [selected, setViewer] = useState(null)
  const viewer =
    people.find((p) => p.id === selected && p.id !== owner)?.id ?? people.find((p) => p.id !== owner)?.id
  const [busy, set] = useState(false),
    [error, err] = useState(''),
    [message, msg] = useState('')
  const open = (from, to) => shares.find((p) => p.owner === from && p.viewer === to)?.types ?? []
  const current = open(owner, viewer)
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
  const save = (body, done) =>
    run(async () => {
      const { asked } = await api('shares', body)
      await reload()
      msg(
        asked?.length
          ? 'Запрос отправлен. Доступ откроется, когда хозяин дневника согласится на своём телефоне.'
          : done,
      )
    })
  const readers = shares.filter((p) => p.owner === self && p.types.length)
  const more = owner !== self && choices.some((k) => !current.includes(k))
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
      {asks
        .filter((ask) => ask.owner === self)
        .map(({ viewer: who, types, ...ask }) => (
          <Question
            key={who + types}
            {...{ ...ask, types, busy }}
            answer={(chosen) =>
              save(
                { owner: self, viewer: who, types: chosen, add: true },
                chosen.length ? 'Доступ открыт' : 'Запрос отклонён',
              )
            }
          />
        ))}
      <h3>Кто видит твой дневник</h3>
      {readers.length === 0 && <p>Сейчас никто.</p>}
      {readers.map(({ viewer: who, name = nameOf(who), username = loginOf(who), types }) => (
        <div className="reader" key={who}>
          <Face name={name} />
          <span>
            {name} (@{username}) · {named(types)}
          </span>
          <button
            className="secondary"
            aria-label={`Закрыть доступ · ${name}`}
            disabled={busy}
            onClick={() => save({ owner: self, viewer: who, types: [] }, 'Доступ закрыт')}
          >
            <Lock />
            Закрыть
          </button>
        </div>
      ))}
      <p>
        Доступ открываешь только ты. Другие могут читать, но не менять. План, цели, дела, траты, заметки,
        самочувствие и отметки подходов доступом не открываются.
      </p>
      {!me.user.admin && (
        <>
          {people.length > 1 && <h3>Чьи дневники открыты тебе</h3>}
          {people
            .filter((p) => p.id !== self)
            .map(({ id, name, types }) => (
              <div className="reader" key={id}>
                <Face name={name} />
                <span>
                  {name} · {named(types)}
                </span>
              </div>
            ))}
          <p>Чтобы показать дневник ещё кому-то, попроси администратора прислать тебе запрос.</p>
          <p>
            Администратор может войти в твой дневник, если создаст код и сменит пароль. Тогда на странице
            «День» появится карточка с датой.
          </p>
        </>
      )}
      {me.user.admin && (
        <>
          {people.length > 1 && (
            <>
              <h3>Кто что видит</h3>
              {shares
                .filter((p) => p.types.length)
                .map((p) => (
                  <div key={p.owner + p.viewer} className="tip">
                    {nameOf(p.owner)} → {nameOf(p.viewer)} · {named(p.types)}
                  </div>
                ))}
              {asks
                .filter((p) => p.owner !== self)
                .map((p) => (
                  <div key={'ask' + p.owner + p.viewer} className="tip waits">
                    {nameOf(p.owner)} → {p.name} · {named(p.types)}
                    <small>Ждёт ответа хозяина</small>
                  </div>
                ))}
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
              <Kinds list={KINDS} chosen={choices} change={choose} busy={busy} />
              {owner !== self && (
                <p>
                  Это чужой дневник. Закрыть его можно сразу, открыть может только хозяин: на его телефон
                  придёт запрос.
                </p>
              )}
              <button
                className="primary"
                disabled={busy}
                onClick={() => save({ owner, viewer, types: choices }, 'Настройки обновлены')}
              >
                {more && <Send />}
                {more ? 'Отправить запрос' : 'Сохранить доступ'}
              </button>
            </>
          )}
          <h3>Новый человек</h3>
          <button
            disabled={busy}
            className={people.length > 1 ? 'secondary' : 'primary'}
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
          {people.length > 1 && (
            <>
              <h3>Забытый пароль</h3>
              <p>
                После сброса человек увидит при входе, что пароль сменили по твоему коду, и кому открыт
                дневник. Ключи для шагов удалятся.
              </p>
              {people
                .filter((p) => p.id !== self)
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
          )}
        </>
      )}
      <ErrorMsg value={error} />
      {message && <p role="status">{message}</p>}
    </div>
  )
}
