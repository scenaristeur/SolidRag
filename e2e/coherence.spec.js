import { test, expect } from '@playwright/test'

const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'

async function login (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
}

test.describe('Cohérence du Pod', () => {
  test('détecte les doublons et propose des réorganisations', async ({ page }) => {
    await login(page)
    await page.goto('/coherence')

    await expect(page.getByRole('heading', { level: 2, name: 'Cohérence du Pod' })).toBeVisible()
    await page.getByRole('button', { name: 'Analyser mon Pod' }).click()

    const duplicateCard = page.locator('.coherence-card')
      .filter({ has: page.locator('.badge-duplicate') })
      .filter({ hasText: 'note-a.md' })
    await expect(duplicateCard).toBeVisible({ timeout: 15000 })
    await expect(duplicateCard).toContainText('note-b.md')
    await expect(duplicateCard.locator('.badge-duplicate')).toBeVisible()

    // Ouvre le visualiseur sur une des ressources
    await duplicateCard.getByRole('button', { name: 'Voir' }).first().click()
    const viewer = page.getByRole('dialog')
    await expect(viewer).toBeVisible()
    await viewer.getByRole('button', { name: 'Fermer', exact: true }).click()
  })
})
