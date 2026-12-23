export const securePort = Number(process.env.E2E_PORT) || 8797
export const secureURL = `https://localhost:${securePort}`
// playwright.webkit.config.mjs starts the server with E2E_HTTPS.
// E2E_PORT lets two copies of the repository run their tests at the same time. A port that is taken
// stops the run, otherwise the tests would quietly check the other copy.
export const port = process.env.E2E_HTTPS ? securePort : Number(process.env.E2E_PORT) || 8799
export const baseURL = `http://localhost:${port}`
// Accepted only by the empty local database that e2e/server.mjs creates.
export const ownerCode = 'local-e2e-owner-code-for-an-empty-test-database'
// Stands in for Anthropic: accepts one key and refuses the rest.
export const claudePort = process.env.E2E_PORT ? Number(process.env.E2E_PORT) + 1 : 8798
export const claudeKey = 'sk-ant-api03-local-e2e-key-for-the-stand-in-GOOD'
export const password = 'local-e2e-password'
