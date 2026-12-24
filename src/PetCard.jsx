import React, { useEffect, useRef } from 'react'
import { ChevronRight, X } from 'lucide-react'
import { recall, remember } from './day'
import { art } from './foodArt'
import { picturesOf } from './foodPictures'
import PetArt from './petArt'
import PetRoom, { seasonOf, timeOf } from './PetRoom'
import { answerTo, useActs } from './petActs'
import { known, load, newsOf, usePet } from './petStore'
import { HABITS, THINGS, knows, lineOf, says, sleepOf } from './petWords'

export const drawn = (dish) => (dish == null ? undefined : art[picturesOf(dish)[0]])

// The pet on the day: a look into its room and one sentence. `changed` is anything that is new after
// every entry of the diary.
export default function PetCard({ api, id, date, changed, open }) {
  const { data, error } = usePet(id)
  const [act, play] = useActs()
  const before = useRef(null)
  useEffect(() => {
    // Several entries in a row are one question.
    const timer = setTimeout(() => load(api, id, date), before.current ? 500 : 0)
    return () => clearTimeout(timer)
  }, [id, date, changed])
  useEffect(() => {
    const back = () => document.hidden || load(api, id, date)
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [id, date])
  const pet = data?.pet
  useEffect(() => {
    const answer = pet && answerTo(before.current, pet)
    before.current = pet ?? before.current
    if (answer) play(answer)
  }, [pet])

  const hour = new Date().getHours()
  const time = timeOf(hour)
  if (!data) {
    const last = known(id)
    // Without a network it stays where it was, without its sentence.
    return last && !error ? <div className="card pet-card" /> : null
  }
  if (!pet) return <NoPet id={id} invites={data.invites ?? []} open={open} />
  const news = newsOf(pet, [...THINGS, ...HABITS])
  const line = news
    ? 'Есть новость. Загляни.'
    : pet.visit === 'away'
      ? null
      : act?.about
        ? lineOf(pet.kind, act.about, act.turn)
        : says(pet, date, time === 'night')
  const asleep = time === 'night' && !act
  return (
    <button className="card pet-card" onClick={open}>
      <span className="pet-view">
        <PetRoom kind={pet.kind} time={time} season={seasonOf(date)} id="pet-card-window" />
        {pet.visit !== 'away' && (
          <PetArt
            {...pet}
            calm
            fit
            act={act?.act ?? (asleep ? sleepOf(pet, date) : null)}
            dish={drawn(act?.dish)}
            tower={pet.kind === 'capy' && knows(pet, 'tower')}
          />
        )}
      </span>
      <span className="pet-line">
        <b translate="no">{pet.name}</b>
        {/* In the way of a person who speaks, not of a label. */}
        <span>{line ?? 'В гостях. Одна запись в дневнике, и дорога домой открыта.'}</span>
      </span>
      <ChevronRight />
    </button>
  )
}

function NoPet({ id, invites, open }) {
  const [invite] = invites
  const [away, put] = React.useState(() => recall('pet-off-' + id, false))
  if (invite)
    return (
      <button className="card pet-card pet-invited" onClick={open}>
        <span className="pet-view">
          <PetRoom kind={invite.kind} time="day" season="plain" id="pet-card-window" />
          <PetArt kind={invite.kind} mood="glad" calm fit />
        </span>
        <span className="pet-line">
          <b>
            <span translate="no">{invite.from.name}</span>
          </b>
          <span>Зовёт тебя к общему питомцу.</span>
        </span>
        <ChevronRight />
      </button>
    )
  if (away) return null
  return (
    <div className="card pet-none">
      <button onClick={open}>
        <span aria-hidden="true">
          <PetArt kind="cat" stage={1} live={false} fit />
          <PetArt kind="capy" stage={1} live={false} fit />
        </span>
        <b>Завести питомца</b>
      </button>
      <button
        className="icon"
        aria-label="Больше не предлагать питомца"
        onClick={() => {
          remember('pet-off-' + id, true)
          put(true)
        }}
      >
        <X />
      </button>
    </div>
  )
}
