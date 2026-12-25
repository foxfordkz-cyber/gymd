// The positions of the stretches and joint moves of stretches.js for the person of bones.js. Metres, the
// floor is y = 0. Only a position that reads clearly from the side or from the front is drawn, the others
// have words alone: a wrong drawing is worse than none. The near side is the right one of the person and is
// the side that is stretched, the left one is the same picture in a mirror.
import { ARM, BACK, LEG, go, path, reach } from './bones.js'

const wave = (t) => Math.sin(t * 2 * Math.PI)
const turn = (t) => Math.cos(t * 2 * Math.PI)
// From 0 to 1 and back: a slow breath into the stretch.
const ease = (t) => (1 - turn(t)) / 2
const HELD = 5
const straight = [2, 0]

// A limb is [upper angle, bend], { to } for a hand or an ankle that stays in a place, or { points }.
// `ground` puts the lowest ankle on the floor, `feet` and `head` are the angles of the feet and the neck.
const onHips = (sway) => (shoulder) =>
  [-1, 1].map((side) => [
    side,
    [shoulder(side)[0] + side * 0.19, shoulder(side)[1] - 0.2],
    [sway[0] + side * 0.12, 0.97 + sway[1]],
  ])
const down = (shoulder) =>
  [-1, 1].map((side) => [
    side,
    [shoulder(side)[0] + side * 0.07, shoulder(side)[1] - 0.26],
    [shoulder(side)[0] + side * 0.06, shoulder(side)[1] - 0.52],
  ])

const poses = {
  quad: {
    every: HELD,
    prop: 'wall',
    side: (t) => ({
      lean: 2,
      legs: [[-6 - 4 * ease(t), 158], straight],
      arms: [{ to: [-0.2, 0.84] }, [80, 6]],
      ground: true,
    }),
  },
  hamstring: {
    every: 7,
    prop: 'mat',
    side: (t) => {
      const lean = 10 + 40 * ease(t)
      const neck = go([-0.34, 0.12], 180 - lean, BACK)
      const hand = [neck[0] + (0.44 - neck[0]) * 0.86, neck[1] + (0.24 - neck[1]) * 0.86]
      return {
        hip: [-0.34, 0.12],
        lean,
        legs: [[88, 0], { points: [null, [-0.04, 0.44], [0.08, 0.06], [0.2, 0.03]] }],
        arms: [{ to: hand }, { to: hand }],
        feet: 180,
      }
    },
  },
  glute: {
    every: HELD,
    prop: 'mat',
    side: (t) => ({
      hip: [0.02, 0.12],
      lean: -74,
      legs: [
        { points: [null, [0.3, 0.3], [0.1 - 0.04 * ease(t), 0.56], [0.03 - 0.04 * ease(t), 0.65]] },
        [156 + 8 * ease(t), 80],
      ],
      arms: [{ to: [0.02, 0.44] }, { to: [0.02, 0.44] }],
      head: 258,
    }),
  },
  hip: {
    every: HELD,
    prop: 'mat',
    side: (t) => {
      const hip = [0.09 * ease(t), 0.44 - 0.03 * ease(t)]
      return {
        hip,
        lean: -3,
        legs: [{ points: [null, [-0.2, 0.06], [-0.61, 0.07], [-0.7, 0.03]] }, { to: [0.42, 0.07] }],
        arms: [{ to: [0.36, 0.52] }, { to: [0.36, 0.52] }],
        feet: 90,
      }
    },
  },
  knees: {
    every: HELD,
    prop: 'mat',
    side: (t) => {
      const thigh = 194 + 8 * ease(t)
      return {
        hip: [0.1, 0.12],
        lean: -82,
        legs: [
          [thigh, 142],
          [thigh - 6, 142],
        ],
        arms: [{ to: [0.06, 0.5] }, { to: [0.06, 0.5] }],
        head: 264,
      }
    },
  },
  child: {
    every: HELD,
    prop: 'mat',
    side: (t) => {
      const leg = { points: [null, [0.1, 0.09], [-0.32, 0.06], [-0.43, 0.04]] }
      return {
        hip: [-0.26 - 0.03 * ease(t), 0.28],
        lean: 99,
        legs: [leg, leg],
        arms: [
          [80, 6],
          [80, 6],
        ],
        head: 66,
      }
    },
  },
  calf: {
    every: HELD,
    prop: 'wall',
    side: (t) => ({
      hip: [-0.04, 0.8],
      lean: 13 + 5 * ease(t),
      legs: [{ to: [-0.495, 0.07] }, { to: [0.2, 0.07] }],
      arms: [{ to: [0.58, 1.3] }, { to: [0.58, 1.22] }],
      feet: 90,
    }),
  },
  chest: {
    every: HELD,
    prop: 'post',
    side: (t) => ({
      hip: [0.05 + 0.04 * ease(t), 0.85],
      lean: 4,
      legs: [{ to: [0.3, 0.07] }, { to: [-0.22, 0.07] }],
      arms: [{ points: [null, [-0.17, 1.28], [-0.24, 1.54]] }, [4, 12]],
      feet: 90,
    }),
  },
  triceps: {
    every: HELD,
    front: (t) => {
      const elbow = [-0.13 + 0.05 * ease(t), 1.69]
      return {
        behind: true,
        arms: () => [
          [-1, elbow, [0.03, 1.47]],
          [1, [0.24, 1.65], [elbow[0] + 0.03, elbow[1]]],
        ],
      }
    },
  },
  shoulder: {
    every: HELD,
    front: (t) => ({
      arms: () => [
        [-1, [0.04 + 0.02 * ease(t), 1.33], [0.3 + 0.03 * ease(t), 1.31]],
        [1, [0.29, 1.14], [0.1 + 0.02 * ease(t), 1.36]],
      ],
    }),
  },
  butterfly: {
    every: HELD,
    prop: 'mat',
    front: (t) => ({
      low: 0.78,
      legs: (side) => [
        [side * 0.44, 0.2 - 0.06 * ease(t)],
        [side * 0.05, 0.07],
      ],
      arms: () => [-1, 1].map((side) => [side, [side * 0.27, 0.36], [side * 0.05, 0.12]]),
    }),
  },
  neck: { every: 4, front: (t) => ({ nod: wave(t), arms: onHips([0, 0]) }) },
  shoulders: { every: 2.4, front: (t) => ({ lift: 0.05 * wave(t), arms: down }) },
  arms: {
    every: 2,
    side: (t) => ({
      lean: 0,
      legs: [straight, [-3, 0]],
      arms: [
        [360 * t, 4],
        [360 * t + 24, 4],
      ],
      ground: true,
    }),
  },
  hips: {
    every: 2.6,
    front: (t) => {
      const sway = [0.1 * wave(t), 0.02 * turn(t)]
      return { sway, arms: onHips(sway) }
    },
  },
  legs: {
    every: 2.6,
    side: (t) => {
      const hip = [-0.24 + 0.04 * wave(t), 0.7 + 0.03 * turn(t)]
      const [thigh] = reach(hip, [0, 0.07], LEG, -1)
      const [x, y] = go(hip, thigh, LEG)
      return {
        hip,
        lean: 50,
        legs: [{ to: [0, 0.07] }, { to: [0, 0.07] }],
        arms: [{ to: [x + 0.02, y + 0.08] }, { to: [x + 0.02, y + 0.08] }],
        feet: 90,
      }
    },
  },
  swing: {
    every: 1.8,
    prop: 'rail',
    side: (t) => ({
      lean: -5 * wave(t),
      legs: [[8 + 40 * wave(t), 8], straight],
      arms: [[-14, 20], { to: [0.44, 1.18] }],
      hip: [0, 0.92],
    }),
  },
  squat: {
    every: 3,
    side: (t) => ({
      hip: [-0.3 * ease(t), 0.92 - 0.42 * ease(t)],
      lean: 34 * ease(t),
      legs: [{ to: [0.02, 0.07] }, { to: [0.02, 0.07] }],
      arms: [
        [10 + 82 * ease(t), 6],
        [10 + 82 * ease(t), 6],
      ],
      feet: 90,
    }),
  },
}

const angled = ([from, first, second], bend) => {
  const joint = go(from, first, bend.bone)
  return [from, joint, go(joint, second, bend.bone)]
}
function limbOf(from, limb, bone, leg) {
  if (limb.points) return limb.points.map((p) => p ?? from)
  const [upper, bend] = limb.to
    ? leg
      ? reach(from, limb.to, bone, -1).map((n, i) => (i ? -n : n))
      : reach(from, limb.to, bone, 1)
    : limb
  return angled([from, upper, leg ? upper - bend : upper + bend], { bone })
}

function fromSide(p) {
  let hip = p.hip ?? [0, 0]
  const footed = (points) => {
    if (points.length > 3) return points
    const [, knee, ankle] = points
    const shin = (Math.atan2(ankle[0] - knee[0], knee[1] - ankle[1]) * 180) / Math.PI
    return [...points, go(ankle, p.feet ?? shin + 84, 0.13)]
  }
  const legsAt = (at) => p.legs.map((leg) => footed(limbOf(at, leg, LEG, true)))
  if (p.ground)
    hip = [0, 0.05 - Math.min(...legsAt([0, 0]).flatMap((leg) => leg.slice(2).map(([, y]) => y)))]
  const neck = go(hip, 180 - p.lean, BACK)
  const head = go(neck, p.head ?? 180 - p.lean * 0.7, 0.2)
  const [near, far] = legsAt(hip)
  const [hand, other] = p.arms.map((arm) => limbOf(neck, arm, ARM))
  const leg = (side, [a, b, c, d]) => [
    [side + ' thigh', path(a, b)],
    [side + ' shin', path(b, c)],
    [side + ' foot', path(c, d)],
  ]
  return [
    ['far arm', path(...other)],
    ...leg('far', far),
    ['halo back', path(hip, neck)],
    ['near back', path(hip, neck)],
    ['near neck', path(neck, head)],
    ['near head', path(head, [head[0] + 0.001, head[1]])],
    ...leg('halo', near),
    ...leg('near', near),
    ['halo arm', path(...hand)],
    ['near arm', path(...hand)],
  ]
}

// `behind` is for hands behind the head.
function fromFront({ sway = [0, 0], lift = 0, nod = 0, low = 0, behind, arms, legs }) {
  const hip = [sway[0], 0.92 + sway[1] - low]
  const chest = [sway[0] * 0.3, 1.4 - low]
  const shoulder = (side) => [chest[0] + side * 0.17, chest[1] + lift]
  const limbs = [-1, 1].flatMap((side) => {
    const [knee, foot] = legs?.(side) ?? [
      [sway[0] * 0.5 + side * 0.12, 0.49],
      [side * 0.14, 0.07],
    ]
    return [
      ['near thigh', path([hip[0] + side * 0.08, hip[1]], knee)],
      ['near shin', path(knee, foot)],
      ['near foot', path(foot, [foot[0] + side * 0.05, foot[1] - 0.03])],
    ]
  })
  const head = [chest[0] + nod * 0.15, chest[1] + 0.27 - Math.abs(nod) * 0.04]
  const hands = arms(shoulder).flatMap(([side, ...points]) => [
    ['halo arm', path(shoulder(side), ...points)],
    ['near arm', path(shoulder(side), ...points)],
  ])
  return [
    ...limbs,
    ...(behind ? hands : []),
    ['near trunk', path(hip, [chest[0], chest[1] - 0.08])],
    ['near yoke', path(shoulder(-1), shoulder(1))],
    ['near neck', path(chest, head)],
    ...(behind ? [['halo head', path(head, [head[0] + 0.001, head[1]])]] : []),
    ['near head', path(head, [head[0] + 0.001, head[1]])],
    ...(behind ? [] : hands),
  ]
}

// Every stroke as [class, d], always the same number of them. null for a move without a drawing.
export function poseOf(id, t = 0.5) {
  const pose = Object.hasOwn(poses, id) ? poses[id] : null
  if (!pose) return null
  const { every, prop, side, front } = pose
  return { every, prop, list: side ? fromSide(side(t)) : fromFront(front(t)) }
}
