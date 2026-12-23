import { FORE, P, UPPER, along, circle, limb, line, mix, mixed, pad, role, turn } from './limbs.js'

// Exercises with the own weight, drawn like the rest of motions.js, which explains the fields.
// The wrist, the grip and the neck move by a few centimetres, so they are drawn from close up.
const BREATH = [1.8, 0.2, 1.8, 0.2]
const DOWN_UP = [2, 0.3, 1, 0.4]
const mat = (from, to) => ['pad', `M${from} 0H${to}V.02H${from}Z`]

export default {
  // The feet leave the floor when the shoulders have gone over the hands.
  crow: {
    a: {
      hip: [-0.14, 0.5],
      lean: 100,
      leg: [67, -61],
      sole: [0.05, -0.12],
      hand: [0.4, 0.04],
      neck: 62,
    },
    b: {
      hip: [-0.02, 0.66],
      lean: 121,
      leg: [40, -104],
      sole: [-0.14, -0.03],
      hand: [0.4, 0.04],
      neck: 76,
    },
    elbow: -1,
    rhythm: [1.5, 3, 1.2, 0.6],
    still: 1,
    back: () => [mat(-0.62, 0.92)],
  },
  handstand: {
    a: {
      hip: [0.05, 1.1],
      lean: 184,
      leg: [177, 173],
      sole: [-0.02, 0.15],
      hand: [0, 0.04],
      upper: 0.3,
    },
    b: {
      hip: [0.055, 1.106],
      lean: 183,
      leg: [177, 172],
      sole: [-0.02, 0.15],
      hand: [0, 0.04],
      upper: 0.3,
    },
    rhythm: BREATH,
    still: 0,
    back: () => [['frame', 'M.24 0H.35V2.2H.24Z'], line(-0.5, 0.012, 0.35, 0.012, 0.012)],
  },
  balance: { draw: balance, rhythm: [2, 0.2, 2, 0.2], still: 0.5 },
  pike: {
    a: { hip: [-0.02, 0.88], lean: 131, foot: [-0.42, 0.12], hand: [0.58, 0.04] },
    b: { hip: [0.16, 0.755], lean: 141, foot: [-0.42, 0.12], hand: [0.58, 0.04] },
    toe: [0.04, -0.09],
    elbow: -1,
    rhythm: DOWN_UP,
    still: 0,
    back: () => [mat(-0.72, 0.98)],
  },
  uneven: {
    a: {
      hip: [0.18, 0.4227],
      lean: 69.3,
      foot: [-0.62, 0.12],
      hand: [0.56, 0.19],
      upper: 0.26,
      farHand: [0.76, 0.04],
    },
    b: {
      hip: [0.2316, 0.2157],
      lean: 83,
      foot: [-0.62, 0.12],
      hand: [0.56, 0.19],
      upper: 0.24,
      farHand: [0.76, 0.04],
    },
    toe: [0.04, -0.09],
    elbow: -1,
    rhythm: DOWN_UP,
    still: 0,
    under: () => [['frame', 'M.46 0H.67V.15H.46Z']],
  },
  cossack: { draw: cossack, loop: true, pace: 6.6, still: 1 / 3 },
  slrdl: {
    a: {
      hip: [-0.02, 0.94],
      lean: 0,
      foot: [-0.05, 0.09],
      far: [-0.16, 0.13],
      farSole: [0.1, -0.11],
      drop: 1,
    },
    via: {
      hip: [-0.08, 0.935],
      lean: 42,
      foot: [-0.05, 0.09],
      far: [-0.62, 0.27],
      farSole: [0.06, -0.15],
      drop: 1,
    },
    b: {
      hip: [-0.12, 0.92],
      lean: 84,
      foot: [-0.05, 0.09],
      far: [-0.965, 0.98],
      farSole: [0, -0.16],
      drop: 1,
    },
    rhythm: [3, 0.3, 1, 0.4],
    still: 1,
    back: () => [line(-0.9, 0.012, 0.6, 0.012, 0.012)],
  },
  // One hand leaves the floor and touches the other shoulder, the body stays where it is.
  shouldertap: {
    loop: [
      { hand: [0.65, 0.04], farHand: [0.7, 0.05] },
      { hand: [0.6, 0.5], farHand: [0.7, 0.05] },
      { hand: [0.65, 0.04], farHand: [0.7, 0.05] },
      { hand: [0.65, 0.04], farHand: [0.63, 0.5] },
    ].map((hands) => ({ hip: [0.18, 0.4227], lean: 69.3, foot: [-0.62, 0.12], ...hands })),
    pace: 5,
    toe: [0.04, -0.09],
    elbow: -1,
    back: () => [mat(-0.8, 1.05)],
  },
  hollow: {
    a: { hip: [0.1, 0.13], lean: -88, leg: [90, 89], arm: [270, 270], neck: -86 },
    b: { hip: [0.1, 0.13], lean: -73, leg: [102, 102], arm: [256, 256], neck: -62 },
    rhythm: [1.2, 3, 1.4, 0.6],
    still: 1,
    back: () => [mat(-1.15, 1.2)],
  },
  gripper: { draw: gripper, rhythm: [1, 1, 2, 0.3], still: 0.5 },
  wristcurl: { draw: (...all) => wrist(1, ...all), rhythm: [2, 0.6, 2, 0.4], still: 1 },
  wristext: { draw: (...all) => wrist(-1, ...all), rhythm: [2, 0.6, 2, 0.4], still: 1 },
  forearmturn: { draw: forearmTurn, rhythm: [2, 0.4, 2, 0.4], still: 0 },
  chintuck: { draw: chinTuck, rhythm: [2, 2, 2, 0.5], still: 1 },
  neckhold: { draw: neckHold, rhythm: BREATH, still: 1 },
  neckraise: {
    a: { hip: [0.3, 0.13], lean: -88, foot: [0.8, 0.09], neck: -88, arm: [82, 90] },
    b: { hip: [0.3, 0.13], lean: -87, foot: [0.8, 0.09], neck: -52, arm: [82, 90] },
    rhythm: [2, 0.5, 2, 0.5],
    still: 1,
    back: () => [mat(-0.62, 1.02)],
  },
}

// The upper body facing the viewer. `at(up, side)` finds a point on it, `up` counts from the hips.
function upright(out, hip, tilt) {
  const axis = turn(180 - tilt)
  const at = (up, side = 0) => along(hip, axis, up, side)
  for (const s of [-1, 1]) out.push(['body', limb(at(0.44, 0.11 * s), at(0, 0.075 * s), 0.09)])
  out.push(['body', limb(at(0.42), at(0.02), 0.12, 0.1)])
  out.push(['body', limb(at(0.48), at(0.66), 0.055, 0.05)], ['body', circle(at(0.74), 0.104)])
  return at
}

// One foot on the floor and the arms open. The body sways a little, as it does in life.
function balance(t, main, help) {
  const out = [line(-0.42, 0.012, 0.42, 0.012, 0.012)]
  const add = (key, d) => out.push([key, d])
  const has = role(main, help)
  const sway = mix(-1, 1, t)
  const hip = P(0.05 + 0.012 * sway, 0.94)
  const knee = P(-0.015 + 0.006 * sway, 0.5)
  add('body', limb(P(hip.x - 0.09, 0.92), knee, 0.088, 0.058))
  add('body', limb(knee, P(0, 0.09), 0.056, 0.036))
  add('body', limb(P(0, 0.07), P(-0.045, 0.035), 0.04, 0.032))
  if (has('quadriceps'))
    add(has('quadriceps'), limb(P(hip.x - 0.085, 0.84), P(knee.x - 0.004, 0.6), 0.052, 0.036))
  if (has('calves')) add(has('calves'), limb(P(knee.x - 0.006, 0.41), P(-0.008, 0.27), 0.038, 0.026))
  const at = upright(out, hip, 2.5 * sway)
  // The thigh points at the viewer, so it looks short.
  const raised = P(hip.x + 0.15, 0.86)
  const ankle = P(raised.x + 0.01 - 0.02 * sway, 0.47)
  add('body', limb(P(ankle.x, ankle.y - 0.02), P(ankle.x + 0.02, ankle.y - 0.09), 0.042, 0.034))
  add('body', limb(raised, ankle, 0.062, 0.038))
  add('body', limb(at(0, 0.1), raised, 0.092, 0.074))
  if (has('abs')) add(has('abs'), limb(at(0.27), at(0.1), 0.05, 0.046))
  for (const s of [-1, 1]) {
    const shoulder = at(0.46, 0.185 * s)
    const out1 = turn(s * (96 + 5 * s * sway))
    const elbow = along(shoulder, out1, UPPER)
    const hand = along(elbow, turn(s * (100 + 7 * s * sway)), FORE)
    add('body', limb(shoulder, elbow, 0.064, 0.046))
    add('body', limb(elbow, hand, 0.046, 0.034))
    add('body', circle(hand, 0.042))
  }
  return out
}

// From a wide stand down to one side, up, and down to the other one.
function cossack(t, main, help) {
  const out = [line(-0.86, 0.012, 0.86, 0.012, 0.012)]
  const add = (key, d) => out.push([key, d])
  const has = role(main, help)
  const half = t % 0.5
  const way = half < 1 / 3 ? half * 3 : (0.5 - half) * 6
  const deep = (1 - Math.cos(Math.PI * way)) / 2
  const to = t % 1 < 0.5 ? 1 : -1
  const hip = P(0.38 * deep * to, mix(0.85, 0.37, deep))
  const lower = (s) => {
    const bent = s === to ? deep : 0
    const top = P(hip.x + 0.09 * s, hip.y - 0.01)
    const ankle = P(0.5 * s, 0.09)
    const middle = mixed(top, ankle, 0.5)
    const knee = P(mix(middle.x, 0.71 * s, bent), mix(middle.y, 0.47, bent))
    // The heel of the straight leg stays, its toes turn up.
    const up = s === to ? 0 : deep
    add('body', limb(P(ankle.x, 0.075), P(0.56 * s, mix(0.04, 0.19, up)), 0.042, 0.032))
    add('body', limb(knee, ankle, 0.06, 0.038))
    add('body', limb(top, knee, 0.096, 0.062))
    add(has('quadriceps') ?? 'body', limb(mixed(top, knee, 0.25), mixed(top, knee, 0.82), 0.054, 0.04))
    const inner = P(0, -0.05 * (1 - bent) - 0.01)
    const a = mixed(top, knee, 0.22),
      b = mixed(top, knee, 0.68)
    add(
      has('adductors') ?? 'body',
      limb(P(a.x + inner.x, a.y + inner.y), P(b.x + inner.x, b.y + inner.y * 0.7), 0.034, 0.022),
    )
  }
  lower(-1)
  lower(1)
  const at = upright(out, hip, 7 * deep * to)
  for (const s of [-1, 1]) {
    const elbow = at(0.21, 0.27 * s)
    const hand = at(0.31, 0.035 * s)
    add('body', limb(at(0.46, 0.185 * s), elbow, 0.064, 0.046))
    add('body', limb(elbow, hand, 0.046, 0.036))
    add('body', circle(hand, 0.044))
  }
  return out
}

// A fist around the two handles, seen from the side of the fingers.
function gripper(t, main, help) {
  const out = []
  const add = (key, d) => out.push([key, d])
  const has = role(main, help)
  const top = P(0, 1.06)
  add('body', limb(P(-0.03, 0.1), P(-0.01, 0.42), 0.13, 0.09))
  add(has('forearm') ?? 'body', limb(P(-0.03, 0.13), P(-0.015, 0.33), 0.075, 0.05))
  add('body', limb(P(-0.03, 0.52), P(-0.03, 0.74), 0.12, 0.13))
  const still = turn(-11),
    moves = turn(mix(23, 5, t))
  const rows = [0.8, 0.705, 0.61, 0.52].map((y) => P((moves.x / -moves.y) * (top.y - y), y))
  for (const p of rows) add('body', limb(P(0.03, p.y - 0.01), P(p.x + 0.07, p.y), 0.044))
  for (const way of [still, moves]) {
    add('steel', limb(top, along(top, way, 0.22), 0.02))
    add('plate', limb(along(top, way, 0.2), along(top, way, 0.64), 0.042))
  }
  add('steel', circle(top, 0.07))
  add('plate', circle(top, 0.03))
  for (const p of rows) add('body', limb(P(p.x + 0.075, p.y), P(p.x - 0.055, p.y - 0.004), 0.046, 0.042))
  // The thumb closes over the other handle.
  add('body', limb(P(-0.15, 0.62), P(-0.13, 0.8), 0.055, 0.046))
  add('body', limb(P(-0.13, 0.8), P(-0.03, 0.87), 0.046, 0.038))
  return out
}

// The forearm lies on a table, the hand hangs over its edge. `palm` is 1 up and -1 down.
function wrist(palm, t, main, help) {
  const out = [['frame', 'M-.72 .16H-.08V.23H-.72Z'], line(-0.6, 0.02, -0.6, 0.16, 0.03)]
  out.push(line(-0.2, 0.02, -0.2, 0.16, 0.03))
  const add = (key, d) => out.push([key, d])
  const has = role(main, help)
  const from = P(0, 0.31)
  add('body', limb(P(-0.54, 0.335), from, 0.105, 0.066))
  add(has('forearm') ?? 'body', limb(P(-0.47, 0.385), P(-0.18, 0.35), 0.046, 0.028))
  const way = turn(90 + mix(-42, 48, t))
  const at = (d, side) => along(from, way, d, -side * palm)
  add('body', limb(at(0.01, 0), at(0.17, -0.005), 0.064, 0.074))
  // The fingers bend towards the palm and show where it looks.
  add('skin', limb(at(0.18, -0.02), at(0.29, 0.03), 0.056, 0.046))
  add('skin', limb(at(0.29, 0.03), at(0.3, 0.14), 0.046, 0.036))
  add('body', limb(at(0.07, 0.03), at(0.17, 0.13), 0.04, 0.032))
  return out
}

// The elbow stands on a table and the open hand turns: the thumb wanders from one side to the other.
function forearmTurn(t, main, help) {
  const out = [pad(-0.36, 0.04, 0.36, 0.04, 0.04)]
  const add = (key, d) => out.push([key, d])
  const has = role(main, help)
  const wide = Math.cos(Math.PI * mix(0.04, 0.96, t))
  add('body', limb(P(0, 0.17), P(0, 0.62), 0.1, 0.066))
  add(has('forearm') ?? 'body', limb(P(0, 0.24), P(0, 0.48), 0.062, 0.04))
  add('body', limb(P(wide * 0.05, 0.68), P(wide * 0.17, 0.8), 0.048, 0.036))
  add('body', limb(P(wide * 0.17, 0.8), P(wide * 0.215, 0.9), 0.036, 0.03))
  add('body', limb(P(0, 0.68), P(0, 0.83), 0.062, 0.05 + 0.035 * Math.abs(wide)))
  ;[1.5, 0.5, -0.5, -1.5].forEach((place, i) => {
    const knuckle = P(place * 0.056 * wide, 0.86)
    const tip = P(place * 0.075 * wide, 0.86 + [0.2, 0.235, 0.22, 0.165][i])
    add('body', limb(knuckle, tip, 0.036, 0.028))
  })
  return out
}

// Head, neck and shoulders from the side, looking to the right. `shift` moves the head forward.
function bust(shift, neck) {
  const at = (x, y) => P(shift + x, y)
  return [
    ['skin', limb(P(-0.05, 0.3), at(-0.03, 0.62), 0.1, 0.096)],
    ['skin', 'M-.3 0L-.27 .15C-.25 .28 -.15 .34 -.04 .34C.08 .34 .17 .27 .2 .15L.23 0Z'],
    ['skin', circle(at(0, 0.77), 0.19)],
    ['skin', limb(at(0.04, 0.7), at(0.13, 0.62), 0.13, 0.055)],
    ['skin', limb(at(0.15, 0.77), at(0.215, 0.715), 0.045, 0.02)],
    [neck ?? 'skin', limb(P(-0.045, 0.37), at(-0.035, 0.57), 0.05, 0.046)],
  ]
}

// A finger on the chin leads the head straight back.
function chinTuck(t, main, help) {
  const shift = mix(0.1, -0.03, t)
  const out = bust(shift, role(main, help)('neck'))
  const chin = P(shift + 0.2, 0.61)
  out.push(['body', limb(P(0.62, 0.1), P(chin.x + 0.21, 0.46), 0.075, 0.052)])
  out.push(['body', limb(P(chin.x + 0.2, 0.49), P(chin.x + 0.15, 0.55), 0.06, 0.056)])
  out.push(['body', limb(P(chin.x + 0.14, 0.59), P(chin.x + 0.015, 0.61), 0.03, 0.024)])
  return out
}

// The palm presses on the forehead, the head presses back, and nothing moves.
function neckHold(t, main, help) {
  const out = bust(0.012 * t, role(main, help)('neck'))
  const push = 0.012 * t
  out.push(['body', limb(P(-0.04, 0.2), P(0.47, 0.32), 0.09, 0.068)])
  out.push(['body', limb(P(0.47, 0.32), P(0.36 + push, 0.71), 0.068, 0.048)])
  out.push(['body', limb(P(0.34 + push, 0.745), P(0.245 + push, 0.85), 0.05, 0.052)])
  out.push(['body', limb(P(0.225 + push, 0.88), P(0.12 + push, 0.985), 0.04, 0.03)])
  return out
}
