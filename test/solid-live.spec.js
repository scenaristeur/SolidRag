/**
 * Tests Solid réels en écriture.
 *
 * Exécution :
 *   RUN_LIVE_SOLID_WRITE=1 npm run test:live:solid:write
 *
 * Nécessite SOLID_RAG_TOKEN_IDENTIFIER et SOLID_RAG_TOKEN_SECRET.
 * Un conteneur temporaire est créé puis supprimé.
 */
const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const client = require('./solid-live-client')

const RUN = process.env.RUN_LIVE_SOLID_WRITE === '1'
const LIVE = RUN && client.hasCredentials()

let fetchFn = null
let containerUrl = ''
let temporary = true
let fileName = ''
let fileUrl = ''

before(async () => {
  if (!LIVE) return

  const accessToken = await client.getAccessToken()
  const webId = process.env.SOLID_RAG_WEB_ID ||
    client.decodeJwt(accessToken)?.webid

  if (!webId) throw new Error('WebID absent du token et de SOLID_RAG_WEB_ID.')

  fetchFn = client.createAuthenticatedFetch(accessToken)
  const container = await client.createTestContainer(fetchFn, webId)
  containerUrl = container.containerUrl
  temporary = container.temporary
})

after(async () => {
  if (!LIVE || !containerUrl) return
  await client.cleanupContainer(containerUrl, fetchFn, {
    deleteContainer: temporary
  })
})

test('écrit, liste, lit et met à jour un document réel', { skip: !LIVE }, async () => {
  const stamp = Date.now()
  fileName = `solid-live-${stamp}.md`
  const content = [
    '---',
    'name: Test Solid live',
    '---',
    '',
    `Contenu initial ${stamp}.`
  ].join('\n')

  fileUrl = await client.writeTextFile(containerUrl, fileName, content, fetchFn)

  const urls = await client.listFiles(containerUrl, fetchFn)
  assert.ok(
    urls.some((url) => url.endsWith(encodeURIComponent(fileName))),
    'le fichier doit apparaître dans le conteneur'
  )

  const read = await client.readTextFile(fileUrl, fetchFn)
  assert.match(read, /Contenu initial/)

  const updated = [
    '---',
    'name: Test Solid live',
    '---',
    '',
    `Contenu mis à jour ${stamp}.`
  ].join('\n')

  await client.writeTextFile(containerUrl, fileName, updated, fetchFn)
  const updatedRead = await client.readTextFile(fileUrl, fetchFn)
  assert.match(updatedRead, /Contenu mis à jour/)
})

test('supprime le document réel', { skip: !LIVE }, async () => {
  await client.deleteResource(fileUrl, fetchFn)

  const urls = await client.listFiles(containerUrl, fetchFn)
  assert.ok(
    !urls.some((url) => url.endsWith(encodeURIComponent(fileName))),
    'le fichier ne doit plus être listé'
  )
})
