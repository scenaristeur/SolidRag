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

  test('signale puis bloque localement un expéditeur', async ({ page }) => {
    await login(page)
    await page.goto('/inbox')

    await page.getByRole('button', { name: 'Signaler' }).click()
    await expect(page.locator('.toast', {
      hasText: 'Message signalé localement.'
    })).toBeVisible()
    await expect(page.locator('.thread-message').getByRole('button', {
      name: 'Signalé',
      exact: true
    })).toBeDisabled()

    await page.locator('.thread-message').getByRole('button', { name: 'Bloquer' }).click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toContainText('Les messages de spoggy32 seront masqués')
    await dialog.getByRole('button', { name: 'Bloquer' }).click()

    await expect(page.getByText('Aucun message pour le moment.')).toBeVisible()
    const blocked = page.locator('.blocked-senders')
    await expect(blocked).toContainText('Expéditeurs bloqués')
    await expect(blocked).toContainText('spoggy32')

    await blocked.getByRole('button', { name: 'Débloquer' }).click()
    await expect(page.getByRole('heading', {
      level: 3,
      name: 'Bienvenue sur le réseau'
    })).toBeVisible()
  })

  test('refuse un message trop long dans le formulaire', async ({ page }) => {
    await login(page)
    await page.goto('/needs')

    await page.getByLabel('Décrivez votre besoin :')
      .fill('Je cherche un partenaire pour un projet de film')
    await page.getByLabel(/Partager ce besoin avec la communauté/).check()
    await page.getByRole('button', { name: 'Ajouter le besoin' }).click()
    await page.locator('.need-card.shared').getByRole('button', { name: 'Contacter' }).click()

    await page.getByLabel('Message :').fill('x'.repeat(4001))

    await expect(page.getByText('4001/4000 caractères')).toBeVisible()
    await expect(page.getByText('Le message ne doit pas dépasser 4000 caractères.'))
      .toBeVisible()
    await expect(page.getByRole('button', { name: 'Envoyer le message' })).toBeDisabled()
  })

  test('refuse un envoi quand la fenêtre locale est pleine', async ({ page }) => {
    await page.addInitScript(() => {
      const now = Date.now()
      localStorage.setItem('solid-inbox-send-window', JSON.stringify(
        Array.from({ length: 10 }, () => now)
      ))
    })

    await login(page)
    await page.goto('/needs')

    await page.getByLabel('Décrivez votre besoin :')
      .fill('Je cherche un partenaire pour un projet de film')
    await page.getByLabel(/Partager ce besoin avec la communauté/).check()
    await page.getByRole('button', { name: 'Ajouter le besoin' }).click()
    await page.locator('.need-card.shared').getByRole('button', { name: 'Contacter' }).click()

    await page.getByLabel('Message :').fill('Bonjour, discutons de ce projet.')

    await expect(page.getByText(/Limite atteinte : 10 messages/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Envoyer le message' })).toBeDisabled()
  })
})
