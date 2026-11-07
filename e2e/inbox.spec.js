import { test, expect } from '@playwright/test'

const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'

async function login (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
}

test.describe('Inbox Solid et échanges', () => {
  test('affiche un badge pour les messages non lus', async ({ page }) => {
    await login(page)

    const badge = page.locator('.nav-badge')
    await expect(badge).toHaveText('1', { timeout: 5000 })

    await page.locator('header nav a[href="/inbox"]').click()
    await expect(page.getByRole('heading', { level: 2, name: 'Messages' })).toBeVisible()
    await expect(badge).toBeHidden()

    // Le statut « lu » est mémorisé après rechargement
    await page.reload()
    await expect(page.getByRole('heading', { level: 2, name: 'Messages' })).toBeVisible()
    await expect(page.locator('.nav-badge')).toBeHidden()
  })

  test('affiche les messages reçus', async ({ page }) => {
    await login(page)
    await page.goto('/inbox')

    await expect(page.getByRole('heading', { level: 2, name: 'Messages' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: 'Bienvenue sur le réseau' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'spoggy32' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Répondre' })).toBeVisible()
  })

  test('répond à un message via l\'inbox', async ({ page }) => {
    await login(page)
    await page.goto('/inbox')

    await page.getByRole('button', { name: 'Répondre' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Contacter spoggy32' })).toBeVisible()

    await page.getByLabel('Objet :').fill('Échange de projets')
    await page.getByLabel('Message :').fill('Bonjour, discutons de nos projets respectifs.')
    await page.getByRole('button', { name: 'Envoyer le message' }).click()

    await expect(page.locator('.toast', { hasText: 'Message envoyé à spoggy32' }))
      .toBeVisible({ timeout: 5000 })
    await expect(page.getByRole('heading', { level: 2, name: 'Contacter spoggy32' })).toBeHidden()

    // L'inbox est rechargée et affiche le nouveau message dans le fil
    await expect(page.getByRole('heading', { level: 3, name: 'Échange de projets' }))
      .toBeVisible({ timeout: 5000 })
    await expect(page.getByText('2 message(s)')).toBeVisible()

    // Le message contient le lien vers la ressource concernée (le message initial)
    const thread = page.locator('.inbox-thread', { hasText: 'Échange de projets' })
    await expect(thread.locator('.resource-card a'))
      .toHaveAttribute('href', 'https://alice.example.com/inbox/message-bienvenue.md')
  })

  test('permet de contacter l\'auteur d\'un besoin partagé', async ({ page }) => {
    await login(page)
    await page.goto('/needs')

    const besoin = 'Je cherche un partenaire pour un projet de film'

    await page.getByLabel('Décrivez votre besoin :').fill(besoin)
    await page.getByLabel(/Partager ce besoin avec la communauté/).check()
    await page.getByRole('button', { name: 'Ajouter le besoin' }).click()

    const carte = page.locator('.need-card.shared', { hasText: besoin })
    await expect(carte).toBeVisible()
    await carte.getByRole('button', { name: 'Contacter' }).click()

    await expect(page.getByRole('heading', { level: 2, name: /Contacter/ })).toBeVisible()
    await page.getByRole('button', { name: 'Annuler' }).click()
    await expect(page.getByRole('heading', { level: 2, name: /Contacter/ })).toBeHidden()
  })
})
