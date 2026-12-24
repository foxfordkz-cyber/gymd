import React, { useEffect, useState } from 'react'
import { Copy, Footprints, Pencil, Smartphone } from 'lucide-react'
import { days, fmt, iso, num, shift } from './day'
import { StepsDrag } from './Drag'
import { number } from './nutrition'
import { Peaks, Road } from './Scenes'
import { t } from './lang'
import { ErrorMsg } from './Tools'

export const stepGoal = (goals) => goals.steps || 8000

// `write` is missing in a shared diary and on days that are still to come.
export function StepsLine({ count, goal, open, write }) {
  const target = stepGoal({ steps: goal })
  return (
    <section className="card eaten steps-line">
      <button className="eaten-open" onClick={open}>
        <span>
          <Footprints />
          Шаги
        </span>
        <strong>
          {count == null ? '—' : num(count)}
          {write && <small>из {num(target)}</small>}
        </strong>
        <Road part={(count ?? 0) / target} />
      </button>
      {write && (
        <button className="icon" aria-label="Записать шаги" onClick={write}>
          <Pencil />
        </button>
      )}
    </section>
  )
}

// Only this package gets the key. A phone without the app opens the same address as a page that offers
// it. Why not the plain address: docs/steps.md, «Кто может перехватить ключ».
export function appLink(site, key) {
  const link = `${site}/steps-app#key=${key}`
  const [scheme, rest] = link.split('://')
  return `intent://${rest}#Intent;scheme=${scheme};package=io.github.foxfordkz_cyber.gymd;S.browser_fallback_url=${encodeURIComponent(link)};end`
}

const offers = (app) => app && /Android/.test(navigator.userAgent)

function ToApp({ api }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function connect() {
    setBusy(true)
    setError('')
    try {
      const { key } = await api('steps/keys', { name: 'Android' }, 'POST')
      location.assign(appLink(location.origin, key))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <button className="primary full" disabled={busy} onClick={connect}>
        <Smartphone />
        Подключить телефон
      </button>
      <ErrorMsg value={error} />
    </>
  )
}

export default function Steps({ rows, date, own, goal, open, api, app }) {
  const week = days(shift(date, -6), 7).map((day) => ({
    day,
    ...rows.find((row) => row.date === day),
  }))
  const { count, source } = week.at(-1)
  const target = own ? stepGoal({ steps: goal }) : null
  const peak = Math.max(1, target, ...week.map((d) => d.count ?? 0))
  const oneTap = own && offers(app) && week.every((d) => d.source !== 'device')
  return (
    <section className="card steps-card">
      <div className="card-head">
        <h2>Шаги</h2>
        {own && date <= iso() && (
          <button className="text-btn" onClick={() => open('stepEdit')}>
            <Pencil />
            {count == null ? 'Записать' : 'Исправить'}
          </button>
        )}
      </div>
      <div className="strength-now" style={{ flexWrap: 'wrap' }} aria-live="polite">
        <div>
          <small>{date === iso() ? 'Сегодня' : fmt(date)}</small>
          <strong>{count == null ? '—' : num(count)}</strong>
          {count == null ? (
            <small>Нет записи</small>
          ) : (
            own && <small>{source === 'device' ? 'С телефона' : 'Вручную'}</small>
          )}
        </div>
        {own && (
          <button className="text-btn" onClick={() => open('goals')}>
            Цель · {num(target)}
          </button>
        )}
      </div>
      {own && count != null && (
        <small>{count >= target ? 'Цель выполнена' : 'До цели ещё ' + num(target - count)}</small>
      )}
      <Peaks week={week} goal={target} top={peak} chosen={date} />
      <ul aria-label="Шаги за семь дней">
        {week.map(({ day, count }) => (
          <li key={day} aria-current={day === date ? 'date' : undefined}>
            <span>{fmt(day, { weekday: 'short' })}</span>
            <strong>{count == null ? '—' : num(count)}</strong>
          </li>
        ))}
      </ul>
      {oneTap && <ToApp api={api} />}
      {own && (
        <button className="text-btn full" onClick={() => open('phone')}>
          {!oneTap && <Smartphone />}
          {oneTap ? 'Другой способ' : 'Подключить телефон'}
        </button>
      )}
    </section>
  )
}

export function StepForm({ date, entry, goal, api, save }) {
  const [walked, walk] = useState(entry?.count ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const count = number(event.target.elements.count.value, 'Шаги', 0, 200000, { integer: true })
      const saved = await api('steps', { date, count }, 'PUT')
      save(saved.entry)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <form className="stack" onSubmit={submit}>
      <StepsDrag count={walked} goal={goal} set={walk} />
      <label>
        Шаги за {fmt(date)}
        <input
          name="count"
          inputMode="numeric"
          autoComplete="off"
          required
          value={walked}
          onChange={(e) => walk(e.target.value)}
        />
      </label>
      <p>
        Введи итог за день. После сохранения телефон уже не изменит эту дату. Исправить число сможешь
        вручную.
      </p>
      <ErrorMsg value={error} />
      <button className="primary" disabled={busy}>
        Сохранить шаги
      </button>
    </form>
  )
}

function CopyField({ label, value }) {
  const [message, tell] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      tell('Скопировано')
    } catch {
      tell('Выдели и скопируй текст выше')
    }
  }
  return (
    <div className="tip">
      <code style={{ userSelect: 'all' }}>{value}</code>
      <button className="text-btn full" onClick={copy}>
        <Copy />
        {label}
      </button>
      {message && <small role="status">{message}</small>}
    </div>
  )
}

export function Phone({ api, demo, app }) {
  const [keys, setKeys] = useState(null)
  const [secret, reveal] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (demo) return
    api('steps/keys')
      .then(({ keys }) => setKeys(keys))
      .catch((e) => setError(e.message))
  }, [api, demo])

  async function change(body, method) {
    setBusy(true)
    setError('')
    try {
      const result = await api('steps/keys', body, method)
      if (method === 'DELETE') setKeys(keys.filter((k) => k.id !== body.id))
      else {
        setKeys([result.device, ...keys])
        reveal(result.key)
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (demo) return <p>Войди в свой дневник, чтобы создать ключ для телефона.</p>
  const instructions = (
    <>
      <div>
        <h3>Android</h3>
        <p>
          Скачай Life Dashboard с GitHub бесплатно. Разреши только шаги из Health Connect. Оставь Daily
          totals, укажи адрес Gymd в Webhook URL и добавь заголовок Authorization.
        </p>
        <h3>iPhone</h3>
        <p>
          В «Командах» сложи шаги iPhone за день из «Здоровья». Раз в день отправляй дату и сумму полями
          date и count в JSON через POST.
        </p>
      </div>
      <a
        className="text-btn"
        href="https://github.com/foxfordkz-cyber/gymd/blob/main/docs/steps.md"
        target="_blank"
        rel="noreferrer"
      >
        Пошаговая инструкция
      </a>
    </>
  )
  if (secret)
    return (
      <div className="stack">
        <p style={{ overflowWrap: 'anywhere' }}>
          Ключ «{keys[0].name}» · {keys[0].id.slice(0, 6)} виден только сейчас. Сохрани его в настройках
          телефона и не делись им.
        </p>
        <CopyField label="Скопировать адрес" value={location.origin + '/api/steps/device'} />
        <CopyField label="Скопировать ключ" value={secret} />
        <p>
          Заголовок <code>Authorization</code> — слово <code>Bearer</code>, пробел и ключ.
        </p>
        {instructions}
        <button className="primary" onClick={() => reveal('')}>
          Скрыть ключ
        </button>
      </div>
    )
  return (
    <div className="stack">
      {offers(app) && (
        <>
          <p>Приложение для Android само отправляет шаги раз в час.</p>
          <ToApp api={api} />
        </>
      )}
      <p>Телефон сможет только отправлять шаги. Для каждого телефона создай отдельный ключ.</p>
      {instructions}
      {!keys && !error && <p>Загружаю ключи…</p>}
      {keys && keys.length < 5 && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            change({ name: e.target.elements.deviceName.value }, 'POST')
          }}
        >
          <label>
            Название телефона
            <input name="deviceName" placeholder="Мой телефон" maxLength={40} autoComplete="off" />
          </label>
          <button className="primary" disabled={busy}>
            Создать ключ
          </button>
        </form>
      )}
      <ErrorMsg value={error} />
      {keys?.length > 0 && (
        <div>
          <h3>Ключи · {keys.length} из 5</h3>
          {keys.map(({ id, name, created }) => (
            <div className="line" key={id}>
              <span>
                {name}
                <small>
                  {fmt(iso(new Date(created)))} · {id.slice(0, 6)}
                </small>
              </span>
              <button
                className="text-btn"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(t('Отозвать ключ «' + name + '»?'))) change({ id }, 'DELETE')
                }}
              >
                Отозвать
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
