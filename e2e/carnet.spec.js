import { test, expect } from '@playwright/test'

const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'

async function openCarnet (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`))
    .toBeVisible({ timeout: 5000 })
  await page.goto('/carnet')
  await expect(page.getByRole('heading', { level: 2, name: 'Ce qui est possible, déjà là' }))
    .toBeVisible()
}

test.describe('Carnet des possibles', () => {
  test('affiche le garde-fou et agrège les sources du Pod', async ({ page }) => {
    await openCarnet(page)

    await expect(page.getByText(/Les signatures prouvent l’auteur, jamais le mérite/))
      .toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: 'Envies et besoins' }))
      .toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: 'Capacités' }))
      .toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: 'Réalisations' }))
      .toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: 'Disponibilités' }))
      .toBeVisible()
  })

  test('ajoute un possible puis le révèle avec le verbe dédié', async ({ page }) => {
    await openCarnet(page)

    const add = page.getByTestId('carnet-add')
    await add.getByLabel('Décrivez le possible')
      .fill('un atelier de réparation de vélos')
    await add.getByLabel('Disponibilité (facultatif)')
      .fill('les samedis')
    await add.getByRole('button', { name: 'Ajouter au carnet' }).click()

    await expect(page.getByText('Possible ajouté au carnet.').first()).toBeVisible()
    await expect(page.locator('.carnet-card', {
      hasText: 'un atelier de réparation de vélos'
    })).toBeVisible()

    const reveal = page.getByTestId('carnet-reveal')
    await reveal.getByLabel('Sujet à révéler').fill('atelier vélo')
    await reveal.getByRole('button', { name: 'Révéler', exact: true }).click()

    await expect(reveal.getByRole('heading', {
      name: /Possibles autour de « atelier vélo »/
    })).toBeVisible()
    await expect(reveal.locator('.suggestion-card', {
      hasText: 'un atelier de réparation de vélos'
    })).toBeVisible()
  })

  test('documente une expérience sans bilan de contribution', async ({ page }) => {
    await openCarnet(page)

    const experience = page.getByTestId('carnet-experience')
    await experience.getByLabel('Question d’entrée')
      .fill('Une fête de quartier ?')
    await experience.getByLabel('Lieu').fill('Lyon')
    await experience.getByLabel('Ce qui s’est passé')
      .fill('Nous avons organisé une fête dans la rue.')
    await experience.getByRole('button', { name: 'Publier la réalisation' }).click()

    await expect(experience.locator('.experience-success'))
      .toContainText('Réalisation publiée sur votre Pod et ajoutée au carnet.')
    await expect(experience.getByRole('link', { name: 'Ouvrir la réalisation' }))
      .toBeVisible()
    await expect(page.getByText('Une fête de quartier ?').first()).toBeVisible()
    await expect(page.getByText(/score|karma|points/i)).toHaveCount(0)
  })
})
