// What every figure is drawn from. Metres, y points up, the lengths are those of an adult.
export const SHIN = 0.43,
  THIGH = 0.43,
  TORSO = 0.5,
  UPPER = 0.3,
  FORE = 0.27

export const P = (x, y) => ({ x, y })
export const rad = (deg) => (deg * Math.PI) / 180
export const ease = (t) => (1 - Math.cos(Math.PI * t)) / 2
export const mix = (a, b, t) =>
  Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t
export const along = (from, dir, d, side = 0) =>
  P(from.x + dir.x * d + dir.y * side, from.y + dir.y * d - dir.x * side)
// 0 points down, 90 to the front, 180 up.
export const turn = (deg) => P(Math.sin(rad(deg)), -Math.cos(rad(deg)))

export function joint(a, b, l1, l2, side) {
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
export function limb(a, b, r1, r2 = r1) {
  const d = Math.hypot(b.x - a.x, b.y - a.y)
  if (d < Math.abs(r1 - r2) + 1e-4) return circle(a, Math.max(r1, r2))
  const th = Math.atan2(b.y - a.y, b.x - a.x),
    ph = Math.acos((r1 - r2) / d)
  const q = (c, r, k) => n(c.x + r * Math.cos(k)) + ' ' + n(c.y + r * Math.sin(k))
  return `M${q(a, r1, th + ph)}A${r1} ${r1} 0 1 1 ${q(a, r1, th - ph)}L${q(b, r2, th - ph)}A${r2} ${r2} 0 0 1 ${q(b, r2, th + ph)}Z`
}
export const circle = (c, r) =>
  `M${n(c.x - r)} ${n(c.y)}A${r} ${r} 0 1 1 ${n(c.x + r)} ${n(c.y)}A${r} ${r} 0 1 1 ${n(c.x - r)} ${n(c.y)}Z`
export const line = (x1, y1, x2, y2, r = 0.022) => ['frame', limb(P(x1, y1), P(x2, y2), r)]
export const pad = (x1, y1, x2, y2, r = 0.04) => ['pad', limb(P(x1, y1), P(x2, y2), r)]
export const mixed = (a, b, t) => P(mix(a.x, b.x, t), mix(a.y, b.y, t))
export const dir = (a, b) => {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6
  return P((b.x - a.x) / d, (b.y - a.y) / d)
}

// Does the exercise work the muscle (main), need it as a helper (help) or not at all?
export const role = (main, help) => (muscle) =>
  main.includes(muscle) ? 'main' : help.includes(muscle) ? 'help' : null
