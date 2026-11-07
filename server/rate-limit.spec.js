/**
 * Test isolé de la limitation de débit.
 * Node exécute chaque fichier de test dans son propre processus : la
 * configuration ci-dessous n'affecte pas les autres tests du proxy.
 */
const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')

process.env.ALBERT_API_KEY = 'test-key'
process.env.ALLOWED_ORIGINS = 'http://allowed.example'
process.env.PROXY_AUTH_TOKEN = ''
process.env.RATE_LIMIT_MAX = '2'
process.env.RATE_LIMIT_WINDOW_MS = '60000'

const app = require('./index')

let server
let baseUrl

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`
      resolve()
    })
  })
})

after(async () => {
  await new Promise((resolve) => server.close(resolve))
})

test('renvoie 429 après dépassement du quota', async () => {
  const statuses = []

  for (let index = 0; index < 3; index++) {
    const response = await fetch(`${baseUrl}/health`)
    statuses.push(response.status)
  }

  assert.deepEqual(statuses, [200, 200, 429])
})
