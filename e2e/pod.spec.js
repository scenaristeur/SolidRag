import { test, expect } from '@playwright/test'

/**
 * Tests E2E de la gestion du Pod Solid.
 * L'instance Vite des tests tourne avec VITE_SOLID_MOCK=1 : le service Solid
 * fournit des données simulées (Pod factice "alice.example.com") sans
 * redirection OIDC vers un provider externe.
 */
const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'

test.describe('Gestion du Pod Solid', () => {
  test('affiche l\'écran de connexion quand on n\'est pas connecté', async ({ page }) => {
    await page.goto('/pod')

    await expect(page.getByRole('heading', { level: 2, name: 'Gestion de mon Pod Solid' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Se connecter avec Solid' })).toBeVisible()
  })

  test('se connecte et affiche le panneau de gestion', async ({ page }) => {
    await page.goto('/pod')

    await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()

    // Le login mock connecte immédiatement sans redirection externe
    await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })

    await expect(page.getByRole('button', { name: 'Créer un nouveau document' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Actualiser les conteneurs' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Déconnexion' })).toBeVisible()
  })

  test('liste les conteneurs après connexion', async ({ page }) => {
    await page.goto('/pod')

    await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
    await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })

    // Le chargement des conteneurs est automatique à la connexion (Pod mocké)
    await expect(page.getByRole('heading', { level: 3, name: 'Conteneurs' })).toBeVisible({ timeout: 5000 })
    await expect(page.locator('.container-item', { hasText: 'Documents' })).toBeVisible()
    await expect(page.locator('.container-item', { hasText: 'Notes' })).toBeVisible()
  })

  test('ouvre le formulaire de création de document et le soumet', async ({ page }) => {
    await page.goto('/pod')

    await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
    await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })

    // On ouvre le conteneur "Documents" pour disposer d'un conteneur cible
    await page.locator('.container-item', { hasText: 'Documents' })
      .getByRole('button', { name: 'Voir les ressources' }).click()

    // Ouverture du formulaire
    await page.getByRole('button', { name: 'Créer un nouveau document' }).click()
    await expect(page.getByRole('heading', { level: 3, name: 'Créer un nouveau document' })).toBeVisible()

    // Remplissage et soumission (écriture simulée dans le Pod mock)
    await page.getByLabel('Titre :').fill('Mon document de test')
    await page.getByLabel('Contenu :').fill('Ceci est le contenu de mon document de test.')
    await page.getByRole('button', { name: 'Créer le document' }).click()

    // Le formulaire se ferme après la création réussie
    await expect(page.getByRole('heading', { level: 3, name: 'Créer un nouveau document' })).toBeHidden({ timeout: 5000 })
  })

  test('permet la déconnexion', async ({ page }) => {
    await page.goto('/pod')

    await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
    await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })

    await page.getByRole('button', { name: 'Déconnexion' }).click()

    await expect(page.getByRole('button', { name: 'Se connecter avec Solid' })).toBeVisible()
  })
})

