/**
 * Authenticité des messages d'inbox par signature de leur contenu canonique.
 *
 * Ce service est indépendant de Vue, de l'i18n et des services Solid : les
 * clés publiques sont lues/publiées par des adaptateurs fournis par l'appelant.
 * Il peut donc être réutilisé dans une autre application ou testé en Node.
 *
 * La preuve est stockée dans le frontmatter Markdown sous la forme d'un objet
 * `proof` inspiré des Linked Data Proofs W3C (type, création, méthode de
 * vérification, intention et valeur de signature). La signature porte sur une
 * sérialisation JSON canonique des champs du message, avec ECDSA P-256 (ES256)
 * via Web Crypto.
 *
 * ⚠️ La clé privée reste dans le `localStorage` du navigateur, séparée par
 * WebID. La publier dans le profil rend la vérification possible, mais ne
 * protège pas contre un navigateur compromis. Une rotation de clé invalide les
 * anciennes signatures.
 */

export const SIGNING_KEY_STORAGE_KEY = 'solid-message-signing-key-v1'
export const SIGNATURE_ALGORITHM = 'ES256'
export const PROOF_TYPE = 'JsonWebSignature2020'
export const PROOF_PURPOSE = 'assertionMethod'
export const SIGNED_CONTEXT = 'https://solid-albert-bridge.example/ns/message/v1'

export const SIGNATURE_STATUS = {
  VERIFIED: 'verified',
  UNSIGNED: 'unsigned',
  INVALID: 'invalid',
  UNKNOWN_KEY: 'unknownKey',
  UNAVAILABLE: 'unavailable'
}

const encoder = new TextEncoder()

export class SignatureError extends Error {
  constructor (code, message) {
    super(message)
    this.name = 'SignatureError'
    this.code = code
  }
}

function getStorage () {
  if (typeof localStorage === 'undefined') return null
  return localStorage
}

function readKeys () {
  const storage = getStorage()
  if (!storage) return {}
  try {
    const parsed = JSON.parse(storage.getItem(SIGNING_KEY_STORAGE_KEY) || '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {}
  } catch {
    return {}
  }
}

function writeKeys (keys) {
  const storage = getStorage()
  if (!storage) throw new SignatureError('unavailable', 'Stockage local indisponible')
  storage.setItem(SIGNING_KEY_STORAGE_KEY, JSON.stringify(keys))
}

function getSubtle () {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) {
    throw new SignatureError('unavailable', 'Web Crypto indisponible')
  }
  return subtle
}

function base64urlEncode (bytes) {
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  const encode = typeof btoa === 'function'
    ? btoa
    : (value) => Buffer.from(value, 'binary').toString('base64')
  return encode(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64urlDecode (value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new SignatureError('invalidProof', 'Signature mal formée')
  }
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const decode = typeof atob === 'function'
    ? atob
    : (input) => Buffer.from(input, 'base64').toString('binary')
  const binary = decode(normalized)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

/** Empreinte courte d'une clé publique, utilisée pour détecter les rotations. */
export function publicKeyFingerprint (jwk) {
  if (!jwk) return ''
  const canonical = JSON.stringify({
    crv: jwk.crv || '',
    kty: jwk.kty || '',
    x: jwk.x || '',
    y: jwk.y || ''
  })
  let hash = 2166136261
  for (let index = 0; index < canonical.length; index++) {
    hash ^= canonical.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16)
}

/** Champs signés, dans un ordre stable et indépendant du formatage Markdown. */
export function proofFieldsFromMessage ({
  type = 'Message',
  from = '',
  fromName = '',
  to = '',
  date = '',
  subject = '',
  body = '',
  resource = '',
  resourceTitle = '',
  threadId = '',
  inReplyTo = ''
} = {}) {
  return {
    context: SIGNED_CONTEXT,
    type: String(type || 'Message'),
    from: String(from || ''),
    fromName: String(fromName || ''),
    to: String(to || ''),
    date: String(date || ''),
    subject: String(subject || ''),
    body: String(body || '').trim(),
    resource: String(resource || ''),
    resourceTitle: String(resourceTitle || ''),
    threadId: String(threadId || ''),
    inReplyTo: String(inReplyTo || '')
  }
}

export function canonicalMessagePayload (fields) {
  return JSON.stringify(proofFieldsFromMessage(fields))
}

/** Clé privée locale d'un WebID, ou null. La clé publique est dérivée à la volée. */
export function getLocalKeyPair (webId) {
  return readKeys()[webId] || null
}

export function clearLocalKeyPair (webId) {
  if (!webId) return
  const keys = readKeys()
  delete keys[webId]
  writeKeys(keys)
}

/**
 * Obtient une paire de clés utilisable pour signer, en publiant la clé publique
 * dans le profil du WebID quand elle n'existe pas encore.
 *
 * @param {string} webId
 * @param {{ readPublicKey?: Function, publishPublicKey?: Function }} adapters
 */
export async function ensureSigningIdentity (webId, adapters = {}) {
  if (!webId) {
    throw new SignatureError('senderRequired', 'WebID expéditeur requis')
  }
  const subtle = getSubtle()
  const local = getLocalKeyPair(webId)

  let published = null
  if (typeof adapters.readPublicKey === 'function') {
    published = await adapters.readPublicKey(webId)
  }

  if (local && published) {
    const localFingerprint = publicKeyFingerprint(local.publicJwk)
    const publishedFingerprint = publicKeyFingerprint(published)
    if (localFingerprint !== publishedFingerprint) {
      throw new SignatureError(
        'keyMismatch',
        'La clé publiée dans le profil ne correspond pas à la clé locale'
      )
    }
    return local
  }

  // Une clé publique existe sans clé privée locale (autre appareil) : on ne
  // remplace pas silencieusement une identité déjà publiée.
  if (published && !local) {
    throw new SignatureError(
      'localKeyMissing',
      'La clé privée correspondant à la clé publiée est indisponible sur cet appareil'
    )
  }

  const pair = await subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  )
  const identity = {
    privateJwk: await subtle.exportKey('jwk', pair.privateKey),
    publicJwk: await subtle.exportKey('jwk', pair.publicKey)
  }

  if (typeof adapters.publishPublicKey !== 'function') {
    throw new SignatureError(
      'publishUnavailable',
      'Publication de la clé publique impossible'
    )
  }
  await adapters.publishPublicKey(webId, identity.publicJwk)
  writeKeys({ ...readKeys(), [webId]: identity })
  return identity
}

/**
 * Construit la preuve cryptographique d'un message.
 * @returns {Promise<object>} objet `proof` à sérialiser dans le frontmatter.
 */
export async function createMessageProof (fields, webId, adapters = {}) {
  const identity = await ensureSigningIdentity(webId, adapters)
  const subtle = getSubtle()
  const privateKey = await subtle.importKey(
    'jwk',
    identity.privateJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  )
  const payload = canonicalMessagePayload(fields)
  const signature = await subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    encoder.encode(payload)
  )

  return {
    type: PROOF_TYPE,
    algorithm: SIGNATURE_ALGORITHM,
    created: proofFieldsFromMessage(fields).date,
    verificationMethod: webId,
    proofPurpose: PROOF_PURPOSE,
    signatureValue: base64urlEncode(new Uint8Array(signature))
  }
}

/**
 * Vérifie la preuve d'un message avec la clé publique déclarée par l'expéditeur.
 * @returns {Promise<{ status: string, reason?: string }>}
 */
export async function verifyMessageProof (fields, proof, adapters = {}) {
  if (!proof || typeof proof !== 'object') {
    return { status: SIGNATURE_STATUS.UNSIGNED }
  }

  const normalized = proofFieldsFromMessage(fields)
  if (
    proof.type !== PROOF_TYPE ||
    proof.algorithm !== SIGNATURE_ALGORITHM ||
    proof.proofPurpose !== PROOF_PURPOSE ||
    proof.verificationMethod !== normalized.from
  ) {
    return { status: SIGNATURE_STATUS.INVALID, reason: 'invalidProof' }
  }

  if (typeof adapters.readPublicKey !== 'function') {
    return { status: SIGNATURE_STATUS.UNAVAILABLE, reason: 'noKeyReader' }
  }

  let signatureBytes
  try {
    signatureBytes = base64urlDecode(proof.signatureValue)
  } catch {
    return { status: SIGNATURE_STATUS.INVALID, reason: 'invalidProof' }
  }

  try {
    const jwk = await adapters.readPublicKey(normalized.from)
    if (!jwk || !jwk.x || !jwk.y) {
      return { status: SIGNATURE_STATUS.UNKNOWN_KEY, reason: 'missingPublicKey' }
    }

    const subtle = getSubtle()
    const publicKey = await subtle.importKey(
      'jwk',
      {
        kty: jwk.kty || 'EC',
        crv: jwk.crv || 'P-256',
        x: jwk.x,
        y: jwk.y,
        ext: true
      },
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    )
    const valid = await subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      signatureBytes,
      encoder.encode(canonicalMessagePayload(normalized))
    )
    return valid
      ? { status: SIGNATURE_STATUS.VERIFIED }
      : { status: SIGNATURE_STATUS.INVALID, reason: 'badSignature' }
  } catch (error) {
    return {
      status: SIGNATURE_STATUS.UNAVAILABLE,
      reason: error?.code || error?.message || 'verificationFailed'
    }
  }
}

export default {
  createMessageProof,
  verifyMessageProof,
  proofFieldsFromMessage,
  canonicalMessagePayload,
  ensureSigningIdentity,
  getLocalKeyPair,
  clearLocalKeyPair,
  publicKeyFingerprint,
  SIGNATURE_STATUS
}
