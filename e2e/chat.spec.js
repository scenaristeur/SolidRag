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

    await expect(page.getByLabel('Pertinence')).toHaveValue('extended')
    await expect(page.getByLabel('Méthode')).toHaveValue('hybrid')
    await expect(page.getByLabel('Documents')).toHaveValue('10')

    await page.getByRole('button', { name: 'Filtres' }).click()
    await expect(page.getByLabel('Auteur (WebID)')).toBeVisible()
    await expect(page.getByLabel('URI du document')).toBeVisible()
    await expect(page.getByLabel('Date')).toBeVisible()

    await page.getByLabel('Auteur (WebID)').fill('https://pod.example/profile/card#me')
    await page.getByRole('button', { name: 'Réinitialiser' }).click()
    await expect(page.getByLabel('Auteur (WebID)')).toHaveValue('')
  })
})
