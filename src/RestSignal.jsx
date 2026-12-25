import React, { useEffect, useState } from 'react'
import { Bell, BellOff, Send, X } from 'lucide-react'
import { allow, phoneState } from './push'
import { phone, want, wanted } from './signal'
import { ErrorMsg } from './Tools'

// What this phone does when the screen is off, and what it cannot do. Only `off` can be changed here.
const SAYS = {
  on: 'Экран можно погасить. Когда отдых кончится, придёт уведомление. Нужен интернет, а в беззвучном режиме оно придёт тихо.',
  mute: 'Уведомления о конце отдыха выключены. С погасшим экраном телефон промолчит.',
  off: 'Пока что с погасшим экраном телефон промолчит. Разреши уведомления, и конец отдыха будет слышно.',
  icon: 'С погасшим экраном этот телефон промолчит. На iPhone уведомления приходят только в Gymd со значка на экране «Домой», нужна iOS 16.4 или новее.',
  missing:
    'С погасшим экраном этот телефон промолчит: браузер не показывает уведомления. Открой Gymd в Chrome или со значка на телефоне.',
  refused:
    'С погасшим экраном этот телефон промолчит: уведомления для Gymd запрещены. Их можно разрешить в настройках телефона.',
  none: 'С погасшим экраном телефон промолчит: на этом сайте уведомления не настроены.',
}

export default function RestSignal({ close }) {
  const [state, tell] = useState(phone?.pushKey ? null : 'none'),
    [busy, lock] = useState(false),
    [error, err] = useState(''),
    [note, say] = useState('')
  useEffect(() => {
    if (state) return
    let here = true
    phoneState(phone.api, phone.id).then(
      (found) => here && tell(found === 'on' && !wanted() ? 'mute' : found),
      (e) => here && err(e.message),
    )
    return () => {
      here = false
    }
  }, [])
  async function run(work) {
    lock(true)
    err('')
    say('')
    try {
      await work()
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const turnOn = () =>
    run(async () => {
      if (state === 'off') {
        const answer = await allow(phone.api, phone.id, phone.pushKey)
        if (answer !== 'on') return tell(answer)
      }
      want(true)
      tell('on')
    })
  const silent = state && state !== 'on'
  return (
    <section className="signal-note" aria-label="Когда экран погас">
      <button className="icon" aria-label="Закрыть" onClick={close}>
        <X />
      </button>
      <h3>Когда экран погас</h3>
      {state && <p role="status">{SAYS[state]}</p>}
      {silent && state !== 'off' && state !== 'mute' && (
        <p>Держи экран включённым, тогда сигнал будет.</p>
      )}
      {!navigator.wakeLock && (
        <p>Экран может погаснуть и сам, этот телефон не даёт сайту это остановить.</p>
      )}
      {!navigator.vibrate && (
        <p>Вибрировать по просьбе сайта этот телефон не умеет, будет только звук.</p>
      )}
      <ErrorMsg value={error} />
      {note && <p role="status">{note}</p>}
      {(state === 'off' || state === 'mute') && (
        <button className="primary" disabled={busy} onClick={turnOn}>
          <Bell />
          Включить сигнал
        </button>
      )}
      {state === 'on' && (
        <div className="signal-keys">
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await phone.api('device/test', {})
                say('Отправлено, сейчас придёт.')
              })
            }
          >
            <Send />
            Проверить
          </button>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => {
              want(false)
              tell('mute')
            }}
          >
            <BellOff />
            Выключить
          </button>
        </div>
      )}
    </section>
  )
}
