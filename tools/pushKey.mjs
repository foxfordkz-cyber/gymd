// Makes the private key for reminders and hands it straight to Cloudflare:
//   node tools/pushKey.mjs | npx wrangler secret put VAPID_PRIVATE_KEY
// Nothing is written to a file, and nothing is shown on a screen.
if (process.stdout.isTTY) {
  console.error(
    'The key is a secret, so it is not shown here. Run:\n' +
      '  node tools/pushKey.mjs | npx wrangler secret put VAPID_PRIVATE_KEY',
  )
  process.exit(1)
}
const { privateKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
  'sign',
  'verify',
])
const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', privateKey)
process.stdout.write(JSON.stringify({ kty, crv, x, y, d }))
