import React, { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { fmt } from './day'
import { allow, phoneState } from './push'
import { remindersOf } from './reminders'
import { daysWord } from './PetNeeds'
import { People, PetInvite, Seen } from './PetStart'

const RESTS = [1, 3, 7, 14]

function Switch({ name, note, on, turn, ...rest }) {
  return (
    <label className="remind-line">
      <span />
      <span>
        <b>{name}</b>
        <small>{note}</small>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={on}
        onChange={(e) => turn(e.target.checked)}
        {...rest}
      />
    </label>
  )
}

// Everything around the pet that is not the pet: messages, a rest, its name, the other one, the way out.
// Each row opens in its place.
export default function PetCare({ api, id, date, pet, invites, people, goals, save, pushKey, ...rest }) {
  const { change, busy, reminders } = rest
  const [part, unfold] = useState(null),
    [name, type] = useState(pet.name),
    [note, say] = useState('')
  const alone = pet.parents.length < 2
  const other = pet.parents.find((person) => !person.me)
  const others = people.filter((person) => person.id !== id)
  const own = { at: '18:00', daily: false, ...goals.reminders?.pet }

  // The phone asks for its permission only now, after the tap.
  const call = async (on) => {
    say('')
    try {
      if (on) {
        let phone = await phoneState(api, id)
        if (phone === 'off') phone = await allow(api, id, pushKey)
        if (phone !== 'on') return say('Телефон не разрешает уведомления.')
      }
      await save({ reminders: { ...remindersOf(goals.reminders), pet: { ...own, on } } })
    } catch (e) {
      say(e.message)
    }
  }
  const row = (key, text, value, children) => (
    <li>
      <button
        className="pet-row"
        aria-expanded={part === key}
        onClick={() => unfold(part === key ? null : key)}
      >
        <span>{text}</span>
        {value && <small>{value}</small>}
        <ChevronRight />
      </button>
      {part === key && <div className="stack">{children}</div>}
    </li>
  )
  return (
    <section className="card pet-care">
      <ul>
        {pushKey && (
          <li>
            <Switch
              name="Сообщения от питомца"
              note="Не чаще одного в день."
              on={own.on === true}
              turn={call}
            />
            {(own.on || note) && (
              <button className="pet-row" onClick={reminders}>
                <span role="status">{note || 'Время и частота'}</span>
                <small>Напоминания</small>
                <ChevronRight />
              </button>
            )}
          </li>
        )}
        <li>
          <Switch
            name="Питомец без еды"
            note="Еда не влияет ни на что. Видно это только тебе."
            on={pet.foodless === true}
            turn={(foodless) => change({ foodless })}
            disabled={busy}
          />
        </li>
        {row(
          'rest',
          'Отдых',
          pet.rest && 'до ' + fmt(pet.rest.until),
          pet.rest ? (
            <button className="secondary" disabled={busy} onClick={() => change({ rest: 0 })}>
              Закончить отдых
            </button>
          ) : (
            <>
              <p>Болезнь, поездка или просто пауза. Ничего не теряется, причину никто не спросит.</p>
              <div className="pet-names" role="group" aria-label="Сколько дней">
                {RESTS.map((n) => (
                  <button key={n} disabled={busy} onClick={() => change({ rest: n })}>
                    {daysWord(n)}
                  </button>
                ))}
              </div>
            </>
          ),
        )}
        {row(
          'name',
          'Имя',
          <span translate="no">{pet.name}</span>,
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault()
              if (await change({ name: name.trim() })) unfold(null)
            }}
          >
            <input
              aria-label="Имя"
              value={name}
              maxLength={24}
              autoComplete="off"
              onChange={(e) => type(e.target.value)}
            />
            <button className="primary" disabled={busy || !name.trim() || name.trim() === pet.name}>
              Сохранить
            </button>
          </form>,
        )}
        {alone &&
          pet.waiting &&
          row(
            'pair',
            'Приглашение ждёт ответа',
            <span translate="no">{pet.waiting.name}</span>,
            <button className="secondary" disabled={busy} onClick={() => change({ invite: null })}>
              Отозвать
            </button>,
          )}
        {alone &&
          !pet.waiting &&
          others.length > 0 &&
          row(
            'pair',
            'Растить вдвоём',
            null,
            <>
              <People people={others} busy={busy} pick={(invite) => change({ invite })} />
              <b>Что увидит другой человек</b>
              <Seen />
            </>,
          )}
        {other && row('seen', 'Что видно другому', <span translate="no">{other.name}</span>, <Seen />)}
        {row(
          'leave',
          alone ? 'Отпустить питомца' : 'Дальше по отдельности',
          null,
          <>
            <p>
              {alone
                ? 'Вернуть можно в течение 30 дней.'
                : 'У каждого останется свой питомец, каким он есть сейчас. Обмен закончится сразу.'}
            </p>
            <button className="danger" disabled={busy} onClick={() => change({}, 'DELETE')}>
              {alone ? 'Отпустить' : 'Разделить'}
            </button>
          </>,
        )}
      </ul>
      {invites.map((invite) => (
        <PetInvite key={invite.id} {...{ api, id, date, invite }} />
      ))}
    </section>
  )
}
