// A throwaway local Worker with an empty database. Nothing here reaches Cloudflare.
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { claudeKey, claudePort, ownerCode, port } from './settings.mjs'

// WebKit needs HTTPS. Each browser run gets its own empty database.
const secure = !!process.env.E2E_HTTPS
const state = secure ? '.wrangler/e2e-https' : '.wrangler/e2e'
const wrangler = ['node_modules/wrangler/bin/wrangler.js']
const database = ['--config', 'wrangler.example.jsonc', '--persist-to', state]
const shared = [...database, '--local-protocol', secure ? 'https' : 'http']
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', CI: '1' }

rmSync(state, { recursive: true, force: true })
const schema = spawnSync(
  process.execPath,
  [...wrangler, 'd1', 'execute', 'gymd-diary', '--local', '--file=schema.sql', ...database],
  { env, stdio: ['ignore', 'ignore', 'inherit'] },
)
if (schema.status) process.exit(schema.status)

const answer = 'Ответ от проверочного сервера.'
const week = {
  days: [
    { weekdays: [1], name: 'Ноги', lifts: [{ name: 'Приседания', sets: 4, reps: 8 }] },
    { weekdays: [5], name: 'Футбол', lifts: [] },
  ],
  things: [{ name: 'Растяжка 10 минут', weekdays: [1, 5] }],
  note: 'План от проверочного сервера.',
}
createServer((request, response) => {
  const ok = request.headers.authorization === `Bearer ${claudeKey}`
  let sent = ''
  request.on('data', (part) => (sent += part))
  request.on('end', () => {
    // The answer has the shape that the request asks for.
    const text = JSON.stringify(sent.includes('"weekdays"') ? week : { answer })
    const body = ok
      ? {
          type: 'message',
          role: 'assistant',
          content: [{ type: 'text', text }],
          stop_reason: 'end_turn',
        }
      : { type: 'error', error: { type: 'authentication_error', message: 'invalid key' } }
    response.writeHead(ok ? 200 : 401, { 'Content-Type': 'application/json' }).end(JSON.stringify(body))
  })
}).listen(claudePort, '127.0.0.1')

const digest = createHash('sha256').update(ownerCode).digest('hex')
const vars = [
  `OWNER_INVITE_HASH:${digest}`,
  'KEY_ENCRYPTION_SECRET:local-e2e-secret',
  `STEPS_APP_FINGERPRINT:${'AB'.repeat(32)}`,
  `ANTHROPIC_BASE_URL:http://127.0.0.1:${claudePort}`,
]
const args = ['dev', '--port', String(port), ...vars.flatMap((v) => ['--var', v]), ...shared]
const server = spawn(process.execPath, [...wrangler, ...args], { env, stdio: 'inherit' })
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal))
server.on('exit', (code) => process.exit(code ?? 0))
