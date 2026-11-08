import { test, expect } from '@playwright/test'

const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'

async function login (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
}

test.describe('Recherche globale', () => {
  test('cherche dans les fichiers du Pod et le contenu Albert', async ({ page }) => {
    await page.route('**/v1/search', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [{
          score: 0.9,
          chunk: {
            content: '---\nname: Recherche test\nuri: https://spoggy32.solidcommunity.net/public/recherche.md\nauthor: https://spoggy32.solidcommunity.net/profile/card#me\n---\n\nUn contenu trouvé par la recherche.'
          }
        }]
      })
    }))

    await login(page)
    await page.goto('/search')

    await page.getByLabel('Rechercher un fichier ou un contenu…').fill('note')
    await page.getByRole('button', { name: 'Rechercher' }).click()

    // Fichiers du Pod mock : note-a.md, note-b.md, note-c.md
    await expect(page.getByRole('heading', { level: 3, name: /Fichiers du Pod \(3\)/ }))
      .toBeVisible({ timeout: 10000 })
    await expect(page.getByText('note-a.md')).toBeVisible()

    // Contenu Albert
    await expect(page.getByRole('heading', { level: 3, name: /Contenu indexé \(1\)/ }))
      .toBeVisible()
    await expect(page.getByText('Recherche test')).toBeVisible()

    // Historique
    await expect(page.locator('.history-chip', { hasText: 'note' })).toBeVisible()
  })

  test('ouvre un fichier et contacte l’auteur d’un contenu', async ({ page }) => {
    await page.route('**/v1/search', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [{
          score: 0.9,
          chunk: {
            content: '---\nname: Recherche test\nuri: https://spoggy32.solidcommunity.net/public/recherche.md\nauthor: https://spoggy32.solidcommunity.net/profile/card#me\n---\n\nUn contenu trouvé par la recherche.'
          }
        }]
      })
    }))

    await login(page)
    await page.goto('/search')
    await page.getByLabel('Rechercher un fichier ou un contenu…').fill('note')
    await page.getByRole('button', { name: 'Rechercher' }).click()

    // Ouvre un fichier du Pod
    const fileCard = page.locator('.result-card', { hasText: 'note-a.md' })
    await fileCard.getByRole('button', { name: 'Voir' }).click()
    const viewer = page.getByRole('dialog')
    await expect(viewer).toBeVisible()
    await viewer.getByRole('button', { name: 'Fermer', exact: true }).click()

    // Contacte l'auteur du contenu indexé
    const contentCard = page.locator('.result-card', { hasText: 'Recherche test' })
    await contentCard.getByRole('button', { name: 'Contacter' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Contacter spoggy32' })).toBeVisible()
    await page.getByRole('button', { name: 'Annuler' }).click()
  })
})
