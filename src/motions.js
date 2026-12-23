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
const cable = (a, b) => ['cable', limb(a, b, 0.008)]
const grip = (c) => ['steel', circle(c, 0.032)]

const stand = { hip: [-0.02, 0.94], lean: 2, foot: [-0.05, 0.09] }

// back: drawn behind the body, front: over the body, gear: between the body and the near arm.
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
  lateral: { front: true },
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
    back: () => [['pad', 'M-.8 0H1.12V.02H-.8Z']],
  },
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

function solve(m, t) {
  const v = {}
  for (const k in m.a) v[k] = mix(m.a[k], m.b[k], t)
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
    else hand = P(...v.hand)
    elbow = joint(shoulder, hand, v.upper ?? UPPER, FORE, m.elbow ?? 1)
  }
  const p = { hip, spine, nose, shoulder, knee, ankle, toe, head, elbow, hand, bar }
  p.thigh = dir(hip, knee)
  p.shin = dir(knee, ankle)
  p.upper = dir(shoulder, elbow)
  p.fore = dir(elbow, hand)
  // Which side of the thigh is its back. `along` offsets to the right of the direction.
  p.bend = 1
  if (v.far) {
    p.farAnkle = P(...v.far)
    p.farKnee = joint(hip, p.farAnkle, THIGH, SHIN, 1)
  }
  return p
}

function sideShapes(m, t, main, help) {
  const p = solve(m, t)
  const out = []
  const add = (key, d) => out.push([key, d])
  const push = (list) => list && out.push(...list)
  push(m.back?.(p))
  const shift = (q) => P(q.x + 0.03, q.y + 0.012)
  const farAnkle = p.farAnkle ?? shift(p.ankle),
    farKnee = p.farKnee ?? shift(p.knee)
  const farToe = p.farAnkle ? P(farAnkle.x + 0.07, farAnkle.y - 0.13) : shift(p.toe)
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

// Raising the arms to the sides is only visible from the front.
function frontShapes(t, main, help) {
  const out = []
  const add = (key, d) => out.push([key, d])
  const has = (muscle) => (main.includes(muscle) ? 'main' : help.includes(muscle) ? 'help' : null)
  for (const s of [-1, 1]) {
    add('body', limb(P(0.1 * s, 0.92), P(0.125 * s, 0.5), 0.088, 0.058))
    add('body', limb(P(0.125 * s, 0.5), P(0.13 * s, 0.09), 0.056, 0.036))
    add('body', limb(P(0.13 * s, 0.07), P(0.17 * s, 0.035), 0.04, 0.032))
  }
  add('body', limb(P(-0.11, 1.38), P(-0.075, 0.94), 0.09, 0.09))
  add('body', limb(P(0.11, 1.38), P(0.075, 0.94), 0.09, 0.09))
  add('body', limb(P(0, 1.36), P(0, 0.96), 0.12, 0.1))
  add('body', limb(P(0, 1.42), P(0, 1.6), 0.055, 0.05))
  add('body', circle(P(0, 1.68), 0.104))
  if (has('trapezius'))
    for (const s of [-1, 1])
      add(has('trapezius'), limb(P(0.045 * s, 1.52), P(0.14 * s, 1.44), 0.026, 0.026))
  for (const s of [-1, 1]) {
    const shoulder = P(0.185 * s, 1.4)
    const reach = (deg, from, d) =>
      P(from.x + s * Math.sin(rad(deg)) * d, from.y - Math.cos(rad(deg)) * d)
    const lift = mix(10, 86, t)
    const elbow = reach(lift, shoulder, UPPER)
    const hand = reach(lift + 6, elbow, FORE)
    add('body', limb(shoulder, elbow, 0.064, 0.046))
    add('body', limb(elbow, hand, 0.046, 0.034))
    add(has('deltoids') ?? 'body', circle(P(shoulder.x + 0.006 * s, shoulder.y + 0.004), 0.06))
    const grab = reach(lift + 6, elbow, FORE + 0.02)
    add('plate', limb(reach(lift + 96, grab, 0.075), reach(lift - 84, grab, 0.075), 0.052))
    add('body', circle(hand, 0.042))
  }
  return out
}

export const shapes = (id, t, main = [], help = []) =>
  id === 'lateral' ? frontShapes(t, main, help) : sideShapes(motions[id], t, main, help)

// The box that holds the whole movement, so the picture never jumps or cuts a plate.
export function box(id) {
  let x1 = Infinity,
    x2 = -Infinity,
    y2 = -Infinity
  for (const t of [0, 0.5, 1])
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
