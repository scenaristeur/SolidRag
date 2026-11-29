import { test, expect } from '@playwright/test'

const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'

function seconds (iso) {
  return Math.floor(new Date(iso).getTime() / 1000)
}

const ALBERT_DOCUMENTS = [
  {
    id: 1,
    name: 'up-to-date.md',
    created: seconds('2026-01-02T10:05:00.000Z'),
    size: 100
  },
  {
    id: 2,
    name: 'outdated.md',
    created: seconds('2026-01-01T10:00:00.000Z'),
    size: 100
  },
  {
    id: 3,
    name: 'orphan.md',
    created: seconds('2026-01-02T10:05:00.000Z'),
    size: 10
  }
]

async function login (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
}

async function mockAlbert (page) {
  await page.route('**/v1/documents**', async (route) => {
    const request = route.request()
    const url = request.url()

    if (request.method() === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: ALBERT_DOCUMENTS })
      })
    }

    if (url.includes('/unpublish')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ deleted_document_ids: [] })
      })
    }

    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ id: 99 })
    })
  })
}

test.describe('État de l\'index Albert', () => {
  test('affiche les fichiers à jour, obsolètes et manquants', async ({ page }) => {
    await mockAlbert(page)
    await login(page)
    await page.goto('/index')

    await expect(page.getByRole('heading', { level: 2, name: 'État de l’index Albert' })).toBeVisible()

    await expect(page.locator('.summary-card.ok strong')).toHaveText('1')
    await expect(page.locator('.summary-card.warn strong')).toHaveText('1')
    await expect(page.locator('.summary-card.missing strong')).toHaveText('2')

    const row = (name) => page.locator('.file-row', { hasText: name })

    await expect(row('up-to-date.md').locator('.badge')).toHaveText('À jour')
    await expect(row('outdated.md').locator('.badge')).toHaveText('Obsolète')
    await expect(row('missing.md').locator('.badge')).toHaveText('Non indexé')
    await expect(row('projet.md').locator('.badge')).toHaveText('Non indexé')
    await expect(row('needs.md').locator('.badge')).toHaveText('Vide')

    // Les documents présents dans Albert mais absents du dossier public
    // ne doivent pas apparaître dans la page Index.
    await expect(page.getByText('orphan.md')).toBeHidden()
  })

  test('réindexe tout le dossier public', async ({ page }) => {
    await mockAlbert(page)
    await login(page)
    await page.goto('/index')

    await page.getByRole('button', { name: 'Réindexer tout le dossier public' }).click()

    await expect(page.locator('.toast', { hasText: '4 fichier(s) réindexé(s)' }))
      .toBeVisible({ timeout: 10000 })

    // Après réindexation, le hash du contenu prime sur les dates Albert.
    const row = (name) => page.locator('.file-row', { hasText: name })
    await expect(row('outdated.md').locator('.badge')).toHaveText('À jour')
  })

  test('réindexe uniquement un sous-dossier public', async ({ page }) => {
    await mockAlbert(page)
    await login(page)
    await page.goto('/index')

    await page.getByLabel('Dossier à réindexer').selectOption({ label: 'projets' })
    await page.getByRole('button', { name: 'Réindexer ce dossier' }).click()

    await expect(page.locator('.toast', {
      hasText: '1 fichier(s) réindexé(s) dans projets'
    })).toBeVisible({ timeout: 10000 })
  })

  test('enregistre et efface l’historique des réindexations', async ({ page }) => {
    await mockAlbert(page)
    await login(page)
    await page.goto('/index')

    await expect(page.getByText('Aucune réindexation enregistrée.')).toBeVisible()

    await page.getByRole('button', { name: 'Réindexer tout le dossier public' }).click()
    await expect(page.locator('.toast', { hasText: '4 fichier(s) réindexé(s)' }))
      .toBeVisible({ timeout: 10000 })

    const entry = page.locator('.history-entry').first()
    await expect(entry).toContainText('Manuelle')
    await expect(entry).toContainText('4 fichier(s) réindexé(s), 0 échec(s)')

    await page.getByRole('button', { name: 'Effacer l’historique' }).click()
    const dialog = page.getByRole('alertdialog')
    await dialog.getByRole('button', { name: 'Effacer l’historique' }).click()
    await expect(page.getByText('Aucune réindexation enregistrée.')).toBeVisible()
  })

  test('réindexe automatiquement les fichiers obsolètes quand l’option est activée', async ({ page }) => {
    await mockAlbert(page)
    await login(page)
    await page.goto('/index')

    await page.getByLabel('Réindexer au chargement si l’index est obsolète').check()
    await page.getByLabel('Intervalle minimal (minutes)').fill('15')

    await page.reload()

    await expect(page.locator('.toast', {
      hasText: 'Index obsolète : 3 fichier(s) réindexé(s) automatiquement.'
    })).toBeVisible({ timeout: 10000 })

    const entry = page.locator('.history-entry').first()
    await expect(entry).toContainText('Planifiée')
    await expect(entry).toContainText('3 fichier(s) réindexé(s), 0 échec(s)')
  })
})
