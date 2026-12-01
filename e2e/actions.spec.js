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
    await expect(palette.getByRole('button', { name: /Révéler les possibles/ })).toBeVisible()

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

  test('la palette garde le focus dans le dialogue et le restitue', async ({ page }) => {
    await page.goto('/')
    const launcher = page.getByTestId('command-palette-open')
    await launcher.click()

    const palette = page.getByRole('dialog', { name: 'Que veux-tu faire ?' })
    await expect(palette.getByRole('searchbox')).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(palette.getByRole('button').last()).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(palette.getByRole('searchbox')).toBeFocused()

    await page.keyboard.press('Escape')
    await expect(palette).toBeHidden()
    await expect(launcher).toBeFocused()
  })

  test('l’accueil affiche les verbes comme appel à l’action principal', async ({ page }) => {
    await page.goto('/')

    const hero = page.getByTestId('home-actions')
    await expect(hero.getByRole('heading', { name: 'Que veux-tu faire ?' })).toBeVisible()
    await expect(hero.getByText(/Choisis un verbe/)).toBeVisible()
    await expect(hero.locator('.action-card')).toHaveCount(8)
    await expect(hero.getByRole('link', { name: /Publier/ })).toBeVisible()
    await expect(hero.getByRole('link', { name: /Trouver une personne/ })).toBeVisible()
    await expect(hero.getByRole('link', { name: /Révéler les possibles/ })).toBeVisible()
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

  test('le visualiseur masque les verbes personnels et envoie « apprendre » à la découverte', async ({ page }) => {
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
    await page.locator('.result-card', { hasText: 'Recherche test' })
      .getByRole('button', { name: 'Voir' }).click()

    const bar = page.getByRole('dialog', { name: 'Recherche test' }).getByTestId('action-bar')
    await expect(bar.getByRole('button', { name: 'Publier' })).toHaveCount(0)
    await expect(bar.getByRole('button', { name: 'Réfléchir' })).toHaveCount(0)
    await bar.getByRole('button', { name: /Apprendre auprès de/ }).click()

    await expect(page).toHaveURL(/\/discover\?notion=/)
    await expect(page.getByTestId('learn-panel').getByRole('textbox'))
      .toHaveValue('Recherche test')
  })

  test('la découverte exécute « trouver une personne » avec les amis du profil', async ({ page }) => {
    await login(page)
    await page.goto('/discover')

    const panel = page.getByTestId('learn-panel')
    await panel.getByRole('textbox').fill('JavaScript')
    await panel.getByRole('button', { name: 'Trouver une personne' }).click()

    await expect(panel.getByText(/Résultats pour « JavaScript »/)).toBeVisible()
    await expect(panel.getByText(/Trouver une personne/)).toBeVisible()
  })

  test('le chat enregistre une réflexion sur le Pod', async ({ page }) => {
    await login(page)
    await page.goto('/chat')

    await page.getByLabel('Votre question').fill('Une idée à garder')
    await page.getByRole('button', { name: 'Réfléchir' }).click()

    await expect(page.getByText('Réflexion enregistrée sur votre Pod.')).toBeVisible()
  })

  test('le chat pré-remplit le brainstorm depuis une ressource', async ({ page }) => {
    await login(page)
    await page.goto('/chat?topicUrl=https%3A%2F%2Falice.example.com%2Fpublic%2Fbrainstorm.md&topic=Solid')

    const panel = page.getByTestId('brainstorm-panel')
    await expect(panel.getByRole('textbox', { name: 'Ressource à observer (URL)' }))
      .toHaveValue('https://alice.example.com/public/brainstorm.md')
    await expect(panel.getByRole('textbox', { name: 'Première idée (facultatif)' }))
      .toHaveValue('Solid')
  })
})
