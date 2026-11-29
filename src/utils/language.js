/**
 * Détection de langue légère (FR/EN/ES) et libellés du chat.
 *
 * Le chat doit répondre dans la langue de la question. Cette détection sert
 * uniquement à choisir les libellés fixes (refus, titres de sources) : le
 * modèle reçoit aussi une consigne explicite de répondre dans la langue de
 * l'utilisateur.
 */

// Mots très discriminants : on évite les formes ambiguës comme « a », « on »
// ou « in », présentes dans plusieurs langues.
const FRENCH_HINTS = new Set([
  'je', 'tu', 'il', 'elle', 'nous', 'vous', 'ils', 'elles',
  'le', 'la', 'les', 'un', 'une', 'des', 'du', 'et', 'ou', 'mais',
  'est', 'sont', 'suis', 'es', 'sommes', 'etes', 'être', 'avoir',
  'ai', 'as', 'avons', 'avez', 'ont', 'pour', 'dans', 'sur', 'avec',
  'sans', 'qui', 'que', 'quoi', 'comment', 'pourquoi', 'quand', 'où',
  'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses',
  'notre', 'nos', 'votre', 'vos', 'leur', 'leurs', 'ce', 'cet',
  'cette', 'ces', 'au', 'aux', 'ne', 'pas', 'plus', 'très', 'aussi',
  'comme', 'faire', 'veux', 'veut', 'voudrais', 'cherche', 'besoin',
  'histoire', 'histoires', 'scénario', 'scénarios', 'cuisine'
])

const ENGLISH_HINTS = new Set([
  'i', 'my', 'me', 'we', 'our', 'you', 'your', 'he', 'she', 'it',
  'they', 'them', 'their', 'am', 'is', 'are', 'was', 'were', 'be',
  'been', 'have', 'has', 'had', 'do', 'does', 'did', 'the', 'and',
  'but', 'of', 'to', 'for', 'with', 'what', 'who', 'how', 'why',
  'when', 'where', 'this', 'that', 'these', 'those', 'can', 'could',
  'will', 'would', 'should', 'want', 'need', 'make', 'create',
  'movie', 'maker', 'script', 'story', 'stories'
])

const SPANISH_HINTS = new Set([
  'yo', 'mí', 'él', 'ella', 'nosotros', 'nosotras', 'vosotros', 'usted',
  'ustedes', 'ellos', 'ellas', 'los', 'las', 'unos', 'unas', 'pero', 'del',
  'para', 'con', 'sin', 'por', 'qué', 'quién', 'cómo', 'cuándo', 'dónde',
  'mi', 'mis', 'tu', 'tus', 'su', 'sus', 'nuestro', 'nuestra', 'soy', 'eres',
  'somos', 'está', 'están', 'tiene', 'tienen', 'puedo', 'puedes', 'puede',
  'quiero', 'quieres', 'necesito', 'necesidades', 'busco', 'encontrar',
  'información', 'documentos', 'documentación', 'amigo', 'amigos',
  'competencias', 'hola', 'gracias', 'también', 'muy', 'más', 'crear',
  'historia', 'historias', 'película', 'películas', 'guion', 'guiones',
  'cocina', 'cocinar'
])

/**
 * Détecte la langue dominante d'un texte.
 * @param {string} text
 * @returns {'fr'|'en'|'es'|'unknown'}
 */
export function detectLanguage (text) {
  const normalized = String(text || '').toLowerCase()
  const tokens = normalized.match(/[a-zà-ÿ]+/g) || []

  let frenchScore = 0
  let englishScore = 0
  let spanishScore = 0

  for (const token of tokens) {
    if (FRENCH_HINTS.has(token)) frenchScore++
    if (ENGLISH_HINTS.has(token)) englishScore++
    if (SPANISH_HINTS.has(token)) spanishScore++
  }

  // Les accents et signes typographiques sont des indices forts. `é` est
  // ambigu (français et espagnol) : il n'est donc pas compté ici.
  if (/[àâçèêëîïôûùüÿœ]/.test(normalized)) frenchScore++
  if (/[áíóúñ¿¡]/.test(normalized)) spanishScore++

  if (frenchScore === 0 && englishScore === 0 && spanishScore === 0) {
    return 'unknown'
  }

  const scores = [
    { language: 'fr', score: frenchScore },
    { language: 'en', score: englishScore },
    { language: 'es', score: spanishScore }
  ]
  scores.sort((a, b) => b.score - a.score)
  return scores[0].score > 0 ? scores[0].language : 'unknown'
}

const CHAT_STRINGS = {
  fr: {
    languageName: 'français',
    refusal: 'Je ne trouve pas cette information dans les documents indexés.',
    noAnswer: 'Aucune réponse.',
    documentsFound: 'Documents trouvés',
    sharedNeeds: 'Besoins partagés',
    skills: 'Compétences',
    untitled: 'Sans titre',
    chatError: 'Erreur lors du chat'
  },
  en: {
    languageName: 'anglais',
    refusal: 'I cannot find this information in the indexed documents.',
    noAnswer: 'No answer.',
    documentsFound: 'Documents found',
    sharedNeeds: 'Shared needs',
    skills: 'Skills',
    untitled: 'Untitled',
    chatError: 'Chat error'
  },
  es: {
    // Le prompt du chat est rédigé en français : le nom de langue reste donc
    // français, seuls les libellés affichés sont traduits.
    languageName: 'espagnol',
    refusal: 'No encuentro esta información en los documentos indexados.',
    noAnswer: 'Sin respuesta.',
    documentsFound: 'Documentos encontrados',
    sharedNeeds: 'Necesidades compartidas',
    skills: 'Competencias',
    untitled: 'Sin título',
    chatError: 'Error en el chat'
  }
}

/**
 * Retourne les libellés du chat pour une langue détectée.
 * @param {'fr'|'en'|'unknown'|string} language
 * @returns {typeof CHAT_STRINGS.fr}
 */
export function getChatStrings (language) {
  return CHAT_STRINGS[language] || CHAT_STRINGS.fr
}

export default {
  detectLanguage,
  getChatStrings
}
