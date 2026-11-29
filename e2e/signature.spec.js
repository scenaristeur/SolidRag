import { test, expect } from '@playwright/test'

const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'
const WELCOME_BODY = 'Ravie de découvrir tes projets'

async function login (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
}

async function replyToWelcome (page, { subject, body }) {
  await page.goto('/inbox')
  await page.getByRole('button', { name: 'Répondre' }).click()
  await page.getByLabel('Objet :').fill(subject)
  await page.getByLabel('Message :').fill(body)
  await page.getByRole('button', { name: 'Envoyer le message' }).click()
  await expect(page.locator('.toast', { hasText: 'Message envoyé à spoggy32' }))
    .toBeVisible({ timeout: 5000 })
}

async function replacePublishedKey (page) {
  return page.evaluate(async () => {
    const pair = await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify']
    )
    const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey)
    const profile = JSON.parse(localStorage.getItem('solid-mock-profile'))
    profile.publicKeyJwk = jwk
    localStorage.setItem('solid-mock-profile', JSON.stringify(profile))
  })
}

test.describe('Signature LD des messages', () => {
  test('marque le message de bienvenue comme non signé', async ({ page }) => {
    await login(page)
    await page.goto('/inbox')

    const welcome = page.locator('.thread-message', { hasText: WELCOME_BODY })
    await expect(welcome.locator('.signature-badge'))
      .toHaveClass(/signature-unsigned/)
    await expect(welcome.locator('.signature-badge'))
      .toHaveText('Non signé')
  })

  test('signe un message envoyé et affiche le badge vérifié', async ({ page }) => {
    await login(page)
    const body = 'Message signé E2E avec une clé publiée dans le profil.'
    await replyToWelcome(page, { subject: 'Signature vérifiée', body })

    const sent = page.locator('.thread-message', { hasText: body })
    await expect(sent.locator('.signature-badge'))
      .toHaveClass(/signature-verified/)
    await expect(sent.locator('.signature-badge'))
      .toHaveText('✓ Expéditeur vérifié')

    const profile = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('solid-mock-profile')))
    expect(profile.publicKeyJwk).toMatchObject({ kty: 'EC', crv: 'P-256' })

    const keys = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('solid-message-signing-key-v1')))
    expect(keys[MOCK_WEB_ID].privateJwk.d).toBeTruthy()
  })

  test('signale une clé de vérification absente du profil', async ({ page }) => {
    await login(page)
    const body = 'Message dont la clé publique sera retirée.'
    await replyToWelcome(page, { subject: 'Clé absente', body })

    await page.evaluate(() => {
      const profile = JSON.parse(localStorage.getItem('solid-mock-profile'))
      delete profile.publicKeyJwk
      localStorage.setItem('solid-mock-profile', JSON.stringify(profile))
    })
    await page.getByRole('button', { name: 'Actualiser' }).click()

    const sent = page.locator('.thread-message', { hasText: body })
    await expect(sent.locator('.signature-badge'))
      .toHaveClass(/signature-unknownKey/)
    await expect(sent.locator('.signature-badge'))
      .toHaveText(/Clé de vérification introuvable/)
  })

  test('signale une signature invalide après rotation de la clé publiée', async ({ page }) => {
    await login(page)
    const body = 'Message dont la clé publique sera remplacée.'
    await replyToWelcome(page, { subject: 'Rotation de clé', body })

    await replacePublishedKey(page)
    await page.getByRole('button', { name: 'Actualiser' }).click()

    const sent = page.locator('.thread-message', { hasText: body })
    await expect(sent.locator('.signature-badge'))
      .toHaveClass(/signature-invalid/)
    await expect(sent.locator('.signature-badge'))
      .toHaveText(/Signature invalide/)
  })

  test('refuse l’envoi quand la clé publiée ne correspond pas à la clé locale', async ({ page }) => {
    await login(page)
    await replyToWelcome(page, {
      subject: 'Premier message',
      body: 'Premier message pour créer la paire de clés.'
    })

    await replacePublishedKey(page)
    await page.getByRole('button', { name: 'Répondre' }).first().click()
    await page.getByLabel('Objet :').fill('Envoi refusé')
    await page.getByLabel('Message :').fill('La clé publiée a été remplacée.')
    await page.getByRole('button', { name: 'Envoyer le message' }).click()

    await expect(page.locator('.toast', {
      hasText: /La clé publiée dans votre profil ne correspond pas à la clé locale/
    })).toBeVisible({ timeout: 5000 })
    await expect(page.getByRole('heading', { level: 2, name: /Contacter/ })).toBeVisible()
  })
})
