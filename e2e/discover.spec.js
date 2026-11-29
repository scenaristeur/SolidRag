import { test, expect } from '@playwright/test'

const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'

async function loginAndOpenDiscovery (page) {
  await page.goto('/pod')
  await page.getByRole('button', { name: 'Se connecter avec Solid' }).click()
  await expect(page.getByText(`Connecté en tant que : ${MOCK_WEB_ID}`))
    .toBeVisible({ timeout: 5000 })

  await page.locator('header nav').getByRole('link', { name: 'Découverte' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Découverte' }))
    .toBeVisible()
}

test.describe('Découverte des amis Solid', () => {
  test('affiche les amis, leurs besoins et leurs ressources publiques', async ({ page }) => {
    await loginAndOpenDiscovery(page)

    const friend = page.locator('.friend-card', { hasText: 'Bob Martin' })
    await expect(friend).toBeVisible()
    await expect(friend).toContainText('https://bob.example.com/profile/card#me')
    await expect(friend).toContainText('1 besoin(s) · 2 ressource(s)')
    await expect(friend).toContainText('Compétences :')
    await expect(friend).toContainText('Solid')
    await expect(friend).toContainText('JavaScript')
    await expect(page.getByText('Mes compétences :')).toBeVisible()
    await expect(page.locator('.own-skills')).toContainText('Accessibilité')

    const need = page.locator('.need-card', { hasText: 'médiathèque' })
    await expect(need).toBeVisible()
    await expect(need).toContainText('Bob Martin')

    const resource = page.locator('.resource-card', {
      hasText: 'projet-mediatheque.md'
    })
    await expect(resource).toBeVisible()

    const nestedResource = page.locator('.resource-card', {
      hasText: 'notes-projet.md'
    })
    await expect(nestedResource).toBeVisible()
    await expect(nestedResource).toContainText('projets/notes-projet.md')

    await resource.getByRole('button', { name: 'Voir' }).click()
    const viewer = page.getByRole('dialog', { name: 'Projet médiathèque' })
    await expect(viewer).toBeVisible()
    await expect(viewer).toContainText('médiathèque de Bob')
    await viewer.getByRole('button', { name: 'Fermer le document' }).click()
    await expect(viewer).toBeHidden()

    // Le filtre s'applique aux besoins et aux ressources.
    await page.getByPlaceholder('Filtrer les besoins et ressources…').fill('mediatheque')
    await expect(page.locator('.need-card')).toHaveCount(0)
    await expect(page.locator('.resource-card')).toHaveCount(1)
  })

  test('propose les amis dont les compétences correspondent au besoin actif', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('solid-active-need', JSON.stringify({
        id: 99,
        text: 'Je cherche un développeur JavaScript et Solid',
        shared: false
      }))
    })

    await loginAndOpenDiscovery(page)

    await expect(page.getByRole('heading', {
      name: 'Amis correspondant à votre besoin actif'
    })).toBeVisible()

    const match = page.locator('.suggested-friend', { hasText: 'Bob Martin' })
    await expect(match).toContainText('JavaScript')
    await expect(match).toContainText('Solid')

    await match.getByRole('button', { name: 'Contacter' }).click()
    await expect(page.getByRole('heading', {
      level: 2,
      name: 'Contacter Bob Martin'
    })).toBeVisible()
  })

  test('utilise un besoin d\'ami comme besoin actif du chat', async ({ page }) => {
    await loginAndOpenDiscovery(page)

    await page.locator('.need-card', { hasText: 'médiathèque' })
      .getByRole('button', { name: 'Utiliser ce besoin' })
      .click()

    await expect(page).toHaveURL(/\/chat$/)
    await expect(page.locator('.active-need')).toContainText('médiathèque')
  })

  test('ajoute et retire un ami et une compétence', async ({ page }) => {
    await loginAndOpenDiscovery(page)

    // Ajout d'un ami.
    await page.getByLabel('WebID de l’ami')
      .fill('https://carol.example.com/profile/card#me')
    await page.getByRole('button', { name: 'Ajouter l’ami' }).click()
    await expect(page.locator('.toast', { hasText: 'Ami ajouté' }))
      .toBeVisible({ timeout: 5000 })

    const carol = page.locator('.friend-card', { hasText: 'carol' })
    await expect(carol).toBeVisible({ timeout: 5000 })

    // Retrait de l'ami.
    await carol.getByRole('button', { name: 'Retirer l’ami carol' }).click()
    let dialog = page.getByRole('alertdialog')
    await dialog.getByRole('button', { name: 'Retirer' }).click()
    await expect(carol).toBeHidden({ timeout: 5000 })

    // Ajout d'une compétence.
    await page.getByLabel('Nouvelle compétence').fill('Design')
    await page.getByRole('button', { name: 'Ajouter la compétence' }).click()
    await expect(page.locator('.own-skills')).toContainText('Design', {
      timeout: 5000
    })

    // Renommage de la compétence.
    await page.locator('.skill-chip', { hasText: 'Design' })
      .getByRole('button', { name: 'Modifier la compétence Design' })
      .click()
    const editDialog = page.getByRole('dialog', {
      name: 'Modifier la compétence'
    })
    await editDialog.getByLabel('Nom de la compétence').fill('UX Design')
    await editDialog.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.locator('.own-skills')).toContainText('UX Design', {
      timeout: 5000
    })

    // Retrait de la compétence.
    const skill = page.locator('.skill-chip', { hasText: 'UX Design' })
    await skill.getByRole('button', { name: 'Retirer la compétence UX Design' })
      .click()
    dialog = page.getByRole('alertdialog')
    await dialog.getByRole('button', { name: 'Retirer' }).click()
    await expect(page.locator('.skill-chip', { hasText: 'UX Design' }))
      .toBeHidden({ timeout: 5000 })
  })

  test('permet d\'ajouter un ami quand la liste est vide', async ({ page }) => {
    await loginAndOpenDiscovery(page)

    const bob = page.locator('.friend-card', { hasText: 'Bob Martin' })
    await bob.getByRole('button', { name: 'Retirer l’ami Bob Martin' }).click()
    const dialog = page.getByRole('alertdialog')
    await dialog.getByRole('button', { name: 'Retirer' }).click()

    await expect(page.getByText('Aucun ami déclaré dans votre profil Solid.'))
      .toBeVisible({ timeout: 5000 })

    await page.getByLabel('WebID de l’ami')
      .fill('https://carol.example.com/profile/card#me')
    await page.getByRole('button', { name: 'Ajouter l’ami' }).click()
    await expect(page.locator('.friend-card', { hasText: 'carol' }))
      .toBeVisible({ timeout: 5000 })
  })
})
