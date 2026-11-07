import { test, expect } from '@playwright/test'

const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'

async function openNeeds (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
  await page.goto('/needs')
  await expect(page.getByRole('heading', { level: 2, name: 'Mes Besoins Utilisateurs' })).toBeVisible()
}

test.describe('Gestion des besoins utilisateurs', () => {
  test('affiche les états vides par défaut', async ({ page }) => {
    await openNeeds(page)

    await expect(page.getByText('Aucun besoin enregistré. Commencez par en ajouter un !')).toBeVisible()
    await expect(page.getByText('Aucun besoin partagé par la communauté pour le moment.')).toBeVisible()
  })

  test('ajoute un besoin personnel', async ({ page }) => {
    await openNeeds(page)

    const besoin = 'Je souhaite trouver des documents sur les protocoles décentralisés'

    await page.getByLabel('Décrivez votre besoin :').fill(besoin)
    await page.getByLabel(/Partager ce besoin avec la communauté/).uncheck()
    await page.getByRole('button', { name: 'Ajouter le besoin' }).click()

    // Le besoin apparaît dans la liste personnelle
    await expect(page.locator('.need-card', { hasText: besoin })).toBeVisible()
    // L'état vide a disparu
    await expect(page.getByText('Aucun besoin enregistré. Commencez par en ajouter un !')).toBeHidden()
  })

  test('partage un besoin avec la communauté', async ({ page }) => {
    await openNeeds(page)

    const besoin = 'Je cherche des recommandations sur la gestion des données personnelles'

    await page.getByLabel('Décrivez votre besoin :').fill(besoin)
    await page.getByLabel(/Partager ce besoin avec la communauté/).check()
    await page.getByRole('button', { name: 'Ajouter le besoin' }).click()

    // Le besoin partagé n'apparaît plus dans "Mes besoins personnels"
    await expect(page.locator('.needs-list .need-card:not(.shared)', { hasText: besoin })).toBeHidden()

    // Il apparaît en revanche dans la section "Besoins partagés par la communauté"
    const sharedCard = page.locator('.need-card.shared', { hasText: besoin })
    await expect(sharedCard).toBeVisible()
    await expect(sharedCard.locator('a', { hasText: 'alice' })).toBeVisible()

    // Les besoins partagés peuvent être synchronisés avec Albert
    await expect(
      page.getByRole('button', { name: 'Synchroniser les besoins partagés' })
    ).toBeVisible()
  })

  test('supprime un besoin personnel', async ({ page }) => {
    await openNeeds(page)

    const besoin = 'Besoin à supprimer'

    await page.getByLabel('Décrivez votre besoin :').fill(besoin)
    await page.getByLabel(/Partager ce besoin avec la communauté/).uncheck()
    await page.getByRole('button', { name: 'Ajouter le besoin' }).click()

    const carte = page.locator('.need-card', { hasText: besoin })
    await expect(carte).toBeVisible()

    // Suppression via le bouton dédié, avec confirmation accessible
    await carte.getByRole('button', { name: 'Supprimer' }).click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Supprimer' }).click()

    await expect(carte).toBeHidden()
    await expect(page.getByText('Aucun besoin enregistré. Commencez par en ajouter un !')).toBeVisible()
    await expect(page.locator('.toast', { hasText: 'Besoin supprimé' })).toBeVisible()
  })

  test('ne permet pas d\'ajouter un besoin vide', async ({ page }) => {
    await openNeeds(page)

    await page.getByRole('button', { name: 'Ajouter le besoin' }).click()

    // Le bouton est soumis mais le champ étant requis, aucun besoin n'est créé
    await expect(page.getByText('Aucun besoin enregistré. Commencez par en ajouter un !')).toBeVisible()
  })

  test('utilise un besoin partagé dans le chat', async ({ page }) => {
    await openNeeds(page)

    const besoin = 'Je cherche des développeurs JavaScript'

    await page.getByLabel('Décrivez votre besoin :').fill(besoin)
    await page.getByLabel(/Partager ce besoin avec la communauté/).check()
    await page.getByRole('button', { name: 'Ajouter le besoin' }).click()

    const carte = page.locator('.need-card.shared', { hasText: besoin })
    await expect(carte).toBeVisible()

    await carte.getByRole('button', { name: 'Utiliser ce besoin' }).click()

    await expect(page).toHaveURL(/\/chat$/)
    await expect(page.locator('.active-need')).toContainText(besoin)
  })
})
