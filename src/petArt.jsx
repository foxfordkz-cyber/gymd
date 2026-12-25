import React, { useEffect, useId, useRef, useState } from 'react'
import { d } from './petPath'
import * as cat from './petCat'
import * as capy from './petCapy'
import * as things from './petThings'

// The pet of two people. Both kinds share the poses, the moods and the timing, petCat.jsx and
// petCapy.jsx hold the parts they are made of. The ground lies at y = 280, the middle at x = 160.
const KINDS = { cat, capy }

// Every mood is a posture with a look of the eyes, ears, mouth and tail, and a thing beside it.
// `lids` tells how far the upper lids are down (0 to 1), `slope` how sad they hang.
const MOODS = {
  glad: { pose: 'Stand', lids: 0, shine: true, mouth: 'laugh', tail: 'up', legs: [0, 0, 0, -46], up: 6 },
  calm: { pose: 'Sit', lids: 0.12, mouth: 'smile', tail: 'side' },
  hungry: {
    ...{ pose: 'Sit', lids: 0, wide: 1.12, mouth: 'meow', tail: 'side', ears: [-6, 8] },
    ...{ look: [0.1, -0.7], thing: 'bowl', arms: [0, -70], left: true },
  },
  heavy: {
    // Slow after a big dinner, with a cup of tea. Never a round belly: nobody shall read it as their own.
    ...{ pose: 'Sit', lids: 0.42, slope: 9, mouth: 'puff', tail: 'side', cheeks: true },
    ...{ ears: [-14, 14], thing: 'tea', arms: [0, -52], left: true, down: 6 },
  },
  weak: {
    ...{ pose: 'Sit', lids: 0.3, slope: 14, mouth: 'wave', tail: 'low', ears: [-34, 34] },
    ...{ look: [0.7, 0.7], arms: [0, -44], thing: 'dumbbell', down: 6, turn: 6, drop: true },
  },
  sleepy: {
    ...{ pose: 'Sit', lids: 0.68, mouth: 'yawn', tail: 'low', ears: [-22, 22], thing: 'pillow' },
    ...{ turn: -8, down: 4 },
  },
  bored: {
    ...{ pose: 'Lie', lids: 0.42, mouth: 'flat', tail: 'low', ears: [-20, 24], look: [-0.5, -0.8] },
    thing: 'wool',
  },
  ill: {
    ...{ pose: 'Lie', lids: 0.46, slope: 12, mouth: 'wave', crown: 'cloth', ears: [-30, 30] },
    ...{ thing: 'bed', cheeks: true },
  },
}
const asleep = {
  shut: 'sleep',
  mouth: 'flat',
  tail: null,
  ears: [-10, 10],
  thing: null,
  turn: 0,
  look: null,
}
// What it does for a moment, whatever its mood is.
const ACTS = {
  // Another way to sleep in every night. `peek`: one eye opens and falls shut again.
  sleep: { ...asleep, pose: 'Curl' },
  sleep1: { ...asleep, pose: 'Lie' },
  sleep2: { ...asleep, pose: 'Back', arms: null, legs: null },
  sleep3: { ...asleep, pose: 'Sit', turn: 12, down: 8, arms: null, legs: null },
  back: {
    pose: 'Back',
    shut: 'happy',
    mouth: 'puff',
    tail: null,
    ears: [8, -8],
    thing: null,
    cheeks: true,
    arms: null,
  },
  five: {
    pose: 'Sit',
    lids: 0,
    shine: true,
    mouth: 'laugh',
    tail: 'side',
    thing: null,
    raise: true,
  },
  lift: {
    pose: 'Sit',
    lids: 0.1,
    mouth: 'flat',
    tail: 'side',
    thing: null,
    tiny: true,
    band: true,
    raise: true,
  },
  flip: {
    pose: 'Stand',
    lids: 0,
    shine: true,
    mouth: 'laugh',
    tail: 'up',
    thing: null,
    legs: null,
    up: 4,
  },
  purr: { shut: 'happy', mouth: 'smile', ears: [-12, 12] },
  eat: {
    pose: 'Sit',
    shut: 'happy',
    mouth: 'chew',
    tail: 'side',
    thing: 'meal',
    arms: null,
    down: 30,
    turn: 4,
  },
  squat: { pose: 'Up', lids: 0.1, mouth: 'flat', tail: 'low', thing: null, band: true, arms: null },
  walk: { pose: 'Stand', lids: 0.05, mouth: 'smile', tail: 'up', thing: null, legs: null, up: 4 },
  play: {
    pose: 'Stand',
    lids: 0,
    shine: true,
    mouth: 'laugh',
    tail: 'up',
    legs: [0, 0, 0, -30],
    thing: 'toy',
  },
}

// The face of a young one can differ from the grown one's.
const faceOf = (art, n) => art.faceOf?.(n) ?? art.face

// The iris is dark and fills the eye, so the lids and the small white lights carry the look.
function Eye({ art, n, x, id, side, mood, look }) {
  const { y } = faceOf(art, n)
  const r = art.face.r * (n.big ?? 1)
  const { lids = 0, slope = 0, wide = 1, shut, peek } = mood
  if (shut && !(peek && side < 0))
    return (
      <>
        <ellipse cx={x} cy={y + 1} rx={r + 1} ry={r * 0.86} fill={art.colours.fur} />
        <path
          d={shut === 'happy' ? d`M${x - 10} ${y + 4}q10-13 20 0` : d`M${x - 10} ${y + 1}q10 10 20 0`}
          fill="none"
          stroke={art.colours.line}
          strokeWidth="4"
          strokeLinecap="round"
        />
      </>
    )
  const open = ((peek ? 0.4 : lids) - 1) * 2.15 * r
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
          d={d`M${-r * 1.4} ${-r * 1.4}h${r * 2.8}v${r * 1.2}q${-r * 1.4} ${-r * 0.7} ${-r * 2.8} 0z`}
          fill={n.rim}
        />
        <g
          className="pet-gaze"
          style={{ transform: `translate(${look[0] * r * 0.22}px, ${look[1] * r * 0.22}px)` }}
        >
          <circle r={r * 0.74} cx="0.5" cy="0.5" fill="#17181b" />
          <circle r={r * 0.27} cx={-r * 0.27} cy={-r * 0.3} fill="#fff" />
          <circle r={r * (mood.shine ? 0.2 : 0.13)} cx={r * 0.3} cy={r * 0.36} fill="#fff" />
        </g>
      </g>
      <g clipPath={`url(#${id}l)`}>
        <g transform={`rotate(${slope * side})`}>
          <g
            className="pet-lid"
            style={{
              transform: `translate(0px, ${open}px)`,
              '--open': open + 'px',
              '--shut': r * 0.1 + 'px',
            }}
          >
            <path
              d={d`M${-r * 2} ${-r * 2.6}h${r * 4}v${r * 3.4}q${-r * 2} ${r * 0.5} ${-r * 4} 0z`}
              fill={art.colours.fur}
            />
          </g>
        </g>
      </g>
      <path
        className="pet-lash"
        opacity="0"
        d="M-10 1q10 10 20 0"
        fill="none"
        stroke={art.colours.line}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </g>
  )
}

const TONGUE = '#e98a7c'
function Mouth({ art, n, how }) {
  const [x, y] = faceOf(art, n).mouth
  const dark = art.colours.mouth
  const line = {
    ...{ fill: 'none', stroke: dark, strokeWidth: 2.8 },
    ...{ strokeLinecap: 'round', strokeLinejoin: 'round' },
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
    flat: <path d="M-6 3h12" {...line} />,
    wave: <path d="M-9 4c3-4 5-4 8-1s6 3 9-1" {...line} />,
    puff: <path d="M-7 2c2-3 4-3 6 0s5 3 7 0" {...line} />,
    chew: <path d="M-7 2c4 3 9 3 13-1" {...line} />,
  }
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="pet-jaw">{shapes[how]}</g>
    </g>
  )
}

function Head({ art, n, mood, look, id }) {
  const {
    eyes: [left, right],
    cheeks: [a, b, cheek],
  } = faceOf(art, n)
  const [near, far] = mood.ears ?? [0, 0]
  return (
    <>
      <art.Ears n={n} near={near} far={far} />
      <art.Skull n={n} />
      {[left, right].map((x, i) => (
        <Eye key={x} {...{ art, n, x, mood, look }} id={id + i} side={i ? 1 : -1} />
      ))}
      {mood.cheeks && (
        <g fill={art.colours.cheek}>
          <ellipse cx={a + 8} cy={cheek + 3} rx="7" ry="4" />
          <ellipse cx={b - 6} cy={cheek + 3} rx="7" ry="4" />
        </g>
      )}
      <art.Nose n={n} />
      <Mouth art={art} n={n} how={mood.mouth} />
      <art.Whiskers />
      {mood.band && <art.Band />}
    </>
  )
}

const Limb = ({ at: [x, y, turn, leg], i }) => (
  <g transform={d`translate(${x} ${y})`}>
    <g className={'pet-limb pet-limb' + i} style={{ transform: `rotate(${turn}deg)` }}>
      {leg}
    </g>
  </g>
)

const Put = ({ x, y = 0, children }) => <g transform={d`translate(${x} ${y})`}>{children}</g>
// What stands around it. `n` are its sizes: the things move aside for a big one.
const around = {
  bowl: {
    front: (n) => (
      <Put x={n.belly + 22}>
        <things.EmptyBowl />
      </Put>
    ),
  },
  dumbbell: {
    front: (n) => (
      <Put x={n.belly + 26}>
        <things.Dumbbell />
      </Put>
    ),
  },
  pillow: {
    front: () => (
      <Put x={0} y={-2}>
        <things.Pillow />
      </Put>
    ),
  },
  wool: {
    behind: (n) => (
      <Put x={-n.long * 0.56 - 44}>
        <things.Wool />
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
    cover: (n) => <things.Blanket x={n.long * 0.56} h={n.deep + 6} />,
    behind: (n) => (
      <Put x={-n.long * 0.56 - 48}>
        <things.Cup />
      </Put>
    ),
  },
  tea: {
    last: (n) => (
      <Put x={n.belly + 27} y={2}>
        <things.Cup />
      </Put>
    ),
  },
  meal: {
    last: (n, dish) => (
      <Put x={n.meal ?? 6} y={5}>
        <things.Bowl full={1} w={Math.min(80, n.wide * 1.45)} food={dish} />
      </Put>
    ),
  },
  toy: {
    last: (n) => (
      <Put x={n.long / 2 + 48}>
        <g className="pet-toy">
          <things.Wool thread={false} />
        </g>
      </Put>
    ),
  },
}

// A newborn is small. `fit` brings it nearer, but it still looks smaller than a grown one.
const BOX = [240, 280, 304, 320].map((w) =>
  [160 - w / 2, 292 - (w * 15) / 16, w, (w * 15) / 16].join(' '),
)

const still = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true
const MOMENTS = ['blink', 'ear', 'blink', 'tail', 'blink', 'glance']

// Small signs of life, one every few seconds. Between them nothing runs, and nothing starts at all
// while the page is hidden or the drawing is out of sight.
function useLife(on) {
  const ref = useRef(null)
  const [moment, show] = useState(null)
  const [seen, see] = useState(false)
  useEffect(() => {
    if (!on || still()) return
    let timer,
      near = false
    const next = () => {
      timer = setTimeout(
        () => {
          show(MOMENTS[Math.floor(Math.random() * MOMENTS.length)])
          timer = setTimeout(() => {
            show(null)
            next()
          }, 900)
        },
        1400 + Math.random() * 2600,
      )
    }
    const check = () => {
      clearTimeout(timer)
      show(null)
      const awake = near && !document.hidden
      see(awake)
      if (awake) next()
    }
    const watch = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting
      check()
    })
    watch.observe(ref.current)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearTimeout(timer)
      watch.disconnect()
      document.removeEventListener('visibilitychange', check)
    }
  }, [on])
  return [ref, moment, seen]
}

// `act` is what it does right now, `look` where its eyes go (-1 to 1 in both directions), `lean` how far
// the head bends to a stroking hand. `calm` leaves out everything that goes on all the time.
export default function PetArt({
  kind = 'cat',
  stage = 0,
  // The pose, see ACTS.
  strong = 0,
  mood = 'calm',
  wears = null,
  act = null,
  peek,
  dish,
  tower,
  look,
  lean = 0,
  fit,
  live = true,
  calm,
  className = '',
}) {
  const id = useId()
  const [ref, moment, seen] = useLife(live)
  const art = KINDS[kind] ?? cat
  const n = art.sizes(stage, strong)
  const m = { ...MOODS[mood], ...art.moods?.[mood], ...ACTS[act], ...art.acts?.[act], peek }
  if (act === 'purr' && m.pose === 'Tub') m.thing = null
  const shape = art[m.pose]({ n, legs: m.legs ?? undefined, arms: m.arms ?? undefined })
  const thing = around[m.thing]
  const [hx, hy] = shape.head
  const gaze = look ?? (moment === 'glance' ? [0.9, -0.1] : (m.look ?? [0, 0]))
  const neck = shape.neck
  const limbs = shape.limbs?.map((at, i) => !(m.raise && i) && <Limb key={i} at={at} i={i + 2} />)
  const state = [
    'pet',
    ...(seen ? ['pet-live'] : []),
    ...(seen && !calm ? ['pet-breathes'] : []),
    ...(moment ? ['pet-now-' + moment] : []),
    ...(act ? ['pet-do-' + act.replace(/\d/, '')] : []),
    className,
  ]
  return (
    <svg
      ref={ref}
      className={state.join(' ')}
      viewBox={fit ? BOX[stage] : BOX[3]}
      style={{ '--dip': (shape.dip ?? 0) + 'px', '--lean': lean }}
      data-kind={kind}
      data-mood={mood}
      data-pose={m.pose}
      aria-hidden="true"
    >
      <g transform={d`translate(${160 + (shape.shift ?? 0)} 280)`}>
        <ellipse
          className="pet-shadow"
          cy="1"
          rx={n.long * 0.6}
          ry={Math.round(n.long * 0.06)}
          fill="#17181b"
          opacity=".14"
        />
        {shape.stands && <g className="pet-stands">{shape.stands}</g>}
        <g className="pet-jump">
          {thing?.behind?.(n)}
          {shape.tail && m.tail && <art.Tail n={n} at={shape.tail} how={m.tail} left={m.left} />}
          {shape.far?.map((at, i) => (
            <Limb key={i} at={at} i={i} />
          ))}
          <g key={m.pose} className="pet-body">
            {shape.under}
          </g>
          {wears === 'blanket' && !thing?.cover && shape.back && (
            <g className="pet-worn">
              <Put x={shape.back[0]} y={shape.back[1]}>
                <things.Cloth w={shape.back[2]} h={n.deep * 0.72} />
              </Put>
            </g>
          )}
          {thing?.cover && <g className="pet-worn">{thing.cover(n)}</g>}
          {m.arms ? limbs?.[0] : limbs}
          {wears === 'blanket' && !thing?.cover && neck && shape.cape && (
            <g className="pet-worn">
              <Put x={neck[0]} y={neck[1]}>
                <things.Cape w={neck[2]} W={shape.cape[0]} h={shape.cape[1]} />
              </Put>
            </g>
          )}
          {neck && (wears === 'scarf' || wears === 'bell') && (
            <Put x={neck[0]} y={neck[1]}>
              {wears === 'scarf' ? (
                <things.Scarf w={neck[2]} long={Math.min(34, -neck[1] - 4)} />
              ) : (
                <things.Bell w={neck[2]} />
              )}
            </Put>
          )}
          {thing?.front?.(n)}
          {m.arms && limbs?.slice(1)}
          <g
            className="pet-neck"
            style={{ transform: `translate(${hx}px, ${hy - (m.up ?? 0) + (m.down ?? 0) * n.head}px)` }}
          >
            <g
              className="pet-head"
              style={{
                transform: `rotate(${(m.turn ?? 0) + (shape.turn ?? 0) + gaze[0] * 2 + lean}deg) scale(${n.head})`,
              }}
            >
              <g className="pet-nod">
                <Head {...{ art, n, id }} mood={m} look={gaze} />
                <Put x={art.face.crown[0]} y={faceOf(art, n).crown[1]}>
                  {m.crown === 'cloth' ? <things.Compress /> : wears === 'takiya' && <things.Takiya />}
                  {art.Crown && m.crown !== 'gone' && (
                    <Put x={0} y={m.crown === 'cloth' ? 5 : wears === 'takiya' ? -24 : m.band ? 2 : 0}>
                      <g className={tower ? 'pet-crown pet-tower' : 'pet-crown'}>
                        <art.Crown />
                        {tower && (
                          <g transform="translate(1 -30) scale(.86)">
                            <g className="pet-crown2">
                              <art.Crown />
                            </g>
                          </g>
                        )}
                      </g>
                    </Put>
                  )}
                </Put>
                {m.drop && (
                  <Put x={art.face.drop[0]} y={art.face.drop[1]}>
                    <g className="pet-drop">
                      <things.Drop />
                    </g>
                  </Put>
                )}
              </g>
            </g>
          </g>
          <g key={m.pose + 'over'} className="pet-over">
            {shape.over}
          </g>
          {m.raise && (
            <g className="pet-raise">
              <art.Raised n={n}>
                {m.tiny && (
                  <g transform="translate(0 8) scale(.62)">
                    <things.Dumbbell />
                  </g>
                )}
              </art.Raised>
            </g>
          )}
        </g>
        {thing?.last?.(n, dish)}
      </g>
    </svg>
  )
}
