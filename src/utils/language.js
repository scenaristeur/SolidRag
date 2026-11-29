/**
 * Détection de langue légère (FR/EN/ES/DE) et libellés du chat.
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

const GERMAN_HINTS = new Set([
  'ich', 'wir', 'sie', 'ihm', 'ihn', 'ihnen', 'sich', 'mein', 'meine',
  'meinen', 'dein', 'deine', 'unser', 'unsere', 'euer', 'eure', 'sein',
  'seine', 'ihre', 'ihren', 'bin', 'bist', 'ist', 'sind', 'war', 'waren', 'hat',
  'habe', 'haben', 'wurde', 'wurden', 'werden', 'der', 'die', 'das', 'den',
  'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer', 'kein', 'keine',
  'dieser', 'diese', 'dieses', 'und', 'aber', 'oder', 'nicht', 'mit', 'für',
  'auf', 'aus', 'bei', 'von', 'zu', 'zum', 'zur', 'im', 'ins', 'über',
  'unter', 'durch', 'ohne', 'vor', 'nach', 'bis', 'seit', 'was', 'wer',
  'wie', 'warum', 'wann', 'wo', 'wenn', 'weil', 'dass', 'kann', 'können',
  'muss', 'müssen', 'darf', 'sollte', 'würde', 'möchte', 'brauche',
  'brauchen', 'machen', 'erstellen', 'finden', 'gefunden', 'hallo', 'danke',
  'bitte', 'sehr', 'auch', 'noch', 'schon', 'nur', 'hier', 'dort', 'wieder',
  'geschichte', 'geschichten', 'film', 'filme', 'drehbuch', 'drehbücher',
  'küche', 'kochen', 'dokumente', 'dokumentation', 'bedürfnisse', 'bedarf',
  'freunde', 'kompetenzen', 'informationen', 'verzeichnis', 'projekte'
])

/**
 * Détecte la langue dominante d'un texte.
 * @param {string} text
 * @returns {'fr'|'en'|'es'|'de'|'unknown'}
 */
export function detectLanguage (text) {
  const normalized = String(text || '').toLowerCase()
  const tokens = normalized.match(/[a-zà-ÿ]+/g) || []

  let frenchScore = 0
  let englishScore = 0
  let spanishScore = 0
  let germanScore = 0

  for (const token of tokens) {
    if (FRENCH_HINTS.has(token)) frenchScore++
    if (ENGLISH_HINTS.has(token)) englishScore++
    if (SPANISH_HINTS.has(token)) spanishScore++
    if (GERMAN_HINTS.has(token)) germanScore++
  }

  // Les accents et signes typographiques sont des indices forts. `é` est
  // ambigu (français et espagnol) et `ü` ambigu (français et allemand) : ils
  // ne sont donc pas comptés ici.
  if (/[àâçèêëîïôûùÿœ]/.test(normalized)) frenchScore++
  if (/[áíóúñ¿¡]/.test(normalized)) spanishScore++
  if (/[äöß]/.test(normalized)) germanScore++

  if (
    frenchScore === 0 && englishScore === 0 &&
    spanishScore === 0 && germanScore === 0
  ) {
    return 'unknown'
  }

  const scores = [
    { language: 'fr', score: frenchScore },
    { language: 'en', score: englishScore },
    { language: 'es', score: spanishScore },
    { language: 'de', score: germanScore }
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
  },
  de: {
    // Le prompt du chat est rédigé en français : le nom de langue reste donc
    // français, seuls les libellés affichés sont traduits.
    languageName: 'allemand',
    refusal: 'Ich finde diese Information nicht in den indexierten Dokumenten.',
    noAnswer: 'Keine Antwort.',
    documentsFound: 'Gefundene Dokumente',
    sharedNeeds: 'Geteilte Bedürfnisse',
    skills: 'Kompetenzen',
    untitled: 'Ohne Titel',
    chatError: 'Fehler im Chat'
  }
}

/**
 * Retourne les libellés du chat pour une langue détectée.
 * @param {'fr'|'en'|'es'|'de'|'unknown'|string} language
 * @returns {typeof CHAT_STRINGS.fr}
 */
export function getChatStrings (language) {
  return CHAT_STRINGS[language] || CHAT_STRINGS.fr
}

export default {
  detectLanguage,
  getChatStrings
}
