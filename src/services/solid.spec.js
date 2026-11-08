import { describe, it, expect, vi, beforeEach, beforeAll, afterAll } from 'vitest'

const mocks = vi.hoisted(() => ({
  getSolidDataset: vi.fn(),
  getThing: vi.fn(),
  getUrlAll: vi.fn(),
  getContainedResourceUrlAll: vi.fn(),
  getDatetime: vi.fn(),
  getInteger: vi.fn(),
  getFile: vi.fn()
}))

vi.mock('@inrupt/solid-client', () => ({
  getSolidDataset: mocks.getSolidDataset,
  getThing: mocks.getThing,
  getUrlAll: mocks.getUrlAll,
  getContainedResourceUrlAll: mocks.getContainedResourceUrlAll,
  getDatetime: mocks.getDatetime,
  getInteger: mocks.getInteger,
  getFile: mocks.getFile,
  saveFileInContainer: vi.fn(),
  isContainer: vi.fn(),
  getSourceUrl: vi.fn()
}))

vi.mock('@inrupt/solid-client-authn-browser', () => ({
  Session: class {
    constructor () {
      this.info = {
        isLoggedIn: true,
        webId: 'https://pod.example/profile/card#me'
      }
      this.fetch = vi.fn()
    }
  }
}))

let getPodRoot
let discoverOidcIssuer
let listContainer
let readFileBlobInPod
let writeBlobAtUrl
let deleteContainerInPod
let session

beforeAll(async () => {
  // Force le mode réel : le module lit cette variable au chargement.
  vi.stubEnv('VITE_SOLID_MOCK', '')
  const solid = await import('./solid')
  getPodRoot = solid.getPodRoot
  discoverOidcIssuer = solid.discoverOidcIssuer
  listContainer = solid.listContainer
  readFileBlobInPod = solid.readFileBlobInPod
  writeBlobAtUrl = solid.writeBlobAtUrl
  deleteContainerInPod = solid.deleteContainerInPod
  session = solid.session
})

afterAll(() => {
  vi.unstubAllEnvs()
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getSolidDataset.mockResolvedValue({})
  mocks.getThing.mockReturnValue({ url: 'thing' })
  mocks.getDatetime.mockReturnValue(null)
  mocks.getInteger.mockReturnValue(null)
})

describe('lecture du profil Solid (API v4)', () => {
  it('lit pim:storage avec getUrlAll et normalise le slash final', async () => {
    mocks.getUrlAll.mockImplementation((thing, predicate) => {
      if (predicate === 'http://www.w3.org/ns/solid/terms#storage') return []
      if (predicate === 'http://www.w3.org/ns/pim/space#storage') return ['https://pod.example']
      return []
    })

    await expect(getPodRoot()).resolves.toBe('https://pod.example/')
    expect(mocks.getThing).toHaveBeenCalledWith(
      {},
      'https://pod.example/profile/card#me'
    )
  })

  it('privilégie solid:storage quand il est présent', async () => {
    mocks.getUrlAll.mockImplementation((thing, predicate) => {
      if (predicate === 'http://www.w3.org/ns/solid/terms#storage') {
        return ['https://solid.example/']
      }
      return []
    })

    await expect(getPodRoot()).resolves.toBe('https://solid.example/')
  })

  it('signale un profil sans WebID', async () => {
    mocks.getThing.mockReturnValue(null)

    await expect(getPodRoot()).rejects.toThrow(/WebID introuvable/)
  })

  it('découvre l’issuer OIDC depuis le profil', async () => {
    mocks.getUrlAll.mockImplementation((thing, predicate) => {
      if (predicate === 'http://www.w3.org/ns/solid/terms#oidcIssuer') {
        return ['https://issuer.example/']
      }
      return []
    })

    await expect(
      discoverOidcIssuer('https://pod.example/profile/card#me')
    ).resolves.toBe('https://issuer.example/')
  })

  it('retombe sur l’origine du WebID si l’issuer est absent', async () => {
    mocks.getUrlAll.mockReturnValue([])

    await expect(
      discoverOidcIssuer('https://pod.example/profile/card#me')
    ).resolves.toBe('https://pod.example')
  })

  it('liste les enfants sans les re-fetcher et détecte les conteneurs par le slash', async () => {
    mocks.getSolidDataset.mockResolvedValue({})
    mocks.getContainedResourceUrlAll.mockReturnValue([
      'https://pod.example/public/',
      'https://pod.example/public/document.md'
    ])

    const items = await listContainer('https://pod.example/public/')

    expect(items).toEqual([
      {
        name: 'public',
        url: 'https://pod.example/public/',
        isContainer: true,
        modified: '',
        size: null
      },
      {
        name: 'document.md',
        url: 'https://pod.example/public/document.md',
        isContainer: false,
        modified: '',
        size: null
      }
    ])
    // Un seul appel réseau : le conteneur lui-même, pas ses enfants.
    expect(mocks.getSolidDataset).toHaveBeenCalledTimes(1)
  })

  it('force une lecture réseau sans cache HTTP', async () => {
    mocks.getContainedResourceUrlAll.mockReturnValue([])

    await listContainer('https://pod.example/public/')

    const options = mocks.getSolidDataset.mock.calls[0][1]
    expect(typeof options.fetch).toBe('function')

    await options.fetch('https://pod.example/public/')

    expect(session.fetch).toHaveBeenCalledWith(
      'https://pod.example/public/',
      { cache: 'no-store' }
    )
  })

  it('lit un fichier binaire', async () => {
    const blob = new Blob(['abc'], { type: 'text/plain' })
    mocks.getFile.mockResolvedValue(blob)

    await expect(
      readFileBlobInPod('https://pod.example/file.txt')
    ).resolves.toBe(blob)
  })

  it('écrit un blob à une URL précise', async () => {
    session.fetch.mockResolvedValue({
      ok: true,
      status: 201,
      statusText: 'Created'
    })
    const blob = new Blob(['abc'])

    await writeBlobAtUrl(
      'https://pod.example/file.bin',
      blob,
      'application/octet-stream'
    )

    expect(session.fetch).toHaveBeenCalledWith(
      'https://pod.example/file.bin',
      expect.objectContaining({
        method: 'PUT',
        body: blob
      })
    )
  })

  it('signale une écriture binaire impossible', async () => {
    session.fetch.mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Server Error'
    })

    await expect(
      writeBlobAtUrl('https://pod.example/file.bin', new Blob(['abc']))
    ).rejects.toThrow(/Écriture impossible/)
  })

  it('supprime un conteneur avec un DELETE authentifié et un slash final', async () => {
    session.fetch.mockResolvedValue({
      ok: true,
      status: 204,
      statusText: 'No Content'
    })

    await deleteContainerInPod('https://pod.example/public')

    expect(session.fetch).toHaveBeenCalledWith(
      'https://pod.example/public/',
      expect.objectContaining({ method: 'DELETE' })
    )
  })

  it('tolère un conteneur déjà supprimé', async () => {
    session.fetch.mockResolvedValue({
      ok: false,
      status: 404,
      statusText: 'Not Found'
    })

    await expect(
      deleteContainerInPod('https://pod.example/public/')
    ).resolves.toBeUndefined()
  })

  it('signale une suppression de conteneur impossible', async () => {
    session.fetch.mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Server Error'
    })

    await expect(
      deleteContainerInPod('https://pod.example/public/')
    ).rejects.toThrow(/Suppression impossible/)
  })
})
