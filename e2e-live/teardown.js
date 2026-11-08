require('dotenv').config()

/**
 * Nettoie la collection Albert temporaire créée pour les tests live.
 * Supprime d'abord les documents, puis la collection.
 */
module.exports = async () => {
  const name = process.env.LIVE_COLLECTION_NAME
  const apiKey = process.env.ALBERT_API_KEY
  if (!name || !apiKey) return

  const base = process.env.ALBERT_API_URL.replace(/\/$/, '')
  const headers = { Authorization: `Bearer ${apiKey}` }

  try {
    const collectionsResponse = await fetch(
      `${base}/collections?name=${encodeURIComponent(name)}&visibility=private&limit=10`,
      { headers }
    )
    const collections = await collectionsResponse.json()
    const collection = (collections.data || []).find((item) => item.name === name)
    if (!collection) return

    const documentsResponse = await fetch(
      `${base}/documents?collection_id=${collection.id}&limit=100`,
      { headers }
    )
    const documents = await documentsResponse.json()

    for (const document of documents.data || []) {
      await fetch(`${base}/documents/${document.id}`, {
        method: 'DELETE',
        headers
      })
    }

    await fetch(`${base}/collections/${collection.id}`, {
      method: 'DELETE',
      headers
    })
  } catch (error) {
    console.warn('Nettoyage de la collection live impossible :', error.message)
  }
}
