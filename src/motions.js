// A small articulated figure seen from the side. Metres, y points up, the figure faces right.
// Every exercise is a start pose and an end pose. Knees and elbows follow from the bone lengths,
// so a limb never stretches between the two.
const SHIN = 0.43,
  THIGH = 0.43,
  TORSO = 0.5,
  UPPER = 0.3,
  FORE = 0.27

const P = (x, y) => ({ x, y })
const rad = (deg) => (deg * Math.PI) / 180
export const ease = (t) => (1 - Math.cos(Math.PI * t)) / 2
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t)
const along = (from, dir, d, side = 0) =>
  P(from.x + dir.x * d + dir.y * side, from.y + dir.y * d - dir.x * side)
// 0 points down, 90 to the front, 180 up.
const turn = (deg) => P(Math.sin(rad(deg)), -Math.cos(rad(deg)))

function joint(a, b, l1, l2, side) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const real = Math.hypot(dx, dy) || 1e-6
  const d = Math.min(real, l1 + l2 - 1e-4)
  const m = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const k = Math.sqrt(Math.max(0, l1 * l1 - m * m)) * side
  const ux = dx / real,
    uy = dy / real
  return P(a.x + ux * m - uy * k, a.y + uy * m + ux * k)
}

const n = (v) => v.toFixed(3)
// Outline of two circles joined together: a limb that gets thinner towards its end.
function limb(a, b, r1, r2 = r1) {
  const d = Math.hypot(b.x - a.x, b.y - a.y)
  if (d < Math.abs(r1 - r2) + 1e-4) return circle(a, Math.max(r1, r2))
  const th = Math.atan2(b.y - a.y, b.x - a.x),
    ph = Math.acos((r1 - r2) / d)
  const q = (c, r, k) => n(c.x + r * Math.cos(k)) + ' ' + n(c.y + r * Math.sin(k))
  return `M${q(a, r1, th + ph)}A${r1} ${r1} 0 1 1 ${q(a, r1, th - ph)}L${q(b, r2, th - ph)}A${r2} ${r2} 0 0 1 ${q(b, r2, th + ph)}Z`
}
const circle = (c, r) =>
  `M${n(c.x - r)} ${n(c.y)}A${r} ${r} 0 1 1 ${n(c.x + r)} ${n(c.y)}A${r} ${r} 0 1 1 ${n(c.x - r)} ${n(c.y)}Z`
const line = (x1, y1, x2, y2, r = 0.022) => ['frame', limb(P(x1, y1), P(x2, y2), r)]
const pad = (x1, y1, x2, y2, r = 0.04) => ['pad', limb(P(x1, y1), P(x2, y2), r)]

const plate = (c) => [
  ['plate', circle(c, 0.225)],
  ['rim', circle(c, 0.165)],
  ['steel', circle(c, 0.04)],
]
const smallPlate = (c) => [
  ['plate', circle(c, 0.15)],
  ['steel', circle(c, 0.03)],
]
const dumbbell = (c) => [
  ['plate', circle(c, 0.085)],
  ['steel', circle(c, 0.026)],
]
// The same dumbbell with its handle across the view: `dir` runs along the handle.
const longDumbbell = (c, dir) => [['plate', limb(along(c, dir, 0.075), along(c, dir, -0.075), 0.052)]]
const kettlebell = (c, dir) => [
  ['steel', circle(along(c, dir, 0.03), 0.05)],
  ['plate', circle(along(c, dir, 0.12), 0.1)],
]
const cable = (a, b) => ['cable', limb(a, b, 0.008)]
const grip = (c) => ['steel', circle(c, 0.032)]

const CRANK = P(0.12, 0.38)
// The other end of a handle that turns around the middle of the machine.
const lever = (hand, reach) => P(0.56 - (hand.x - 0.56) * reach * -0.9, hand.y - 0.98)

// One step of each leg on the spot. A foot is on the ground for a little more than half of the time,
// goes back under the body there and returns through the air.
function walk(t, stride, ground, lift) {
  const leg = (at) => {
    const p = ((at % 1) + 1) % 1
    if (p < 0.58) {
      const back = p / 0.58
      const heel = Math.max(0, back - 0.7) / 0.3
      return {
        at: [stride * (0.5 - back), ground + 0.07 * heel],
        sole: mix([0.17, -0.045], [0.12, -0.12], heel),
      }
    }
    const air = (p - 0.58) / 0.42
    return {
      at: [stride * (ease(air) - 0.5), ground + 0.07 * (1 - air) + lift * Math.sin(Math.PI * air)],
      sole: mix([0.12, -0.12], [0.17, -0.02], air),
    }
  }
  const near = leg(t),
    far = leg(t + 0.5)
  return {
    hip: [0, ground + 0.815 + 0.012 * Math.cos(4 * Math.PI * (t - 0.29))],
    foot: near.at,
    sole: near.sole,
    far: far.at,
    farSole: far.sole,
  }
}

// Somebody who holds a position only breathes.
const BREATH = [1.8, 0.2, 1.8, 0.2]
const stand = { hip: [-0.02, 0.94], lean: 2, foot: [-0.05, 0.09] }

// back: drawn behind the body, front: over the body, gear: between the body and the near arm.
// via: a pose halfway, for a movement that is not a straight way from the start to the end.
// rhythm: the seconds of the four parts, if they are not the usual ones. still: the moment for lists.
// loop: poses that follow each other in a circle, `pace` is the length of the whole circle in seconds.
// hold: the hand stays at the chest and turns with the body. draw: the exercise is seen from the front.
export const motions = {
  bench: {
    a: { hip: [1, 0.55], lean: -84, foot: [1.46, 0.09], hand: [0.5, 1.16], upper: 0.3 },
    b: { hip: [1, 0.55], lean: -84, foot: [1.46, 0.09], hand: [0.62, 0.77], upper: 0.215 },
    elbow: -1,
    back: () => [pad(0.16, 0.44, 1.08, 0.44), line(0.3, 0, 0.3, 0.41), line(0.94, 0, 0.94, 0.41)],
    gear: (p) => plate(p.hand),
  },
  incline: {
    a: { hip: [0.02, 0.5], lean: -52, foot: [0.52, 0.09], hand: [-0.33, 1.37], upper: 0.29 },
    b: { hip: [0.02, 0.5], lean: -52, foot: [0.52, 0.09], hand: [-0.2, 1.02], upper: 0.2 },
    elbow: -1,
    back: () => [
      pad(-0.05, 0.37, 0.2, 0.37),
      pad(-0.1, 0.42, -0.58, 0.8),
      line(-0.3, 0, -0.3, 0.52),
      line(0.12, 0, 0.12, 0.35),
      line(-0.42, 0.02, 0.24, 0.02),
    ],
    front: (p) => dumbbell(p.hand),
  },
  pushup: {
    a: { hip: [0.18, 0.4227], lean: 69.3, foot: [-0.62, 0.12], hand: [0.65, 0.04], upper: 0.3 },
    b: { hip: [0.2316, 0.1957], lean: 84.9, foot: [-0.62, 0.12], hand: [0.65, 0.04], upper: 0.22 },
    toe: [0.04, -0.09],
    elbow: -1,
  },
  dips: {
    a: { hip: [-0.07, 1.225], lean: 8, leg: [10, -62], hand: [0, 1.15], upper: 0.3 },
    b: { hip: [-0.107, 0.956], lean: 22, leg: [4, -72], hand: [0, 1.15], upper: 0.26 },
    elbow: -1,
    back: () => [line(-0.02, 0, -0.02, 1.1), line(-0.3, 0.02, 0.28, 0.02)],
    front: (p) => [grip(P(p.hand.x, p.hand.y - 0.05))],
  },
  ohp: {
    a: { ...stand, lean: -3, hand: [0.12, 1.47], upper: 0.27 },
    b: { ...stand, lean: 1, hand: [0.0, 1.99], upper: 0.3 },
    elbow: -1,
    gear: (p) => plate(p.hand),
  },
  dbpress: {
    a: { hip: [0, 0.52], lean: -10, foot: [0.44, 0.09], hand: [-0.01, 1.18], upper: 0.15 },
    b: { hip: [0, 0.52], lean: -10, foot: [0.44, 0.09], hand: [-0.06, 1.56], upper: 0.29 },
    elbow: -1,
    back: () => [
      pad(-0.06, 0.38, 0.24, 0.38),
      pad(-0.14, 0.46, -0.26, 1.02),
      line(0.08, 0, 0.08, 0.36),
      line(-0.18, 0.02, 0.32, 0.02),
    ],
    front: (p) => dumbbell(p.hand),
  },
  lateral: { draw: (t, main, help) => frontShapes(t, main, help) },
  pushdown: {
    a: { ...stand, lean: 9, arm: [6, 112] },
    b: { ...stand, lean: 9, arm: [4, 14] },
    back: (p) => [
      line(0.62, 0, 0.62, 2.05),
      line(0.3, 2.05, 0.62, 2.05),
      line(0.4, 0.02, 0.8, 0.02),
      cable(P(0.32, 2.03), p.hand),
    ],
    front: (p) => [grip(p.hand)],
  },
  curl: {
    a: { ...stand, lean: 0, arm: [3, 10] },
    b: { ...stand, lean: 0, arm: [10, 142] },
    front: (p) => dumbbell(p.hand),
  },
  pullup: {
    a: { hip: [0, 1.085], lean: -3, leg: [6, -28], hand: [0, 2.15], upper: 0.3 },
    b: { hip: [0.03, 1.43], lean: -13, leg: [12, -40], hand: [0, 2.15], upper: 0.24 },
    elbow: -1,
    back: () => [line(-0.62, 0, -0.62, 2.15), line(-0.62, 2.15, 0, 2.15), line(-0.8, 0.02, -0.4, 0.02)],
    front: (p) => [grip(p.hand)],
  },
  pulldown: {
    a: { hip: [0, 0.52], lean: -6, foot: [0.42, 0.09], hand: [0.06, 1.57], upper: 0.3 },
    b: { hip: [0, 0.52], lean: -12, foot: [0.42, 0.09], hand: [0.05, 1.08], upper: 0.25 },
    elbow: -1,
    back: (p) => [
      pad(-0.16, 0.38, 0.22, 0.38),
      line(0.02, 0, 0.02, 0.36),
      line(0.7, 0, 0.7, 2.1),
      line(0.08, 2.1, 0.7, 2.1),
      line(-0.18, 0.02, 0.82, 0.02),
      cable(P(0.08, 2.08), p.hand),
    ],
    front: (p) => [['pad', circle(P(0.3, 0.68), 0.055)], grip(p.hand)],
  },
  cablerow: {
    a: { hip: [-0.1, 0.44], lean: 10, foot: [0.6, 0.36], hand: [0.52, 0.76], upper: 0.3 },
    b: { hip: [-0.1, 0.44], lean: -3, foot: [0.6, 0.36], hand: [0.09, 0.66], upper: 0.29 },
    toe: [0.07, 0.15],
    elbow: -1,
    back: (p) => [
      pad(-0.32, 0.31, 0.24, 0.31),
      line(-0.2, 0, -0.2, 0.28),
      line(0.12, 0, 0.12, 0.28),
      line(0.72, 0.18, 0.76, 0.56, 0.03),
      line(1.05, 0, 1.05, 1.15),
      line(-0.32, 0.02, 1.15, 0.02),
      cable(P(1.05, 0.68), p.hand),
    ],
    front: (p) => [grip(p.hand)],
  },
  row: {
    a: { hip: [-0.27, 0.82], lean: 62, foot: [-0.05, 0.09], hand: [0.2, 0.5], upper: 0.3 },
    b: { hip: [-0.27, 0.82], lean: 60, foot: [-0.05, 0.09], hand: [0.0, 0.79], upper: 0.28 },
    elbow: -1,
    gear: (p) => plate(p.hand),
  },
  deadlift: {
    a: { hip: [-0.4, 0.58], lean: 62, foot: [-0.05, 0.09], hang: 0.07 },
    b: { hip: [-0.02, 0.94], lean: 0, foot: [-0.05, 0.09], hang: 0.07 },
    gear: (p) => plate(p.hand),
  },
  rdl: {
    a: { hip: [-0.02, 0.94], lean: 0, foot: [-0.05, 0.09], hang: 0.07 },
    b: { hip: [-0.33, 0.86], lean: 74, foot: [-0.05, 0.09], hang: 0.08 },
    gear: (p) => plate(p.hand),
  },
  squat: {
    a: { hip: [-0.03, 0.935], lean: 5, foot: [-0.05, 0.09] },
    b: { hip: [-0.37, 0.48], lean: 38, foot: [-0.05, 0.09] },
    // The bar rests on the upper back, the hands hold it from below.
    shoulders: true,
    under: (p) => plate(p.bar),
  },
  legpress: {
    a: { hip: [-0.3, 0.44], lean: -50, foot: [0.28, 1.02], hand: [-0.3, 0.36], upper: 0.3 },
    b: { hip: [-0.3, 0.44], lean: -50, foot: [0.02, 0.76], hand: [-0.3, 0.36], upper: 0.3 },
    toe: [-0.1, 0.12],
    elbow: -1,
    back: (p) => {
      const c = P(p.ankle.x + 0.06, p.ankle.y + 0.06)
      return [
        pad(-0.32, 0.31, -0.86, 0.76),
        pad(-0.3, 0.3, -0.12, 0.36),
        line(-0.62, 0, -0.62, 0.5),
        line(-0.05, 0.02, 0.86, 0.93),
        line(0.8, 0, 0.8, 0.86),
        line(-0.72, 0.02, 0.92, 0.02),
        ...smallPlate(P(c.x + 0.16, c.y + 0.02)),
        ['frame', limb(P(c.x - 0.17, c.y + 0.17), P(c.x + 0.14, c.y - 0.14), 0.034)],
      ]
    },
  },
  lunge: {
    a: { hip: [-0.05, 0.86], lean: 3, foot: [0.32, 0.09], far: [-0.44, 0.17], drop: 1 },
    b: { hip: [-0.06, 0.53], lean: 5, foot: [0.32, 0.09], far: [-0.44, 0.17], drop: 1 },
    front: (p) => dumbbell(P(p.hand.x, p.hand.y - 0.03)),
  },
  legext: {
    a: { hip: [0, 0.66], lean: -12, leg: [88, 2], hand: [0.03, 0.62], upper: 0.3 },
    b: { hip: [0, 0.66], lean: -12, leg: [88, 80], hand: [0.03, 0.62], upper: 0.3 },
    elbow: -1,
    back: (p) => [
      pad(-0.1, 0.52, 0.34, 0.52),
      pad(-0.17, 0.62, -0.28, 1.12),
      line(0.06, 0, 0.06, 0.5),
      line(-0.28, 0.02, 0.4, 0.02),
      ['frame', limb(p.knee, along(p.knee, p.shin, 0.36, 0.09), 0.018)],
    ],
    front: (p) => [['pad', circle(along(p.knee, p.shin, 0.36, -0.085), 0.05)]],
  },
  legcurl: {
    a: { hip: [0, 0.66], lean: -12, leg: [88, 76], hand: [0.03, 0.62], upper: 0.3 },
    b: { hip: [0, 0.66], lean: -12, leg: [88, -18], hand: [0.03, 0.62], upper: 0.3 },
    elbow: -1,
    back: (p) => [
      pad(-0.1, 0.52, 0.3, 0.52),
      pad(-0.17, 0.62, -0.28, 1.12),
      line(0.06, 0, 0.06, 0.5),
      line(-0.28, 0.02, 0.4, 0.02),
      ['frame', limb(p.knee, along(p.knee, p.shin, 0.36, 0.05), 0.018)],
    ],
    front: (p) => [['pad', circle(along(p.knee, p.shin, 0.36, 0.085), 0.05)]],
  },
  thrust: {
    a: { hip: [-0.08, 0.24], lean: -60, foot: [0.4, 0.09], hand: [0.0, 0.36], upper: 0.3 },
    b: { hip: [-0.01, 0.47], lean: -89, foot: [0.4, 0.09], hand: [0.0, 0.6], upper: 0.3 },
    elbow: 1,
    back: () => [
      pad(-0.76, 0.35, -0.5, 0.35, 0.05),
      line(-0.7, 0, -0.7, 0.32),
      line(-0.56, 0, -0.56, 0.32),
    ],
    gear: (p) => plate(P(p.hip.x + p.nose.x * 0.13, p.hip.y + p.nose.y * 0.13)),
  },
  calf: {
    a: { hip: [0.0, 0.94], lean: 2, foot: [-0.04, 0.09], arm: [4, 8], sole: [0.17, 0.01] },
    b: { hip: [0.05, 1.05], lean: 2, foot: [0.0, 0.2], arm: [4, 8], sole: [0.13, -0.1] },
    back: () => [['frame', 'M.05 0H.34V.055H.05Z']],
  },
  crunch: {
    a: { hip: [0.3, 0.13], lean: -88, foot: [0.8, 0.09], behind: 1 },
    b: { hip: [0.3, 0.13], lean: -58, foot: [0.8, 0.09], behind: 1 },
    back: () => [['pad', 'M-.62 0H1.02V.025H-.62Z']],
  },
  plank: {
    a: { hip: [0.2247, 0.262], lean: 81, foot: [-0.62, 0.12], arm: [-4, 88] },
    b: { hip: [0.2247, 0.276], lean: 81.6, foot: [-0.62, 0.12], arm: [-4, 88] },
    toe: [0.04, -0.09],
    rhythm: BREATH,
    still: 0,
    back: () => [['pad', 'M-.8 0H1.12V.02H-.8Z']],
  },

  // Figure.jsx knows which movements begin by lowering the weight. Their first pose is the highest one.
  burpee: {
    a: { hip: [0, 0.94], lean: 0, foot: [-0.03, 0.09], sole: [0.17, -0.045], hand: [0.1, 1.98] },
    via: { hip: [-0.26, 0.37], lean: 62, foot: [-0.05, 0.09], sole: [0.17, -0.045], hand: [0.3, 0.05] },
    b: { hip: [-0.17, 0.4227], lean: 69.3, foot: [-0.97, 0.12], sole: [0.04, -0.09], hand: [0.3, 0.04] },
    elbow: -1,
  },
  // One knee goes to the chest and back before the other one starts.
  climber: {
    loop: [
      { hip: [0.18, 0.44], lean: 71, foot: [-0.62, 0.12], far: [-0.6, 0.12], hand: [0.65, 0.04] },
      { hip: [0.16, 0.47], lean: 74, foot: [0.12, 0.17], far: [-0.62, 0.12], hand: [0.65, 0.04] },
      { hip: [0.18, 0.44], lean: 71, foot: [-0.62, 0.12], far: [-0.6, 0.12], hand: [0.65, 0.04] },
      { hip: [0.16, 0.47], lean: 74, foot: [-0.62, 0.12], far: [0.12, 0.17], hand: [0.65, 0.04] },
    ],
    pace: 2.4,
    toe: [0.04, -0.09],
    farToe: [0.04, -0.09],
    elbow: -1,
  },
  legraise: {
    a: { hip: [0, 1.085], lean: 0, leg: [2, -4], hand: [0, 2.15], upper: 0.3 },
    b: { hip: [0.06, 1.1], lean: -9, leg: [92, 84], hand: [0, 2.15], upper: 0.3 },
    elbow: -1,
    back: () => [line(-0.62, 0, -0.62, 2.15), line(-0.62, 2.15, 0, 2.15), line(-0.8, 0.02, -0.4, 0.02)],
    front: (p) => [grip(p.hand)],
  },
  french: {
    a: { hip: [1, 0.55], lean: -84, foot: [1.46, 0.09], arm: [186, 188] },
    b: { hip: [1, 0.55], lean: -84, foot: [1.46, 0.09], arm: [190, 292] },
    back: () => [pad(0.16, 0.44, 1.08, 0.44), line(0.3, 0, 0.3, 0.41), line(0.94, 0, 0.94, 0.41)],
    gear: (p) => smallPlate(p.hand),
  },
  closegrip: {
    a: { hip: [1, 0.55], lean: -84, foot: [1.46, 0.09], hand: [0.5, 1.16], upper: 0.3 },
    b: { hip: [1, 0.55], lean: -84, foot: [1.46, 0.09], hand: [0.73, 0.78], upper: 0.27 },
    elbow: -1,
    back: () => [pad(0.16, 0.44, 1.08, 0.44), line(0.3, 0, 0.3, 0.41), line(0.94, 0, 0.94, 0.41)],
    gear: (p) => plate(p.hand),
  },
  hammer: {
    a: { ...stand, lean: 0, arm: [3, 10] },
    b: { ...stand, lean: 0, arm: [10, 142] },
    front: (p) => longDumbbell(p.hand, P(p.fore.y, -p.fore.x)),
  },
  facepull: {
    a: { ...stand, lean: -2, hand: [0.52, 1.56], upper: 0.3 },
    b: { ...stand, lean: -5, hand: [0.1, 1.6], upper: 0.2 },
    elbow: -1,
    back: (p) => [
      line(1.05, 0, 1.05, 2.05),
      line(0.83, 0.02, 1.2, 0.02),
      ['pad', circle(P(1.02, 1.74), 0.05)],
      cable(P(1.0, 1.74), p.hand),
    ],
    front: (p) => [grip(p.hand)],
  },
  hyper: {
    a: { hip: [0.12, 0.86], lean: 42, foot: [-0.46, 0.26], hold: [0.17, 0.12] },
    b: { hip: [0.12, 0.86], lean: 138, foot: [-0.46, 0.26], hold: [0.17, 0.12] },
    toe: [0.1, -0.13],
    elbow: -1,
    back: () => [
      line(-0.5, 0.02, 0.4, 0.02),
      line(-0.42, 0.1, 0.12, 0.62),
      line(0.14, 0.02, 0.14, 0.62),
      pad(0.07, 0.6, 0.2, 0.72, 0.05),
      line(-0.44, 0.08, -0.3, 0.2, 0.03),
      line(-0.37, 0.16, -0.54, 0.33, 0.016),
      ['pad', circle(P(-0.55, 0.34), 0.045)],
    ],
  },
  dbrow: {
    a: { hip: [-0.1, 0.93], lean: 80, foot: [-0.18, 0.09], far: [-0.42, 0.56], hand: [0.42, 0.45] },
    b: { hip: [-0.1, 0.93], lean: 78, foot: [-0.18, 0.09], far: [-0.42, 0.56], hand: [0.2, 0.86] },
    farToe: [-0.13, -0.03],
    elbow: -1,
    back: (p) => [
      pad(-0.5, 0.45, 0.72, 0.45),
      line(-0.36, 0, -0.36, 0.42),
      line(0.6, 0, 0.6, 0.42),
      ['far', limb(p.shoulder, P(0.47, 0.75), 0.056, 0.044)],
      ['far', limb(P(0.47, 0.75), P(0.52, 0.53), 0.044, 0.036)],
    ],
    front: (p) => longDumbbell(p.hand, P(1, 0)),
  },
  swing: {
    a: { hip: [-0.33, 0.8], lean: 66, foot: [-0.05, 0.09], arm: [-34, -38] },
    b: { hip: [-0.02, 0.94], lean: -2, foot: [-0.05, 0.09], arm: [84, 88] },
    under: (p) => kettlebell(p.hand, p.fore),
  },
  bulgarian: {
    a: { hip: [-0.02, 0.86], lean: 6, foot: [0.27, 0.09], far: [-0.62, 0.53], drop: 1 },
    b: { hip: [-0.1, 0.52], lean: 14, foot: [0.27, 0.09], far: [-0.62, 0.53], drop: 1 },
    farToe: [-0.15, -0.03],
    back: () => [
      pad(-0.95, 0.42, -0.56, 0.42),
      line(-0.88, 0, -0.88, 0.39),
      line(-0.63, 0, -0.63, 0.39),
    ],
    front: (p) => dumbbell(P(p.hand.x, p.hand.y - 0.03)),
  },
  goblet: {
    a: { hip: [-0.03, 0.935], lean: 2, foot: [-0.05, 0.09], hold: [0.1, 0.2] },
    b: { hip: [-0.32, 0.45], lean: 24, foot: [-0.05, 0.09], hold: [0.1, 0.2] },
    elbow: -1,
    gear: (p) => longDumbbell(along(p.hand, p.nose, 0.02), p.spine),
  },
  hack: {
    a: { hip: [-0.2, 0.86], lean: -35, foot: [0.34, 0.24], hold: [0.02, 0.1] },
    b: { hip: [0.03, 0.53], lean: -35, foot: [0.34, 0.24], hold: [0.02, 0.1] },
    toe: [0.15, 0.06],
    elbow: -1,
    back: (p) => [
      line(0.35, 0.06, -0.86, 1.72),
      line(-0.8, 0, -0.8, 1.62),
      line(-0.85, 0.02, 0.6, 0.02),
      line(0.52, 0.02, 0.52, 0.28),
      ['frame', limb(P(0.26, 0.13), P(0.6, 0.35), 0.034)],
      ['pad', limb(along(p.hip, p.spine, -0.04, -0.15), along(p.shoulder, p.spine, 0.06, -0.15), 0.045)],
    ],
    front: (p) => [
      ['pad', limb(along(p.shoulder, p.spine, 0.1, -0.12), along(p.shoulder, p.spine, 0.1, 0.05), 0.04)],
    ],
  },
  stepup: {
    a: {
      hip: [0.0, 0.92],
      lean: 10,
      foot: [0.32, 0.49],
      far: [-0.14, 0.09],
      farSole: [0.17, -0.045],
      drop: 1,
    },
    via: {
      hip: [0.16, 1.13],
      lean: 12,
      foot: [0.32, 0.49],
      far: [-0.06, 0.52],
      farSole: [0.08, -0.13],
      drop: 1,
    },
    b: {
      hip: [0.33, 1.34],
      lean: 2,
      foot: [0.32, 0.49],
      far: [0.36, 0.5],
      farSole: [0.17, -0.045],
      drop: 1,
    },
    back: () => [['frame', 'M.16 0H.74V.41H.16Z']],
    front: (p) => dumbbell(P(p.hand.x, p.hand.y - 0.03)),
  },
  // Exercises for time. A held position only breathes, a walk or a ride goes round and round.
  sideplank: { draw: sidePlank, rhythm: BREATH, still: 0 },
  wallsit: {
    a: { hip: [-0.3, 0.52], lean: 0, foot: [0.13, 0.09], arm: [6, 10] },
    b: { hip: [-0.3, 0.526], lean: 0.6, foot: [0.13, 0.09], arm: [6, 10] },
    rhythm: BREATH,
    still: 0,
    back: () => [['frame', 'M-.52 0H-.41V1.42H-.52Z'], line(-0.52, 0.015, 0.42, 0.015, 0.015)],
  },
  hang: {
    a: { hip: [-0.02, 1.085], lean: 2, leg: [1, -5], hand: [0, 2.15], upper: 0.3 },
    b: { hip: [0.035, 1.087], lean: -4, leg: [5, 0], hand: [0, 2.15], upper: 0.3 },
    elbow: -1,
    rhythm: BREATH,
    still: 0,
    back: () => [line(-0.62, 0, -0.62, 2.15), line(-0.62, 2.15, 0, 2.15), line(-0.8, 0.02, -0.4, 0.02)],
    front: (p) => [grip(p.hand)],
  },
  farmer: {
    loop: (t) => ({ ...walk(t, 0.4, 0.09, 0.09), lean: 1, drop: 1, farDrop: 1 }),
    pace: 1.3,
    back: (p) => dumbbell(P(p.farHand.x, p.farHand.y - 0.03)),
    front: (p) => longDumbbell(P(p.hand.x, p.hand.y - 0.03), P(1, 0)),
  },
  treadmill: {
    loop: (t) => {
      const swing = Math.cos(2 * Math.PI * t)
      return {
        ...walk(t, 0.46, 0.27, 0.13),
        lean: 5,
        arm: [-26 * swing, 52 - 32 * swing],
        farArm: [26 * swing, 52 + 32 * swing],
      }
    },
    pace: 1.05,
    back: () => [
      line(0.62, 0.12, 0.74, 1.12, 0.026),
      line(0.36, 1.04, 0.78, 1.12, 0.02),
      ['frame', limb(P(0.7, 1.14), P(0.78, 1.3), 0.03)],
      ['pad', 'M-.72 .1H.6V.18H-.72Z'],
      ['frame', limb(P(-0.7, 0.07), P(0.72, 0.07), 0.05)],
    ],
  },
  bike: {
    loop: (t) => {
      const pedal = (at) => [
        CRANK.x + 0.16 * Math.sin(2 * Math.PI * at) - 0.1,
        CRANK.y + 0.16 * Math.cos(2 * Math.PI * at) + 0.075,
      ]
      return { hip: [-0.24, 1.0], lean: 22, foot: pedal(t), far: pedal(t + 0.5), hand: [0.42, 1.2] }
    },
    pace: 1.1,
    farToe: [0.17, -0.045],
    elbow: -1,
    back: (p) => [
      line(-0.56, 0.02, 0.62, 0.02),
      line(0.1, 0.3, 0.1, 0.02, 0.03),
      line(-0.24, 0.86, 0.1, 0.32, 0.03),
      line(0.1, 0.32, 0.46, 1.12, 0.026),
      line(0.46, 1.12, 0.36, 1.2, 0.022),
      pad(-0.36, 0.875, -0.14, 0.875, 0.04),
      ['pad', circle(P(0.44, 0.34), 0.24)],
      ['steel', circle(P(0.44, 0.34), 0.05)],
      ['far', limb(CRANK, P(2 * CRANK.x - p.ankle.x - 0.1, 2 * CRANK.y - p.ankle.y + 0.075), 0.02)],
    ],
    under: (p) => [['steel', limb(CRANK, P(p.ankle.x + 0.1, p.ankle.y - 0.075), 0.022)]],
    front: (p) => [grip(p.hand)],
  },
  // Legs first, then the back, then the arms. The way home runs the other way round.
  rower: {
    a: { hip: [0.12, 0.42], lean: 24, foot: [0.6, 0.27], hand: [0.87, 0.68], upper: 0.3 },
    via: { hip: [-0.2, 0.42], lean: 8, foot: [0.6, 0.27], hand: [0.42, 0.72], upper: 0.3 },
    b: { hip: [-0.24, 0.42], lean: -18, foot: [0.6, 0.27], hand: [-0.1, 0.72], upper: 0.29 },
    toe: [0.1, 0.13],
    elbow: -1,
    back: (p) => [
      line(-0.62, 0.22, 0.86, 0.22, 0.026),
      line(-0.56, 0, -0.56, 0.2),
      line(0.98, 0.02, 0.76, 0.02),
      line(0.86, 0.02, 0.86, 0.3),
      ['pad', circle(P(1.04, 0.42), 0.24)],
      ['steel', circle(P(1.04, 0.42), 0.05)],
      line(0.66, 0.2, 0.79, 0.4, 0.03),
      pad(p.hip.x - 0.1, 0.295, p.hip.x + 0.08, 0.295, 0.03),
      cable(P(0.98, 0.6), p.hand),
    ],
    front: (p) => [grip(p.hand)],
  },
  elliptical: {
    loop: (t) => {
      const foot = (at) => [
        0.02 + 0.23 * Math.sin(2 * Math.PI * at),
        0.36 + 0.09 * Math.cos(2 * Math.PI * at),
      ]
      const swing = Math.sin(2 * Math.PI * t)
      return {
        hip: [-0.02, 1.15],
        lean: 4,
        foot: foot(t),
        far: foot(t + 0.5),
        hand: [0.4 - 0.12 * swing, 1.42],
        farHand: [0.4 + 0.12 * swing, 1.42],
      }
    },
    pace: 1.4,
    farToe: [0.17, -0.045],
    elbow: -1,
    back: (p) => [
      line(-0.86, 0.02, 0.72, 0.02),
      ['pad', circle(P(-0.62, 0.34), 0.24)],
      ['steel', circle(P(-0.62, 0.34), 0.05)],
      line(0.56, 0.02, 0.56, 1.3, 0.028),
      ['far', limb(P(-0.62, 0.34), P(p.farAnkle.x + 0.12, p.farAnkle.y - 0.1), 0.022)],
      ['far', limb(P(p.farAnkle.x + 0.12, p.farAnkle.y - 0.1), lever(p.farHand, -0.62), 0.022)],
      ['far', limb(lever(p.farHand, -0.62), p.farHand, 0.022)],
    ],
    under: (p) => [
      ['frame', limb(P(-0.62, 0.34), P(p.ankle.x + 0.12, p.ankle.y - 0.1), 0.022)],
      ['frame', limb(P(p.ankle.x + 0.12, p.ankle.y - 0.1), lever(p.hand, -0.62), 0.022)],
      pad(p.ankle.x - 0.06, p.ankle.y - 0.085, p.ankle.x + 0.2, p.ankle.y - 0.085, 0.022),
    ],
    front: (p) => [['frame', limb(lever(p.hand, -0.62), P(p.hand.x, p.hand.y + 0.06), 0.022)]],
  },
  rope: { draw: ropeJump, loop: true, pace: 0.8, still: 0 },
  shrug: { draw: (t, main, help) => frontShapes(t, main, help, true) },
  rearfly: { draw: rearFly },
  fly: { draw: lyingFly },
  pecdeck: { draw: pecDeck },
  abduction: { draw: abduction },
  twist: { draw: twist },
}

// Where a muscle lies on the figure. A muscle that is not listed is not visible from the side.
const paint = {
  chest: (p) =>
    limb(along(p.shoulder, p.spine, -0.06, 0.06), along(p.shoulder, p.spine, -0.24, 0.062), 0.05, 0.036),
  abs: (p) => limb(along(p.hip, p.spine, 0.07, 0.056), along(p.hip, p.spine, 0.25, 0.062), 0.034, 0.036),
  'upper-back': (p) =>
    limb(
      along(p.shoulder, p.spine, -0.05, -0.055),
      along(p.shoulder, p.spine, -0.29, -0.056),
      0.05,
      0.034,
    ),
  'lower-back': (p) =>
    limb(along(p.hip, p.spine, 0.18, -0.06), along(p.hip, p.spine, 0.04, -0.056), 0.034, 0.036),
  gluteal: (p) =>
    limb(along(p.hip, p.spine, 0.02, -0.048), along(p.hip, p.thigh, 0.05, 0.03 * p.bend), 0.062, 0.05),
  quadriceps: (p) =>
    limb(
      along(p.hip, p.thigh, 0.09, -0.034 * p.bend),
      along(p.hip, p.thigh, 0.37, -0.018 * p.bend),
      0.05,
      0.036,
    ),
  hamstring: (p) =>
    limb(
      along(p.hip, p.thigh, 0.1, 0.038 * p.bend),
      along(p.hip, p.thigh, 0.36, 0.024 * p.bend),
      0.045,
      0.032,
    ),
  calves: (p) =>
    limb(
      along(p.knee, p.shin, 0.07, 0.026 * p.bend),
      along(p.knee, p.shin, 0.25, 0.014 * p.bend),
      0.036,
      0.022,
    ),
}
const paintArm = {
  deltoids: (p) => circle(along(p.shoulder, p.upper, 0.02), 0.06),
  triceps: (p) => limb(along(p.shoulder, p.upper, 0.09), p.elbow, 0.042, 0.032),
  biceps: (p) => limb(along(p.shoulder, p.upper, 0.09), p.elbow, 0.042, 0.032),
  forearm: (p) => limb(p.elbow, along(p.elbow, p.fore, 0.18), 0.036, 0.026),
}

const dir = (a, b) => {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6
  return P((b.x - a.x) / d, (b.y - a.y) / d)
}

// The pose at a moment between 0 and 1.
function poseAt(m, t) {
  if (typeof m.loop === 'function') return m.loop(t)
  const way = m.loop ? [...m.loop, m.loop[0]] : m.via ? [m.a, m.via, m.b] : [m.a, m.b]
  const at = Math.min(way.length - 2, Math.floor(t * (way.length - 1)))
  const part = t * (way.length - 1) - at
  const v = {}
  for (const k in way[at]) v[k] = mix(way[at][k], way[at + 1][k], m.loop ? ease(part) : part)
  return v
}

function solve(m, t) {
  const v = poseAt(m, t)
  const hip = P(...v.hip)
  const spine = P(Math.sin(rad(v.lean)), Math.cos(rad(v.lean)))
  const nose = P(spine.y, -spine.x)
  const shoulder = along(hip, spine, TORSO)
  let knee, ankle, toe
  if (v.leg) {
    knee = along(hip, turn(v.leg[0]), THIGH)
    ankle = along(knee, turn(v.leg[1]), SHIN)
    const s = turn(v.leg[1])
    toe = P(ankle.x - s.y * 0.15 + s.x * 0.05, ankle.y + s.x * 0.15 + s.y * 0.05)
  } else {
    ankle = P(...v.foot)
    knee = joint(hip, ankle, THIGH, SHIN, 1)
    const [x, y] = v.sole ?? m.toe ?? [0.17, -0.045]
    toe = P(ankle.x + x, ankle.y + y)
  }
  const head = along(shoulder, spine, 0.245, 0.03)
  const bar = along(shoulder, spine, 0.045, -0.095)
  let elbow, hand
  if (v.arm) {
    elbow = along(shoulder, turn(v.arm[0]), UPPER)
    hand = along(elbow, turn(v.arm[1]), FORE)
  } else if (v.behind) {
    hand = along(head, nose, -0.04)
    elbow = joint(shoulder, hand, 0.2, 0.2, -1)
  } else if (m.shoulders) {
    hand = along(bar, nose, 0.05)
    elbow = along(shoulder, spine, -0.24, -0.06)
  } else {
    if (v.hang != null)
      hand = P(v.hang, shoulder.y - Math.sqrt((UPPER + FORE - 0.004) ** 2 - (shoulder.x - v.hang) ** 2))
    else if (v.drop) hand = P(shoulder.x, shoulder.y - (UPPER + FORE - 0.004))
    else if (v.hold) hand = along(shoulder, spine, -v.hold[0], v.hold[1])
    else hand = P(...v.hand)
    elbow = joint(shoulder, hand, v.upper ?? UPPER, FORE, m.elbow ?? 1)
  }
  const p = { hip, spine, nose, shoulder, knee, ankle, toe, head, elbow, hand, bar }
  if (v.farArm) {
    p.farElbow = along(shoulder, turn(v.farArm[0]), UPPER)
    p.farHand = along(p.farElbow, turn(v.farArm[1]), FORE)
  } else if (v.farHand || v.farDrop) {
    p.farHand = v.farHand ? P(...v.farHand) : P(shoulder.x + 0.05, shoulder.y - (UPPER + FORE - 0.004))
    p.farElbow = joint(shoulder, p.farHand, UPPER, FORE, m.elbow ?? 1)
  }
  p.thigh = dir(hip, knee)
  p.shin = dir(knee, ankle)
  p.upper = dir(shoulder, elbow)
  p.fore = dir(elbow, hand)
  // Which side of the thigh is its back. `along` offsets to the right of the direction.
  p.bend = 1
  if (v.far) {
    p.farAnkle = P(...v.far)
    p.farKnee = joint(hip, p.farAnkle, THIGH, SHIN, 1)
    const [x, y] = v.farSole ?? m.farToe ?? [0.07, -0.13]
    p.farToe = P(p.farAnkle.x + x, p.farAnkle.y + y)
  }
  return p
}

function sideShapes(m, t, main, help) {
  const p = solve(m, t)
  const out = []
  const add = (key, d) => out.push([key, d])
  const push = (list) => list && out.push(...list)
  push(m.back?.(p))
  if (p.farHand) {
    add('far', limb(p.shoulder, p.farElbow, 0.056, 0.044))
    add('far', limb(p.farElbow, p.farHand, 0.044, 0.036))
  }
  const shift = (q) => P(q.x + 0.03, q.y + 0.012)
  const farAnkle = p.farAnkle ?? shift(p.ankle),
    farKnee = p.farKnee ?? shift(p.knee)
  const farToe = p.farToe ?? shift(p.toe)
  add('far', limb(farAnkle, farToe, 0.04, 0.028))
  add('far', limb(shift(p.hip), farKnee, 0.088, 0.054))
  add('far', limb(farKnee, farAnkle, 0.054, 0.034))
  push(m.under?.(p))
  add('body', limb(p.ankle, p.toe, 0.042, 0.03))
  add('body', limb(p.knee, p.ankle, 0.062, 0.038))
  add('body', limb(p.hip, p.knee, 0.1, 0.062))
  add('body', limb(p.shoulder, p.hip, 0.104, 0.096))
  add('body', limb(p.shoulder, p.head, 0.062, 0.05))
  add('body', circle(p.head, 0.104))
  for (const [list, key] of [
    [help, 'help'],
    [main, 'main'],
  ])
    for (const muscle of list) if (paint[muscle]) add(key, paint[muscle](p))
  push(m.gear?.(p))
  add('body', limb(p.shoulder, p.elbow, 0.064, 0.046))
  add('body', limb(p.elbow, p.hand, 0.046, 0.034))
  for (const [list, key] of [
    [help, 'help'],
    [main, 'main'],
  ])
    for (const muscle of list) if (paintArm[muscle]) add(key, paintArm[muscle](p))
  add('body', circle(p.hand, 0.042))
  push(m.front?.(p))
  return out
}

const role = (main, help) => (muscle) =>
  main.includes(muscle) ? 'main' : help.includes(muscle) ? 'help' : null

// Raising the arms to the sides is only visible from the front. A shrug lifts the shoulders instead.
function frontShapes(t, main, help, shrug) {
  const out = []
  const add = (key, d) => out.push([key, d])
  const has = role(main, help)
  const up = shrug ? 0.075 * t : 0
  for (const s of [-1, 1]) {
    add('body', limb(P(0.1 * s, 0.92), P(0.125 * s, 0.5), 0.088, 0.058))
    add('body', limb(P(0.125 * s, 0.5), P(0.13 * s, 0.09), 0.056, 0.036))
    add('body', limb(P(0.13 * s, 0.07), P(0.17 * s, 0.035), 0.04, 0.032))
  }
  add('body', limb(P(-0.11, 1.38 + up), P(-0.075, 0.94), 0.09, 0.09))
  add('body', limb(P(0.11, 1.38 + up), P(0.075, 0.94), 0.09, 0.09))
  add('body', limb(P(0, 1.36), P(0, 0.96), 0.12, 0.1))
  add('body', limb(P(0, 1.42), P(0, 1.6), 0.055, 0.05))
  add('body', circle(P(0, 1.68), 0.104))
  if (has('trapezius'))
    for (const s of [-1, 1])
      add(has('trapezius'), limb(P(0.045 * s, 1.52), P(0.14 * s, 1.44 + up), 0.026, 0.026))
  for (const s of [-1, 1]) {
    const shoulder = P(0.185 * s, 1.4 + up)
    const reach = (deg, from, d) =>
      P(from.x + s * Math.sin(rad(deg)) * d, from.y - Math.cos(rad(deg)) * d)
    const lift = shrug ? 8 : mix(10, 86, t)
    const elbow = reach(lift, shoulder, UPPER)
    const hand = reach(lift + 6, elbow, FORE)
    add('body', limb(shoulder, elbow, 0.064, 0.046))
    add('body', limb(elbow, hand, 0.046, 0.034))
    add(has('deltoids') ?? 'body', circle(P(shoulder.x + 0.006 * s, shoulder.y + 0.004), 0.06))
    const grab = reach(lift + 6, elbow, FORE + 0.02)
    if (shrug) {
      add(has('forearm') ?? 'body', limb(elbow, reach(lift + 6, elbow, 0.18), 0.036, 0.026))
      out.push(...dumbbell(grab))
    } else {
      add('plate', limb(reach(lift + 96, grab, 0.075), reach(lift - 84, grab, 0.075), 0.052))
      add('body', circle(hand, 0.042))
    }
  }
  return out
}

// An arm seen from the front or from the head end of a bench. `s` is the side, 0 points down,
// 90 to the side, 180 up.
function openArm(out, s, shoulder, upper, fore, l1 = UPPER, l2 = FORE) {
  const reach = (deg, from, d) => P(from.x + s * Math.sin(rad(deg)) * d, from.y - Math.cos(rad(deg)) * d)
  const elbow = reach(upper, shoulder, l1)
  const hand = reach(fore, elbow, l2)
  out.push(['body', limb(shoulder, elbow, 0.064, 0.046)], ['body', limb(elbow, hand, 0.046, 0.034)])
  return { elbow, hand }
}

// Bent over and facing the viewer: the back is behind the head, the arms open to the sides.
function rearFly(t, main, help) {
  const out = []
  const add = (key, d) => out.push([key, d])
  const has = role(main, help)
  for (const s of [-1, 1]) {
    add('body', limb(P(0.1 * s, 0.86), P(0.14 * s, 0.48), 0.092, 0.06))
    add('body', limb(P(0.14 * s, 0.48), P(0.13 * s, 0.09), 0.058, 0.036))
    add('body', limb(P(0.13 * s, 0.07), P(0.17 * s, 0.035), 0.04, 0.032))
  }
  add('body', limb(P(-0.12, 1.06), P(-0.08, 0.92), 0.1, 0.09))
  add('body', limb(P(0.12, 1.06), P(0.08, 0.92), 0.1, 0.09))
  add('body', limb(P(-0.09, 1.1), P(0.09, 1.1), 0.1))
  if (has('upper-back'))
    for (const s of [-1, 1]) add(has('upper-back'), limb(P(0.05 * s, 1.145), P(0.12 * s, 1.12), 0.036))
  for (const s of [-1, 1]) {
    const shoulder = P(0.2 * s, 1.04)
    const { hand } = openArm(out, s, shoulder, mix(8, 88, t), mix(-2, 78, t))
    add(has('deltoids') ?? 'body', circle(P(shoulder.x + 0.006 * s, shoulder.y + 0.01), 0.06))
    out.push(...dumbbell(hand))
  }
  add('body', circle(P(0, 0.98), 0.104))
  return out
}

// Lying on a bench, seen from behind the head.
function lyingFly(t, main, help) {
  const out = []
  const add = (key, d) => out.push([key, d])
  const has = role(main, help)
  for (const s of [-1, 1]) {
    add('far', limb(P(0.12 * s, 0.56), P(0.27 * s, 0.5), 0.085, 0.056))
    add('far', limb(P(0.27 * s, 0.5), P(0.29 * s, 0.09), 0.054, 0.036))
    add('far', limb(P(0.29 * s, 0.07), P(0.32 * s, 0.035), 0.038, 0.03))
  }
  out.push(line(0, 0.03, 0, 0.4, 0.03), line(-0.2, 0.02, 0.2, 0.02), pad(-0.13, 0.42, 0.13, 0.42, 0.045))
  add('body', limb(P(-0.13, 0.57), P(0.13, 0.57), 0.09))
  add('body', limb(P(-0.07, 0.63), P(0.07, 0.63), 0.1))
  if (has('chest'))
    for (const s of [-1, 1])
      add(has('chest'), limb(P(0.045 * s, 0.685), P(0.13 * s, 0.655), 0.04, 0.036))
  for (const s of [-1, 1]) {
    const shoulder = P(0.2 * s, 0.59)
    const { hand } = openArm(out, s, shoulder, mix(173, 92, t), mix(205, 122, t))
    add(has('deltoids') ?? 'body', circle(shoulder, 0.06))
    out.push(...dumbbell(hand))
  }
  add('body', circle(P(0, 0.57), 0.104))
  return out
}

// Sitting in a machine and facing the viewer. `knees` is how far the knees are from the middle.
function seated(out, knees) {
  out.push(line(-0.3, 0.02, 0.3, 0.02), line(0, 0.02, 0, 0.4, 0.03))
  out.push(['pad', limb(P(0, 0.62), P(0, 1.12), 0.13)], pad(-0.17, 0.42, 0.17, 0.42, 0.045))
  out.push(['body', limb(P(-0.11, 1.0), P(-0.075, 0.56), 0.09)])
  out.push(['body', limb(P(0.11, 1.0), P(0.075, 0.56), 0.09)])
  out.push(['body', limb(P(0, 0.98), P(0, 0.58), 0.12, 0.1)])
  out.push(['body', limb(P(0, 1.04), P(0, 1.22), 0.055, 0.05)], ['body', circle(P(0, 1.3), 0.104)])
  for (const s of [-1, 1]) {
    const knee = P(knees * s, 0.5)
    const ankle = P((knees + 0.01) * s, 0.09)
    out.push(['body', limb(knee, ankle, 0.056, 0.036)])
    out.push(['body', limb(P(ankle.x, 0.07), P(ankle.x + 0.03 * s, 0.035), 0.04, 0.032)])
    out.push(['body', limb(P(0.09 * s, 0.54), knee, 0.09, 0.068)])
  }
}

function pecDeck(t, main, help) {
  const out = [line(-0.42, 1.62, 0.42, 1.62), line(0, 1.1, 0, 1.62, 0.03)]
  const has = role(main, help)
  const reach = mix(0.62, 0.07, t)
  for (const s of [-1, 1])
    out.push(line(0.24 * s, 1.6, reach * s, 1.5, 0.018), line(reach * s, 1.5, reach * s, 0.84, 0.018))
  seated(out, 0.15)
  if (has('chest'))
    for (const s of [-1, 1])
      out.push([has('chest'), limb(P(0.05 * s, 0.93), P(0.12 * s, 0.95), 0.05, 0.044)])
  for (const s of [-1, 1]) {
    const shoulder = P(0.185 * s, 1.02)
    const hand = P(reach * s, 0.95)
    // In the middle the arms point at the viewer, so they look shorter.
    const elbow = P(mix(0.44, 0.27, t) * s, mix(0.93, 0.86, t))
    out.push(['body', limb(shoulder, elbow, 0.064, 0.046)], ['body', limb(elbow, hand, 0.046, 0.034)])
    out.push([has('deltoids') ?? 'body', circle(shoulder, 0.06)])
    out.push(['body', circle(hand, 0.042)])
  }
  return out
}

function abduction(t, main, help) {
  const out = []
  const has = role(main, help)
  const knees = mix(0.09, 0.36, t)
  seated(out, knees)
  for (const s of [-1, 1]) {
    if (has('gluteal'))
      out.push([has('gluteal'), limb(P(0.13 * s, 0.6), P(0.16 * s, 0.53), 0.05, 0.044)])
    out.push(pad((knees + 0.1) * s, 0.42, (knees + 0.1) * s, 0.56, 0.036))
    const elbow = P(0.29 * s, 0.76)
    const hand = P(0.24 * s, 0.52)
    out.push(['body', limb(P(0.185 * s, 1.02), elbow, 0.064, 0.046)])
    out.push(['body', limb(elbow, hand, 0.046, 0.034)], ['body', circle(hand, 0.042)])
  }
  return out
}

// Sitting on the floor and facing the viewer. The shoulders turn and carry the weight from side to side.
function twist(t, main, help) {
  const out = [['pad', 'M-.7 0H.7V.02H-.7Z']]
  const add = (key, d) => out.push([key, d])
  const has = role(main, help)
  const turned = mix(-1, 1, t)
  const wide = 0.185 - 0.05 * Math.abs(turned)
  const middle = P(0.03 * turned, 0.7)
  add('body', limb(P(middle.x - wide * 0.6, 0.68), P(-0.075, 0.18), 0.09))
  add('body', limb(P(middle.x + wide * 0.6, 0.68), P(0.075, 0.18), 0.09))
  add('body', limb(middle, P(0, 0.18), 0.11, 0.1))
  if (has('abs')) add(has('abs'), limb(P(0.02 * turned, 0.56), P(0, 0.34), 0.046, 0.042))
  if (has('obliques'))
    for (const s of [-1, 1])
      add(has('obliques'), limb(P(0.13 * s + 0.018 * turned, 0.55), P(0.118 * s, 0.38), 0.034, 0.038))
  add('body', limb(P(middle.x, 0.76), P(middle.x, 0.9), 0.055, 0.05))
  add('body', circle(P(middle.x + 0.02 * turned, 0.98), 0.104))
  for (const s of [-1, 1]) {
    const ankle = P(0.13 * s, 0.1)
    const knee = P(0.15 * s, 0.28)
    add('body', limb(P(0.09 * s, 0.15), knee, 0.088, 0.064))
    add('body', limb(knee, ankle, 0.06, 0.038))
    add('body', limb(ankle, P(0.15 * s, 0.045), 0.04, 0.034))
  }
  const hand = P(0.46 * turned, 0.36 + 0.14 * (1 - turned * turned))
  for (const s of [-1, 1]) {
    const shoulder = P(middle.x + wide * s, 0.7)
    const elbow = joint(shoulder, hand, 0.27, 0.25, s)
    add('body', limb(shoulder, elbow, 0.06, 0.044))
    add('body', limb(elbow, hand, 0.044, 0.034))
  }
  out.push(...dumbbell(hand))
  return out
}

// Lying on one side and facing the viewer. The lower forearm points at the viewer.
function sidePlank(t, main, help) {
  const out = [['pad', 'M-.98 0H.8V.02H-.98Z']]
  const add = (key, d) => out.push([key, d])
  const has = role(main, help)
  const feet = P(-0.86, 0.075)
  const chest = P(0.36, 0.5)
  const axis = dir(feet, chest)
  const up = P(-axis.y, axis.x)
  const at = (along, side) =>
    P(feet.x + axis.x * along + up.x * side, feet.y + axis.y * along + up.y * side)
  const lift = 0.012 * t
  const hip = (side) => {
    const p = at(0.84, side)
    return P(p.x, p.y + lift)
  }
  // The leg below carries the body, the other one lies on it.
  add('body', limb(hip(-0.06), at(0.43, -0.045), 0.092, 0.06))
  add('body', limb(at(0.43, -0.045), at(0.02, -0.03), 0.058, 0.036))
  add('body', limb(at(0.02, -0.03), at(-0.02, 0.05), 0.038, 0.03))
  add('body', limb(hip(0.075), at(0.43, 0.055), 0.092, 0.06))
  add('body', limb(at(0.43, 0.055), at(0.03, 0.045), 0.058, 0.036))
  add('body', limb(at(0.03, 0.045), at(-0.01, 0.13), 0.038, 0.03))
  const low = at(1.27, -0.17),
    high = at(1.27, 0.17)
  add('body', limb(at(1.25, -0.1), hip(-0.07), 0.09))
  add('body', limb(at(1.25, 0.1), hip(0.07), 0.09))
  add('body', limb(at(1.25, 0), hip(0), 0.12, 0.1))
  if (has('gluteal')) add(has('gluteal'), limb(at(0.79, -0.115), at(0.7, -0.1), 0.036, 0.03))
  if (has('abs')) add(has('abs'), limb(at(1.12, 0.02), at(0.93, 0.02), 0.05, 0.046))
  if (has('obliques')) add(has('obliques'), limb(at(1.13, -0.125), at(0.92, -0.125), 0.038, 0.042))
  const head = at(1.56, 0)
  add('body', limb(at(1.32, 0), head, 0.055, 0.05))
  add('body', circle(head, 0.104))
  const elbow = P(low.x + 0.02, 0.055)
  add('body', limb(low, elbow, 0.064, 0.046))
  add(has('deltoids') ?? 'body', circle(P(low.x, low.y - 0.005), 0.06))
  add('body', limb(elbow, P(elbow.x + 0.035, 0.05), 0.048))
  add('body', circle(P(elbow.x + 0.055, 0.052), 0.042))
  const hand = P(hip(0.13).x + 0.04, hip(0.13).y + 0.02)
  const top = joint(high, hand, 0.27, 0.25, -1)
  add('body', limb(high, top, 0.06, 0.044))
  add('body', limb(top, hand, 0.044, 0.034))
  return out
}

// Facing the viewer. The rope goes over the head, down in front and under the feet while they are up.
function ropeJump(t, main, help) {
  const out = []
  const add = (key, d) => out.push([key, d])
  const has = role(main, help)
  const angle = 2 * Math.PI * t
  // The feet leave the ground only around the moment when the rope is at the bottom.
  const hop = 0.085 * Math.max(0, -Math.cos(angle)) ** 0.8
  const bend = 0.02 * Math.max(0, Math.cos(angle))
  const y = (v) => v + hop - bend
  const hands = [-1, 1].map((s) => P(0.44 * s, y(1.0)))
  const middle = hands[0].y
  const turned = middle + (Math.cos(angle) > 0 ? 0.98 : 1.0) * Math.cos(angle)
  const rope = Array.from({ length: 25 }, (_, i) => {
    const s = i / 12 - 1
    return P(0.44 * s * (1 + 0.35 * (1 - s * s)), middle + (turned - middle) * (1 - s * s * s * s))
  })
  const thread = rope
    .slice(1)
    .map((p, i) => limb(rope[i], p, 0.011))
    .join('')
  const behind = Math.sin(angle) < 0
  // One of the two ropes hides in a hand, so that the number of outlines stays the same.
  add('cable', behind ? thread : circle(hands[0], 0.011))
  for (const s of [-1, 1]) {
    const knee = P(0.115 * s, (y(0.5) + 0.5 + hop) / 2)
    const ankle = P(0.1 * s, 0.1 + hop)
    add('body', limb(P(0.09 * s, y(0.92)), knee, 0.088, 0.058))
    add('body', limb(knee, ankle, 0.056, 0.036))
    add(
      'body',
      limb(P(ankle.x, ankle.y - 0.02), P(0.12 * s, ankle.y - 0.06 - 0.02 * (hop > 0)), 0.038, 0.032),
    )
    if (has('quadriceps'))
      add(has('quadriceps'), limb(P(0.095 * s, y(0.84)), P(0.112 * s, y(0.6)), 0.052, 0.036))
    if (has('calves'))
      add(has('calves'), limb(P(0.122 * s, knee.y - 0.09), P(0.112 * s, knee.y - 0.23), 0.036, 0.024))
  }
  add('body', limb(P(-0.11, y(1.38)), P(-0.075, y(0.94)), 0.09))
  add('body', limb(P(0.11, y(1.38)), P(0.075, y(0.94)), 0.09))
  add('body', limb(P(0, y(1.36)), P(0, y(0.96)), 0.12, 0.1))
  add('body', limb(P(0, y(1.42)), P(0, y(1.6)), 0.055, 0.05))
  add('body', circle(P(0, y(1.68)), 0.104))
  for (const s of [-1, 1]) {
    const shoulder = P(0.185 * s, y(1.4))
    const hand = hands[(s + 1) / 2]
    const elbow = joint(shoulder, hand, UPPER, 0.24, -s)
    add('body', limb(shoulder, elbow, 0.064, 0.046))
    add('body', limb(elbow, hand, 0.046, 0.034))
    add(has('deltoids') ?? 'body', circle(P(shoulder.x + 0.006 * s, shoulder.y + 0.004), 0.06))
    if (has('forearm')) add(has('forearm'), limb(elbow, mixed(elbow, hand, 0.65), 0.036, 0.026))
    out.push(grip(hand))
  }
  add('cable', behind ? circle(hands[0], 0.011) : thread)
  return out
}
const mixed = (a, b, t) => P(mix(a.x, b.x, t), mix(a.y, b.y, t))

export const shapes = (id, t, main = [], help = []) =>
  (motions[id].draw ?? ((...all) => sideShapes(motions[id], ...all)))(t, main, help)

const CIRCLE = Array.from({ length: 16 }, (_, i) => i / 16)

// The box that holds the whole movement, so the picture never jumps or cuts a plate.
export function box(id) {
  let x1 = Infinity,
    x2 = -Infinity,
    y2 = -Infinity
  for (const t of motions[id].loop ? CIRCLE : [0, 0.5, 1])
    for (const [, d] of shapes(id, t)) {
      // Endpoints of the outlines are enough: every circle has them on its left and right.
      for (const [, x, y] of d.matchAll(/(-?\d*\.\d+) (-?\d*\.\d+)(?=[AZL]|$)/g)) {
        x1 = Math.min(x1, +x)
        x2 = Math.max(x2, +x)
        y2 = Math.max(y2, +y)
      }
    }
  const pad = 0.12
  return { x: x1 - pad, y: -0.05, w: x2 - x1 + 2 * pad, h: y2 + 0.05 + 0.24 }
}
