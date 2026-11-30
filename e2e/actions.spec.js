import { test, expect } from '@playwright/test'

async function login (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText('Connecté en tant que : https://alice.example.com/profile/card#me'))
    .toBeVisible({ timeout: 5000 })
}

test.describe('Actions sur le Pod', () => {
  test('la palette liste les verbes, filtre et navigue vers la vue adaptée', async ({ page }) => {
    await page.goto('/')

    await page.getByTestId('command-palette-open').click()
    const palette = page.getByRole('dialog', { name: 'Que veux-tu faire ?' })
    await expect(palette).toBeVisible()

    await expect(palette.getByRole('button', { name: /Publier/ })).toBeVisible()
    await expect(palette.getByRole('button', { name: /Trouver une personne/ })).toBeVisible()
    await expect(palette.getByRole('button', { name: /Apprendre auprès de quelqu’un/ })).toBeVisible()
    await expect(palette.getByRole('button', { name: /Brainstormer/ })).toBeVisible()

    await palette.getByRole('searchbox').fill('explorer')
    await expect(palette.getByRole('button', { name: /Explorer le sujet/ })).toBeVisible()
    await expect(palette.getByRole('button', { name: /Publier/ })).toHaveCount(0)

    await palette.getByRole('button', { name: /Explorer le sujet/ }).click()
    await expect(page).toHaveURL(/\/search$/)
    await expect(palette).toBeHidden()
  })

  test('la palette se ferme avec Échap', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('command-palette-open').click()

    const palette = page.getByRole('dialog', { name: 'Que veux-tu faire ?' })
    await expect(palette).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(palette).toBeHidden()
  })

  test('l’accueil affiche les verbes comme appel à l’action principal', async ({ page }) => {
    await page.goto('/')

    const hero = page.getByTestId('home-actions')
    await expect(hero.getByRole('heading', { name: 'Que veux-tu faire ?' })).toBeVisible()
    await expect(hero.getByText(/Choisis un verbe/)).toBeVisible()
    await expect(hero.locator('.action-card')).toHaveCount(7)
    await expect(hero.getByRole('link', { name: /Publier/ })).toBeVisible()
    await expect(hero.getByRole('link', { name: /Trouver une personne/ })).toBeVisible()
    await expect(hero.getByText(/Publier une ressource sur votre Pod/)).toBeVisible()

    await hero.getByRole('link', { name: /Explorer le sujet/ }).click()
    await expect(page).toHaveURL(/\/search$/)
  })

  test('le lanceur de l’en-tête porte le libellé du système', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByTestId('command-palette-open'))
      .toHaveText(/Que veux-tu faire \?/)
  })

  test('la barre contextuelle permet de discuter avec l’auteur d’une ressource', async ({ page }) => {
    await page.route('**/v1/search', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [{
          score: 0.9,
          chunk: {
            content: '---\nname: Recherche test\nuri: https://spoggy32.solidcommunity.net/public/recherche.md\nauthor: https://spoggy32.solidcommunity.net/profile/card#me\n---\n\nUn contenu trouvé par la recherche.'
          }
        }]
      })
    }))

    await login(page)
    await page.goto('/search')
    await page.getByLabel('Rechercher un fichier ou un contenu…').fill('note')
    await page.getByRole('button', { name: 'Rechercher' }).click()

    const contentCard = page.locator('.result-card', { hasText: 'Recherche test' })
    await contentCard.getByRole('button', { name: 'Voir' }).click()

    const viewer = page.getByRole('dialog', { name: 'Recherche test' })
    const bar = viewer.getByTestId('action-bar')
    await expect(bar.getByRole('button', { name: 'Discuter' })).toBeVisible()
    await bar.getByRole('button', { name: 'Discuter' }).click()

    await expect(page.getByRole('heading', { level: 2, name: 'Contacter spoggy32' })).toBeVisible()
  })
})
