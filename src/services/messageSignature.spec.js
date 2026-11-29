import { webcrypto } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  SIGNATURE_STATUS,
  canonicalMessagePayload,
  clearLocalKeyPair,
  createMessageProof,
  ensureSigningIdentity,
  proofFieldsFromMessage,
  publicKeyFingerprint,
  SIGNING_KEY_STORAGE_KEY,
  verifyMessageProof
} from './messageSignature'

const WEB_ID = 'https://alice.example.com/profile/card#me'
const OTHER_WEB_ID = 'https://bob.example.com/profile/card#me'

const MESSAGE = {
  type: 'Message',
  from: WEB_ID,
  fromName: 'Alice',
  to: OTHER_WEB_ID,
  date: '2026-02-01T10:00:00.000Z',
  subject: 'Collaboration',
  body: 'Bonjour, parlons de notre projet.',
  resource: 'https://alice.example.com/public/film.md',
  resourceTitle: 'Projet de film',
  threadId: 'thread-42',
  inReplyTo: ''
}

function adapters () {
  const published = new Map()
  return {
    published,
    readPublicKey: vi.fn(async (webId) => published.get(webId) || null),
    publishPublicKey: vi.fn(async (webId, jwk) => {
      published.set(webId, jwk)
      return jwk
    })
  }
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('crypto', webcrypto)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('signature des messages', () => {
  it('produit une preuve vérifiable avec la clé publiée dans le profil', async () => {
    const keys = adapters()
    const proof = await createMessageProof(MESSAGE, WEB_ID, keys)

    expect(proof).toMatchObject({
      type: 'JsonWebSignature2020',
      algorithm: 'ES256',
      proofPurpose: 'assertionMethod',
      verificationMethod: WEB_ID,
      created: MESSAGE.date
    })
    expect(proof.signatureValue).toBeTruthy()
    expect(keys.publishPublicKey).toHaveBeenCalledTimes(1)

    await expect(verifyMessageProof(MESSAGE, proof, keys))
      .resolves.toEqual({ status: SIGNATURE_STATUS.VERIFIED })
  })

  it('détecte un corps de message modifié', async () => {
    const keys = adapters()
    const proof = await createMessageProof(MESSAGE, WEB_ID, keys)

    await expect(verifyMessageProof({ ...MESSAGE, body: 'Message modifié' }, proof, keys))
      .resolves.toMatchObject({ status: SIGNATURE_STATUS.INVALID, reason: 'badSignature' })
  })

  it('signale une valeur de signature mal formée comme invalide', async () => {
    const keys = adapters()
    const proof = await createMessageProof(MESSAGE, WEB_ID, keys)

    await expect(verifyMessageProof(
      MESSAGE,
      { ...proof, signatureValue: '!!!' },
      keys
    )).resolves.toMatchObject({ status: SIGNATURE_STATUS.INVALID, reason: 'invalidProof' })
  })

  it('rejette une preuve qui ne correspond pas à l’expéditeur déclaré', async () => {
    const keys = adapters()
    const proof = await createMessageProof(MESSAGE, WEB_ID, keys)

    await expect(verifyMessageProof(
      { ...MESSAGE, from: OTHER_WEB_ID },
      proof,
      keys
    )).resolves.toMatchObject({ status: SIGNATURE_STATUS.INVALID })
  })

  it('rejette un algorithme ou un type de preuve inattendu', async () => {
    const keys = adapters()
    const proof = await createMessageProof(MESSAGE, WEB_ID, keys)

    await expect(verifyMessageProof(
      MESSAGE,
      { ...proof, algorithm: 'RS256' },
      keys
    )).resolves.toMatchObject({ status: SIGNATURE_STATUS.INVALID })
    await expect(verifyMessageProof(
      MESSAGE,
      { ...proof, type: 'Ed25519Signature2020' },
      keys
    )).resolves.toMatchObject({ status: SIGNATURE_STATUS.INVALID })
  })

  it('signale les messages non signés sans les considérer comme invalides', async () => {
    await expect(verifyMessageProof(MESSAGE, null, adapters()))
      .resolves.toEqual({ status: SIGNATURE_STATUS.UNSIGNED })
  })

  it('signale une clé publique absente du profil', async () => {
    const signingKeys = adapters()
    const proof = await createMessageProof(MESSAGE, WEB_ID, signingKeys)

    await expect(verifyMessageProof(MESSAGE, proof, adapters()))
      .resolves.toMatchObject({ status: SIGNATURE_STATUS.UNKNOWN_KEY })
  })

  it('signale une vérification indisponible sans lecteur de clé', async () => {
    const keys = adapters()
    const proof = await createMessageProof(MESSAGE, WEB_ID, keys)

    await expect(verifyMessageProof(MESSAGE, proof, {}))
      .resolves.toMatchObject({ status: SIGNATURE_STATUS.UNAVAILABLE })
  })

  it('ne republie pas la clé quand elle est déjà valable', async () => {
    const keys = adapters()
    await ensureSigningIdentity(WEB_ID, keys)
    await ensureSigningIdentity(WEB_ID, keys)

    expect(keys.publishPublicKey).toHaveBeenCalledTimes(1)
  })

  it('refuse une clé publiée différente de la clé locale', async () => {
    const keys = adapters()
    await ensureSigningIdentity(WEB_ID, keys)
    const other = await ensureSigningIdentity(OTHER_WEB_ID, adapters())

    keys.published.set(WEB_ID, other.publicJwk)
    await expect(ensureSigningIdentity(WEB_ID, keys))
      .rejects.toMatchObject({ code: 'keyMismatch' })
  })

  it('refuse de remplacer une clé publiée quand la clé privée est absente', async () => {
    const keys = adapters()
    await ensureSigningIdentity(WEB_ID, keys)
    clearLocalKeyPair(WEB_ID)

    await expect(ensureSigningIdentity(WEB_ID, keys))
      .rejects.toMatchObject({ code: 'localKeyMissing' })
  })

  it('sépare les clés par WebID', async () => {
    const keys = adapters()
    await ensureSigningIdentity(WEB_ID, keys)
    await ensureSigningIdentity(OTHER_WEB_ID, keys)

    const stored = JSON.parse(localStorage.getItem(SIGNING_KEY_STORAGE_KEY))
    expect(Object.keys(stored).sort()).toEqual([WEB_ID, OTHER_WEB_ID].sort())
    expect(publicKeyFingerprint(stored[WEB_ID].publicJwk))
      .not.toBe(publicKeyFingerprint(stored[OTHER_WEB_ID].publicJwk))
  })

  it('produit une charge canonique stable quel que soit l’ordre des champs', () => {
    const first = canonicalMessagePayload(MESSAGE)
    const second = canonicalMessagePayload({
      inReplyTo: MESSAGE.inReplyTo,
      threadId: MESSAGE.threadId,
      body: MESSAGE.body,
      from: MESSAGE.from,
      to: MESSAGE.to,
      date: MESSAGE.date,
      subject: MESSAGE.subject,
      type: MESSAGE.type,
      fromName: MESSAGE.fromName,
      resource: MESSAGE.resource,
      resourceTitle: MESSAGE.resourceTitle
    })

    expect(first).toBe(second)
    expect(proofFieldsFromMessage({ body: '  texte  ' }).body).toBe('texte')
  })
})
