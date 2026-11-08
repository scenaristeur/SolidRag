import { test, expect } from '@playwright/test'

/**
 * Tests E2E de la gestion du Pod Solid.
 * L'instance Vite des tests tourne avec VITE_SOLID_MOCK=1 : le service Solid
 * fournit des données simulées (Pod factice "alice.example.com") sans
 * redirection OIDC vers un provider externe.
 */
const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'

async function loginAndOpenDocuments (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })

  await page.locator('.entry-row', { hasText: 'Documents' }).click()
  await expect(page.getByRole('heading', { level: 3, name: /Ressources dans/ })).toBeVisible()
}

async function openCreateDocument (page) {
  await page.getByRole('button', { name: 'Nouveau' }).click()
  const menu = page.getByRole('dialog', { name: 'Créer…' })
  await expect(menu).toBeVisible()
  await menu.getByRole('button', { name: 'Créer un nouveau document' }).click()
  await expect(page.getByRole('dialog', { name: 'Créer un nouveau document' })).toBeVisible()
}

async function createDocument (page, title, content) {
  await openCreateDocument(page)
  await page.getByLabel('Titre :').fill(title)
  await page.getByLabel('Contenu :').fill(content)
  await page.getByRole('button', { name: 'Créer le document' }).click()
  await expect(page.getByRole('dialog', { name: 'Créer un nouveau document' }))
    .toBeHidden({ timeout: 5000 })
}

async function openResourceActions (page, name) {
  const item = page.locator('.entry-item', { hasText: name })
  await expect(item).toBeVisible()
  await item.getByRole('button', { name: /Actions pour/ }).click()
  await expect(page.getByRole('dialog', { name: /Actions/ })).toBeVisible()
  return item
}

async function chooseAction (page, name) {
  const sheet = page.getByRole('dialog', { name: /Actions/ })
  await sheet.getByRole('button', { name, exact: true }).click()
  await expect(sheet).toBeHidden({ timeout: 5000 })
}

test.describe('Gestion du Pod Solid', () => {
  test('affiche l\'écran de connexion quand on n\'est pas connecté', async ({ page }) => {
    await page.goto('/pod')

    await expect(page.getByRole('heading', { level: 2, name: 'Gestion de mon Pod Solid' })).toBeVisible()
    await expect(page.getByLabel('WebID')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Se connecter avec Solid' })).toBeVisible()
  })

  test('accepte un WebID saisi dans l\'interface', async ({ page }) => {
    await page.goto('/pod')

    await page.getByLabel('WebID').fill('https://mon-pod.example/profile/card#me')
    await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()

    // En mode mock, la session simulée reste prioritaire.
    await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })
  })

  test('se connecte et affiche le panneau de gestion', async ({ page }) => {
    await page.goto('/pod')

    await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()

    await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })

    await expect(page.getByRole('button', { name: 'Nouveau' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Actualiser les conteneurs' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Déconnexion' })).toBeVisible()
  })

  test('liste les conteneurs après connexion', async ({ page }) => {
    await page.goto('/pod')

    await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
    await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })

    await expect(page.getByRole('heading', { level: 3, name: 'Conteneurs', exact: true })).toBeVisible({ timeout: 5000 })
    await expect(page.locator('.entry-row', { hasText: 'Documents' })).toBeVisible()
    await expect(page.locator('.entry-row', { hasText: 'Notes' })).toBeVisible()
  })

  test('ouvre le formulaire de création de document et le soumet', async ({ page }) => {
    await page.goto('/pod')

    await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
    await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })

    await page.locator('.entry-row', { hasText: 'Documents' }).click()
    await createDocument(page, 'Mon document de test', 'Ceci est le contenu de mon document de test.')

    await expect(page.locator('.entry-row', { hasText: 'mon-document-de-test-' })).toBeVisible()
  })

  test('permet la déconnexion', async ({ page }) => {
    await page.goto('/pod')

    await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
    await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`)).toBeVisible({ timeout: 5000 })

    await page.getByRole('button', { name: 'Déconnexion' }).click()

    await expect(page.getByRole('button', { name: 'Se connecter avec Solid' })).toBeVisible()
  })

  test('modifie un document et son contenu', async ({ page }) => {
    await loginAndOpenDocuments(page)
    await createDocument(page, 'Document à modifier', 'Contenu initial')

    const item = page.locator('.entry-item', { hasText: 'document-a-modifier-' })
    await expect(item).toBeVisible()

    await openResourceActions(page, 'document-a-modifier-')
    await chooseAction(page, 'Modifier')
    await expect(page.getByRole('dialog', { name: 'Modifier le document' })).toBeVisible()

    await page.getByLabel('Titre :').fill('Titre modifié')
    await page.getByLabel('Contenu :').fill('Contenu modifié')
    await page.getByRole('button', { name: 'Enregistrer' }).click()

    await expect(page.getByRole('dialog', { name: 'Modifier le document' }))
      .toBeHidden({ timeout: 5000 })

    await expect(page.locator('.toast', { hasText: 'Document modifié' }))
      .toBeVisible({ timeout: 5000 })

    await openResourceActions(page, 'document-a-modifier-')
    await chooseAction(page, 'Voir le contenu')
    const viewer = page.getByRole('dialog', { name: 'Titre modifié' })
    await expect(viewer).toBeVisible()
    await expect(viewer.locator('.viewer-content')).toContainText('Contenu modifié')
    await viewer.getByRole('button', { name: 'Fermer', exact: true }).click()
    await expect(viewer).toBeHidden()
  })

  test('forke un document et met à jour les liens parent/fork', async ({ page }) => {
    await loginAndOpenDocuments(page)
    await createDocument(page, 'Document parent fork', 'Contenu parent')

    const parentItem = page.locator('.entry-item', { hasText: 'document-parent-fork-' })
    await expect(parentItem).toBeVisible()

    await openResourceActions(page, 'document-parent-fork-')
    await chooseAction(page, 'Forker')
    await expect(page.getByRole('dialog', { name: 'Forker le document' })).toBeVisible()

    await page.getByLabel('Titre du fork :').fill('Fork de test')
    await page.getByRole('button', { name: 'Créer le fork' }).click()

    await expect(page.getByRole('dialog', { name: 'Forker le document' }))
      .toBeHidden({ timeout: 5000 })

    const forkItem = page.locator('.entry-item', { hasText: 'fork-de-test-' })
    await expect(forkItem).toBeVisible()

    await openResourceActions(page, 'document-parent-fork-')
    await chooseAction(page, 'Modifier')
    await expect(page.getByRole('dialog', { name: 'Modifier le document' })).toBeVisible()
    await expect(page.locator('.document-meta')).toContainText('Forks :')
    await expect(
      page.locator('.document-meta a', { hasText: 'fork-de-test-' })
    ).toBeVisible()
  })

  test('supprime un document du Pod', async ({ page }) => {
    await loginAndOpenDocuments(page)
    await createDocument(page, 'Document à supprimer', 'Contenu à supprimer')

    const item = page.locator('.entry-item', { hasText: 'document-a-supprimer-' })
    await expect(item).toBeVisible()

    await openResourceActions(page, 'document-a-supprimer-')
    await chooseAction(page, 'Supprimer')

    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Supprimer définitivement')
    await dialog.getByRole('button', { name: 'Supprimer' }).click()

    await expect(item).toBeHidden({ timeout: 5000 })
    await expect(page.locator('.toast', { hasText: 'Document supprimé' }))
      .toBeVisible({ timeout: 5000 })
  })

  test('signale une erreur si la dépublication Albert échoue', async ({ page }) => {
    await loginAndOpenDocuments(page)
    await createDocument(page, 'Document à dépublier', 'Contenu')

    const item = page.locator('.entry-item', { hasText: 'document-a-depublier-' })
    await expect(item).toBeVisible()

    await openResourceActions(page, 'document-a-depublier-')
    await chooseAction(page, 'Dépublier')

    await expect(page.locator('.toast-error', { hasText: 'Impossible de dépublier' }))
      .toBeVisible({ timeout: 5000 })
  })

  test('navigue dans les sous-conteneurs avec le fil d\'Ariane', async ({ page }) => {
    await loginAndOpenDocuments(page)

    await expect(page.getByRole('heading', { level: 3, name: 'Sous-conteneurs' })).toBeVisible()
    await page.locator('.entry-row', { hasText: 'archives' }).click()

    await expect(page.getByRole('heading', { level: 3, name: 'Ressources dans archives' }))
      .toBeVisible({ timeout: 5000 })

    const breadcrumbs = page.getByRole('navigation', { name: 'Fil d\'Ariane' })
    await expect(breadcrumbs).toContainText('Racine du Pod')
    await expect(breadcrumbs).toContainText('documents')
    await expect(breadcrumbs).toContainText('archives')

    await breadcrumbs.getByRole('button', { name: 'documents', exact: true }).click()
    await expect(page.getByRole('heading', { level: 3, name: 'Ressources dans documents' }))
      .toBeVisible({ timeout: 5000 })
  })

  test('ouvre un fichier dans le visualiseur de documents', async ({ page }) => {
    await loginAndOpenDocuments(page)

    await page.locator('.entry-row', { hasText: 'hello.txt' }).click()

    const viewer = page.getByRole('dialog', { name: 'hello.txt' })
    await expect(viewer).toBeVisible()
    await expect(viewer.locator('.viewer-content')).toContainText('Bonjour depuis le Pod')

    await page.keyboard.press('Escape')
    await expect(viewer).toBeHidden()
  })

  test('crée un dossier dans le conteneur courant', async ({ page }) => {
    await loginAndOpenDocuments(page)

    await page.getByRole('button', { name: 'Nouveau' }).click()
    const menu = page.getByRole('dialog', { name: 'Créer…' })
    await expect(menu).toBeVisible()
    await menu.getByRole('button', { name: 'Créer un dossier' }).click()

    await expect(page.getByRole('dialog', { name: 'Créer un dossier' })).toBeVisible()
    await page.getByLabel('Nom du dossier :').fill('Projets')
    await page.getByRole('button', { name: 'Créer le dossier' }).click()

    await expect(page.locator('.toast', { hasText: 'Dossier créé' })).toBeVisible({ timeout: 5000 })
    await expect(page.locator('.entry-row', { hasText: 'projets' })).toBeVisible()
  })

  test('filtre les ressources du conteneur', async ({ page }) => {
    await loginAndOpenDocuments(page)

    await page.getByLabel('Filtrer les ressources…').fill('hello')
    await expect(page.locator('.entry-row', { hasText: 'hello.txt' })).toBeVisible()

    await page.getByLabel('Filtrer les ressources…').fill('introuvable')
    await expect(page.getByText('Aucune ressource ne correspond au filtre.')).toBeVisible()
  })

  test('affiche les métadonnées des ressources', async ({ page }) => {
    await loginAndOpenDocuments(page)

    const hello = page.locator('.entry-item', { hasText: 'hello.txt' })
    await expect(hello.locator('.entry-meta')).toContainText('Modifié le')
    await expect(hello.locator('.entry-meta')).toContainText('42')
  })

  test('déplace une ressource vers un sous-dossier ou un dossier parent', async ({ page }) => {
    await loginAndOpenDocuments(page)
    await createDocument(page, 'Document à déplacer', 'Contenu à déplacer')

    const item = page.locator('.entry-item', { hasText: 'document-a-deplacer-' })
    await expect(item).toBeVisible()

    await openResourceActions(page, 'document-a-deplacer-')
    await chooseAction(page, 'Déplacer')

    const picker = page.getByRole('dialog', { name: 'Choisir un dossier' })
    await expect(picker).toBeVisible()

    // Remonte à la racine, puis descend dans Notes
    await picker.getByRole('button', { name: /Racine du Pod/ }).click()
    await picker.locator('.folder-row', { hasText: 'Notes' }).click()
    await picker.getByRole('button', { name: 'Déplacer ici' }).click()

    await expect(page.getByRole('heading', { level: 3, name: 'Ressources dans notes' }))
      .toBeVisible({ timeout: 5000 })
    await expect(page.locator('.entry-item', { hasText: 'document-a-deplacer-' })).toBeVisible()

    // En mode mock, Albert n'est pas configuré : l'interface doit signaler
    // que le statut d'indexation n'a pas pu être mis à jour.
    await expect(page.locator('.toast-warning', { hasText: 'statut d\'indexation' }))
      .toBeVisible({ timeout: 5000 })
  })

  test('partage une ressource avec un WebID', async ({ page }) => {
    await loginAndOpenDocuments(page)

    await openResourceActions(page, 'hello.txt')
    await chooseAction(page, 'Partager')

    await expect(page.getByRole('dialog', { name: 'Partager la ressource' })).toBeVisible()
    await page.getByLabel('WebID du destinataire').fill('https://spoggy32.solidcommunity.net/profile/card#me')
    await page.getByRole('button', { name: 'Partager', exact: true }).click()

    await expect(page.locator('.toast', { hasText: 'Ressource partagée avec' }))
      .toBeVisible({ timeout: 5000 })
  })

  test('importe un fichier et affiche un aperçu image', async ({ page }) => {
    await loginAndOpenDocuments(page)

    // L'action d'import est disponible dans le menu de création
    await page.getByRole('button', { name: 'Nouveau' }).click()
    const menu = page.getByRole('dialog', { name: 'Créer…' })
    await expect(menu.getByRole('button', { name: 'Importer un fichier' })).toBeVisible()
    await menu.getByRole('button', { name: 'Annuler' }).click()

    const pixel = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    )

    await page.locator('input[type="file"]').setInputFiles({
      name: 'pixel.png',
      mimeType: 'image/png',
      buffer: pixel
    })

    await expect(page.locator('.toast', { hasText: 'fichier(s) importé(s)' }))
      .toBeVisible({ timeout: 5000 })
    await expect(page.locator('.entry-row', { hasText: 'pixel.png' })).toBeVisible()

    await page.locator('.entry-row', { hasText: 'pixel.png' }).click()
    const viewer = page.getByRole('dialog', { name: 'pixel.png', exact: true })
    await expect(viewer).toBeVisible()
    await expect(viewer.locator('img.viewer-media')).toBeVisible()
    await viewer.getByRole('button', { name: 'Fermer', exact: true }).click()
  })

  test('coupe et colle une ressource dans un sous-dossier', async ({ page }) => {
    await loginAndOpenDocuments(page)
    await createDocument(page, 'Document à couper', 'Contenu à couper')

    const item = page.locator('.entry-item', { hasText: 'document-a-couper-' })
    await expect(item).toBeVisible()

    await openResourceActions(page, 'document-a-couper-')
    await chooseAction(page, 'Couper')
    await expect(page.locator('.clipboard-bar')).toContainText('À déplacer')

    await page.locator('.entry-row', { hasText: 'archives' }).click()
    await expect(page.getByRole('heading', { level: 3, name: 'Ressources dans archives' }))
      .toBeVisible({ timeout: 5000 })

    await page.locator('.clipboard-bar').getByRole('button', { name: 'Coller ici' }).click()

    await expect(page.locator('.entry-item', { hasText: 'document-a-couper-' }))
      .toBeVisible({ timeout: 5000 })
    await expect(page.locator('.clipboard-bar')).toBeHidden()
  })

  test('copie et colle une ressource pour créer un fork', async ({ page }) => {
    await loginAndOpenDocuments(page)
    await createDocument(page, 'Document à copier', 'Contenu à copier')

    const item = page.locator('.entry-item', { hasText: 'document-a-copier-' })
    await expect(item).toBeVisible()

    await openResourceActions(page, 'document-a-copier-')
    await chooseAction(page, 'Copier')
    await expect(page.locator('.clipboard-bar')).toContainText('À copier')

    // Navigue vers Notes puis colle
    await page.getByRole('navigation', { name: 'Fil d\'Ariane' })
      .getByRole('button', { name: 'Racine du Pod' }).click()
    await page.locator('.entry-row', { hasText: 'Notes' }).click()
    await expect(page.getByRole('heading', { level: 3, name: 'Ressources dans notes' }))
      .toBeVisible({ timeout: 5000 })

    await page.locator('.clipboard-bar').getByRole('button', { name: 'Coller ici' }).click()

    await expect(page.locator('.entry-item', { hasText: 'document-a-copier-fork-' }))
      .toBeVisible({ timeout: 5000 })
    await expect(page.locator('.clipboard-bar')).toBeHidden()
  })

  test('trie les ressources par nom, date, taille et type', async ({ page }) => {
    await loginAndOpenDocuments(page)

    const resources = page.locator('.browser-section', {
      hasText: 'Ressources dans documents'
    })

    await page.getByLabel('Trier par').selectOption('size')
    await expect(resources.locator('.entry-item').first()).toContainText('hello.txt')

    await page.getByRole('button', { name: 'Ordre croissant' }).click()
    await expect(resources.locator('.entry-item').first()).toContainText('note-c.md')

    // Repasse en ordre croissant avant de trier par type.
    await page.getByRole('button', { name: 'Ordre décroissant' }).click()
    await page.getByLabel('Trier par').selectOption('type')
    await expect(resources.locator('.entry-item').first()).toContainText('.md')
  })

  test('affiche la vue grille avec des vignettes d\'images', async ({ page }) => {
    await loginAndOpenDocuments(page)

    const pixel = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    )

    await page.locator('input[type="file"]').setInputFiles({
      name: 'vignette.png',
      mimeType: 'image/png',
      buffer: pixel
    })
    await expect(page.locator('.toast', { hasText: 'fichier(s) importé(s)' }))
      .toBeVisible({ timeout: 5000 })

    await page.getByRole('button', { name: 'Vue grille' }).click()
    await expect(page.locator('.entry-list.grid-view')).toBeVisible()

    const item = page.locator('.entry-item', { hasText: 'vignette.png' })
    await expect(item.locator('img')).toHaveAttribute('src', /^blob:/, { timeout: 5000 })

    await page.getByRole('button', { name: 'Vue liste' }).click()
    await expect(page.locator('.entry-list.grid-view')).toBeHidden()
  })

  test('sélectionne plusieurs ressources et les supprime en une fois', async ({ page }) => {
    await loginAndOpenDocuments(page)
    await createDocument(page, 'Document groupé A', 'Contenu A')
    await createDocument(page, 'Document groupé B', 'Contenu B')

    const first = page.locator('.entry-item', { hasText: 'document-groupe-a-' })
    const second = page.locator('.entry-item', { hasText: 'document-groupe-b-' })
    await expect(first).toBeVisible()
    await expect(second).toBeVisible()

    await page.getByRole('button', { name: 'Sélectionner des ressources' }).click()
    await expect(page.locator('.selection-bar')).toBeVisible()

    await first.locator('.entry-row').click()
    await second.locator('.entry-row').click()
    await expect(page.locator('.selection-bar')).toContainText('2 sélectionnée')

    await page.getByRole('button', { name: 'Supprimer la sélection' }).click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toContainText('2 ressource')
    await dialog.getByRole('button', { name: 'Supprimer' }).click()

    await expect(first).toBeHidden({ timeout: 5000 })
    await expect(second).toBeHidden({ timeout: 5000 })
    await expect(page.locator('.selection-bar')).toBeHidden()
    await expect(page.locator('.toast-warning', { hasText: '2 ressource(s) supprimée(s)' }))
      .toBeVisible({ timeout: 5000 })
  })

  test('renomme un dossier et conserve son contenu', async ({ page }) => {
    await loginAndOpenDocuments(page)

    await page.getByRole('button', { name: 'Actions pour le dossier archives' }).click()
    const sheet = page.getByRole('dialog', { name: /Actions/ })
    await expect(sheet).toBeVisible()
    await sheet.getByRole('button', { name: 'Renommer le dossier' }).click()

    const dialog = page.getByRole('dialog', { name: 'Renommer le dossier' })
    await expect(dialog).toBeVisible()
    await page.getByLabel('Nouveau nom :').fill('archive-renommee')
    await page.getByRole('button', { name: 'Renommer', exact: true }).click()

    await expect(dialog).toBeHidden({ timeout: 5000 })
    await expect(page.locator('.toast-warning', { hasText: 'Dossier renommé' }))
      .toBeVisible({ timeout: 5000 })

    const renamed = page.locator('.entry-row', { hasText: 'archive-renommee' })
    await expect(renamed).toBeVisible()
    await renamed.click()
    await expect(page.getByRole('heading', { level: 3, name: 'Ressources dans archive-renommee' }))
      .toBeVisible({ timeout: 5000 })
    await expect(page.locator('.entry-row', { hasText: 'ancien.md' })).toBeVisible()
  })

  test('supprime un dossier vide', async ({ page }) => {
    await loginAndOpenDocuments(page)

    await page.getByRole('button', { name: 'Nouveau' }).click()
    const menu = page.getByRole('dialog', { name: 'Créer…' })
    await menu.getByRole('button', { name: 'Créer un dossier' }).click()
    await page.getByLabel('Nom du dossier :').fill('Temporaire')
    await page.getByRole('button', { name: 'Créer le dossier' }).click()
    await expect(page.locator('.toast', { hasText: 'Dossier créé' })).toBeVisible({ timeout: 5000 })

    await page.getByRole('button', { name: 'Actions pour le dossier temporaire' }).click()
    const sheet = page.getByRole('dialog', { name: /Actions/ })
    await sheet.getByRole('button', { name: 'Supprimer le dossier' }).click()

    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toContainText('temporaire')
    await dialog.getByRole('button', { name: 'Supprimer' }).click()

    await expect(page.locator('.entry-row', { hasText: 'temporaire' }))
      .toBeHidden({ timeout: 5000 })
    await expect(page.locator('.toast', { hasText: 'Dossier supprimé' }))
      .toBeVisible({ timeout: 5000 })
  })

  test('déplace un fichier par glisser-déposer vers un dossier', async ({ page }) => {
    await loginAndOpenDocuments(page)

    const file = page.locator('.entry-item', { hasText: 'hello.txt' })
    const folder = page.locator('.entry-row', { hasText: 'archives' })
    await expect(file).toBeVisible()
    await expect(folder).toBeVisible()

    await file.dragTo(folder)

    await expect(page.getByRole('heading', { level: 3, name: 'Ressources dans archives' }))
      .toBeVisible({ timeout: 5000 })
    await expect(page.locator('.entry-item', { hasText: 'hello.txt' }))
      .toBeVisible({ timeout: 5000 })
    await expect(page.locator('.toast-warning', { hasText: 'hello.txt' }))
      .toBeVisible({ timeout: 5000 })
  })
})
