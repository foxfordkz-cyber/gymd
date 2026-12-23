// A throwaway local Worker with an empty database. Nothing here reaches Cloudflare.
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { rmSync } from 'node:fs'
import { ownerCode, port, securePort } from './settings.mjs'

// `node e2e/server.mjs https` serves WebKit. Each browser run gets its own empty database.
const secure = process.argv[2] === 'https'
const state = secure ? '.wrangler/e2e-https' : '.wrangler/e2e'
const wrangler = ['node_modules/wrangler/bin/wrangler.js']
const shared = ['--config', 'wrangler.example.jsonc', '--persist-to', state]
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', CI: '1' }

rmSync(state, { recursive: true, force: true })
const schema = spawnSync(
  process.execPath,
  [...wrangler, 'd1', 'execute', 'gymd-diary', '--local', '--file=schema.sql', ...shared],
  { env, stdio: ['ignore', 'ignore', 'inherit'] },
)
if (schema.status) process.exit(schema.status)

const digest = createHash('sha256').update(ownerCode).digest('hex')
const args = [
  ...['dev', '--port', String(secure ? securePort : port)],
  ...['--local-protocol', secure ? 'https' : 'http'],
  ...['--var', `OWNER_INVITE_HASH:${digest}`],
  ...shared,
]
const server = spawn(process.execPath, [...wrangler, ...args], { env, stdio: 'inherit' })
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal))
server.on('exit', (code) => process.exit(code ?? 0))
