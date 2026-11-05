# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: pod.spec.js >> Gestion du Pod Solid >> ouvre le formulaire de création de document et le soumet
- Location: e2e/pod.spec.js:44:7

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Connecté en tant que : https://alice.example.com/profile/card#me')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('Connecté en tant que : https://alice.example.com/profile/card#me') with timeout 5000ms
  - waiting for getByText('Connecté en tant que : https://alice.example.com/profile/card#me')

```

```yaml
- banner:
  - heading "Solid-Albert Bridge" [level=1]
  - navigation:
    - link "Accueil":
      - /url: /
    - link "Mon Pod":
      - /url: /pod
    - link "Chat RAG":
      - /url: /chat
    - link "Mes Besoins":
      - /url: /needs
- main:
  - heading "Gestion de mon Pod Solid" [level=2]
  - paragraph:
    - text: "Connecté en tant que :"
    - strong: https://connect.solidcommunity.net/profile/card#me
  - button "Déconnexion"
  - heading "Actions" [level=3]
  - button "Créer un nouveau document"
  - button "Actualiser les conteneurs"
  - heading "Conteneurs" [level=3]
  - heading "Documents" [level=4]
  - paragraph
  - button "Voir les ressources"
  - heading "Notes" [level=4]
  - paragraph
  - button "Voir les ressources"
- contentinfo:
  - paragraph: Application combinant Solid Protocol et Albert RAG
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test'
  2  | 
  3  | /**
  4  |  * Tests E2E de la gestion du Pod Solid.
  5  |  * L'instance Vite des tests tourne avec VITE_SOLID_MOCK=1 : le service Solid
  6  |  * fournit des données simulées (Pod factice "alice.example.com") sans
  7  |  * redirection OIDC vers un provider externe.
  8  |  */
  9  | const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'
  10 | 
  11 | test.describe('Gestion du Pod Solid', () => {
  12 |   test('affiche l\'écran de connexion quand on n\'est pas connecté', async ({ page }) => {
  13 |     await page.goto('/pod')
  14 | 
  15 |     await expect(page.getByRole('heading', { level: 2, name: 'Gestion de mon Pod Solid' })).toBeVisible()
  16 |     await expect(page.getByRole('button', { name: 'Se connecter avec Solid' })).toBeVisible()
  17 |   })
  18 | 
  19 |   test('se connecte et affiche le panneau de gestion', async ({ page }) => {
  20 |     await page.goto('/pod')
  21 | 
  22 |     await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  23 | 
  24 |     // Le login mock connecte immédiatement sans redirection externe
  25 |     await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
  26 | 
  27 |     await expect(page.getByRole('button', { name: 'Créer un nouveau document' })).toBeVisible()
  28 |     await expect(page.getByRole('button', { name: 'Actualiser les conteneurs' })).toBeVisible()
  29 |     await expect(page.getByRole('button', { name: 'Déconnexion' })).toBeVisible()
  30 |   })
  31 | 
  32 |   test('liste les conteneurs après connexion', async ({ page }) => {
  33 |     await page.goto('/pod')
  34 | 
  35 |     await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  36 |     await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
  37 | 
  38 |     // Le chargement des conteneurs est automatique à la connexion (Pod mocké)
  39 |     await expect(page.getByRole('heading', { level: 3, name: 'Conteneurs' })).toBeVisible({ timeout: 5000 })
  40 |     await expect(page.locator('.container-item', { hasText: 'Documents' })).toBeVisible()
  41 |     await expect(page.locator('.container-item', { hasText: 'Notes' })).toBeVisible()
  42 |   })
  43 | 
  44 |   test('ouvre le formulaire de création de document et le soumet', async ({ page }) => {
  45 |     await page.goto('/pod')
  46 | 
  47 |     await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
> 48 |     await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
     |                                                                           ^ Error: expect(locator).toBeVisible() failed
  49 | 
  50 |     // On ouvre le conteneur "Documents" pour disposer d'un conteneur cible
  51 |     await page.locator('.container-item', { hasText: 'Documents' })
  52 |       .getByRole('button', { name: 'Voir les ressources' }).click()
  53 | 
  54 |     // Ouverture du formulaire
  55 |     await page.getByRole('button', { name: 'Créer un nouveau document' }).click()
  56 |     await expect(page.getByRole('heading', { level: 3, name: 'Créer un nouveau document' })).toBeVisible()
  57 | 
  58 |     // Remplissage et soumission (écriture simulée dans le Pod mock)
  59 |     await page.getByLabel('Titre :').fill('Mon document de test')
  60 |     await page.getByLabel('Contenu :').fill('Ceci est le contenu de mon document de test.')
  61 |     await page.getByRole('button', { name: 'Créer le document' }).click()
  62 | 
  63 |     // Le formulaire se ferme après la création réussie
  64 |     await expect(page.getByRole('heading', { level: 3, name: 'Créer un nouveau document' })).toBeHidden({ timeout: 5000 })
  65 |   })
  66 | 
  67 |   test('permet la déconnexion', async ({ page }) => {
  68 |     await page.goto('/pod')
  69 | 
  70 |     await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  71 |     await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
  72 | 
  73 |     await page.getByRole('button', { name: 'Déconnexion' }).click()
  74 | 
  75 |     await expect(page.getByRole('button', { name: 'Se connecter avec Solid' })).toBeVisible()
  76 |   })
  77 | })
  78 | 
  79 | 
```