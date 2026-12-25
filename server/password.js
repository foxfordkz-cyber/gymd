import { toHex } from './limits.js'
import { requireValue } from './shared.js'

const encoder = new TextEncoder()

export async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const hash = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: encoder.encode(salt),
      iterations: 100000,
    },
    key,
    256,
  )
  return toHex(hash)
}

export function equalHash(left, right) {
  return (
    typeof right === 'string' &&
    /^[a-f0-9]{64}$/.test(right) &&
    crypto.subtle.timingSafeEqual(encoder.encode(left), encoder.encode(right))
  )
}

export function newPassword(value) {
  requireValue(
    typeof value === 'string' && value.length >= 10 && value.length <= 128,
    'Длина пароля от 10 до 128 символов.',
  )
  return value
}

// Whoever is signed in types the password once more: a phone left on a table must not be enough.
export async function provenPassword(db, id, typed, message) {
  const row = await db.prepare('SELECT salt,password_hash FROM users WHERE id=?').bind(id).first()
  const password = typeof typed === 'string' ? typed.slice(0, 128) : ''
  requireValue(row && equalHash(await passwordHash(password, row.salt), row.password_hash), message, 403)
  return row.password_hash
}
