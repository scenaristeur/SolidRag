import { test, expect } from '@playwright/test'

const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'

async function signIn (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`))
    .toBeVisible({ timeout: 5000 })
}

test.describe('Auberges et relais', () => {
  test('affiche le manifeste et les trois portes d’entrée', async ({ page }) => {
    await page.goto('/auberges')

    await expect(page.getByRole('heading', {
      level: 2,
      name: 'Auberges et relais de l’Autre Monde'
    })).toBeVisible()
    await expect(page.getByRole('heading', {
      name: 'Une fonction sociale avant d’être un bâtiment'
    })).toBeVisible()
    await expect(page.getByText(/aucune auberge n’est notée, classée ni commissionnée/))
      .toBeVisible()
    await expect(page.getByText(/Connectez-vous à votre Pod pour proposer un lieu/))
      .toBeVisible()
  })

  test('publie une contribution et l’affiche dans l’annuaire', async ({ page }) => {
    await signIn(page)
    await page.goto('/auberges?entree=lieu')

    const entries = page.getByTestId('auberges-entries')
    await expect(entries.getByRole('button', { name: /J’ai un lieu/ })).toBeVisible()
    await expect(entries.getByRole('button', {
      name: /Je représente une organisation/
    })).toBeVisible()
    await expect(entries.getByRole('button', { name: /Je veux participer/ })).toBeVisible()

    const form = page.getByTestId('auberges-form')
    await expect(form.getByLabel('Type de contribution')).toHaveValue('lieu')

    await form.getByLabel('Nom du lieu, du projet ou de l’organisation')
      .fill('La Halte des possibles')
    await form.getByLabel('Territoire / commune').fill('Villeurbanne')
    await form.getByLabel('Thématiques (séparées par des virgules)')
      .fill('numérique, jardinage')
    await form.getByLabel('Décrivez ce que vous proposez')
      .fill('Une salle ouverte pour des ateliers et des rencontres.')
    await form.getByLabel('Disponibilités (facultatif)').fill('les samedis')
    await form.getByLabel(/J’accepte que ces informations soient publiées/)
      .check()
    await form.getByRole('button', { name: 'Publier la contribution' }).click()

    await expect(page.getByText('Contribution publiée dans votre annuaire Pod.').first())
      .toBeVisible()
    const card = page.locator('.auberge-card', { hasText: 'La Halte des possibles' })
    await expect(card).toBeVisible()
    await expect(card).toContainText('Villeurbanne')
    await expect(card).toContainText('numérique')
    await expect(card).toContainText('votre Pod')
    await expect(page.getByText(/score|karma|points/i)).toHaveCount(0)
  })

  test('affiche les contributions publiques des amis', async ({ page }) => {
    await signIn(page)
    await page.goto('/auberges')

    const card = page.locator('.auberge-card', {
      hasText: 'La Médiathèque des possibles'
    })
    await expect(card).toBeVisible()
    await expect(card).toContainText('Bob Martin')
    await expect(card).toContainText('Lyon')
    await expect(card).toContainText('Voir la source')
  })
})
