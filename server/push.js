// Web Push without content. The service of Google, Apple, Mozilla or Microsoft learns only that
// this site wakes a phone. The phone then asks the Worker what to show.
const encoder = new TextEncoder()
const base64url = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
const bytes = (text) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
const curve = { name: 'ECDSA', namedCurve: 'P-256' }

// The secret VAPID_PRIVATE_KEY is a private JWK, tools/pushKey.mjs makes one. The public key is
// worked out from it. Null without a secret or with a broken one: then nothing is offered or sent.
let known = {}
export async function pushKeys(env) {
  const secret = env.VAPID_PRIVATE_KEY
  if (!secret) return null
  if (known.secret === secret) return known.keys
  let keys = null
  try {
    // A pipe of Windows may add a mark at the start.
    const { kty, crv, x, y, d } = JSON.parse(secret.replace(/^\uFEFF/, ''))
    const sign = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, curve, false, ['sign'])
    keys = { sign, open: base64url([4, ...bytes(x), ...bytes(y)]) }
  } catch {
    // Never log it, the error could quote the key.
  }
  known = { secret, keys }
  return keys
}

const services = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^[a-z0-9.-]+\.push\.apple\.com$/,
  /^[a-z0-9.-]+\.notify\.windows\.com$/,
]
// Otherwise anybody with an account could make the Worker call any address.
export function pushAddress(value) {
  if (typeof value !== 'string' || value.length > 1000) return null
  let url
  try {
    url = new URL(value)
  } catch {
    return null
  }
  const plain = url.protocol === 'https:' && !url.port && !url.username && !url.password && !url.hash
  return plain && services.some((host) => host.test(url.hostname)) ? url.href : null
}

// RFC 8292. One token serves every phone of the same push service.
export async function vapid({ sign, open }, audience, site, now) {
  const part = (value) => base64url(encoder.encode(JSON.stringify(value)))
  const body =
    part({ typ: 'JWT', alg: 'ES256' }) +
    '.' +
    part({ aud: audience, exp: Math.floor(now / 1000) + 12 * 3600, sub: site })
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    sign,
    encoder.encode(body),
  )
  return `vapid t=${body}.${base64url(signature)}, k=${open}`
}

// Tells whether the phone was reached: 'sent', 'gone' for one that no longer listens, or 'failed'.
export function sender(keys, now) {
  const tokens = new Map()
  return async ({ endpoint, site }, ttl, { urgency = 'normal', topic = 'gymd' } = {}) => {
    const { origin } = new URL(endpoint)
    const name = origin + ' ' + site
    if (!tokens.has(name)) tokens.set(name, vapid(keys, origin, site, now))
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: await tokens.get(name),
          TTL: String(ttl),
          Urgency: urgency,
          // A phone that was off gets the last message and not all of them.
          Topic: topic,
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
      })
      await response.body?.cancel()
      if (response.status === 404 || response.status === 410) return 'gone'
      return response.ok ? 'sent' : 'failed'
    } catch {
      return 'failed'
    }
  }
}
