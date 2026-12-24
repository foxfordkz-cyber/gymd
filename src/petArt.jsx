import React, { useId } from 'react'
import { d } from './petPath'
import * as cat from './petCat'
import * as capy from './petCapy'
import {
  Bell,
  Blanket,
  Cape,
  Cloth,
  Compress,
  Cup,
  Drop,
  Dumbbell,
  EmptyBowl,
  Pillow,
  Scarf,
  Takiya,
  Wool,
} from './petThings'
import './pet.css'

// The pet of two people. Both kinds share the poses, the moods and the timing, the files petCat.jsx and
// petCapy.jsx hold the parts they are made of. The ground is at y = 280 of a box of 320 by 300.
const KINDS = { cat, capy }

// Every mood: a posture, a look of the eyes, ears, mouth, tail and a thing beside it.
// `lids`: how far the upper lid is down (0 to 1) and its slope, `low`: the lower lid of a smile.
const MOODS = {
  glad: {
    pose: 'Stand',
    lids: 0,
    low: 0.4,
    mouth: 'laugh',
    tail: 'up',
    legs: [0, 0, 0, -46],
    ears: [2, -2],
    up: 6,
  },
  calm: { pose: 'Sit', lids: 0.12, mouth: 'smile', tail: 'side', ears: [0, 0] },
  hungry: {
    pose: 'Sit',
    lids: 0,
    mouth: 'meow',
    tail: 'side',
    ears: [-6, 8],
    look: [0.1, -0.7],
    thing: 'bowl',
    wide: 1.12,
  },
  heavy: {
    pose: 'Slump',
    lids: 0.42,
    slope: 5,
    mouth: 'puff',
    tail: 'side',
    ears: [-14, 14],
    cheeks: true,
  },
  weak: {
    pose: 'Sit',
    lids: 0.3,
    slope: 14,
    mouth: 'wave',
    tail: 'low',
    ears: [-34, 34],
    look: [0.7, 0.7],
    arms: [0, -44],
    thing: 'dumbbell',
    down: 6,
    turn: 6,
    drop: true,
  },
  sleepy: {
    pose: 'Sit',
    lids: 0.68,
    mouth: 'yawn',
    tail: 'low',
    ears: [-22, 22],
    thing: 'pillow',
    turn: -8,
    down: 4,
  },
  bored: {
    pose: 'Lie',
    lids: 0.42,
    mouth: 'flat',
    tail: 'low',
    ears: [-20, 24],
    look: [-0.5, -0.8],
    thing: 'wool',
  },
  ill: {
    pose: 'Lie',
    lids: 0.46,
    slope: 12,
    mouth: 'wave',
    crown: 'cloth',
    ears: [-30, 30],
    thing: 'bed',
    cheeks: true,
  },
}

function Eye({ art, n, x, id, side, mood, look, shut }) {
  const { y } = art.face
  const r = art.face.r * (n.big ?? 1)
  const { lids, slope = 0, low = 0, wide = 1 } = mood
  const line = art.colours.line
  if (shut)
    return (
      <path
        d={shut === 'happy' ? d`M${x - 11} ${y + 4}q11-13 22 0` : d`M${x - 11} ${y + 1}q11 10 22 0`}
        fill="none"
        stroke={line}
        strokeWidth="4"
        strokeLinecap="round"
      />
    )
  return (
    <g transform={`translate(${x} ${y})`}>
      <clipPath id={id}>
        <ellipse rx={r * Math.min(1.04, wide)} ry={r * wide} />
      </clipPath>
      <clipPath id={id + 'l'}>
        <circle r={r * wide + 1.2} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <circle r={r * 1.3} fill={n.eye} />
        <path
          d={d`M${-r * 1.4}${-r * 1.4}h${r * 2.8}v${r * 1.2}q${-r * 1.4}${-r * 0.7}${-r * 2.8} 0z`}
          fill={n.rim}
        />
        <g
          className="pet-gaze"
          style={{ transform: `translate(${look[0] * r * 0.2}px, ${look[1] * r * 0.2}px)` }}
        >
          <circle r={r * 0.74} cx="0.5" cy="0.5" fill="#17181b" />
          <circle r={r * 0.27} cx={-r * 0.27} cy={-r * 0.3} fill="#fff" />
          <circle r={r * 0.13} cx={r * 0.3} cy={r * 0.36} fill="#fff" />
        </g>
      </g>
      <g clipPath={`url(#${id}l)`}>
        <g transform={`rotate(${slope * side})`}>
          <g className="pet-lid" style={{ transform: `translate(0px, ${(lids * 2 - 2) * r}px)` }}>
            <path
              d={d`M${-r * 2}${-r * 2.4}h${r * 4}v${r * 3.2}q${-r * 2} ${r * 0.5}${-r * 4} 0z`}
              fill={art.colours.fur}
            />
          </g>
        </g>
        {low > 0 && (
          <path
            d={d`M${-r * 1.6} ${r * 2}v${-r * low * 2}q${r * 1.6}${-r * 0.9}${r * 3.2} 0V${r * 2}z`}
            fill={art.colours.fur}
          />
        )}
      </g>
    </g>
  )
}

const TONGUE = '#e98a7c'
function Mouth({ art, how }) {
  const [x, y] = art.face.mouth
  const dark = art.colours.mouth
  const line = {
    fill: 'none',
    stroke: dark,
    strokeWidth: 2.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  }
  const shapes = {
    smile: <path d="M-10-1c3 5 8 4 10-1 2 5 7 6 10 1" {...line} />,
    laugh: (
      <>
        <path d="M-9 0c0 9 4 14 9 14s9-5 9-14c-5 3-13 3-18 0z" fill={dark} />
        <path d="M-5 10c2-4 8-4 10 0-1 3-3 4-5 4s-4-1-5-4z" fill={TONGUE} />
        <path d="M-12-2c3 5 9 5 12-1 3 6 9 6 12 1" {...line} />
      </>
    ),
    meow: (
      <>
        <path d="M-8 2c0-8 16-8 16 0 0 9-3 14-8 14S-8 11-8 2z" fill={dark} />
        <path d="M-5 11c2-4 8-4 10 0-1 4-3 5-5 5s-4-1-5-5z" fill={TONGUE} />
      </>
    ),
    yawn: (
      <>
        <path d="M-11 4c0-13 22-13 22 0 0 9-4 14-11 14S-11 13-11 4z" fill={dark} />
        <path d="M-7 13c3-5 11-5 14 0-2 4-4 5-7 5s-5-1-7-5z" fill={TONGUE} />
        {art.teeth ?? <path d="M-7-3l2 5 3-6M7-3L5 2 2-4" fill="#fff" />}
      </>
    ),
    flat: <path d="M-8 3h15" {...line} />,
    wave: <path d="M-9 4c3-4 5-4 8-1s6 3 9-1" {...line} />,
    puff: <path d="M-7 2c2-3 4-3 6 0s5 3 7 0" {...line} />,
    chew: <path d="M-7 2c4 3 9 3 13-1" {...line} />,
  }
  return <g transform={`translate(${x} ${y})`}>{shapes[how]}</g>
}

function Head({ art, n, mood, look, shut, id }) {
  const [left, right] = art.face.eyes
  const [a, b, cy] = art.face.cheeks
  return (
    <>
      <art.Ears n={n} near={mood.ears[0]} far={mood.ears[1]} />
      <art.Skull n={n} />
      {[left, right].map((x, i) => (
        <Eye key={x} {...{ art, n, x, mood, look, shut }} id={id + i} side={i ? 1 : -1} />
      ))}
      {mood.cheeks && (
        <g fill={art.colours.cheek}>
          <ellipse cx={a + 8} cy={cy + 3} rx="7" ry="4" />
          <ellipse cx={b - 6} cy={cy + 3} rx="7" ry="4" />
        </g>
      )}
      <art.Nose />
      <Mouth art={art} how={mood.mouth} />
      <art.Whiskers />
    </>
  )
}

const Limb = ({ at: [x, y, turn, leg], i }) => (
  <g transform={`translate(${x} ${y})`}>
    <g className={'pet-limb pet-limb' + i} style={{ transform: `rotate(${turn}deg)` }}>
      {leg}
    </g>
  </g>
)

// A newborn is small. `fit` brings it nearer, but it still looks smaller than a grown one.
const BOX = [240, 280, 300, 320].map((w) =>
  [160 - w / 2, 292 - (w * 15) / 16, w, (w * 15) / 16].join(' '),
)

// What stands around it. `n` are its sizes, so that the things move away from a big one.
const Put = ({ x, y = 0, children }) => <g transform={`translate(${x} ${y})`}>{children}</g>
const around = {
  bowl: {
    front: (n) => (
      <Put x={n.belly + 14}>
        <EmptyBowl />
      </Put>
    ),
  },
  dumbbell: {
    front: (n) => (
      <Put x={n.belly + 26}>
        <Dumbbell />
      </Put>
    ),
  },
  pillow: {
    front: () => (
      <Put x={0} y={-2}>
        <Pillow />
      </Put>
    ),
  },
  wool: {
    behind: (n) => (
      <Put x={-n.long * 0.56 - 44}>
        <Wool />
      </Put>
    ),
  },
  mandarin: {
    last: (n) => (
      <Put x={n.long * 0.56 + 54}>
        <capy.Crown />
      </Put>
    ),
  },
  bed: {
    cover: (n) => <Blanket x={n.long * 0.56} h={n.deep + 6} />,
    behind: (n) => (
      <Put x={-n.long * 0.56 - 48}>
        <Cup />
      </Put>
    ),
  },
}

export default function Pet({
  kind = 'cat',
  stage = 0,
  round = 0,
  strong = 0,
  mood = 'calm',
  wears,
  look,
  shut,
  width,
  fit,
}) {
  const id = useId()
  const art = KINDS[kind]
  const n = art.sizes(stage, round, strong)
  const m = { ...MOODS[mood], ...art.moods?.[mood] }
  const body = art[m.pose]({ n, legs: m.legs, arms: m.arms })
  const [hx, hy] = body.head
  const top = art.Crown && m.crown !== 'gone' && <art.Crown />
  const thing = around[m.thing]
  const limbs = body.limbs?.map((at, i) => <Limb key={i} at={at} i={i + 2} />)
  return (
    <svg className="pet" viewBox={fit ? BOX[stage] : BOX[3]} width={width} aria-hidden="true">
      <g transform="translate(160 280)">
        <ellipse cx="0" cy="1" rx={n.long * 0.62} ry="7" fill="#17181b" opacity=".13" />
        {thing?.behind?.(n)}
        {body.tail && m.tail && <art.Tail n={n} at={body.tail} how={m.tail} />}
        {body.far?.map((at, i) => (
          <Limb key={i} at={at} i={i} />
        ))}
        <g className="pet-body">{body.under}</g>
        {wears === 'cloth' && !thing?.cover && body.back && (
          <Put x={body.back[0]} y={body.back[1]}>
            <Cloth w={body.back[2]} h={n.deep * 0.72} />
          </Put>
        )}
        {thing?.cover?.(n)}
        {!m.arms && limbs}
        {wears === 'cloth' && !thing?.cover && body.cape && (
          <Put x={body.neck[0]} y={body.neck[1]}>
            <Cape w={body.neck[2]} W={body.cape[0]} h={body.cape[1]} />
          </Put>
        )}
        {wears === 'scarf' && body.neck && (
          <Put x={body.neck[0]} y={body.neck[1]}>
            <Scarf w={body.neck[2]} long={Math.min(34, -body.neck[1] - 4)} />
          </Put>
        )}
        {wears === 'bell' && body.neck && (
          <Put x={body.neck[0]} y={body.neck[1]}>
            <Bell w={body.neck[2]} />
          </Put>
        )}
        {thing?.front?.(n)}
        {m.arms && limbs}
        <g transform={`translate(${hx} ${hy - (m.up ?? 0) + (m.down ?? 0)})`}>
          <g
            className="pet-head"
            style={{ transform: `rotate(${(m.turn ?? 0) + (body.turn ?? 0)}deg) scale(${n.head})` }}
          >
            <Head {...{ art, n, id }} shut={shut ?? m.shut} mood={m} look={look ?? m.look ?? [0, 0]} />
            <Put x={art.face.crown[0]} y={art.face.crown[1]}>
              {m.crown === 'cloth' ? <Compress /> : wears === 'takiya' && <Takiya />}
              {top && (
                <g transform={d`translate(0 ${m.crown === 'cloth' ? 5 : wears === 'takiya' ? -24 : 0})`}>
                  {top}
                </g>
              )}
            </Put>
            {m.drop && (
              <Put x={art.face.drop[0]} y={art.face.drop[1]}>
                <Drop />
              </Put>
            )}
          </g>
        </g>
        {body.over}
        {thing?.last?.(n)}
      </g>
    </svg>
  )
}
