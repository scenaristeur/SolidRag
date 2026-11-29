/**
 * Matching besoin ↔ compétences.
 *
 * Module volontairement pur : aucune lecture réseau, aucun i18n, aucun store.
 * Il peut être copié tel quel dans une autre application.
 */

const DEFAULT_MIN_SCORE = 0.2
const DEFAULT_LIMIT = 8

const STOPWORDS = new Set([
  'a', 'de', 'des', 'du', 'un', 'une', 'le', 'la', 'les', 'et', 'ou',
  'je', 'tu', 'il', 'elle', 'nous', 'vous', 'ils', 'elles', 'mon', 'ma',
  'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'ce', 'cet', 'cette',
  'ces', 'ceci', 'cela', 'qui', 'que', 'quoi', 'dans', 'sur', 'avec',
  'sans', 'pour', 'par', 'plus', 'pas', 'est', 'sont', 'suis', 'es',
  'sommes', 'avez', 'ont', 'ai', 'as', 'avons', 'avoir', 'être',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was',
  'were', 'you', 'your', 'our', 'their', 'have', 'has', 'not', 'can'
])

/**
 * Normalise un texte pour la comparaison : minuscules, sans accents,
 * sans ponctuation.
 * @param {string} text
 * @returns {string}
 */
export function normalizeMatchText (text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Découpe un texte en mots significatifs, dédupliqués.
 * @param {string} text
 * @returns {string[]}
 */
export function tokenizeMatchText (text) {
  return [...new Set(
    normalizeMatchText(text)
      .split(/\s+/)
      .filter((word) => word.length >= 3 && !STOPWORDS.has(word))
  )]
}

function stemToken (token) {
  return token.replace(
    /(isations|isation|ations?|ités?|ites?|ements?|ments?|euses?|ives?|ifs?|ées?|és?|es|s)$/,
    ''
  )
}

function tokensMatch (left, right) {
  if (left === right) return true

  const leftStem = stemToken(left)
  const rightStem = stemToken(right)
  if (leftStem === rightStem) return true

  const short = leftStem.length <= rightStem.length ? leftStem : rightStem
  const long = leftStem.length <= rightStem.length ? rightStem : leftStem
  if (short.length < 3 || long.length - short.length > 3) return false

  return long.startsWith(short)
}

/**
 * Calcule la pertinence d'une compétence pour un besoin.
 *
 * Une correspondance exacte de phrase vaut 1. Sinon, le score combine la
 * couverture des mots de la compétence et la précision par rapport au besoin.
 *
 * @param {string} skill Compétence à évaluer.
 * @param {string|object} need Texte du besoin ou objet avec une propriété `text`.
 * @returns {number} Score entre 0 et 1.
 */
export function scoreSkillForNeed (skill, need) {
  const needText = typeof need === 'string' ? need : need?.text || ''
  const normalizedNeed = normalizeMatchText(needText)
  const normalizedSkill = normalizeMatchText(skill)

  if (!normalizedNeed || !normalizedSkill) return 0
  if (normalizedNeed.includes(normalizedSkill)) return 1

  const needTokens = tokenizeMatchText(needText)
  const skillTokens = tokenizeMatchText(skill)
  if (needTokens.length === 0 || skillTokens.length === 0) return 0

  const matched = skillTokens.filter((token) =>
    needTokens.some((needToken) => tokensMatch(needToken, token))
  )
  if (matched.length === 0) return 0

  const coverage = matched.length / skillTokens.length
  const precision = matched.length / needTokens.length
  const focus = Math.min(1, precision * 3)

  return Math.min(1, coverage * (0.6 + 0.4 * focus))
}

/**
 * Classe des amis selon la pertinence de leurs compétences pour un besoin.
 * @param {Array} friends Amis issus de `loadFriendDiscovery`.
 * @param {string|object} need Texte du besoin ou objet avec une propriété `text`.
 * @param {object} [options]
 * @param {number} [options.minScore] Score minimal conservé.
 * @param {number} [options.limit] Nombre maximal d'amis renvoyés.
 * @returns {Array<object>} Amis enrichis de `matchScore` et `matchedSkills`.
 */
export function matchFriendsToNeed (friends = [], need = '', options = {}) {
  const { minScore = DEFAULT_MIN_SCORE, limit = DEFAULT_LIMIT } = options
  const needText = typeof need === 'string' ? need : need?.text || ''
  if (!String(needText).trim()) return []

  return friends
    .map((friend) => {
      const skillScores = (friend?.skills || [])
        .map((name) => ({ name, score: scoreSkillForNeed(name, needText) }))
        .filter((entry) => entry.score >= minScore)
        .sort((a, b) => b.score - a.score)

      if (skillScores.length === 0) return null

      const bonus = skillScores
        .slice(1, 3)
        .reduce((total, entry) => total + entry.score, 0) * 0.15

      return {
        ...friend,
        matchScore: Math.min(1, skillScores[0].score + bonus),
        matchedSkills: skillScores.slice(0, 3).map((entry) => entry.name)
      }
    })
    .filter(Boolean)
    .sort((a, b) =>
      b.matchScore - a.matchScore ||
      String(a.name || '').localeCompare(String(b.name || ''))
    )
    .slice(0, limit)
}

/**
 * Fusionne des suggestions issues d'Albert avec des correspondances de
 * compétences. Un même WebID n'apparaît qu'une fois.
 * @param {Array} suggestions Suggestions existantes.
 * @param {Array} skillMatches Résultat de `matchFriendsToNeed`.
 * @param {object} [options]
 * @param {number} [options.limit] Nombre maximal de suggestions renvoyées.
 * @returns {Array}
 */
export function mergeSkillMatches (suggestions = [], skillMatches = [], options = {}) {
  const { limit = DEFAULT_LIMIT } = options
  const byWebId = new Map()

  for (const suggestion of suggestions) {
    if (!suggestion?.webId) continue
    byWebId.set(suggestion.webId, {
      ...suggestion,
      skillScore: 0,
      matchedSkills: []
    })
  }

  for (const match of skillMatches) {
    if (!match?.webId) continue
    const existing = byWebId.get(match.webId)

    if (existing) {
      existing.skillScore = match.matchScore
      existing.matchedSkills = match.matchedSkills || []
      existing.score = (Number(existing.score) || 0) + match.matchScore
      existing.name = existing.name || match.name || ''
      continue
    }

    byWebId.set(match.webId, {
      webId: match.webId,
      name: match.name || '',
      documents: [],
      needs: [],
      score: match.matchScore,
      skillScore: match.matchScore,
      matchedSkills: match.matchedSkills || []
    })
  }

  return [...byWebId.values()]
    .sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0))
    .slice(0, limit)
}

export default {
  normalizeMatchText,
  tokenizeMatchText,
  scoreSkillForNeed,
  matchFriendsToNeed,
  mergeSkillMatches
}
