import { test, expect } from '@playwright/test'

test.describe('Navigation et page d\'accueil', () => {
  test('affiche la page d\'accueil avec les liens principaux', async ({ page }) => {
    await page.goto('/')

    await expect(page).toHaveTitle(/Solid-Albert Bridge/)
    await expect(page.getByRole('heading', { level: 2, name: /aimerais-tu voir exister/ })).toBeVisible()

    // La section des fonctionnalités est présente
    await expect(page.getByRole('heading', { name: /Publier sur Solid/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Recherche Sémantique/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Vos Besoins/ })).toBeVisible()

    // Les appels à l'action sont présents
    await expect(page.getByRole('link', { name: 'Accéder à mon Pod' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Commencer le chat RAG' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Mes besoins', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Documenter une expérience' })).toBeVisible()

    // La première brique du plan territorial est visible dès l'accueil.
    const territory = page.getByTestId('home-territory')
    await expect(territory.getByRole('heading', {
      name: 'Et si votre territoire devenait une auberge ?'
    })).toBeVisible()
    await expect(territory.getByRole('link', { name: /J’ai un lieu/ })).toBeVisible()
    await expect(territory.getByRole('link', { name: /Je représente une organisation/ }))
      .toBeVisible()
    await expect(territory.getByRole('link', { name: /Je veux participer/ })).toBeVisible()
  })

  test('permet de naviguer vers les différentes vues via la barre de navigation', async ({ page }) => {
    await page.goto('/')

    const nav = page.locator('header nav')
    await expect(nav.getByRole('link', { name: 'Accueil' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Mon Pod' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Chat RAG' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Mes Besoins' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Découverte' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Carnet', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Auberges', exact: true })).toBeVisible()

    // Vers la vue Pod
    await nav.getByRole('link', { name: 'Mon Pod' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Gestion de mon Pod Solid' })).toBeVisible()

    // Vers la vue Chat
    await nav.getByRole('link', { name: 'Chat RAG' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Chat RAG avec Albert' })).toBeVisible()

    // Vers la vue Besoins
    await nav.getByRole('link', { name: 'Mes Besoins' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Mes Besoins Utilisateurs' })).toBeVisible()

    // Retour à l'accueil
    await nav.getByRole('link', { name: 'Accueil' }).click()
    await expect(page.getByRole('heading', { level: 2, name: /aimerais-tu voir exister/ })).toBeVisible()
  })

  test('affiche un pied de page avec la mention de l\'application', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('Application combinant Solid Protocol et Albert RAG')).toBeVisible()
  })

  test('bascule le thème clair/sombre et mémorise le choix', async ({ page }) => {
    await page.goto('/')

    const html = page.locator('html')
    const initial = await html.getAttribute('data-theme')
    expect(['light', 'dark']).toContain(initial)

    await page.getByRole('button', { name: 'Changer de thème' }).click()

    const expected = initial === 'dark' ? 'light' : 'dark'
    await expect(html).toHaveAttribute('data-theme', expected)

    await page.reload()
    await expect(html).toHaveAttribute('data-theme', expected)
  })

  test('bascule l\'interface en anglais et mémorise le choix', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 2, name: /aimerais-tu voir exister/ })).toBeVisible()

    await page.getByLabel('Langue').selectOption('en')

    await expect(page.getByRole('heading', { level: 2, name: /What would you like to see exist/ })).toBeVisible()
    const nav = page.locator('header nav')
    await expect(nav.getByRole('link', { name: 'Home', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'My Pod', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Discover', exact: true })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.locator('meta[name="description"]'))
      .toHaveAttribute('content', /Publish documents on Solid/)
    await expect(page.locator('link[rel="manifest"]'))
      .toHaveAttribute('href', '/manifest.en.webmanifest')

    // Le choix est conservé après rechargement
    await page.reload()
    await expect(page.getByRole('heading', { level: 2, name: /What would you like to see exist/ })).toBeVisible()

    // Retour au français pour les autres tests / usages
    await page.getByLabel('Language').selectOption('fr')
    await expect(page.getByRole('heading', { level: 2, name: /aimerais-tu voir exister/ })).toBeVisible()
    await expect(page.locator('link[rel="manifest"]'))
      .toHaveAttribute('href', '/manifest.fr.webmanifest')
  })
})
