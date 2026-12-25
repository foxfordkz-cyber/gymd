// The person of Moves.jsx and of the stretches: seen from the side, 84 px are a metre, y points down.
export const M = 84
export const FLOOR = 166
export const LEG = 0.43,
  ARM = 0.27,
  BACK = 0.5
const rad = (deg) => (deg * Math.PI) / 180
// 0 points down, 90 to the front, 180 up.
export const go = ([x, y], deg, length) => [
  x + Math.sin(rad(deg)) * length,
  y - Math.cos(rad(deg)) * length,
]

// The angles of a limb of two equal bones that reaches from one point to another.
export function reach(from, to, bone, bend) {
  const dx = to[0] - from[0],
    dy = to[1] - from[1]
  const half = Math.acos(Math.min(0.999, Math.hypot(dx, dy) / 2 / bone)) / rad(1)
  const straight = Math.atan2(dx, -dy) / rad(1)
  return bend > 0 ? [straight - half, 2 * half] : [straight + half, -2 * half]
}
export const px = ([x, y]) => (195 + x * M).toFixed(1) + ' ' + (FLOOR - y * M).toFixed(1)
export const path = (...points) => 'M' + points.map(px).join('L')
