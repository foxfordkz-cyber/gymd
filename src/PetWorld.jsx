import React, { useEffect, useRef, useState } from 'react'
import { Drawn } from './foodArt'
import { picturesOf } from './foodPictures'
import { COATS } from './sharedWeek'
import PetArt from './petArt'
import PetRoom, { FINDS, seasonOf } from './PetRoom'
import { EAT } from './petActs'
import { Bowl, EmptyBowl, Wool } from './petThings'
import { Crown } from './petCapy'
import { findOf, knows, sleepOf } from './petWords'

export const drawn = (dish) => (dish == null ? undefined : <Drawn of={picturesOf(dish)[0]} />)

const between = (n) => Math.min(1, Math.max(-1, n))
const MOST = 5

// One meal of today. It can be pulled to the pet or tapped, both feed.
function Dish({ bowl, feed, over }) {
  const [at, move] = useState(null)
  const pulled = useRef(null)
  const drop = (e) => {
    const from = pulled.current
    if (!from) return
    move(null)
    if (from.far && e.type === 'pointerup' && over(e)) feed(bowl)
  }
  return (
    <button
      className={'pet-bowl' + (at ? ' pulled' : '')}
      style={at ? { translate: `${at[0]}px ${at[1]}px` } : undefined}
      aria-label={bowl.fed ? `Съедено: ${bowl.name ?? 'еда'}` : `Покормить: ${bowl.name ?? 'еда'}`}
      aria-disabled={bowl.fed}
      onPointerDown={(e) => {
        pulled.current = null
        if (bowl.fed || e.button) return
        e.currentTarget.setPointerCapture(e.pointerId)
        pulled.current = { x: e.clientX, y: e.clientY, far: false }
      }}
      onPointerMove={(e) => {
        const from = pulled.current
        if (!from || !e.currentTarget.hasPointerCapture(e.pointerId)) return
        const way = [e.clientX - from.x, e.clientY - from.y]
        from.far ||= Math.hypot(...way) > 8
        if (from.far) move(way)
      }}
      onPointerUp={drop}
      onPointerCancel={drop}
      onClick={() => {
        // The click that follows a pull is not a tap.
        const far = pulled.current?.far
        pulled.current = null
        if (!far && !bowl.fed) feed(bowl)
      }}
    >
      <svg viewBox="-34 -62 68 66" width="60" height="58" aria-hidden="true">
        <Bowl w={62} food={bowl.fed ? null : drawn(bowl.name ?? '')} />
      </svg>
      {bowl.mine === false && <i style={{ background: COATS[1] }} />}
    </button>
  )
}

// The room with the pet in it. A finger is watched, a tap makes it jump, stroking makes it lean in.
export default function PetWorld({ pet, stage, date, time, finds, act, play, care, write }) {
  const [look, see] = useState(null),
    [lean, bend] = useState(0)
  const touch = useRef(null),
    hand = useRef(null),
    taps = useRef([]),
    rest = useRef(0)
  useEffect(() => () => clearTimeout(rest.current), [])
  const night = time === 'night',
    asleep = night && !act,
    away = pet.visit === 'away'
  const bowls = pet.today.bowls.slice(-MOST),
    found = ['find', 'back'].includes(act?.about) && findOf(pet, date)
  // The bored kitten has its wool already, and who is ill has tea.
  const has = pet.mood === 'ill' || (pet.kind === 'cat' && pet.mood === 'bored')
  const plays =
    pet.things.includes('wool') && !away && !found && !has && !['play', 'back'].includes(act?.act)

  const toward = (e) => {
    const box = touch.current.getBoundingClientRect()
    return [
      between((2 * (e.clientX - box.x)) / box.width - 1),
      between((2 * (e.clientY - box.y)) / box.height - 0.9),
    ]
  }
  // Its eyes stay on the finger for a moment.
  const letGo = () => {
    clearTimeout(rest.current)
    rest.current = setTimeout(() => {
      see(null)
      bend(0)
    }, 900)
  }
  const stroked = () => {
    play({ act: 'purr', ms: 1600, about: 'stroke' })
    care({ kind: 'stroke' })
  }
  function tapped() {
    if (asleep || act?.night) {
      const peek = knows(pet, 'peek')
      return play({
        ...{ act: sleepOf(pet, date), peek, night: true },
        ...{ ms: 2400, about: peek ? 'peek' : 'night' },
      })
    }
    if (act?.act === 'five')
      return play({ act: pet.kind === 'capy' ? 'clap' : 'hop', ms: 1400, about: 'five' })
    const now = Date.now()
    taps.current = [...taps.current.filter((at) => now - at < 1500), now]
    if (taps.current.length > 2 && knows(pet, 'flip')) {
      taps.current = []
      return play({ act: 'flip', ms: 1000, about: 'flip' })
    }
    play([
      { act: 'hop', ms: 640, about: 'tap' },
      { act: null, ms: 1400, about: 'tap' },
    ])
  }
  const over = (e) => {
    const box = touch.current?.getBoundingClientRect()
    return (
      !!box &&
      e.clientX > box.left &&
      e.clientX < box.right &&
      e.clientY > box.top &&
      e.clientY < box.bottom
    )
  }
  const feed = (bowl) => {
    play({ act: 'eat', ms: EAT, about: 'fed', dish: bowl.name ?? '' })
    care({ kind: 'feed', meal: bowl.id })
  }
  return (
    <div className="pet-world">
      <PetRoom
        kind={pet.kind}
        time={time}
        season={seasonOf(date)}
        finds={finds}
        lights={knows(pet, 'window') && (night || time === 'evening')}
        id="pet-window"
      />
      {!away && (
        <>
          <PetArt
            {...pet}
            stage={stage}
            act={act?.act ?? (asleep ? sleepOf(pet, date) : null)}
            peek={act?.peek}
            dish={drawn(act?.dish)}
            look={look ?? undefined}
            lean={lean}
            tower={pet.kind === 'capy' && knows(pet, 'tower')}
            className={act?.act === 'play' && knows(pet, 'tower') ? 'pet-far' : ''}
          />
          <button
            ref={touch}
            className="pet-touch"
            aria-label="Погладить питомца"
            // A finger has its own ways below, this is the keyboard.
            onClick={(e) => e.detail === 0 && stroked()}
            onPointerDown={(e) => {
              if (e.button) return
              clearTimeout(rest.current)
              e.currentTarget.setPointerCapture(e.pointerId)
              hand.current = { x: e.clientX, y: e.clientY, way: 0 }
              if (!asleep) see(toward(e))
            }}
            onPointerMove={(e) => {
              const from = hand.current
              if (!from) return
              from.way += Math.hypot(e.clientX - from.x, e.clientY - from.y)
              Object.assign(from, { x: e.clientX, y: e.clientY })
              if (from.way < 40) return
              bend(toward(e)[0] * 9)
              if (act?.act !== 'purr' || act.ms) play({ act: 'purr', about: 'stroke' })
            }}
            onPointerUp={() => {
              const { way = 0 } = hand.current ?? {}
              hand.current = null
              letGo()
              if (way < 40) tapped()
              else stroked()
            }}
            onPointerCancel={() => {
              hand.current = null
              letGo()
              play(null)
            }}
          />
        </>
      )}
      {found && (
        <svg className="pet-find" viewBox="-20 -36 40 40" width="60" height="60" aria-hidden="true">
          {FINDS[found]}
        </svg>
      )}
      <div className="pet-bowls">
        {bowls.map((bowl) => (
          <Dish key={bowl.id} bowl={bowl} feed={feed} over={over} />
        ))}
        {!bowls.length && !pet.foodless && !away && (
          <button className="pet-bowl" aria-label="Записать еду" onClick={write}>
            <svg viewBox="-40 -52 80 60" width="66" height="50" aria-hidden="true">
              <EmptyBowl />
            </svg>
          </button>
        )}
      </div>
      {plays && (
        <button
          className="pet-ball"
          aria-label="Поиграть"
          onClick={() => {
            play({ act: 'play', ms: 3200, about: 'play' })
            care({ kind: 'play' })
          }}
        >
          <svg viewBox="-22 -40 44 44" width="44" height="44" aria-hidden="true">
            {pet.kind === 'capy' ? <Crown /> : <Wool thread={false} />}
          </svg>
        </button>
      )}
    </div>
  )
}
