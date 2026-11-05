import { test, expect } from '@playwright/test'

test.describe('Gestion des besoins utilisateurs', () => {
  test('affiche les états vides par défaut', async ({ page }) => {
    await page.goto('/needs')

    await expect(page.getByText('Aucun besoin enregistré. Commencez par en ajouter un !')).toBeVisible()
    await expect(page.getByText('Aucun besoin partagé par la communauté pour le moment.')).toBeVisible()
  })

  test('ajoute un besoin personnel', async ({ page }) => {
    await page.goto('/needs')

    const besoin = 'Je souhaite trouver des documents sur les protocoles décentralisés'

    await page.getByLabel('Décrivez votre besoin :').fill(besoin)
    await page.getByRole('button', { name: 'Ajouter le besoin' }).click()

    // Le besoin apparaît dans la liste personnelle
    await expect(page.locator('.need-card', { hasText: besoin })).toBeVisible()
    // L'état vide a disparu
    await expect(page.getByText('Aucun besoin enregistré. Commencez par en ajouter un !')).toBeHidden()
  })

  test('partage un besoin avec la communauté', async ({ page }) => {
    await page.goto('/needs')

    const besoin = 'Je cherche des recommandations sur la gestion des données personnelles'

    await page.getByLabel('Décrivez votre besoin :').fill(besoin)
    await page.getByLabel(/Partager ce besoin avec la communauté/).check()
    await page.getByRole('button', { name: 'Ajouter le besoin' }).click()

    // Le besoin partagé n'apparaît plus dans "Mes besoins personnels"
    await expect(page.locator('.needs-list .need-card:not(.shared)', { hasText: besoin })).toBeHidden()

    // Il apparaît en revanche dans la section "Besoins partagés par la communauté"
    await expect(page.locator('.need-card.shared', { hasText: besoin })).toBeVisible()
  })

  test('supprime un besoin personnel', async ({ page }) => {
    await page.goto('/needs')

    const besoin = 'Besoin à supprimer'

    await page.getByLabel('Décrivez votre besoin :').fill(besoin)
    await page.getByRole('button', { name: 'Ajouter le besoin' }).click()

    const carte = page.locator('.need-card', { hasText: besoin })
    await expect(carte).toBeVisible()

    // Suppression via le bouton dédié
    await carte.getByRole('button', { name: 'Supprimer' }).click()

    await expect(carte).toBeHidden()
    await expect(page.getByText('Aucun besoin enregistré. Commencez par en ajouter un !')).toBeVisible()
  })

  test('ne permet pas d\'ajouter un besoin vide', async ({ page }) => {
    await page.goto('/needs')

    await page.getByRole('button', { name: 'Ajouter le besoin' }).click()

    // Le bouton est soumis mais le champ étant requis, aucun besoin n'est créé
    await expect(page.getByText('Aucun besoin enregistré. Commencez par en ajouter un !')).toBeVisible()
  })
})
