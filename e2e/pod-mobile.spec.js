import { test, expect } from '@playwright/test'

test.use({ viewport: { width: 390, height: 844 } })

const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'

async function loginAndOpenDocuments (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
  await page.locator('.entry-row', { hasText: 'Documents' }).click()
  await expect(page.getByRole('heading', { level: 3, name: /Ressources dans/ })).toBeVisible()
}

test.describe('Navigateur de Pod mobile', () => {
  test('utilise le bouton flottant et le menu d\'actions', async ({ page }) => {
    await loginAndOpenDocuments(page)

    // Sur mobile, le bouton principal est le FAB, pas le bouton desktop.
    await expect(page.locator('.fab')).toBeVisible()
    await expect(page.locator('.desktop-new')).toBeHidden()

    await page.locator('.fab').click()
    const menu = page.getByRole('dialog', { name: 'Créer…' })
    await expect(menu).toBeVisible()

    await menu.getByRole('button', { name: 'Créer un dossier' }).click()
    const folderDialog = page.getByRole('dialog', { name: 'Créer un dossier' })
    await expect(folderDialog).toBeVisible()
    await folderDialog.getByRole('button', { name: 'Annuler' }).click()
    await expect(folderDialog).toBeHidden()
  })

  test('ouvre les actions d\'une ressource en bottom sheet', async ({ page }) => {
    await loginAndOpenDocuments(page)

    const item = page.locator('.entry-item', { hasText: 'hello.txt' })
    await item.getByRole('button', { name: /Actions pour/ }).click()

    const actions = page.getByRole('dialog', { name: /Actions/ })
    await expect(actions).toBeVisible()
    await expect(actions.getByRole('button', { name: 'Voir le contenu' })).toBeVisible()
    await expect(actions.getByRole('button', { name: 'Supprimer' })).toBeVisible()

    await actions.getByRole('button', { name: 'Voir le contenu' }).click()
    const viewer = page.getByRole('dialog', { name: 'hello.txt', exact: true })
    await expect(viewer).toBeVisible()
    await expect(viewer.locator('.viewer-content')).toContainText('Bonjour depuis le Pod')

    await page.keyboard.press('Escape')
    await expect(viewer).toBeHidden()
  })

  test('propose le tri, la vue grille et la sélection sur mobile', async ({ page }) => {
    await loginAndOpenDocuments(page)

    await expect(page.getByLabel('Trier par')).toBeVisible()

    await page.getByRole('button', { name: 'Vue grille' }).click()
    await expect(page.locator('.entry-list.grid-view')).toBeVisible()

    await page.getByRole('button', { name: 'Sélectionner des ressources' }).click()
    await expect(page.locator('.selection-bar')).toBeVisible()

    const item = page.locator('.entry-item', { hasText: 'hello.txt' })
    await item.locator('.entry-row').click()
    await expect(page.locator('.selection-bar')).toContainText('1 sélectionnée')
  })
})
