const { test } = require('node:test')
const assert = require('node:assert/strict')
const {
  getCandidateLimit,
  extractDocuments,
  parseFrontmatter,
  buildRerankDocuments,
  dedupeResultsByDocument,
  buildCandidateSummaries,
  buildFilterPrompt,
  parseFilterIndices,
  reorderResults
} = require('./rerank')

test('getCandidateLimit élargit et borne le nombre de candidats', () => {
  assert.equal(getCandidateLimit(5), 20)
  assert.equal(getCandidateLimit(10), 40)
  assert.equal(getCandidateLimit(20), 50)
  assert.equal(getCandidateLimit(undefined), 40)
})

test('extractDocuments conserve l’ordre et les index', () => {
  const results = [
    { chunk: { content: 'A' } },
    { chunk: { content: 'B' } },
    { content: 'C' }
  ]

  assert.deepEqual(extractDocuments(results), ['A', 'B', 'C'])
})

test('reorderResults applique les scores et l’ordre du reranker', () => {
  const results = [
    { chunk: { content: 'A' } },
    { chunk: { content: 'B' } },
    { chunk: { content: 'C' } }
  ]

  const reordered = reorderResults(results, {
    results: [
      { index: 2, relevance_score: 0.99 },
      { index: 0, relevance_score: 0.8 }
    ]
  })

  assert.equal(reordered[0].chunk.content, 'C')
  assert.equal(reordered[0].rerank_score, 0.99)
  assert.equal(reordered[1].chunk.content, 'A')
})

test('reorderResults retombe sur les résultats d’origine si le reranker est vide', () => {
  const results = [{ chunk: { content: 'A' } }]
  assert.deepEqual(reorderResults(results, { results: [] }), results)
})

test('parseFrontmatter extrait le titre et le corps', () => {
  const content = [
    '---',
    'name: Recette de canelés',
    'author: Alice',
    '---',
    '',
    '## Ingrédients',
    'Du rhum et de la vanille.'
  ].join('\n')

  const { frontmatter, body } = parseFrontmatter(content)

  assert.equal(frontmatter.name, 'Recette de canelés')
  assert.equal(frontmatter.author, 'Alice')
  assert.match(body, /^## Ingrédients/)
})

test('parseFrontmatter gère un contenu sans frontmatter', () => {
  const { frontmatter, body } = parseFrontmatter('Texte brut')

  assert.deepEqual(frontmatter, {})
  assert.equal(body, 'Texte brut')
})

test('buildRerankDocuments inclut le titre devant le corps', () => {
  const documents = buildRerankDocuments([
    { chunk: { content: '---\nname: Canelés\n---\n\nRecette bordelaise.' } }
  ])

  assert.equal(documents[0], 'Titre : Canelés\n\nRecette bordelaise.')
})

test('dedupeResultsByDocument ne garde qu’un chunk par document', () => {
  const results = [
    { chunk: { content: 'A1', metadata: { uri: 'a.md' } } },
    { chunk: { content: 'A2', metadata: { uri: 'a.md' } } },
    { chunk: { content: 'B1', metadata: { uri: 'b.md' } } },
    { chunk: { content: 'A3', metadata: { uri: 'a.md' } } }
  ]

  const deduped = dedupeResultsByDocument(results)

  assert.deepEqual(
    deduped.map((result) => result.chunk.content),
    ['A1', 'B1']
  )
})

test('dedupeResultsByDocument accepte plusieurs chunks par document', () => {
  const results = [
    { chunk: { content: 'A1', metadata: { uri: 'a.md' } } },
    { chunk: { content: 'A2', metadata: { uri: 'a.md' } } },
    { chunk: { content: 'A3', metadata: { uri: 'a.md' } } }
  ]

  const deduped = dedupeResultsByDocument(results, 2)

  assert.deepEqual(
    deduped.map((result) => result.chunk.content),
    ['A1', 'A2']
  )
})

test('buildCandidateSummaries nettoie et tronque les extraits', () => {
  const longBody = 'mot '.repeat(200)
  const summaries = buildCandidateSummaries([
    {
      chunk: {
        content: `---\nname: Long\n---\n\n${longBody}`,
        metadata: { uri: 'long.md' }
      }
    }
  ])

  assert.equal(summaries[0].title, 'Long')
  assert.equal(summaries[0].uri, 'long.md')
  assert.ok(summaries[0].snippet.length <= 400)
  assert.ok(!summaries[0].snippet.includes('\n'))
})

test('buildFilterPrompt contient la question et les documents', () => {
  const prompt = buildFilterPrompt('nourriture', [
    { title: 'Steaks', snippet: 'J’aime manger des steaks.' },
    { title: 'Musique', snippet: 'Accords de guitare.' }
  ])

  assert.match(prompt, /Question : nourriture/)
  assert.match(prompt, /\[0\] Titre : Steaks/)
  assert.match(prompt, /\[1\] Titre : Musique/)
  assert.match(prompt, /tableau JSON d'indices/)
})

test('parseFilterIndices lit un tableau JSON même dans un bloc de code', () => {
  assert.deepEqual(parseFilterIndices('```json\n[0, 2]\n```', 3), [0, 2])
  assert.deepEqual(parseFilterIndices('[]', 3), [])
})

test('parseFilterIndices écarte les indices invalides et les doublons', () => {
  assert.deepEqual(parseFilterIndices('[1, 1, 5, -2, "x"]', 3), [1])
})

test('parseFilterIndices renvoie null si la réponse est inexploitable', () => {
  assert.equal(parseFilterIndices('aucun résultat', 3), null)
  assert.equal(parseFilterIndices('[0,', 3), null)
})
