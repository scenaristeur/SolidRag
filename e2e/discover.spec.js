import { test, expect } from '@playwright/test'

const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'

async function loginAndOpenDiscovery (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`))
    .toBeVisible({ timeout: 5000 })

  await page.locator('header nav').getByRole('link', { name: 'Découverte' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Découverte' }))
    .toBeVisible()
}

test.describe('Découverte des amis Solid', () => {
  test('affiche les amis, leurs besoins et leurs ressources publiques', async ({ page }) => {
    await loginAndOpenDiscovery(page)

    const friend = page.locator('.friend-card', { hasText: 'Bob Martin' })
    await expect(friend).toBeVisible()
    await expect(friend).toContainText('https://bob.example.com/profile/card#me')
    await expect(friend).toContainText('1 besoin(s) · 1 ressource(s)')

    const need = page.locator('.need-card', { hasText: 'médiathèque' })
    await expect(need).toBeVisible()
    await expect(need).toContainText('Bob Martin')

    const resource = page.locator('.resource-card', {
      hasText: 'projet-mediatheque.md'
    })
    await expect(resource).toBeVisible()

    await resource.getByRole('button', { name: 'Voir' }).click()
    const viewer = page.getByRole('dialog', { name: 'Projet médiathèque' })
    await expect(viewer).toBeVisible()
    await expect(viewer).toContainText('médiathèque de Bob')
    await viewer.getByRole('button', { name: 'Fermer le document' }).click()
    await expect(viewer).toBeHidden()

    // Le filtre s'applique aux besoins et aux ressources.
    await page.getByPlaceholder('Filtrer les besoins et ressources…').fill('projet')
    await expect(page.locator('.need-card')).toHaveCount(0)
    await expect(page.locator('.resource-card')).toHaveCount(1)
  })

  test('utilise un besoin d\'ami comme besoin actif du chat', async ({ page }) => {
    await loginAndOpenDiscovery(page)

    await page.locator('.need-card', { hasText: 'médiathèque' })
      .getByRole('button', { name: 'Utiliser ce besoin' })
      .click()

    await expect(page).toHaveURL(/\/chat$/)
    await expect(page.locator('.active-need')).toContainText('médiathèque')
  })
})
