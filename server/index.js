require('dotenv').config()
const express = require('express')
const cors = require('cors')
const axios = require('axios')

const app = express()
const PORT = process.env.PORT || 8787

const ALBERT_API_URL = process.env.ALBERT_API_URL || 'https://albert.api.etalab.gouv.fr/v1/'
const ALBERT_API_KEY = process.env.ALBERT_API_KEY
const ALBERT_MODEL = process.env.ALBERT_MODEL || 'openweight-medium'

// CORS restreint aux URL autorisées
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
    : true
}))

app.use(express.json())

// Middleware de sécurité : la clé API ne doit JAMAIS transiter côté client
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  next()
})

/**
 * Proxy sécurisé vers /v1/chat/completions d'Albert
 * Le client envoie uniquement { model, messages }, la clé API est injectée ici.
 */
app.post('/v1/chat/completions', async (req, res) => {
  const { model = ALBERT_MODEL, messages } = req.body

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Le champ "messages" (non vide) est requis.' })
  }

  try {
    const upstream = await axios.post(`${ALBERT_API_URL}chat/completions`, {
      model,
      messages
    }, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ALBERT_API_KEY}`
      },
      timeout: 30000
    })

    res.status(upstream.status).json(upstream.data)
  } catch (err) {
    console.error('Erreur proxy chat/completions :', err.message)
    if (err.response) {
      res.status(err.response.status).json(err.response.data)
    } else {
      res.status(502).json({ error: 'Impossible de joindre l\'API Albert' })
    }
  }
})

/**
 * Proxy sécurisé vers /v1/search d'Albert (recherche RAG)
 * Le client envoie { query, collection_id, ... }, la clé API est injectée ici.
 */
app.post('/v1/search', async (req, res) => {
  const { query, collection_id, ...rest } = req.body

  if (!query) {
    return res.status(400).json({ error: 'Le champ "query" est requis.' })
  }

  try {
    const upstream = await axios.post(`${ALBERT_API_URL}search`, {
      query,
      collection_id,
      ...rest
    }, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ALBERT_API_KEY}`
      },
      timeout: 30000
    })

    res.status(upstream.status).json(upstream.data)
  } catch (err) {
    console.error('Erreur proxy search :', err.message)
    if (err.response) {
      res.status(err.response.status).json(err.response.data)
    } else {
      res.status(502).json({ error: 'Impossible de joindre l\'API Albert' })
    }
  }
})

// Endpoint de contrôle de santé
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' })
})

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`⚡ Proxy Albert démarré sur http://localhost:${PORT}`)
  })
}

module.exports = app
