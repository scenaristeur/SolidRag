const ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}

/**
 * Échappe le HTML d'une chaîne avant insertion via v-html.
 * @param {string} value
 * @returns {string}
 */
export function escapeHtml (value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ESCAPE_MAP[char])
}

/**
 * Valide une URL et ne conserve que les protocoles sûrs.
 * @param {string} url
 * @returns {string|null}
 */
function safeHref (url) {
  try {
    const parsed = new URL(url)
    return ['http:', 'https:', 'mailto:'].includes(parsed.protocol)
      ? parsed.href
      : null
  } catch {
    return null
  }
}

function renderLink (url, label) {
  const href = safeHref(url)
  if (!href) {
    return escapeHtml(label ?? url)
  }
  return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label ?? url)}</a>`
}

/**
 * Transforme les URLs nues en liens, sans interpréter le HTML.
 * @param {string} text
 * @returns {string}
 */
function linkifyText (text) {
  const pattern = /(https?:\/\/[^\s<]+)/g
  const parts = []
  let lastIndex = 0
  let match

  while ((match = pattern.exec(text)) !== null) {
    parts.push(escapeHtml(text.slice(lastIndex, match.index)))

    const rawUrl = match[1]
    const trailing = rawUrl.match(/[.,;:!?)\]}>]+$/)?.[0] || ''
    const url = trailing ? rawUrl.slice(0, -trailing.length) : rawUrl

    parts.push(renderLink(url, url))
    if (trailing) {
      parts.push(escapeHtml(trailing))
    }

    lastIndex = match.index + rawUrl.length
  }

  parts.push(escapeHtml(text.slice(lastIndex)))
  return parts.join('')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
}

/**
 * Rendu Markdown minimal et sûr pour les messages du chat.
 * Gère les liens Markdown `[label](url)`, les URLs nues et les retours ligne.
 * Le HTML saisi est systématiquement échappé.
 * @param {string} value
 * @returns {string}
 */
export function renderMarkdown (value) {
  const text = typeof value === 'string' ? value : ''
  if (!text) return ''

  const linkPattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g
  const parts = []
  let lastIndex = 0
  let match

  while ((match = linkPattern.exec(text)) !== null) {
    parts.push(linkifyText(text.slice(lastIndex, match.index)))
    parts.push(renderLink(match[2], match[1]))
    lastIndex = match.index + match[0].length
  }

  parts.push(linkifyText(text.slice(lastIndex)))
  return parts.join('').replace(/\n/g, '<br>')
}
