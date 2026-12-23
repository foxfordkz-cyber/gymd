import { Buffer } from 'node:buffer'
import { checkKey } from './ai.js'
import { json, readBody, requireValue, text } from './shared.js'

const NAME = 'anthropic_key'

// The database holds only ciphertext. The secret that opens it lives in the Worker,
// so a copy of the database does not contain a usable key.
async function cipher(env) {
  const hash = await crypto.subtle.digest('SHA-256', Buffer.from(env.KEY_ENCRYPTION_SECRET))
  return crypto.subtle.importKey('raw', hash, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

async function seal(env, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const sealed = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await cipher(env),
    Buffer.from(key),
  )
  return Buffer.concat([iv, Buffer.from(sealed)]).toString('base64')
}

async function savedKey(env) {
  if (!env.KEY_ENCRYPTION_SECRET) return null
  const row = await env.DB.prepare('SELECT value FROM settings WHERE name=?').bind(NAME).first()
  if (!row) return null
  const data = Buffer.from(row.value, 'base64')
  try {
    const iv = data.subarray(0, 12)
    const opened = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      await cipher(env),
      data.subarray(12),
    )
    return Buffer.from(opened).toString()
  } catch {
    return null // The Worker secret was replaced. The owner has to paste the key again.
  }
}

// A key saved on the site wins over the ANTHROPIC_API_KEY Worker secret.
export async function claudeKey(env) {
  return (await savedKey(env)) || env.ANTHROPIC_API_KEY?.trim() || null
}

// The key itself never goes back to a browser, only its last four characters.
async function status(env) {
  const saved = await savedKey(env)
  const key = saved || env.ANTHROPIC_API_KEY?.trim()
  return {
    configured: Boolean(key),
    source: saved ? 'site' : key ? 'cloudflare' : null,
    hint: key?.slice(-4),
  }
}

export async function handleKey(request, env) {
  if (request.method === 'PUT') {
    requireValue(env.KEY_ENCRYPTION_SECRET, 'На сервере не задан секрет для хранения ключа.', 503)
    const key = text((await readBody(request)).key, 300)
    requireValue(
      !key.startsWith('sk-ant-oat'),
      'Это токен подписки, он работает только в Claude Code. Нужен ключ API, он начинается с sk-ant-api.',
    )
    requireValue(
      /^sk-ant-(?!admin)[\w-]{20,}$/.test(key),
      'Это не похоже на ключ API Anthropic. Скопируй его целиком, он начинается с sk-ant-api.',
    )
    const warning = await checkKey(key)
    await env.DB.prepare(
      `INSERT INTO settings(name,value) VALUES (?,?)
       ON CONFLICT(name) DO UPDATE SET value=excluded.value`,
    )
      .bind(NAME, await seal(env, key))
      .run()
    return json({ ...(await status(env)), warning })
  }
  if (request.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM settings WHERE name=?').bind(NAME).run()
  }
  return json(await status(env))
}
