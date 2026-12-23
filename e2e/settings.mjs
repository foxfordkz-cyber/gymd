export const securePort = 8797
export const secureURL = `https://localhost:${securePort}`
// playwright.webkit.config.mjs starts the server with E2E_HTTPS.
export const port = process.env.E2E_HTTPS ? securePort : 8799
export const baseURL = `http://localhost:${port}`
// Accepted only by the empty local database that e2e/server.mjs creates.
export const ownerCode = 'local-e2e-owner-code-for-an-empty-test-database'
// Stands in for Anthropic: accepts one key and refuses the rest.
export const claudePort = 8798
export const claudeKey = 'sk-ant-api03-local-e2e-key-for-the-stand-in-GOOD'
export const password = 'local-e2e-password'
