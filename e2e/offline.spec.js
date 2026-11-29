import { test, expect } from '@playwright/test'

/**
 * Mode hors ligne opt-in : cache des lectures et file d'attente des écritures.
 * Le mode mock Solid permet de vérifier le rejeu sans Pod réseau.
 */
const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'
const NOTE_URL = 'https://alice.example.com/documents/note-a.md'

async function loginAndOpenDocuments (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })

  await page.locator('.entry-row', { hasText: 'Documents' }).click()
  await expect(page.getByRole('heading', { level: 3, name: /Ressources dans/ })).toBeVisible()
}

async function enableOfflineMode (page) {
  await page.getByLabel('Activer le cache et la file d’attente').check()
  await expect(page.locator('.offline-state')).toContainText('En ligne')
}

async function openResourceActions (page, name) {
  const item = page.locator('.entry-item', { hasText: name })
  await expect(item).toBeVisible()
  await item.getByRole('button', { name: /Actions pour/ }).click()
  await expect(page.getByRole('dialog', { name: /Actions/ })).toBeVisible()
}

async function chooseAction (page, name) {
  const sheet = page.getByRole('dialog', { name: /Actions/ })
  await sheet.getByRole('button', { name, exact: true }).click()
  await expect(sheet).toBeHidden({ timeout: 5000 })
}

test.describe('Mode hors ligne (opt-in)', () => {
  test('lit le cache et rejoue une écriture en attente', async ({ page, context }) => {
    await loginAndOpenDocuments(page)
    await enableOfflineMode(page)
    await expect(page.locator('.offline-status')).toContainText('document(s) en cache')

    await context.setOffline(true)
    await expect(page.locator('.offline-state')).toContainText('Hors ligne')

    // Le listing des Documents reste consultable depuis le cache.
    await expect(page.locator('.entry-item', { hasText: 'note-a.md' })).toBeVisible()
    await expect(page.locator('.entry-item', { hasText: 'hello.txt' })).toBeVisible()

    // Création d'un dossier hors ligne : l'écriture est mise en file.
    await page.getByRole('button', { name: 'Nouveau' }).click()
    const menu = page.getByRole('dialog', { name: 'Créer…' })
    await expect(menu).toBeVisible()
    await menu.getByRole('button', { name: 'Créer un dossier' }).click()
    await expect(page.getByRole('dialog', { name: 'Créer un dossier' })).toBeVisible()
    await page.getByLabel('Nom du dossier :').fill('dossier-hors-ligne')
    await page.getByRole('button', { name: 'Créer le dossier' }).click()

    await expect(page.locator('.offline-status')).toContainText('1 écriture(s) en attente')
    await expect(page.getByRole('button', { name: 'Synchroniser les écritures' })).toBeDisabled()

    await context.setOffline(false)
    await expect(page.getByRole('button', { name: 'Synchroniser les écritures' })).toBeEnabled()
    await page.getByRole('button', { name: 'Synchroniser les écritures' }).click()

    await expect(page.locator('.offline-status')).toContainText('0 écriture(s) en attente')
    await page.getByRole('button', { name: 'Actualiser les conteneurs' }).click()
    await expect(page.locator('.entry-row', { hasText: 'dossier-hors-ligne' })).toBeVisible()
  })

  test('signale un conflit et conserve la version distante', async ({ page, context }) => {
    await loginAndOpenDocuments(page)
    await enableOfflineMode(page)

    // Une base de comparaison volontairement obsolète simule une modification
    // distante du document pendant que le navigateur est hors ligne.
    await page.evaluate(async ({ webId, url }) => {
      const offline = await import('/src/services/offline.js')
      offline.cacheText(webId, url, 'Version distante modifiée')
    }, { webId: MOCK_WEB_ID, url: NOTE_URL })

    await context.setOffline(true)

    await openResourceActions(page, 'note-a.md')
    await chooseAction(page, 'Modifier')
    await expect(page.getByRole('dialog', { name: 'Modifier le document' })).toBeVisible()
    await page.getByLabel('Contenu :').fill('Version locale hors ligne')
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByRole('dialog', { name: 'Modifier le document' })).toBeHidden({ timeout: 5000 })

    await expect(page.locator('.offline-status')).toContainText('1 écriture(s) en attente')

    await context.setOffline(false)
    await page.getByRole('button', { name: 'Synchroniser les écritures' }).click()

    await expect(page.locator('.offline-conflicts')).toContainText('Conflits à résoudre (1)')
    await expect(page.locator('.offline-status')).toContainText('1 écriture(s) en attente')

    await page.locator('.offline-conflict').getByRole('button', { name: 'Conserver la version distante' }).click()
    await expect(page.locator('.offline-conflicts')).toHaveCount(0)
    await expect(page.locator('.offline-status')).toContainText('0 écriture(s) en attente')

    // Le contenu du Pod n'a pas été remplacé par la version locale.
    await openResourceActions(page, 'note-a.md')
    await chooseAction(page, 'Voir le contenu')
    await expect(page.locator('[role="dialog"]')).toContainText('Une idée de film')
  })
})
