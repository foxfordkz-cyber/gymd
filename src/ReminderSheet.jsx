import React, { useEffect, useState } from 'react'
import { Bell, BellOff, PawPrint, Send } from 'lucide-react'
import { findExercise } from './catalog'
import { FoodPic } from './Plate'
import { KINDS, REMINDERS, TIMES, anyOn, remindersOf } from './reminders'
import { allow, forbid, phoneState } from './push'
import { Dial } from './Scenes'
import Thumb from './Thumb'
import { ErrorMsg } from './Tools'
import './reminders.css'

const ROWS = {
  training: {
    name: 'Тренировка',
    when: 'В дни по плану, пока она не отмечена',
    picture: <Thumb item={findExercise('Приседания')} name="Приседания" />,
  },
  food: {
    name: 'Еда',
    when: 'Если за день записано мало',
    picture: <FoodPic name="Гречка с курицей" />,
  },
  weight: {
    name: 'Вес',
    when: 'Если последней записи три дня или больше',
    picture: <Dial kg={1} />,
  },
  pet: {
    name: 'Питомец',
    when: 'Одно в день, обычно до четырёх в неделю',
    picture: <PawPrint />,
  },
}
const BLOCKED = {
  icon: 'На iPhone напоминания приходят только в Gymd со значка на экране «Домой», нужна iOS 16.4 или новее. Открой Gymd оттуда.',
  missing: 'Этот браузер не показывает уведомления. Открой Gymd в Chrome или со значка на телефоне.',
  refused:
    'Уведомления для Gymd запрещены. Разреши их в настройках телефона, в разделе уведомлений Gymd или браузера.',
}

export default function ReminderSheet({ api, id, pushKey, demo, goals, save }) {
  const [phone, tell] = useState(demo ? 'demo' : null),
    [busy, lock] = useState(false),
    [error, err] = useState(''),
    [note, say] = useState('')
  const reminders = remindersOf(goals.reminders)
  // Its switch is on the screen of the pet. Here it stands for those who have turned it on.
  const [pet] = useState(reminders.pet.on)
  const some = anyOn(goals.reminders)
  const blocked = !!BLOCKED[phone]
  useEffect(() => {
    if (demo) return
    let active = true
    phoneState(api, id).then(
      (state) => active && tell(state),
      (e) => active && err(e.message),
    )
    return () => {
      active = false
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
  // Only a yes on this phone turns the first reminder on, without it nothing would come.
  const ready = async () => {
    if (phone !== 'off') return true
    const state = await allow(api, id, pushKey)
    tell(state)
    return state === 'on'
  }
  const change = (kind, patch) =>
    run(async () => {
      if (patch.on && !some && !(await ready())) return
      await save({ reminders: { ...reminders, [kind]: { ...reminders[kind], ...patch } } })
    })
  const stop = () =>
    run(async () => {
      const off = KINDS.map((kind) => [kind, { ...reminders[kind], on: false }])
      await save({ reminders: Object.fromEntries(off) })
      if (phone === 'on') {
        await forbid(api, id)
        tell('off')
      }
      say('Больше ничего не придёт.')
    })
  return (
    <div className="stack remind">
      <p>
        {demo
          ? 'Это демо, здесь ничего не отправляется.'
          : (BLOCKED[phone] ??
            (reminders.pet.on
              ? 'Придёт только то, что включено здесь, не больше двух напоминаний в день. Ночью тихо.'
              : 'Придёт только то, что включено здесь, и не чаще раза в день. Ночью тихо.'))}
      </p>
      <ul>
        {KINDS.filter((kind) => kind !== 'pet' || pet).map((kind) => {
          const { name, when, picture } = ROWS[kind]
          const { on, at } = reminders[kind]
          return (
            <li key={kind}>
              <label className="remind-line">
                <span className="remind-pic">{picture}</span>
                <span>
                  <b>{name}</b>
                  <small>{when}</small>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={on}
                  disabled={busy || (!demo && !phone) || (blocked && !on)}
                  onChange={(e) => change(kind, { on: e.target.checked })}
                />
              </label>
              {on && (
                <div className="remind-more">
                  <select
                    aria-label={'Во сколько: ' + name}
                    value={at}
                    disabled={busy}
                    onChange={(e) => change(kind, { at: e.target.value })}
                  >
                    {TIMES.map((time) => (
                      <option key={time} value={time}>
                        {time.replace(/^0/, '')}
                      </option>
                    ))}
                  </select>
                  {kind === 'pet' && (
                    <label className="remind-daily">
                      <input
                        type="checkbox"
                        checked={reminders.pet.daily}
                        disabled={busy}
                        onChange={(e) => change('pet', { daily: e.target.checked })}
                      />
                      Можно каждый день
                    </label>
                  )}
                  <p>
                    <b>{REMINDERS[kind].ru[0]}</b>
                    <span>{REMINDERS[kind].ru[1]}</span>
                  </p>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <ErrorMsg value={error} />
      {note && <p role="status">{note}</p>}
      {some && phone === 'off' && (
        <div className="tip stack">
          <p>На этом телефоне выключено.</p>
          <button className="primary" disabled={busy} onClick={() => run(ready)}>
            <Bell />
            Включить здесь
          </button>
        </div>
      )}
      {some && phone === 'on' && (
        <button
          className="secondary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await api('device/test', {})
              say('Пробное отправлено, придёт через несколько секунд.')
            })
          }
        >
          <Send />
          Прислать пробное
        </button>
      )}
      {some && (
        <button className="secondary" disabled={busy} onClick={stop}>
          <BellOff />
          Выключить все
        </button>
      )}
    </div>
  )
}
