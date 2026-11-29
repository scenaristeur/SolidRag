import { test, expect } from '@playwright/test'

const ALICE = 'https://alice.example.com/profile/card#me'
const BOB = 'https://bob.example.com/profile/card#me'

async function login (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${ALICE}`)).toBeVisible({ timeout: 5000 })
}

async function switchTo (page, webId) {
  await page.goto('/pod')
  await page.getByLabel('Compte Solid').selectOption(webId)
  await page.getByRole('button', { name: 'Changer de compte' }).click()
  await expect(page.getByText(`Connecté en tant que : ${webId}`)).toBeVisible({ timeout: 5000 })
}

test.describe('Multi-Pod', () => {
  test('change de Pod sans perdre les besoins personnels', async ({ page }) => {
    const personalNeed = 'Besoin personnel à conserver entre deux Pods'

    await login(page)
    await page.goto('/needs')
    await page.getByLabel('Décrivez votre besoin :').fill(personalNeed)
    await page.getByLabel(/Partager ce besoin avec la communauté/).uncheck()
    await page.getByRole('button', { name: 'Ajouter le besoin' }).click()
    await expect(page.locator('.need-card', { hasText: personalNeed })).toBeVisible()

    await switchTo(page, BOB)
    await expect(page.locator('.entry-row', { hasText: 'Public' })).toBeVisible()

    await page.goto('/needs')
    await expect(page.locator('.need-card', { hasText: personalNeed })).toBeVisible()
    await expect(
      page.locator('.need-card.shared', {
        hasText: 'Cherche un développeur Solid pour une médiathèque.'
      })
    ).toBeVisible()

    await switchTo(page, ALICE)
    await page.goto('/needs')
    await expect(page.locator('.need-card', { hasText: personalNeed })).toBeVisible()
    await expect(page.locator('.need-card.shared', { hasText: 'Médiathèque' })).toHaveCount(0)
  })

  test('compare les documents publics de deux Pods', async ({ page }) => {
    await login(page)
    await page.goto('/coherence')

    await page.getByLabel('Comparer plusieurs Pods').check()
    await expect(page.locator('.account-option')).toHaveCount(2)

    await page.getByRole('button', { name: 'Analyser les Pods' }).click()

    const card = page.locator('.coherence-card')
      .filter({ has: page.locator('.badge-same-name') })
      .filter({ hasText: 'needs.md' })
    await expect(card).toBeVisible({ timeout: 15000 })
    await expect(card).toContainText('Pod de Alice')
    await expect(card).toContainText('Pod de Bob Martin')

    await card.getByRole('button', { name: 'Voir' }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })
})
