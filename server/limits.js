import { requireValue } from './shared.js'

const encoder = new TextEncoder()
export const toHex = (bytes) =>
  Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
export const random = () => toHex(crypto.getRandomValues(new Uint8Array(32)))
export const digest = async (input) =>
  toHex(await crypto.subtle.digest('SHA-256', encoder.encode(input)))

// A home or a phone gets a whole IPv6 network (the first 64 bits) and may change the address inside it
// with every request, so the network is what counts.
export function network(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local'
  if (!ip.includes(':') || ip.includes('.')) return ip
  const [head, tail] = ip.toLowerCase().split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length)
  const groups = [...left, ...Array(zeros).fill('0'), ...right]
  return groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ''))
    .join(':')
}

// Fixed windows, short retention. Only digests of rate limit identities enter the limiter.
export async function throttle(db, identities, intervalMS) {
  const now = Date.now()
  const end = (Math.floor(now / intervalMS) + 1) * intervalMS
  const increments = await Promise.all(
    identities.map(async ([identity]) => {
      const key = await digest(`${end}:${identity}`)
      return db
        .prepare(
          `INSERT INTO request_limits (bucket,count,expires) VALUES (?,1,?)
      ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count`,
        )
        .bind(key, end)
    }),
  )
  const counts = await db.batch([
    ...increments,
    db.prepare('DELETE FROM request_limits WHERE expires<=?').bind(now),
  ])
  requireValue(
    identities.every(([, max], i) => counts[i].results[0].count <= max),
    'Слишком много запросов. Попробуйте позже.',
    429,
  )
}
