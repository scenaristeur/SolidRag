import { test, expect } from '@playwright/test'

/**
 * Vérifie que les vues principales sont réellement utilisables en anglais,
 * en espagnol et en allemand. Le choix de langue est mémorisé dans
 * localStorage : on le pose une fois depuis l'accueil, puis on navigue
 * normalement.
 */
const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'

async function switchToLocale (page, locale) {
  await page.goto('/')
  await page.getByLabel('Langue').selectOption(locale)
  await expect(page.locator('html')).toHaveAttribute('lang', locale)
}

async function switchToEnglish (page) {
  await switchToLocale(page, 'en')
}

async function switchToSpanish (page) {
  await switchToLocale(page, 'es')
}

async function switchToGerman (page) {
  await switchToLocale(page, 'de')
}

async function signIn (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Sign in with Solid' }).click()
  await expect(page.getByText(`Signed in as: ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
}

test.describe('Interface anglaise', () => {
  test('affiche la page d\'accueil en anglais', async ({ page }) => {
    await switchToEnglish(page)

    await expect(page.getByRole('heading', { level: 2, name: /What would you like to see exist/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: '✨ Publish on Solid' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '🔍 Semantic Search' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '🗣️ Your Needs' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open my Pod' })).toBeVisible()
  })

  test('affiche l\'écran de connexion du Pod en anglais', async ({ page }) => {
    await switchToEnglish(page)
    await page.goto('/pod')

    await expect(page.getByRole('heading', { level: 2, name: 'Manage my Solid Pod' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: 'Sign in to your Pod' })).toBeVisible()
    await expect(page.getByLabel('WebID')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign in with Solid' })).toBeVisible()
  })

  test('affiche le panneau du Pod connecté en anglais', async ({ page }) => {
    await switchToEnglish(page)
    await signIn(page)

    await expect(page.getByText(`Signed in as: ${MOCK_WEB_ID}`)).toBeVisible()
    await expect(page.getByLabel('Solid account')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Switch account' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'New' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Refresh containers' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: 'Containers', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'New' }).click()
    const menu = page.getByRole('dialog', { name: 'Create…' })
    await expect(menu).toBeVisible()
    await expect(menu.getByRole('button', { name: 'Create a new document' })).toBeVisible()
    await menu.getByRole('button', { name: 'Cancel' }).click()
  })

  test('affiche la comparaison multi-Pod en anglais', async ({ page }) => {
    await switchToEnglish(page)
    await signIn(page)
    await page.goto('/coherence')

    await expect(page.getByRole('heading', { level: 2, name: 'Pod coherence' })).toBeVisible()
    await expect(page.getByLabel('Compare multiple Pods')).toBeVisible()

    await page.getByLabel('Compare multiple Pods').check()
    await expect(page.getByRole('button', { name: 'Analyze Pods' })).toBeVisible()
    await expect(page.locator('.account-option')).toHaveCount(2)
  })

  test('affiche le chat en anglais', async ({ page }) => {
    await switchToEnglish(page)
    await page.goto('/chat')

    await expect(page.getByRole('heading', { level: 2, name: 'RAG Chat with Albert' })).toBeVisible()
    await expect(page.getByText(/Hello! I am your RAG assistant/)).toBeVisible()
    await expect(page.getByLabel('Relevance', { exact: true })).toHaveValue('extended')
    await expect(page.getByLabel('Method')).toHaveValue('hybrid')
    await expect(page.getByLabel('Documents')).toHaveValue('5')
    await expect(page.getByPlaceholder('Ask your question...')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled()
    await expect(page.getByRole('heading', { level: 3, name: 'How does it work?' })).toBeVisible()

    await page.getByRole('button', { name: 'Filters' }).click()
    await expect(page.getByLabel('Author (WebID)')).toBeVisible()
    await expect(page.getByLabel('Document URI')).toBeVisible()
    await expect(page.getByLabel('Date')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Reset' })).toBeVisible()
  })

  test('affiche la page des besoins en anglais', async ({ page }) => {
    await switchToEnglish(page)
    await page.goto('/needs')

    await expect(page.getByRole('heading', { level: 2, name: 'My User Needs' })).toBeVisible()
    await expect(page.getByText('Sign in to your Pod to save and share your needs.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
  })

  test('affiche le formulaire des besoins connecté en anglais', async ({ page }) => {
    await switchToEnglish(page)
    await signIn(page)
    await page.goto('/needs')

    await expect(page.getByRole('heading', { level: 2, name: 'My User Needs' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: 'Add a new need' })).toBeVisible()
    await expect(page.getByLabel('Describe your need:')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add need' })).toBeVisible()
    await expect(page.getByText('No needs saved yet. Start by adding one!')).toBeVisible()
    await expect(page.getByText('No shared needs from the community yet.')).toBeVisible()
  })

  test('affiche la découverte des amis en anglais', async ({ page }) => {
    await switchToEnglish(page)
    await signIn(page)
    await page.goto('/discover')

    await expect(page.getByRole('heading', { level: 2, name: 'Discover' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Refresh discovery' })).toBeVisible()
    await expect(page.locator('.friend-card')).toContainText('Bob Martin')
    await expect(page.locator('.friend-card')).toContainText('Skills:')
    await expect(page.getByText('My skills:')).toBeVisible()
    await expect(page.getByRole('heading', {
      level: 3,
      name: 'Needs shared by your friends (1)'
    })).toBeVisible()
    await expect(page.getByRole('heading', {
      level: 3,
      name: 'Resources published by your friends (2)'
    })).toBeVisible()
    await expect(page.locator('.need-card')).toContainText('médiathèque')
  })
})

test.describe('Interface espagnole', () => {
  test('affiche la page d’accueil en espagnol', async ({ page }) => {
    await switchToSpanish(page)

    await expect(page.getByRole('heading', { level: 2, name: /Qué te gustaría ver existir/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: '✨ Publicar en Solid' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '🔍 Búsqueda semántica' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '🗣️ Tus necesidades' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Acceder a mi Pod' })).toBeVisible()
    await expect(page.getByLabel('Idioma')).toHaveValue('es')
    await expect(page.locator('link[rel="manifest"]'))
      .toHaveAttribute('href', '/manifest.es.webmanifest')
  })

  test('affiche le Pod et le chat en espagnol', async ({ page }) => {
    await switchToSpanish(page)
    await page.goto('/pod')

    await expect(page.getByRole('heading', { level: 2, name: 'Gestión de mi Pod Solid' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: 'Inicia sesión en tu Pod' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Iniciar sesión con Solid' })).toBeVisible()

    await page.getByRole('button', { name: 'Iniciar sesión con Solid' }).click()
    await expect(page.getByText(`Sesión iniciada como: ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
    await expect(page.getByLabel('Cuenta Solid')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Cambiar de cuenta' })).toBeVisible()

    await page.goto('/chat')
    await expect(page.getByRole('heading', { level: 2, name: 'Chat RAG con Albert' })).toBeVisible()
    await expect(page.getByPlaceholder('Escribe tu pregunta...')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Enviar' })).toBeDisabled()
  })

  test('affiche les besoins et la comparaison multi-Pod en espagnol', async ({ page }) => {
    await switchToSpanish(page)
    await page.goto('/pod')
    await page.getByRole('button', { name: 'Iniciar sesión con Solid' }).click()
    await expect(page.getByText(`Sesión iniciada como: ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })

    await page.goto('/needs')
    await expect(page.getByRole('heading', { level: 2, name: 'Mis necesidades de usuario' })).toBeVisible()
    await expect(page.getByLabel('Describe tu necesidad:')).toBeVisible()

    await page.goto('/coherence')
    await expect(page.getByRole('heading', { level: 2, name: 'Coherencia del Pod' })).toBeVisible()
    await page.getByLabel('Comparar varios Pods').check()
    await expect(page.getByRole('button', { name: 'Analizar los Pods' })).toBeVisible()
    await expect(page.locator('.account-option')).toHaveCount(2)
  })
})

test.describe('Interface allemande', () => {
  test('affiche la page d’accueil en allemand', async ({ page }) => {
    await switchToGerman(page)

    await expect(page.getByRole('heading', { level: 2, name: /Was möchtest du in deiner Welt entstehen sehen/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: '✨ In Solid veröffentlichen' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '🔍 Semantische Suche' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '🗣️ Ihre Bedürfnisse' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Meinen Pod öffnen' })).toBeVisible()
    await expect(page.getByLabel('Sprache')).toHaveValue('de')
    await expect(page.locator('link[rel="manifest"]'))
      .toHaveAttribute('href', '/manifest.de.webmanifest')
  })

  test('affiche le Pod et le chat en allemand', async ({ page }) => {
    await switchToGerman(page)
    await page.goto('/pod')

    await expect(page.getByRole('heading', { level: 2, name: 'Verwaltung meines Solid-Pods' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: 'Melden Sie sich bei Ihrem Pod an' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Mit Solid anmelden' })).toBeVisible()

    await page.getByRole('button', { name: 'Mit Solid anmelden' }).click()
    await expect(page.getByText(`Angemeldet als: ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
    await expect(page.getByLabel('Solid-Konto')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Konto wechseln' })).toBeVisible()

    await page.goto('/chat')
    await expect(page.getByRole('heading', { level: 2, name: 'RAG-Chat mit Albert' })).toBeVisible()
    await expect(page.getByPlaceholder('Schreiben Sie Ihre Frage...')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Senden' })).toBeDisabled()
  })

  test('affiche les besoins et la comparaison multi-Pod en allemand', async ({ page }) => {
    await switchToGerman(page)
    await page.goto('/pod')
    await page.getByRole('button', { name: 'Mit Solid anmelden' }).click()
    await expect(page.getByText(`Angemeldet als: ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })

    await page.goto('/needs')
    await expect(page.getByRole('heading', { level: 2, name: 'Meine Bedürfnisse' })).toBeVisible()
    await expect(page.getByLabel('Beschreiben Sie Ihr Bedürfnis:')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Bedürfnis hinzufügen' })).toBeVisible()

    await page.goto('/coherence')
    await expect(page.getByRole('heading', { level: 2, name: 'Pod-Kohärenz' })).toBeVisible()
    await page.getByLabel('Mehrere Pods vergleichen').check()
    await expect(page.getByRole('button', { name: 'Pods analysieren' })).toBeVisible()
    await expect(page.locator('.account-option')).toHaveCount(2)
  })
})
