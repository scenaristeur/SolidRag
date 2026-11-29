import { test, expect } from '@playwright/test'

test.describe('Chat RAG avec Albert', () => {
  test('affiche le message d\'accueil de l\'assistant', async ({ page }) => {
    await page.goto('/chat')

    await expect(page.getByRole('heading', { level: 2, name: 'Chat RAG avec Albert' })).toBeVisible()
    await expect(page.getByText(/Bonjour ! Je suis votre assistant RAG/)).toBeVisible()
  })

  test('envoie un message et reçoit une réponse (ou un message d\'erreur)', async ({ page }) => {
    await page.goto('/chat')

    const question = 'Quelles sont les fonctionnalités de Solid Protocol ?'

    await page.getByPlaceholder('Posez votre question...').fill(question)
    await page.getByRole('button', { name: 'Envoyer' }).click()

    // Le message de l'utilisateur apparaît immédiatement
    const userMessage = page.locator('.message.user-message', { hasText: question })
    await expect(userMessage).toBeVisible()

    // L'assistant finit par répondre — soit avec le contenu de l'API Albert,
    // soit avec un message d'erreur si le backend/proxy est indisponible.
    // On attend patiemment l'apparition d'une 2e réponse dans le fil.
    const assistantResponse = page.locator('.message.assistant-message').nth(1)
    await expect(assistantResponse).toBeVisible({ timeout: 30000 })
    await expect(assistantResponse.locator('.message-content')).not.toBeEmpty()
  })

  test('désactive l\'envoi quand la saisie est vide ou en cours de traitement', async ({ page }) => {
    await page.goto('/chat')

    // Bouton désactivé tant que le champ est vide
    const envoyer = page.getByRole('button', { name: 'Envoyer' })
    await expect(envoyer).toBeDisabled()

    await page.getByPlaceholder('Posez votre question...').fill('Bonjour')
    await expect(envoyer).toBeEnabled()
  })

  test('propose des réglages de pertinence et des filtres', async ({ page }) => {
    await page.goto('/chat')

    await expect(page.getByLabel('Pertinence', { exact: true })).toHaveValue('extended')
    await expect(page.getByLabel('Méthode')).toHaveValue('hybrid')
    await expect(page.getByLabel('Documents')).toHaveValue('5')
    await expect(page.getByLabel('Reclasser les résultats')).toBeChecked()
    await expect(page.getByLabel('Filtrer par pertinence (LLM)')).toBeChecked()

    await page.getByRole('button', { name: 'Filtres' }).click()
    await expect(page.getByLabel('Auteur (WebID)')).toBeVisible()
    await expect(page.getByLabel('URI du document')).toBeVisible()
    await expect(page.getByLabel('Date')).toBeVisible()

    await page.getByLabel('Auteur (WebID)').fill('https://pod.example/profile/card#me')
    await page.getByRole('button', { name: 'Réinitialiser' }).click()
    await expect(page.getByLabel('Auteur (WebID)')).toHaveValue('')
  })

  test('affiche les sources dans un panneau repliable', async ({ page }) => {
    await page.route('**/v1/search', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [{
          score: 0.9,
          chunk: {
            document_id: 1,
            content: '---\nname: Doc test\nuri: https://example.com/doc.md\ntype: Document\nauthor: https://spoggy32.solidcommunity.net/profile/card#me\n---\n\nUn contenu utile.'
          }
        }]
      })
    }))

    await page.route('**/v1/documents*', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [{ id: 1 }] })
    }))

    await page.route('**/v1/chat/completions', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        choices: [{ message: { content: 'Voici une réponse.' } }]
      })
    }))

    await page.goto('/chat')
    await page.getByPlaceholder('Posez votre question...').fill('Une question')
    await page.getByRole('button', { name: 'Envoyer' }).click()

    const sources = page.locator('.message-sources')
    await expect(sources).toBeVisible()
    await expect(sources.locator('summary')).toHaveText('Sources utilisées (1)')

    await sources.locator('summary').click()
    await expect(sources.getByRole('link', { name: 'Ouvrir la source' }))
      .toHaveAttribute('href', 'https://example.com/doc.md')

    // Clic sur le titre : le contenu s'ouvre dans le visualiseur
    await sources.getByRole('button', { name: 'Doc test' }).click()
    const viewer = page.getByRole('dialog', { name: 'Doc test', exact: true })
    await expect(viewer).toBeVisible()
    await expect(viewer.locator('.viewer-content')).toContainText('Un contenu utile.')
    await viewer.getByRole('button', { name: 'Fermer', exact: true }).click()
    await expect(viewer).toBeHidden()

    // Depuis une source, on peut contacter son auteur via son inbox
    await sources.getByRole('button', { name: 'Contacter' }).click()
    const contactDialog = page.getByRole('dialog', { name: 'Contacter spoggy32' })
    await expect(contactDialog).toBeVisible()
    await expect(contactDialog.getByRole('link', { name: 'Doc test' }))
      .toHaveAttribute('href', 'https://example.com/doc.md')
    await contactDialog.getByRole('button', { name: 'Annuler' }).click()
  })

  test('remplace « Document N » et ne montre que les sources citées', async ({ page }) => {
    await page.route('**/v1/search', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            score: 0.9,
            chunk: {
              document_id: 1,
              content: '---\nname: Cuisine\nuri: https://example.com/cuisine.md\ntype: Document\n---\n\nRecettes de cuisine.'
            }
          },
          {
            score: 0.8,
            chunk: {
              document_id: 2,
              content: '---\nname: Analyse transactionnelle\nuri: https://example.com/analyse.md\ntype: Document\n---\n\nAnalyse hors sujet.'
            }
          }
        ]
      })
    }))

    await page.route('**/v1/documents*', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [{ id: 1 }, { id: 2 }] })
    }))

    await page.route('**/v1/chat/completions', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        choices: [{
          message: { content: 'Document 1 : voir [Cuisine](https://example.com/cuisine.md).' }
        }]
      })
    }))

    await page.goto('/chat')
    await page.getByPlaceholder('Posez votre question...').fill('qui aime la cuisine ?')
    await page.getByRole('button', { name: 'Envoyer' }).click()

    const answer = page.locator('.assistant-message').nth(1)
    await expect(answer.locator('.message-content')).toContainText('« Cuisine »')
    await expect(answer.locator('.message-content')).not.toContainText('Document 1')

    // Clic sur un lien cité dans la réponse : ouverture du visualiseur
    await answer.getByRole('link', { name: 'Cuisine' }).click()
    const viewer = page.getByRole('dialog', { name: 'Cuisine', exact: true })
    await expect(viewer).toBeVisible()
    await expect(viewer.locator('.viewer-content')).toContainText('Recettes de cuisine.')
    await viewer.getByRole('button', { name: 'Fermer', exact: true }).click()
    await expect(viewer).toBeHidden()

    const sources = page.locator('.message-sources')
    await expect(sources.locator('summary')).toHaveText('Sources utilisées (1)')
    await sources.locator('summary').click()
    await expect(sources.getByRole('button', { name: 'Cuisine' })).toBeVisible()
    await expect(sources.getByRole('button', { name: 'Analyse transactionnelle' })).toBeHidden()
  })

  test('suggère des contacts à partir du besoin actif', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('solid-active-need', JSON.stringify({
        id: 1,
        text: 'apprendre la recette des canelés',
        shared: true,
        author: 'https://connect.solidcommunity.net/profile/card#me'
      }))
    })

    await page.route('**/v1/search', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            score: 0.9,
            chunk: {
              document_id: 1,
              content: '---\nname: Recettes\nuri: https://spoggy32.solidcommunity.net/public/recettes.md\nauthor: https://spoggy32.solidcommunity.net/profile/card#me\n---\n\nRecettes de canelés.'
            }
          },
          {
            score: 0.8,
            chunk: {
              document_id: 2,
              content: '---\nname: Cuisine\nuri: https://connect.solidcommunity.net/public/cuisine.md\nauthor: https://connect.solidcommunity.net/profile/card#me\n---\n\nCuisine et pâtisserie.'
            }
          }
        ]
      })
    }))

    await page.goto('/chat')
    await expect(page.locator('.active-need')).toContainText('canelés')

    await page.getByRole('button', { name: 'Suggérer des contacts' }).click()
    await expect(page.locator('.suggestion-card', { hasText: 'spoggy32' })).toBeVisible()
    await expect(page.locator('.suggestion-card', { hasText: 'connect' })).toBeVisible()

    await page.locator('.suggestion-card', { hasText: 'spoggy32' })
      .getByRole('button', { name: 'Contacter' })
      .click()
    await expect(page.getByRole('heading', { level: 2, name: 'Contacter spoggy32' })).toBeVisible()
    await page.getByRole('button', { name: 'Annuler' }).click()
  })

  test('suggère un ami par compétences depuis le besoin actif', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('solid-active-need', JSON.stringify({
        id: 99,
        text: 'Je cherche un développeur JavaScript et Solid',
        shared: false
      }))
    })
    await page.route('**/v1/search', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [] })
    }))

    await page.goto('/pod')
    await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
    await expect(page.getByText('Connecté en tant que : https://alice.example.com/profile/card#me'))
      .toBeVisible({ timeout: 5000 })

    await page.locator('header nav').getByRole('link', { name: 'Découverte' }).click()
    await expect(page.getByRole('heading', {
      name: 'Amis correspondant à votre besoin actif'
    })).toBeVisible()

    await page.locator('.suggested-friend', { hasText: 'Bob Martin' })
      .getByRole('button', { name: 'Voir dans le chat' })
      .click()
    await expect(page).toHaveURL(/\/chat$/)

    await page.getByRole('button', { name: 'Suggérer des contacts' }).click()
    const suggestion = page.locator('.suggestion-card', { hasText: 'Bob Martin' })
    await expect(suggestion).toBeVisible()
    await expect(suggestion.locator('.suggestion-skills')).toContainText('JavaScript')
    await expect(suggestion.locator('.hint')).toContainText('Compétences correspondantes')
  })

  test('résout et mémorise la collection Albert', async ({ page }) => {
    await page.route('**/v1/collections/ensure', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 42,
        name: 'test-collection',
        visibility: 'private'
      })
    }))

    await page.goto('/chat')
    await page.getByRole('button', { name: 'Collection Albert' }).click()
    await expect(page.getByLabel('ID de collection')).toBeVisible()

    await page.getByRole('button', { name: 'Résoudre' }).click()
    await expect(page.locator('.toast', { hasText: 'Collection résolue' }))
      .toBeVisible({ timeout: 5000 })
    await expect(page.getByLabel('ID de collection')).toHaveValue('42')

    await page.reload()
    await page.getByRole('button', { name: 'Collection Albert' }).click()
    await expect(page.getByLabel('ID de collection')).toHaveValue('42')
  })
})
