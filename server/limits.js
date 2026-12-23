import { requireValue } from './shared.js'

const encoder = new TextEncoder()
export const toHex = (bytes) =>
  Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
export const random = () => toHex(crypto.getRandomValues(new Uint8Array(32)))
export const digest = async (input) =>
  toHex(await crypto.subtle.digest('SHA-256', encoder.encode(input)))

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
