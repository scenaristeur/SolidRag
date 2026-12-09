/**
 * Proxy Albert pour Cloudflare Workers.
 *
 * Mêmes routes et mêmes garanties que `server/index.js` (CORS strict, jeton
 * applicatif, limitation de débit, erreurs localisées), mais sans serveur à
 * gérer : la clé Albert reste dans les secrets du Worker.
 *
 * Le Pod reste la source de vérité : ce Worker ne stocke rien, il relaie
 * seulement recherche, chat et indexation vers Albert.
 */
import {
  handleChat,
  handleDocumentsGet,
  handleDocumentsPost,
  handleEnsureCollection,
  handleRerank,
  handleSearch,
  handleUnpublish,
  ProxyError
} from './albert.mjs'
import { translate } from './messages.mjs'

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'cross-origin'
}

const RATE_BUCKETS = new Map()

function allowedOrigins (env) {
  return String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

function responseHeaders (request, env, extra = {}) {
  const headers = { ...SECURITY_HEADERS, ...extra }
  const origin = request.headers.get('Origin')
  if (origin && allowedOrigins(env).includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
    headers.Vary = 'Origin'
  }
  return headers
}

function jsonResponse (data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
      ...headers
    }
  })
}

/**
 * Limitation locale par isolate. Les Workers étant distribués, elle est
 * approximative : elle complète le jeton applicatif, elle ne le remplace pas.
 */
function isWithinRateLimit (request, env) {
  const max = Number(env.RATE_LIMIT_MAX) || 60
  const windowMs = Number(env.RATE_LIMIT_WINDOW_MS) || 60000
  const key = request.headers.get('CF-Connecting-IP') ||
    request.headers.get('x-forwarded-for') ||
    'local'
  const now = Date.now()

  if (RATE_BUCKETS.size > 1000) {
    for (const [bucketKey, bucket] of RATE_BUCKETS) {
      if (now - bucket.start >= windowMs) RATE_BUCKETS.delete(bucketKey)
    }
  }

  const bucket = RATE_BUCKETS.get(key)
  if (!bucket || now - bucket.start >= windowMs) {
    RATE_BUCKETS.set(key, { start: now, count: 1 })
    return true
  }
  bucket.count += 1
  return bucket.count <= max
}

async function readJson (request) {
  try {
    const body = await request.json()
    return body && typeof body === 'object' ? body : {}
  } catch {
    throw new ProxyError('JSON invalide', { status: 400, key: 'invalidJson' })
  }
}

/** Routeur et garde-fous HTTP. */
export async function handleRequest (request, env) {
  const headers = responseHeaders(request, env)
  const origin = request.headers.get('Origin')
  if (origin && !allowedOrigins(env).includes(origin)) {
    return jsonResponse(
      { error: translate(request, 'originDenied') },
      403,
      headers
    )
  }

  if (request.method === 'OPTIONS') {
    const requested = request.headers.get('Access-Control-Request-Headers') ||
      'authorization,content-type,x-proxy-token,accept-language'
    return new Response(null, {
      status: 204,
      headers: responseHeaders(request, env, {
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
        'Access-Control-Allow-Headers': requested,
        'Access-Control-Max-Age': '86400'
      })
    })
  }

  if (!isWithinRateLimit(request, env)) {
    return jsonResponse({ error: translate(request, 'tooMany') }, 429, headers)
  }

  if (env.PROXY_AUTH_TOKEN && request.headers.get('X-Proxy-Token') !== env.PROXY_AUTH_TOKEN) {
    return jsonResponse({ error: translate(request, 'unauthorized') }, 401, headers)
  }

  const path = new URL(request.url).pathname.replace(/\/+$/, '') || '/'
  const method = request.method

  try {
    if (path === '/health' && method === 'GET') {
      return jsonResponse({ status: 'ok' }, 200, headers)
    }

    if (path === '/v1/collections/ensure' && method === 'GET') {
      const result = await handleEnsureCollection(env)
      return jsonResponse(result.data, result.status, headers)
    }

    if (path === '/v1/documents' && method === 'GET') {
      const url = new URL(request.url)
      const result = await handleDocumentsGet(env, url.searchParams)
      return jsonResponse(result.data, result.status, headers)
    }

    const isPost = method === 'POST'
    if (!isPost) {
      return jsonResponse({ error: translate(request, 'notFound') }, 404, headers)
    }

    const body = await readJson(request)
    let result

    if (path === '/v1/chat/completions') result = await handleChat(env, body)
    else if (path === '/v1/search') result = await handleSearch(env, body)
    else if (path === '/v1/rerank') result = await handleRerank(env, body)
    else if (path === '/v1/documents') result = await handleDocumentsPost(env, body)
    else if (path === '/v1/documents/unpublish') result = await handleUnpublish(env, body)
    else return jsonResponse({ error: translate(request, 'notFound') }, 404, headers)

    return jsonResponse(result.data, result.status, headers)
  } catch (error) {
    if (error instanceof ProxyError) {
      return jsonResponse(
        error.data || { error: translate(request, error.key) },
        error.status,
        headers
      )
    }
    console.error('Erreur proxy Worker :', error)
    return jsonResponse(
      { error: translate(request, 'upstreamUnreachable') },
      502,
      headers
    )
  }
}

export default {
  fetch (request, env) {
    return handleRequest(request, env)
  }
}
