import { test, expect } from '@playwright/test'

test.describe('Navigation et page d\'accueil', () => {
  test('affiche la page d\'accueil avec les liens principaux', async ({ page }) => {
    await page.goto('/')

    await expect(page).toHaveTitle(/Solid-Albert Bridge/)
    await expect(page.getByRole('heading', { level: 2, name: /Bienvenue sur Solid-Albert Bridge/ })).toBeVisible()

    // La section des fonctionnalités est présente
    await expect(page.getByRole('heading', { name: /Publier sur Solid/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Recherche Sémantique/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Vos Besoins/ })).toBeVisible()

    // Les trois boutons d'appel à l'action sont présents
    await expect(page.getByRole('link', { name: 'Accéder à mon Pod' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Commencer le chat RAG' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Mes besoins', exact: true })).toBeVisible()
  })

  test('permet de naviguer vers les différentes vues via la barre de navigation', async ({ page }) => {
    await page.goto('/')

    const nav = page.locator('header nav')
    await expect(nav.getByRole('link', { name: 'Accueil' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Mon Pod' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Chat RAG' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Mes Besoins' })).toBeVisible()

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
    await expect(page.getByRole('heading', { level: 2, name: /Bienvenue sur Solid-Albert Bridge/ })).toBeVisible()
  })

  test('affiche un pied de page avec la mention de l\'application', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('Application combinant Solid Protocol et Albert RAG')).toBeVisible()
  })
})
