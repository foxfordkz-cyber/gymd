import React, { useState } from 'react'
import { t } from './lang'
import { COATS } from './sharedWeek'
import PetArt from './petArt'
import PetRoom, { seasonOf, timeOf } from './PetRoom'
import { ErrorMsg } from './Tools'
import { seeNews, send } from './petStore'
import { NAMES } from './petWords'

const KINDS = {
  cat: ['Котёнок', 'Любопытство, быстрые лапы и любовь к коробкам.'],
  capy: ['Капибара', 'Спокойствие, тёплая вода и мандарин на голове.'],
}

// What the other one sees, in the words of the contract between the two, before anybody says yes.
export const Seen = () => (
  <ul className="pet-seen">
    <li>
      Питомец общий, его сытость, лёгкость, сила и бодрость видны обоим. По ним обычно можно понять, что
      у тебя слишком мало еды или пропущена тренировка.
    </li>
    <li>Есть ли у тебя сегодня хоть одна запись: да или нет.</li>
    <li>Калории, вес и сами записи не видны. Их открывает только доступ к дневнику.</li>
  </ul>
)
// Stands wherever somebody can still say no.
export const BeforeYes = () => (
  <>
    <h3>Что увидит другой человек</h3>
    <Seen />
    <p>
      Если это не подходит, внизу экрана питомца есть «Питомец без еды». Там же «Дальше по отдельности»:
      уйти можно в любой момент.
    </p>
  </>
)

export const People = ({ people, busy, pick }) =>
  people.length > 0 && (
    <ul className="pet-people">
      {people.map((person, i) => (
        <li key={person.id}>
          <button disabled={busy} onClick={() => pick(person.id)}>
            <span
              className="mate"
              style={{ background: COATS[(i % (COATS.length - 1)) + 1] }}
              aria-hidden="true"
            >
              {[...person.name][0]?.toUpperCase()}
            </span>
            <b translate="no">{person.name}</b>
            <span>Позвать</span>
          </button>
        </li>
      ))}
    </ul>
  )

function useSending(api, id) {
  const [busy, lock] = useState(false),
    [error, err] = useState('')
  const run = async (path, body, then) => {
    lock(true)
    err('')
    try {
      const data = await send(api, id, path, body)
      then?.(data)
    } catch (e) {
      err(e.message)
      lock(false)
    }
  }
  return { busy, error, run }
}

// Which one, what it is called and with whom. Three short steps, nothing to read before.
export function PetStart({ api, id, date, people, gone, step, turn }) {
  const [kind, choose] = useState('cat'),
    [name, type] = useState('')
  const { busy, error, run } = useSending(api, id)
  const others = people.filter((person) => person.id !== id)
  const start = (body) => run('pet', { ...body, date }, ({ pet }) => pet && seeNews(pet))
  const ready = name.trim().length > 0
  return (
    <div className="stack pet-start">
      {step === 'kind' && (
        <>
          <div className="pet-kinds">
            {Object.entries(KINDS).map(([it, [title, text]]) => (
              <button
                key={it}
                className={'pet-kind pet-kind-' + it}
                onClick={() => {
                  choose(it)
                  type('')
                  turn('name')
                }}
              >
                <PetArt kind={it} stage={1} mood="glad" fit />
                <b>{title}</b>
                <small>{text}</small>
              </button>
            ))}
          </div>
          <p>Питомец живёт тем, что записано в дневнике. Растить его можно вдвоём, пополам.</p>
          {gone && (
            <button className="secondary" disabled={busy} onClick={() => start({ back: gone.id })}>
              <span>
                Вернуть: <span translate="no">{gone.name}</span>
              </span>
            </button>
          )}
        </>
      )}
      {step === 'name' && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            if (ready) turn('who')
          }}
        >
          <div className={'pet-portrait pet-kind-' + kind}>
            <PetArt
              kind={kind}
              stage={1}
              mood={ready ? 'glad' : 'calm'}
              act={ready ? 'hop' : null}
              fit
            />
          </div>
          <label>
            Имя питомца
            <input
              value={name}
              maxLength={24}
              autoComplete="off"
              enterKeyHint="next"
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <div className="pet-names" role="group" aria-label="Примеры имён">
            {NAMES[kind].map((idea) => (
              <button
                type="button"
                key={idea}
                aria-pressed={name === t(idea)}
                onClick={() => type(t(idea))}
              >
                {idea}
              </button>
            ))}
          </div>
          <button className="primary" disabled={!ready}>
            Дальше
          </button>
        </form>
      )}
      {step === 'who' && (
        <>
          <div className={'pet-portrait pet-portrait-low pet-kind-' + kind}>
            <PetArt kind={kind} stage={1} mood="calm" fit />
          </div>
          <p>Вдвоём каждый даёт половину. Норма у каждого своя, сравнений нет.</p>
          {others.length > 0 && <BeforeYes />}
          <People
            people={others}
            busy={busy}
            pick={(invite) => start({ name: name.trim(), kind, invite })}
          />
          <button
            className="secondary"
            disabled={busy}
            onClick={() => start({ name: name.trim(), kind })}
          >
            Пока без пары
          </button>
        </>
      )}
      <ErrorMsg value={error} />
    </div>
  )
}

export function PetInvite({ api, id, date, invite }) {
  const { busy, error, run } = useSending(api, id)
  const answer = (yes) =>
    run('pet/answer', { id: invite.id, yes, date }, ({ pet }) => yes && pet && seeNews(pet))
  return (
    <div className="stack pet-start">
      <div className="pet-world pet-small">
        <PetRoom
          kind={invite.kind}
          time={timeOf(new Date().getHours())}
          season={seasonOf(date)}
          id="pet-invite"
        />
        <PetArt kind={invite.kind} mood="glad" />
      </div>
      <p className="pet-call">
        <b translate="no">{invite.from.name}</b>
        <span>Зовёт тебя к общему питомцу. Ты даёшь половину того, чем он живёт.</span>
      </p>
      <p>
        Имя питомца: <span translate="no">{invite.name}</span>
      </p>
      <BeforeYes />
      <button className="primary" disabled={busy} onClick={() => answer(true)}>
        Растить вместе
      </button>
      <button className="secondary" disabled={busy} onClick={() => answer(false)}>
        Не сейчас
      </button>
      <ErrorMsg value={error} />
    </div>
  )
}
