<template>
  <div class="pod-view">
    <h2>Gestion de mon Pod Solid</h2>

    <div v-if="!isLoggedIn" class="login-section">
      <h3>Connectez-vous à votre Pod</h3>
      <p class="hint">L'authentification est réalisée via Solid OIDC sur votre fournisseur de Pod.</p>
      <button @click="handleLogin" class="btn btn-primary" :disabled="isLoading">
        {{ isLoading ? 'Redirection vers l\'identité…' : 'Se connecter avec Solid' }}
      </button>
      <p v-if="loginError" class="login-error">{{ loginError }}</p>
    </div>

    <div v-else>
      <div class="pod-info">
        <p class="connected-as">Connecté en tant que : <strong>{{ user.webId || user.name }}</strong></p>
        <button @click="handleLogout" class="btn btn-outline">Déconnexion</button>
      </div>

      <div class="actions-section">
        <h3>Actions</h3>
        <button @click="showCreateForm = true" class="btn btn-primary" :disabled="isLoading">Créer un nouveau document</button>
        <button @click="loadContainers" class="btn btn-secondary" :disabled="isLoading">Actualiser les conteneurs</button>
      </div>

      <!-- Erreur de chargement du Pod -->
      <div v-if="podError" class="pod-error">
        <h3>Impossible de charger votre Pod</h3>
        <p>{{ podError }}</p>
        <p class="hint">
          Vérifiez que vous êtes bien connecté et que votre Pod est accessible.
          Cliquez sur « Actualiser les conteneurs » pour réessayer.
        </p>
      </div>

      <!-- Formulaire de création de document -->
      <div v-if="showCreateForm" class="create-form">
        <h3>Créer un nouveau document</h3>
        <form @submit.prevent="createDocument">
          <div class="form-group">
            <label for="documentTitle">Titre :</label>
            <input
              id="documentTitle"
              v-model="newDocument.title"
              type="text"
              required
              placeholder="Entrez le titre du document"
            />
          </div>

          <div class="form-group">
            <label for="documentContent">Contenu :</label>
            <textarea
              id="documentContent"
              v-model="newDocument.content"
              rows="10"
              required
              placeholder="Entrez le contenu du document"
            ></textarea>
          </div>

          <div class="form-group">
            <label>
              <input type="checkbox" v-model="newDocument.shareWithOthers" />
              Partager avec d'autres utilisateurs
            </label>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary" :disabled="isLoading">Créer le document</button>
            <button type="button" @click="showCreateForm = false" class="btn btn-outline">Annuler</button>
          </div>
        </form>
      </div>

      <!-- Formulaire de modification de document -->
      <div v-if="showEditForm && editingResource" class="create-form">
        <h3>Modifier le document</h3>
        <p class="hint">{{ editingResource.url }}</p>
        <form @submit.prevent="saveEditedDocument">
          <div class="form-group">
            <label for="editDocumentTitle">Titre :</label>
            <input
              id="editDocumentTitle"
              v-model="editDocument.title"
              type="text"
              required
              placeholder="Titre du document"
            />
          </div>

          <div class="form-group">
            <label for="editDocumentContent">Contenu :</label>
            <textarea
              id="editDocumentContent"
              v-model="editDocument.content"
              rows="10"
              required
              placeholder="Contenu Markdown"
            ></textarea>
          </div>

          <div class="document-meta">
            <p><strong>URI :</strong> {{ editMeta.uri }}</p>
            <p><strong>Auteur :</strong> {{ editMeta.author }}</p>
            <p><strong>Date :</strong> {{ editMeta.date }}</p>
            <p v-if="editMeta.parentUri">
              <strong>Parent :</strong>
              <a :href="editMeta.parentUri" target="_blank" rel="noopener noreferrer">{{ editMeta.parentUri }}</a>
            </p>
            <template v-if="editMeta.forkUris.length">
              <p><strong>Forks :</strong></p>
              <ul>
                <li v-for="forkUri in editMeta.forkUris" :key="forkUri">
                  <a :href="forkUri" target="_blank" rel="noopener noreferrer">{{ forkUri }}</a>
                </li>
              </ul>
            </template>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary" :disabled="isLoading">Enregistrer</button>
            <button type="button" @click="closeEditForm" class="btn btn-outline">Annuler</button>
          </div>
        </form>
      </div>

      <!-- Formulaire de fork -->
      <div v-if="showForkForm && forkSource" class="create-form">
        <h3>Forker le document</h3>
        <p class="hint">Source : {{ forkSource.resource.url }}</p>
        <form @submit.prevent="createFork">
          <div class="form-group">
            <label for="forkTitle">Titre du fork :</label>
            <input
              id="forkTitle"
              v-model="forkDocument.title"
              type="text"
              required
              placeholder="Titre du fork"
            />
          </div>

          <div class="form-group">
            <label for="forkContainer">Conteneur cible :</label>
            <select id="forkContainer" v-model="forkDocument.container" required>
              <option
                v-for="container in forkContainers"
                :key="container.url"
                :value="container.url"
              >
                {{ container.name }}
              </option>
            </select>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary" :disabled="isLoading">Créer le fork</button>
            <button type="button" @click="closeForkForm" class="btn btn-outline">Annuler</button>
          </div>
        </form>
      </div>

      <!-- Liste des conteneurs -->
      <div v-if="containers.length > 0" class="containers-list">
        <h3>Conteneurs</h3>
        <div class="container-item" v-for="container in containers" :key="container.url">
          <h4>{{ container.name }}</h4>
          <p>{{ container.description }}</p>
          <button @click="loadResources(container.url)" class="btn btn-sm">Voir les ressources</button>
        </div>
      </div>

      <!-- Liste des ressources -->
      <div v-if="resources.length > 0" class="resources-list">
        <h3>Ressources dans {{ selectedContainer }}</h3>
        <div class="resource-item" v-for="resource in resources" :key="resource.url">
          <h4>{{ resource.name }}</h4>
          <p>{{ resource.description }}</p>
          <div class="resource-actions">
            <button @click="viewResource(resource.url)" class="btn btn-sm">Voir le contenu</button>
            <button
              v-if="isEditable(resource)"
              @click="openEditResource(resource)"
              class="btn btn-sm"
              :disabled="isLoading"
            >
              Modifier
            </button>
            <button
              v-if="isEditable(resource)"
              @click="openForkResource(resource)"
              class="btn btn-sm"
              :disabled="isLoading"
            >
              Forker
            </button>
            <button
              v-if="isIndexable(resource)"
              @click="reindexResource(resource)"
              class="btn btn-sm"
              :disabled="isLoading"
            >
              Réindexer
            </button>
            <button
              v-if="isIndexable(resource)"
              @click="unpublishResource(resource)"
              class="btn btn-sm"
              :disabled="isLoading"
            >
              Dépublier
            </button>
            <button
              @click="deleteResource(resource)"
              class="btn btn-sm btn-danger"
              :disabled="isLoading"
            >
              Supprimer
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { mapGetters, mapActions } from 'vuex'
import {
  loginToPod,
  logoutFromPod,
  getSessionInfo,
  isMockMode,
  getPodRoot,
  listContainer,
  readFileInPod,
  writeFileAtUrl,
  deleteFileInPod
} from '../services/solid'
import { buildDocumentMarkdown, buildDocumentMetadata, parseDocumentMarkdown } from '../services/document'
import { buildForkMarkdown, addForkUriToParentMarkdown } from '../services/fork'
import {
  uploadDocument,
  reindexDocument,
  unpublishDocument
} from '../services/albert'

export default {
  name: 'PodView',
  data () {
    return {
      showCreateForm: false,
      newDocument: {
        title: '',
        content: '',
        shareWithOthers: false
      },
      containers: [],
      resources: [],
      selectedContainer: '',
      podRoot: '',
      isLoading: false,
      loginError: '',
      podError: '',
      showEditForm: false,
      editingResource: null,
      editDocument: {
        title: '',
        content: ''
      },
      editMeta: {
        uri: '',
        author: '',
        date: '',
        parentUri: null,
        forkUris: []
      },
      showForkForm: false,
      forkSource: null,
      forkDocument: {
        title: '',
        container: ''
      }
    }
  },
  computed: {
    ...mapGetters(['isLoggedIn', 'user']),
    forkContainers () {
      const list = [...this.containers]
      if (
        this.selectedContainer &&
        !list.some((container) => container.url === this.selectedContainer)
      ) {
        list.unshift({ url: this.selectedContainer, name: 'Conteneur courant' })
      }
      if (
        this.podRoot &&
        !list.some((container) => container.url === this.podRoot)
      ) {
        list.push({ url: this.podRoot, name: 'Racine du Pod' })
      }
      return list
    }
  },
  async mounted () {
    const info = getSessionInfo()
    if (info.isLoggedIn && info.webId) {
      await this.login({ webId: info.webId })
      this.loadContainers()
    }
  },
  methods: {
    ...mapActions(['login', 'logout']),

    /** URL de retour OIDC : la même app sur /redirect */
    getRedirectUrl () {
      const base = import.meta.env.VITE_APP_BASE_URL || window.location.origin
      return `${base}/redirect`
    },

    async handleLogin () {
      this.isLoading = true
      this.loginError = ''
      this.podError = ''
      try {
        // WebID configuré côté serveur (.env via VITE_SOLID_WEB_ID).
        // En mode mock, le service Solid utilise son propre WebID simulé :
        // aucun WebID réel n'est donc requis.
        const webId = import.meta.env.VITE_SOLID_WEB_ID
        if (!webId && !isMockMode()) {
          throw new Error('Aucun WebID configuré (variable VITE_SOLID_WEB_ID).')
        }
        const redirectUrl = this.getRedirectUrl()
        // Ce login redirige le navigateur vers l'issuer OIDC puis revient sur /redirect
        await loginToPod(webId || '', redirectUrl, 'Solid-Albert Bridge')
        // Si on arrive ici sans redirection (issuer de type "no redirect" ou mode mock),
        // on finalise directement la session.
        const info = getSessionInfo()
        if (info.isLoggedIn) {
          await this.login({ webId: info.webId })
          this.loadContainers()
        }
      } catch (error) {
        console.error('Erreur de connexion:', error)
        this.loginError = error.message || 'Impossible de se connecter au Pod.'
      } finally {
        this.isLoading = false
      }
    },

    async handleLogout () {
      try {
        await logoutFromPod()
      } catch (e) {
        console.warn('Erreur lors de la déconnexion :', e)
      }
      await this.logout()
      this.containers = []
      this.resources = []
      this.selectedContainer = ''
      this.podRoot = ''
      this.podError = ''
      this.showCreateForm = false
    },

    async loadContainers () {
      this.isLoading = true
      this.podError = ''
      try {
        const root = await getPodRoot()
        this.podRoot = root
        const items = await listContainer(root)
        this.containers = items.filter((i) => i.isContainer)
        // Au premier chargement, charge aussi les ressources du conteneur racine
        if (!this.selectedContainer) {
          await this.loadResources(root)
        }
      } catch (error) {
        console.error('Erreur lors du chargement des conteneurs:', error)
        this.podError =
          error && error.message
            ? error.message
            : 'Impossible de charger le contenu de votre Pod.'
      } finally {
        this.isLoading = false
      }
    },

    async loadResources (containerUrl) {
      this.isLoading = true
      this.selectedContainer = containerUrl
      try {
        const items = await listContainer(containerUrl)
        this.resources = items.filter((i) => !i.isContainer)
      } catch (error) {
        console.error('Erreur lors du chargement des ressources:', error)
      } finally {
        this.isLoading = false
      }
    },

    async createDocument () {
      if (!this.newDocument.title || !this.newDocument.content) return
      // Détermine le conteneur cible : sélection explicite, sinon premier
      // conteneur disponible, sinon racine du Pod.
      let target = this.selectedContainer
      if (!target && this.containers.length > 0) {
        target = this.containers[0].url
      }
      if (!target && this.podRoot) {
        target = this.podRoot
      }
      if (!target) {
        alert('Sélectionnez d\'abord un conteneur (via "Voir les ressources").')
        return
      }

      const webId = this.user?.webId
      if (!webId) {
        alert('Impossible de déterminer votre WebID : reconnectez-vous à votre Pod.')
        return
      }

      const base = target.endsWith('/') ? target : `${target}/`
      const filename = `${this.slugify(this.newDocument.title)}-${Date.now()}.md`
      const documentUrl = `${base}${encodeURIComponent(filename)}`
      const date = new Date().toISOString()
      const markdown = buildDocumentMarkdown({
        uri: documentUrl,
        title: this.newDocument.title,
        body: this.newDocument.content,
        author: webId,
        date
      })

      this.isLoading = true
      let indexWarning = ''

      try {
        // 1. Écriture du document (frontmatter YAML-LD inclus) sur le Pod
        await writeFileAtUrl(documentUrl, markdown, 'text/markdown;charset=utf-8')
      } catch (error) {
        console.error('Erreur lors de la création du document:', error)
        alert('Impossible de créer le document sur le Pod : ' + (error.message || error))
        this.isLoading = false
        return
      }

      try {
        // 2. Indexation dans la collection Albert publique du projet
        await uploadDocument({
          content: markdown,
          fileName: filename,
          metadata: buildDocumentMetadata({
            uri: documentUrl,
            author: webId,
            date
          })
        })
      } catch (error) {
        console.error('Erreur lors de l\'indexation Albert :', error)
        indexWarning = `\n\nLe document est bien enregistré sur le Pod, mais son indexation Albert a échoué : ${error.message || error}`
      }

      try {
        // Relance le listing pour afficher le nouveau fichier
        await this.loadResources(target)
      } finally {
        this.isLoading = false
      }

      this.newDocument = { title: '', content: '', shareWithOthers: false }
      this.showCreateForm = false
      alert(`Document créé avec succès :\n${documentUrl}${indexWarning}`)
    },

    async viewResource (url) {
      try {
        const content = await readFileInPod(url)
        alert(`Contenu de ${url} :\n\n${content.slice(0, 2000)}`)
      } catch (error) {
        console.error('Erreur lors de la lecture du fichier:', error)
        alert('Impossible de lire le fichier : ' + (error.message || error))
      }
    },

    /** Seuls les formats texte peuvent être indexés dans Albert. */
    isIndexable (resource) {
      return /\.(md|markdown|txt|html)$/i.test(resource.name)
    },

    async reindexResource (resource) {
      this.isLoading = true
      try {
        const markdown = await readFileInPod(resource.url)
        const { frontmatter } = parseDocumentMarkdown(markdown)
        const webId = this.user?.webId || frontmatter.author

        if (!webId) {
          throw new Error('WebID introuvable : reconnectez-vous à votre Pod.')
        }

        const rawDate = frontmatter.date
        const date = rawDate instanceof Date
          ? rawDate.toISOString()
          : (rawDate || new Date().toISOString())

        const result = await reindexDocument({
          content: markdown,
          fileName: resource.name,
          metadata: buildDocumentMetadata({
            uri: frontmatter.uri || resource.url,
            author: webId,
            date,
            parentUri: frontmatter.parentUri || null,
            forkUris: Array.isArray(frontmatter.forkUris) ? frontmatter.forkUris : []
          })
        })

        if (Array.isArray(result?.failed_deletions) && result.failed_deletions.length > 0) {
          alert(
            'Document réindexé, mais les anciennes versions suivantes n\'ont pas pu être supprimées :\n' +
            result.failed_deletions.join(', ')
          )
        } else {
          alert(`Document réindexé dans Albert :\n${resource.name}`)
        }
      } catch (error) {
        console.error('Erreur lors de la réindexation :', error)
        alert(`Impossible de réindexer ${resource.name} : ${error.message || error}`)
      } finally {
        this.isLoading = false
      }
    },

    /** Seuls les fichiers Markdown peuvent être édités et forkés. */
    isEditable (resource) {
      return /\.(md|markdown)$/i.test(resource.name)
    },

    slugify (value) {
      return value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9-_]+/gi, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase()
    },

    normalizeDate (value) {
      if (value instanceof Date) return value.toISOString()
      return value || new Date().toISOString()
    },

    closeEditForm () {
      this.showEditForm = false
      this.editingResource = null
      this.editDocument = { title: '', content: '' }
      this.editMeta = {
        uri: '',
        author: '',
        date: '',
        parentUri: null,
        forkUris: []
      }
    },

    closeForkForm () {
      this.showForkForm = false
      this.forkSource = null
      this.forkDocument = { title: '', container: '' }
    },

    async openEditResource (resource) {
      this.isLoading = true
      try {
        const markdown = await readFileInPod(resource.url)
        const { frontmatter, body } = parseDocumentMarkdown(markdown)
        const webId = this.user?.webId || frontmatter.author || ''

        this.editingResource = resource
        this.editDocument = {
          title: frontmatter.name || resource.name.replace(/\.(md|markdown)$/i, ''),
          content: body.trim()
        }
        this.editMeta = {
          uri: frontmatter.uri || resource.url,
          author: frontmatter.author || webId,
          date: this.normalizeDate(frontmatter.date),
          parentUri: frontmatter.parentUri || null,
          forkUris: Array.isArray(frontmatter.forkUris) ? frontmatter.forkUris : []
        }
        this.showEditForm = true
        this.showCreateForm = false
        this.showForkForm = false
      } catch (error) {
        console.error('Erreur lors de l\'ouverture du document :', error)
        alert('Impossible de lire le document : ' + (error.message || error))
      } finally {
        this.isLoading = false
      }
    },

    async saveEditedDocument () {
      if (!this.editingResource || !this.editDocument.title || !this.editDocument.content) {
        return
      }

      const resource = this.editingResource
      const webId = this.user?.webId || this.editMeta.author
      if (!webId) {
        alert('Impossible de déterminer votre WebID : reconnectez-vous à votre Pod.')
        return
      }

      const markdown = buildDocumentMarkdown({
        uri: this.editMeta.uri || resource.url,
        title: this.editDocument.title,
        body: this.editDocument.content,
        author: webId,
        date: this.editMeta.date || new Date().toISOString(),
        parentUri: this.editMeta.parentUri,
        forkUris: this.editMeta.forkUris
      })

      this.isLoading = true
      let warning = ''

      try {
        await writeFileAtUrl(resource.url, markdown, 'text/markdown;charset=utf-8')
      } catch (error) {
        console.error('Erreur lors de la modification du document :', error)
        alert('Impossible de modifier le document sur le Pod : ' + (error.message || error))
        this.isLoading = false
        return
      }

      try {
        await reindexDocument({
          content: markdown,
          fileName: resource.name,
          metadata: buildDocumentMetadata({
            uri: this.editMeta.uri || resource.url,
            author: webId,
            date: this.editMeta.date || new Date().toISOString(),
            parentUri: this.editMeta.parentUri,
            forkUris: this.editMeta.forkUris
          })
        })
      } catch (error) {
        console.error('Erreur lors de la réindexation après modification :', error)
        warning = `\n\nLe document est modifié sur le Pod, mais sa réindexation Albert a échoué : ${error.message || error}`
      }

      await this.loadResources(this.selectedContainer)
      this.closeEditForm()
      this.isLoading = false
      alert(`Document modifié :\n${resource.url}${warning}`)
    },

    async openForkResource (resource) {
      this.isLoading = true
      try {
        const markdown = await readFileInPod(resource.url)
        const { frontmatter } = parseDocumentMarkdown(markdown)
        const containerUrl = resource.url.slice(0, resource.url.lastIndexOf('/') + 1)

        this.forkSource = { resource, markdown, frontmatter, containerUrl }
        this.forkDocument = {
          title: `${frontmatter.name || resource.name.replace(/\.(md|markdown)$/i, '')} (fork)`,
          container: this.selectedContainer || containerUrl
        }
        this.showForkForm = true
        this.showCreateForm = false
        this.showEditForm = false
      } catch (error) {
        console.error('Erreur lors de l\'ouverture du fork :', error)
        alert('Impossible de lire le document à forker : ' + (error.message || error))
      } finally {
        this.isLoading = false
      }
    },

    async createFork () {
      if (!this.forkSource || !this.forkDocument.title) return

      const source = this.forkSource
      const webId = this.user?.webId || source.frontmatter.author
      if (!webId) {
        alert('Impossible de déterminer votre WebID : reconnectez-vous à votre Pod.')
        return
      }

      const parentUri = source.frontmatter.uri || source.resource.url
      const container = this.forkDocument.container || source.containerUrl
      const base = container.endsWith('/') ? container : `${container}/`
      const filename = `${this.slugify(this.forkDocument.title)}-${Date.now()}.md`
      const forkUri = `${base}${encodeURIComponent(filename)}`
      const date = new Date().toISOString()

      const forkMarkdown = buildForkMarkdown({
        parentMarkdown: source.markdown,
        parentUri,
        forkUri,
        forkTitle: this.forkDocument.title,
        author: webId,
        date
      })
      const parentMarkdown = addForkUriToParentMarkdown({
        parentMarkdown: source.markdown,
        forkUri,
        parentUriFallback: source.resource.url,
        authorFallback: webId
      })
      const parentFrontmatter = parseDocumentMarkdown(parentMarkdown).frontmatter

      this.isLoading = true
      let warning = ''

      try {
        await writeFileAtUrl(forkUri, forkMarkdown, 'text/markdown;charset=utf-8')
        await writeFileAtUrl(source.resource.url, parentMarkdown, 'text/markdown;charset=utf-8')
      } catch (error) {
        console.error('Erreur lors de la création du fork :', error)
        alert('Impossible de créer le fork sur le Pod : ' + (error.message || error))
        this.isLoading = false
        return
      }

      try {
        await reindexDocument({
          content: forkMarkdown,
          fileName: filename,
          metadata: buildDocumentMetadata({
            uri: forkUri,
            author: webId,
            date,
            parentUri,
            forkUris: []
          })
        })
        await reindexDocument({
          content: parentMarkdown,
          fileName: source.resource.name,
          metadata: buildDocumentMetadata({
            uri: parentFrontmatter.uri || source.resource.url,
            author: parentFrontmatter.author || webId,
            date: this.normalizeDate(parentFrontmatter.date),
            parentUri: parentFrontmatter.parentUri || null,
            forkUris: Array.isArray(parentFrontmatter.forkUris)
              ? parentFrontmatter.forkUris
              : []
          })
        })
      } catch (error) {
        console.error('Erreur lors de la réindexation du fork :', error)
        warning = `\n\nLe fork est créé sur le Pod, mais sa réindexation Albert a échoué : ${error.message || error}`
      }

      await this.loadResources(container)
      this.closeForkForm()
      this.isLoading = false
      alert(`Fork créé :\n${forkUri}${warning}`)
    },

    async unpublishResource (resource) {
      this.isLoading = true
      try {
        const result = await unpublishDocument({ fileName: resource.name })
        const count = Array.isArray(result?.deleted_document_ids)
          ? result.deleted_document_ids.length
          : 0

        alert(
          count > 0
            ? `Document retiré d'Albert (${count} version(s)) :\n${resource.name}`
            : `Aucune version Albert trouvée pour :\n${resource.name}`
        )
      } catch (error) {
        console.error('Erreur lors de la dépublication :', error)
        alert(`Impossible de dépublier ${resource.name} : ${error.message || error}`)
      } finally {
        this.isLoading = false
      }
    },

    async deleteResource (resource) {
      if (!confirm(`Supprimer définitivement ${resource.name} du Pod et d'Albert ?`)) {
        return
      }

      this.isLoading = true
      let warning = ''

      try {
        try {
          await unpublishDocument({ fileName: resource.name })
        } catch (error) {
          console.error('Erreur lors de la suppression Albert :', error)
          warning = `\n\nLa suppression dans Albert a échoué : ${error.message || error}`
        }

        await deleteFileInPod(resource.url)

        if (this.editingResource?.url === resource.url) {
          this.closeEditForm()
        }
        if (this.forkSource?.resource.url === resource.url) {
          this.closeForkForm()
        }

        await this.loadResources(this.selectedContainer)
        alert(`Document supprimé du Pod :\n${resource.url}${warning}`)
      } catch (error) {
        console.error('Erreur lors de la suppression du document :', error)
        alert(`Impossible de supprimer ${resource.name} : ${error.message || error}`)
      } finally {
        this.isLoading = false
      }
    }
  }
}
</script>

<style scoped>
.pod-view {
  max-width: 800px;
  margin: 0 auto;
}

.login-section {
  text-align: center;
  padding: 2rem;
  background: #f8f9fa;
  border-radius: 8px;
  margin: 2rem 0;
}

.hint {
  color: #6c757d;
  font-size: 0.9rem;
}

.login-error {
  color: #c62828;
  margin-top: 1rem;
  font-weight: bold;
}

.pod-error {
  background: #fff3e0;
  border: 1px solid #ffb74d;
  border-left: 5px solid #ef6c00;
  border-radius: 8px;
  padding: 1rem;
  margin: 1.5rem 0;
  color: #4e342e;
}

.pod-error h3 {
  margin-top: 0;
  color: #e65100;
}

.connected-as {
  word-break: break-all;
  margin: 0;
}

.pod-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #e3f2fd;
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 2rem;
}

.actions-section {
  margin: 2rem 0;
}

.create-form {
  background: #f8f9fa;
  padding: 1.5rem;
  border-radius: 8px;
  margin: 2rem 0;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: bold;
}

.form-group input,
.form-group textarea,
.form-group select {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-family: inherit;
}

.document-meta {
  background: #fff;
  border: 1px solid #dee2e6;
  border-radius: 6px;
  padding: 0.75rem;
  margin-bottom: 1rem;
  font-size: 0.875rem;
  word-break: break-all;
}

.document-meta p {
  margin: 0.25rem 0;
}

.document-meta ul {
  margin: 0.25rem 0 0.25rem 1.25rem;
}

.document-meta a {
  color: #1976D2;
}

.resource-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.form-actions {
  margin-top: 1rem;
  text-align: right;
}

.container-item,
.resource-item {
  background: #fff;
  border: 1px solid #dee2e6;
  border-radius: 8px;
  padding: 1rem;
  margin-bottom: 1rem;
}

.btn {
  padding: 0.5rem 1rem;
  border-radius: 4px;
  border: none;
  cursor: pointer;
  font-weight: bold;
}

.btn-primary {
  background-color: #1976D2;
  color: white;
}

.btn-secondary {
  background-color: #4CAF50;
  color: white;
}

.btn-outline {
  background-color: transparent;
  color: #1976D2;
  border: 1px solid #1976D2;
}

.btn-danger {
  background-color: #f44336;
  color: white;
}

.btn-sm {
  padding: 0.25rem 0.5rem;
  font-size: 0.875rem;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
