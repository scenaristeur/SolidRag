import { test, expect } from '@playwright/test'
import 'dotenv/config'

const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'
const PROXY_URL = 'http://localhost:8790'

test.describe('E2E live Albert', () => {
  test.skip(
    !process.env.ALBERT_API_KEY,
    'ALBERT_API_KEY requis pour les tests live'
  )

  test('indexe un document et le retrouve dans le chat', async ({ page, request }) => {
    // Résout la collection temporaire créée par le proxy.
    const ensure = await request.get(`${PROXY_URL}/v1/collections/ensure`)
    expect(ensure.ok()).toBeTruthy()
    const { id: collectionId } = await ensure.json()
    expect(collectionId).toBeTruthy()

    await page.addInitScript((id) => {
      localStorage.setItem('solid-albert-collection-id', String(id))
    }, collectionId)

    // Connexion au Pod mock
    await page.goto('/pod')
    await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
    await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`))
      .toBeVisible({ timeout: 5000 })

    await page.locator('.entry-row', { hasText: 'Documents' }).click()

    const stamp = Date.now()
    const title = `Recette de canelés ${stamp}`
    const fileNamePrefix = 'recette-de-caneles-'

    // Création du document : le proxy réel l'indexe dans Albert.
    await page.getByRole('button', { name: 'Nouveau' }).click()
    await page.getByRole('dialog', { name: 'Créer…' })
      .getByRole('button', { name: 'Créer un nouveau document' })
      .click()
    await page.getByLabel('Titre :').fill(title)
    await page.getByLabel('Contenu :').fill(
      'La recette des canelés bordelais demande du lait, de la farine, ' +
      'du sucre, des œufs, du rhum et de la vanille. Il faut laisser ' +
      'reposer la pâte puis cuire les canelés dans un moule en cuivre.'
    )
    await page.getByRole('button', { name: 'Créer le document' }).click()
    await expect(page.getByRole('dialog', { name: 'Créer un nouveau document' }))
      .toBeHidden({ timeout: 15000 })

    const createdItem = page.locator('.entry-item', { hasText: fileNamePrefix })
    await expect(createdItem).toBeVisible({ timeout: 10000 })
    const fileName = (await createdItem.locator('.entry-name').textContent()).trim()

    // Laisse Albert terminer l'indexation sémantique.
    await page.waitForTimeout(6000)

    // Recherche réelle via le chat.
    await page.goto('/chat')
    await page.getByPlaceholder('Posez votre question...').fill(
      'Quelle est la recette des canelés ?'
    )
    await page.getByRole('button', { name: 'Envoyer' }).click()

    const sources = page.locator('.message-sources')
    await expect(sources).toBeVisible({ timeout: 60000 })
    await sources.locator('summary').click()
    await expect(sources.getByRole('button', { name: title }))
      .toBeVisible({ timeout: 15000 })

    // Nettoyage : retire le document de la collection Albert temporaire.
    const unpublish = await request.post(`${PROXY_URL}/v1/documents/unpublish`, {
      data: { fileName, collectionId }
    })
    expect(unpublish.ok()).toBeTruthy()
  })
})
