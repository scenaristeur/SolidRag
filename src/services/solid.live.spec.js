import { beforeAll, describe, expect, it, vi } from 'vitest'

/**
 * Tests Solid réels en lecture seule.
 *
 * Exécution :
 *   RUN_LIVE_SOLID=1 npm run test:live:solid
 *
 * Ils utilisent le dossier public d'un Pod Solid réel. Aucune écriture n'est
 * effectuée. Sans RUN_LIVE_SOLID=1, les tests sont ignorés.
 */
const LIVE = process.env.RUN_LIVE_SOLID === '1'
const PUBLIC_CONTAINER = process.env.SOLID_LIVE_PUBLIC_CONTAINER ||
  'https://spoggy32.solidcommunity.net/public/'

beforeAll(() => {
  vi.stubEnv('VITE_SOLID_MOCK', '')
})

describe.skipIf(!LIVE)('Solid live (lecture seule)', () => {
  it('liste un conteneur public réel', async () => {
    const { listContainer } = await import('./solid')
    const items = await listContainer(PUBLIC_CONTAINER)

    expect(Array.isArray(items)).toBe(true)
    expect(items.length).toBeGreaterThan(0)
    expect(items.some((item) => item.name.endsWith('.md'))).toBe(true)
  })

  it('lit un document Markdown réel', async () => {
    const { listContainer, readFileInPod } = await import('./solid')
    const items = await listContainer(PUBLIC_CONTAINER)
    const document = items.find((item) => item.name.endsWith('.md'))

    expect(document).toBeTruthy()

    const content = await readFileInPod(document.url)
    expect(typeof content).toBe('string')
    expect(content.length).toBeGreaterThan(0)
  })

  it('lit un conteneur public avec un fetch non authentifié', async () => {
    const { listContainer, readFileInPod } = await import('./solid')
    const items = await listContainer(PUBLIC_CONTAINER, { public: true })
    const document = items.find((item) => item.name.endsWith('.md'))

    expect(document).toBeTruthy()

    const content = await readFileInPod(document.url, { public: true })
    expect(content.length).toBeGreaterThan(0)
  })

  it('lit un profil WebID public et son stockage', async () => {
    const { fetchWebIdProfile } = await import('./profile')
    const profile = await fetchWebIdProfile(
      'https://spoggy32.solidcommunity.net/profile/card#me',
      { force: true }
    )

    expect(profile).toBeTruthy()
    expect(profile.storage).toBe('https://spoggy32.solidcommunity.net/')
    expect(Array.isArray(profile.knows)).toBe(true)
  })

  it('extrait les compétences d’un profil WebID réel', async () => {
    const webId = process.env.SOLID_RAG_WEB_ID ||
      'https://connect.solidcommunity.net/profile/card#me'
    const { fetchWebIdProfile } = await import('./profile')
    const profile = await fetchWebIdProfile(webId, {
      force: true,
      public: true
    })

    expect(profile).toBeTruthy()
    expect(Array.isArray(profile.skills)).toBe(true)
    expect(profile.skills.length).toBeGreaterThan(0)
  })
})
