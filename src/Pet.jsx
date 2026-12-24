import React, { useEffect, useRef, useState } from 'react'
import { ErrorMsg, Modal } from './Tools'
import PetCare from './PetCare'
import { Clothes, Needs, News, Way } from './PetNeeds'
import { timeOf } from './PetRoom'
import { PetInvite, PetStart } from './PetStart'
import PetWorld from './PetWorld'
import { answerTo, heavily, useActs } from './petActs'
import { findsOf, load, newsOf, seeNews, send, useFresh, usePet } from './petStore'
import { HABITS, THINGS, knows, lineOf, says } from './petWords'

// What can be done right now for the own half: one button with the words of the diary.
function deed({ kind, need }, hands) {
  const meal = ['Записать еду', hands.food],
    plate = ['Что сегодня в тарелке', hands.foods],
    gym = ['К тренировке', hands.day],
    sleep = ['Записать сон', hands.sleep]
  const all = {
    ...{ walk: ['Записать шаги', hands.steps], water: ['Выпить стакан воды', hands.water] },
    ...{ eat: meal, lighter: plate, protein: plate, train: gym, sleep },
    write: need === 'power' ? gym : need === 'energy' ? sleep : meal,
  }
  return all[kind]
}

// What it shows when its screen opens: the best reason of the day.
function welcome(pet) {
  const { both, trained, find } = pet.today
  if (pet.visit === 'back') return { act: 'hop', ms: 3600, about: 'back' }
  if (pet.mood === 'heavy') return heavily
  if (both && knows(pet, 'five')) return { act: 'five', about: 'both' }
  if (trained)
    return [
      { act: 'squat', ms: 5200, about: 'train2' },
      ...(knows(pet, 'lift') ? [{ act: 'lift', ms: 3000, about: 'train2' }] : []),
    ]
  if (find) return { act: 'hop', ms: 3600, about: 'find' }
  return { act: 'hop', ms: 700 }
}

function PetHome({ api, id, date, data, hands, reminders, people, goals, save, pushKey }) {
  const { pet } = data
  const time = timeOf(new Date().getHours()),
    night = time === 'night',
    away = pet.visit === 'away'
  const [act, play] = useActs(pet.kind, night)
  const [fed, feed] = useState([]),
    [error, err] = useState(''),
    [busy, lock] = useState(false)
  const [news, tell] = useState(() => newsOf(pet, [...THINGS, ...HABITS]))
  const [grown, grow] = useState(!news)
  const [finds] = useState(() => findsOf(pet, date))
  const before = useRef(null)
  // It stands there small for a second, then it jumps and is bigger.
  useEffect(() => {
    if (grown) return
    const timer = setTimeout(() => {
      grow(true)
      play({ act: 'hop', ms: 700 })
    }, 1100)
    return () => clearTimeout(timer)
  }, [grown])
  useEffect(() => {
    const was = before.current
    before.current = pet
    if (was) {
      const answer = answerTo(was, pet)
      if (answer) play(answer)
    } else if (!news) {
      seeNews(pet)
      if (!night && !pet.rest && !away) play(welcome(pet))
    }
  }, [pet])

  // Strokes, games and bowls are small: without a network they simply stay on this phone.
  const care = (body) => {
    if (body.meal) feed((all) => [...all, body.meal])
    send(api, id, 'pet/care', { ...body, date }).catch(() => {})
  }
  const change = async (body, method = 'PUT') => {
    lock(true)
    err('')
    try {
      await send(api, id, 'pet', { ...body, date }, method)
      return true
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const bowls = pet.today.bowls.map((bowl) => (fed.includes(bowl.id) ? { ...bowl, fed: true } : bowl))
  const next = !pet.rest && !away && deed(pet.wish, hands)
  return (
    <div className="stack pet-home">
      {news ? (
        <News
          pet={pet}
          news={news}
          done={() => {
            seeNews(pet)
            // Whoever does not wait for the jump sees it big at once.
            grow(true)
            tell(null)
            play({ act: 'hop', ms: 700 })
          }}
        />
      ) : (
        <p className="pet-says" aria-live="polite">
          {away
            ? 'Я в гостях. Одна запись в дневнике, и я иду домой.'
            : act?.about
              ? lineOf(pet.kind, act.about, act.turn)
              : says(pet, date, night)}
        </p>
      )}
      <PetWorld
        pet={{ ...pet, today: { ...pet.today, bowls } }}
        stage={grown ? pet.stage : news.from}
        {...{ date, time, finds, act, play, care }}
        write={hands.food}
      />
      {next && (
        <button className="primary" onClick={next[1]}>
          {next[0]}
        </button>
      )}
      <ErrorMsg value={error} />
      <Needs pet={pet} />
      <Way pet={pet} walk={hands.steps} />
      <Clothes pet={pet} busy={busy} change={change} />
      <PetCare
        {...{ api, id, date, pet, people, goals, save, pushKey, change, busy, reminders }}
        invites={data.invites ?? []}
      />
    </div>
  )
}

const STEPS = { kind: 'Кто будет жить здесь?', name: 'Как зовут?', who: 'Вдвоём?' }
const BACK = { who: 'name', name: 'kind' }

// The screen of the pet. Without one it is the way to it, with an invitation the question.
export default function Pet({ api, id, date, people, changed, close, ...rest }) {
  const { data, error } = usePet(id)
  const [step, turn] = useState('kind')
  useFresh(api, id, date, changed)
  const pet = data?.pet,
    invite = data?.invites?.[0]
  const starts = data && !pet && !invite
  return (
    <Modal
      full
      close={close}
      back={starts && BACK[step] ? () => turn(BACK[step]) : undefined}
      title={
        pet ? (
          <span translate="no">{pet.name}</span>
        ) : starts ? (
          STEPS[step]
        ) : invite ? (
          'Приглашение'
        ) : (
          'Питомец'
        )
      }
    >
      {pet && <PetHome key={pet.id} {...{ api, id, date, data, people }} {...rest} />}
      {!pet && invite && <PetInvite {...{ api, id, date, invite }} />}
      {starts && <PetStart {...{ api, id, date, people, step, turn }} gone={data.gone} />}
      {!data && error && (
        <div className="stack">
          <ErrorMsg value={error.message} />
          <button className="secondary" onClick={() => load(api, id, date)}>
            Обновить
          </button>
        </div>
      )}
    </Modal>
  )
}
