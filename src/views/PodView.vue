<template>
  <div class="pod-view">
    <h2 class="page-title">{{ $t('pod.title') }}</h2>

    <div v-if="!isLoggedIn" class="login-section">
      <h3>{{ $t('pod.login.title') }}</h3>
      <p class="hint">{{ $t('pod.login.hint') }}</p>

      <div class="form-group webid-field">
        <label for="webIdInput">{{ $t('pod.login.webId') }}</label>
        <input
          id="webIdInput"
          v-model="webIdInput"
          type="url"
          :placeholder="$t('pod.login.webIdPlaceholder')"
          autocomplete="url"
        />
        <p class="hint">{{ $t('pod.login.webIdHint') }}</p>
      </div>

      <button @click="handleLogin" class="btn btn-primary" :disabled="isLoading">
        {{ isLoading ? $t('pod.login.redirecting') : $t('pod.login.submit') }}
      </button>
      <p v-if="loginError" class="login-error">{{ loginError }}</p>
    </div>

    <div v-else class="pod-shell">
      <div class="pod-info">
        <p class="connected-as">{{ $t('pod.connectedAs') }} <strong>{{ user.webId || user.name }}</strong></p>
        <button @click="handleLogout" class="btn btn-outline">{{ $t('pod.logout') }}</button>
      </div>

      <div v-if="podError" class="pod-error">
        <h3>{{ $t('pod.error.title') }}</h3>
        <p>{{ podError }}</p>
        <p class="hint">{{ $t('pod.error.hint') }}</p>
      </div>

      <div class="browser">
        <div class="browser-toolbar">
          <PodBreadcrumbs
            v-if="breadcrumbs.length > 0"
            :items="breadcrumbs"
            @navigate="navigateToContainer"
          />

          <div class="browser-actions">
            <button
              type="button"
              class="icon-btn"
              :aria-label="$t('pod.actions.refresh')"
              :title="$t('pod.actions.refresh')"
              :disabled="isLoading"
              @click="loadContainers"
            >
              ⟳
            </button>
            <button
              type="button"
              class="btn btn-primary desktop-new"
              :disabled="isLoading"
              @click="openCreateMenu"
            >
              ＋ {{ $t('pod.new.action') }}
            </button>
          </div>
        </div>

        <div class="browser-search">
          <input
            id="resourceFilter"
            v-model="resourceFilter"
            type="search"
            :placeholder="$t('pod.filter.placeholder')"
            :aria-label="$t('pod.filter.placeholder')"
          />
        </div>

        <div v-if="clipboard" class="clipboard-bar" role="status">
          <span class="clipboard-label">
            {{ clipboard.mode === 'cut'
              ? $t('pod.clipboard.cutNotice', { name: clipboard.resource.name })
              : $t('pod.clipboard.copyNotice', { name: clipboard.resource.name }) }}
          </span>
          <div class="clipboard-actions">
            <button
              type="button"
              class="btn btn-sm btn-primary"
              :disabled="clipboardBusy"
              @click="pasteClipboard"
            >
              {{ $t('pod.clipboard.paste') }}
            </button>
            <button
              type="button"
              class="btn btn-sm btn-outline"
              :disabled="clipboardBusy"
              @click="clearClipboard"
            >
              {{ $t('pod.clipboard.cancel') }}
            </button>
          </div>
        </div>

        <p v-if="isLoading" class="browser-loading" role="status">
          {{ $t('common.loading') }}
        </p>

        <section
          v-if="selectedContainer === podRoot && containers.length > 0"
          class="browser-section"
        >
          <h3 class="section-title">{{ $t('pod.containers.title') }}</h3>
          <ul class="entry-list">
            <li v-for="container in containers" :key="container.url">
              <button
                type="button"
                class="entry-row"
                @click="loadResources(container.url)"
              >
                <span class="entry-icon" aria-hidden="true">📁</span>
                <span class="entry-main">
                  <span class="entry-name">{{ container.name }}</span>
                  <span class="entry-meta">{{ $t('pod.containers.folder') }}</span>
                </span>
                <span class="entry-chevron" aria-hidden="true">›</span>
              </button>
            </li>
          </ul>
        </section>

        <section
          v-if="subContainers.length > 0 && selectedContainer !== podRoot"
          class="browser-section"
        >
          <h3 class="section-title">{{ $t('pod.subcontainers') }}</h3>
          <ul class="entry-list">
            <li v-for="container in sortedSubContainers" :key="container.url">
              <button
                type="button"
                class="entry-row"
                @click="navigateToContainer(container.url)"
              >
                <span class="entry-icon" aria-hidden="true">📁</span>
                <span class="entry-main">
                  <span class="entry-name">{{ container.name }}</span>
                  <span class="entry-meta">{{ $t('pod.containers.folder') }}</span>
                </span>
                <span class="entry-chevron" aria-hidden="true">›</span>
              </button>
            </li>
          </ul>
        </section>

        <section class="browser-section">
          <h3 class="section-title">
            {{ $t('pod.resources.title', { name: currentContainerName || $t('pod.breadcrumbs.root') }) }}
          </h3>
          <p class="browser-path">{{ selectedContainer }}</p>

          <p v-if="filteredResources.length === 0" class="empty-state">
            {{ resources.length === 0 ? $t('pod.resources.empty') : $t('pod.filter.empty') }}
          </p>

          <ul v-else class="entry-list">
            <li
              v-for="resource in filteredResources"
              :key="resource.url"
              class="entry-item"
            >
              <button
                type="button"
                class="entry-row"
                @click="viewResource(resource)"
              >
                <span class="entry-icon" aria-hidden="true">{{ fileIcon(resource) }}</span>
                <span class="entry-main">
                  <span class="entry-name">{{ resource.name }}</span>
                  <span class="entry-meta">
                    <span v-if="resource.modified">
                      {{ $t('pod.meta.modified', { date: formatResourceDate(resource.modified) }) }}
                    </span>
                    <span v-if="resource.size !== null">
                      {{ $t('pod.meta.size', { size: formatFileSize(resource.size) }) }}
                    </span>
                  </span>
                </span>
              </button>
              <button
                type="button"
                class="entry-menu"
                :aria-label="$t('pod.actions.more', { name: resource.name })"
                @click.stop="openResourceActions(resource)"
              >
                ⋮
              </button>
            </li>
          </ul>
        </section>
      </div>
    </div>

    <button
      v-if="isLoggedIn"
      type="button"
      class="fab"
      :aria-label="$t('pod.new.action')"
      @click="openCreateMenu"
    >
      ＋
    </button>

    <input
      ref="fileInput"
      type="file"
      multiple
      class="visually-hidden"
      @change="handleFileUpload"
    />

    <ActionSheet
      :open="showCreateMenu"
      :title="$t('pod.new.title')"
      :actions="createActions"
      @select="handleCreateAction"
      @close="showCreateMenu = false"
    />

    <ActionSheet
      :open="showActionSheet"
      :title="actionResource ? $t('pod.actions.titleFor', { name: actionResource.name }) : ''"
      :actions="resourceActions"
      @select="handleResourceAction"
      @close="closeResourceActions"
    />

    <ModalSheet
      :open="showCreateForm"
      :title="$t('pod.create.title')"
      @close="showCreateForm = false"
    >
      <form @submit.prevent="createDocument">
        <div class="form-group">
          <label for="documentTitle">{{ $t('pod.create.documentTitle') }}</label>
          <input
            id="documentTitle"
            v-model="newDocument.title"
            type="text"
            required
            :placeholder="$t('pod.create.titlePlaceholder')"
          />
        </div>

        <div class="form-group">
          <label for="documentContent">{{ $t('pod.create.content') }}</label>
          <textarea
            id="documentContent"
            v-model="newDocument.content"
            rows="10"
            required
            :placeholder="$t('pod.create.contentPlaceholder')"
          ></textarea>
        </div>

        <div class="form-group">
          <label>
            <input type="checkbox" v-model="newDocument.shareWithOthers" />
            {{ $t('pod.create.share') }}
          </label>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary" :disabled="isLoading">{{ $t('pod.create.submit') }}</button>
          <button type="button" @click="showCreateForm = false" class="btn btn-outline">{{ $t('common.cancel') }}</button>
        </div>
      </form>
    </ModalSheet>

    <ModalSheet
      :open="showCreateFolderForm"
      :title="$t('pod.folders.create')"
      @close="closeCreateFolderForm"
    >
      <form @submit.prevent="createFolder">
        <div class="form-group">
          <label for="folderName">{{ $t('pod.folders.name') }}</label>
          <input
            id="folderName"
            v-model="newFolder.name"
            type="text"
            required
            :placeholder="$t('pod.folders.placeholder')"
          />
        </div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary" :disabled="isLoading">{{ $t('pod.folders.submit') }}</button>
          <button type="button" @click="closeCreateFolderForm" class="btn btn-outline">{{ $t('common.cancel') }}</button>
        </div>
      </form>
    </ModalSheet>

    <ModalSheet
      :open="showEditForm && !!editingResource"
      :title="$t('pod.edit.title')"
      @close="closeEditForm"
    >
      <p class="hint">{{ editingResource?.url }}</p>
      <form @submit.prevent="saveEditedDocument">
        <div class="form-group">
          <label for="editDocumentTitle">{{ $t('pod.edit.documentTitle') }}</label>
          <input
            id="editDocumentTitle"
            v-model="editDocument.title"
            type="text"
            required
            :placeholder="$t('pod.edit.titlePlaceholder')"
          />
        </div>

        <div class="form-group">
          <label for="editDocumentContent">{{ $t('pod.edit.content') }}</label>
          <textarea
            id="editDocumentContent"
            v-model="editDocument.content"
            rows="10"
            required
            :placeholder="$t('pod.edit.contentPlaceholder')"
          ></textarea>
        </div>

        <div class="document-meta">
          <p><strong>{{ $t('pod.edit.uri') }}</strong> {{ editMeta.uri }}</p>
          <p><strong>{{ $t('pod.edit.author') }}</strong> {{ editMeta.author }}</p>
          <p><strong>{{ $t('pod.edit.date') }}</strong> {{ editMeta.date }}</p>
          <p v-if="editMeta.parentUri">
            <strong>{{ $t('pod.edit.parent') }}</strong>
            <a :href="editMeta.parentUri" target="_blank" rel="noopener noreferrer">{{ editMeta.parentUri }}</a>
          </p>
          <template v-if="editMeta.forkUris.length">
            <p><strong>{{ $t('pod.edit.forks') }}</strong></p>
            <ul>
              <li v-for="forkUri in editMeta.forkUris" :key="forkUri">
                <a :href="forkUri" target="_blank" rel="noopener noreferrer">{{ forkUri }}</a>
              </li>
            </ul>
          </template>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary" :disabled="isLoading">{{ $t('common.save') }}</button>
          <button type="button" @click="closeEditForm" class="btn btn-outline">{{ $t('common.cancel') }}</button>
        </div>
      </form>
    </ModalSheet>

    <ModalSheet
      :open="showForkForm && !!forkSource"
      :title="$t('pod.fork.title')"
      @close="closeForkForm"
    >
      <p class="hint">{{ $t('pod.fork.source') }} {{ forkSource?.resource.url }}</p>
      <form @submit.prevent="createFork">
        <div class="form-group">
          <label for="forkTitle">{{ $t('pod.fork.forkTitle') }}</label>
          <input
            id="forkTitle"
            v-model="forkDocument.title"
            type="text"
            required
            :placeholder="$t('pod.fork.forkTitlePlaceholder')"
          />
        </div>

        <div class="form-group">
          <label for="forkContainer">{{ $t('pod.fork.container') }}</label>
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
          <button type="submit" class="btn btn-primary" :disabled="isLoading">{{ $t('pod.fork.submit') }}</button>
          <button type="button" @click="closeForkForm" class="btn btn-outline">{{ $t('common.cancel') }}</button>
        </div>
      </form>
    </ModalSheet>

    <ModalSheet
      :open="showShareForm && !!shareSource"
      :title="$t('pod.share.title')"
      @close="closeShareForm"
    >
      <p class="hint">{{ shareSource?.resource.url }}</p>
      <form @submit.prevent="shareResource">
        <div class="form-group">
          <label for="shareWebId">{{ $t('pod.share.webId') }}</label>
          <input
            id="shareWebId"
            v-model="shareWebId"
            type="url"
            required
            :placeholder="$t('pod.share.webIdPlaceholder')"
          />
          <p class="hint">{{ $t('pod.share.hint') }}</p>
        </div>
        <div class="form-group">
          <label>
            <input type="checkbox" v-model="shareRead" />
            {{ $t('pod.share.read') }}
          </label>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary" :disabled="isLoading">{{ $t('pod.share.submit') }}</button>
          <button type="button" @click="closeShareForm" class="btn btn-outline">{{ $t('common.cancel') }}</button>
        </div>
      </form>
    </ModalSheet>

    <FolderPicker
      :open="showFolderPicker"
      :title="$t('pod.folderPicker.title')"
      :start-url="selectedContainer || podRoot"
      :root-url="podRoot"
      :exclude-url="selectedContainer"
      @select="handleFolderSelected"
      @close="closeFolderPicker"
    />

    <DocumentViewer
      :open="viewer.open"
      :title="viewer.title"
      :url="viewer.url"
      :content="viewer.content"
      :loading="viewer.loading"
      :error="viewer.error"
      @close="closeViewer"
    />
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
  writeBlobAtUrl,
  deleteFileInPod,
  ensureContainer
} from '../services/solid'
import { buildDocumentMarkdown, buildDocumentMetadata, parseDocumentMarkdown } from '../services/document'
import { buildForkMarkdown, addForkUriToParentMarkdown } from '../services/fork'
import {
  uploadDocument,
  reindexDocument,
  unpublishDocument,
  listDocuments
} from '../services/albert'
import {
  notifyError,
  notifyInfo,
  notifySuccess,
  notifyWarning
} from '../services/notifications'
import { confirmAction } from '../services/confirm'
import { getUserFacingError } from '../utils/errors'
import { shareResourceWithAgent } from '../services/sharing'
import PodBreadcrumbs from '../components/PodBreadcrumbs.vue'
import DocumentViewer from '../components/DocumentViewer.vue'
import ActionSheet from '../components/ActionSheet.vue'
import ModalSheet from '../components/ModalSheet.vue'
import FolderPicker from '../components/FolderPicker.vue'

export default {
  name: 'PodView',
  components: {
    PodBreadcrumbs,
    DocumentViewer,
    ActionSheet,
    ModalSheet,
    FolderPicker
  },
  data () {
    return {
      showCreateForm: false,
      newDocument: {
        title: '',
        content: '',
        shareWithOthers: true
      },
      containers: [],
      subContainers: [],
      resources: [],
      resourceFilter: '',
      selectedContainer: '',
      podRoot: '',
      isLoading: false,
      loginError: '',
      webIdInput: '',
      podError: '',
      showCreateFolderForm: false,
      showCreateMenu: false,
      showActionSheet: false,
      actionResource: null,
      newFolder: {
        name: ''
      },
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
      },
      showMoveForm: false,
      showFolderPicker: false,
      showShareForm: false,
      shareSource: null,
      shareWebId: '',
      shareRead: true,
      moveSource: null,
      clipboard: null,
      clipboardBusy: false,
      viewer: {
        open: false,
        title: '',
        url: '',
        content: '',
        loading: false,
        error: ''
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
        list.unshift({ url: this.selectedContainer, name: this.$t('pod.fork.currentContainer') })
      }
      if (
        this.podRoot &&
        !list.some((container) => container.url === this.podRoot)
      ) {
        list.push({ url: this.podRoot, name: this.$t('pod.fork.podRoot') })
      }
      return list
    },
    currentContainerName () {
      return this.containerName(this.selectedContainer)
    },
    breadcrumbs () {
      const current = this.selectedContainer
      if (!current) return []

      const root = this.podRoot
      if (!root) {
        return [{ name: this.containerName(current), url: current }]
      }

      if (!current.startsWith(root)) {
        return [
          { name: this.$t('pod.breadcrumbs.root'), url: root },
          { name: this.containerName(current), url: current }
        ]
      }

      const items = [{ name: this.$t('pod.breadcrumbs.root'), url: root }]
      const relative = current.slice(root.length).replace(/\/+$/, '')

      if (relative) {
        let accumulated = root
        for (const segment of relative.split('/').filter(Boolean)) {
          accumulated += `${segment}/`
          items.push({
            name: decodeURIComponent(segment),
            url: accumulated
          })
        }
      }

      return items
    },
    sortedSubContainers () {
      return [...this.subContainers].sort((a, b) =>
        a.name.localeCompare(b.name, this.$i18n.locale)
      )
    },
    filteredResources () {
      const query = this.resourceFilter.trim().toLowerCase()
      return [...this.resources]
        .filter((resource) =>
          !query || resource.name.toLowerCase().includes(query)
        )
        .sort((a, b) =>
          a.name.localeCompare(b.name, this.$i18n.locale)
        )
    },
    createActions () {
      return [
        {
          id: 'document',
          icon: '📝',
          label: this.$t('pod.create.title')
        },
        {
          id: 'folder',
          icon: '📁',
          label: this.$t('pod.folders.create')
        },
        {
          id: 'upload',
          icon: '📤',
          label: this.$t('pod.upload.action')
        },
        {
          id: 'refresh',
          icon: '⟳',
          label: this.$t('pod.actions.refresh')
        }
      ]
    },
    resourceActions () {
      const resource = this.actionResource
      if (!resource) return []

      const actions = [
        { id: 'view', icon: '👁️', label: this.$t('pod.resources.view') }
      ]

      if (this.isEditable(resource)) {
        actions.push(
          { id: 'edit', icon: '✏️', label: this.$t('pod.resources.edit') },
          { id: 'fork', icon: '🍴', label: this.$t('pod.resources.fork') }
        )
      }

      if (this.isMovable(resource)) {
        actions.push(
          { id: 'cut', icon: '✂️', label: this.$t('pod.clipboard.cut') },
          { id: 'copy', icon: '📋', label: this.$t('pod.clipboard.copy') },
          { id: 'move', icon: '📦', label: this.$t('pod.move.action') }
        )
      }

      if (this.isIndexable(resource)) {
        actions.push(
          { id: 'reindex', icon: '🔄', label: this.$t('pod.resources.reindex') },
          { id: 'unpublish', icon: '🚫', label: this.$t('pod.resources.unpublish') }
        )
      }

      actions.push({
        id: 'share',
        icon: '🔐',
        label: this.$t('pod.share.action')
      })

      actions.push({
        id: 'delete',
        icon: '🗑️',
        label: this.$t('pod.resources.delete'),
        danger: true
      })

      return actions
    }
  },
  async mounted () {
    this.webIdInput = import.meta.env.VITE_SOLID_WEB_ID || ''
    const info = getSessionInfo()
    if (info.isLoggedIn && info.webId) {
      await this.login({ webId: info.webId })
      this.loadContainers()
    }
  },
  methods: {
    ...mapActions(['login', 'logout']),

    friendlyError (error) {
      return getUserFacingError(error, this.$t)
    },

    openCreateMenu () {
      this.showCreateMenu = true
    },

    handleCreateAction (action) {
      this.showCreateMenu = false
      if (action === 'document') {
        this.showCreateForm = true
      } else if (action === 'folder') {
        this.showCreateFolderForm = true
      } else if (action === 'upload') {
        this.$refs.fileInput?.click()
      } else if (action === 'refresh') {
        this.loadContainers()
      }
    },

    openResourceActions (resource) {
      this.actionResource = resource
      this.showActionSheet = true
    },

    closeResourceActions () {
      this.showActionSheet = false
      this.actionResource = null
    },

    handleResourceAction (action) {
      const resource = this.actionResource
      this.closeResourceActions()
      if (!resource) return

      if (action === 'view') this.viewResource(resource)
      else if (action === 'edit') this.openEditResource(resource)
      else if (action === 'fork') this.openForkResource(resource)
      else if (action === 'move') this.openMoveResource(resource)
      else if (action === 'cut') this.cutResource(resource)
      else if (action === 'copy') this.copyResource(resource)
      else if (action === 'reindex') this.reindexResource(resource)
      else if (action === 'unpublish') this.unpublishResource(resource)
      else if (action === 'share') this.openShareResource(resource)
      else if (action === 'delete') this.deleteResource(resource)
    },

    fileIcon (resource) {
      const name = String(resource?.name || '').toLowerCase()
      if (/\.(png|jpe?g|gif|webp|svg|avif)$/.test(name)) return '🖼️'
      if (/\.pdf$/.test(name)) return '📕'
      if (/\.(md|markdown)$/.test(name)) return '📝'
      if (/\.(html?|xml)$/.test(name)) return '🌐'
      if (/\.(json|jsonld|ttl)$/.test(name)) return '🧾'
      if (/\.(txt|csv)$/.test(name)) return '📄'
      if (/\.(mp3|wav|ogg)$/.test(name)) return '🎵'
      if (/\.(mp4|webm|mov)$/.test(name)) return '🎬'
      return '📄'
    },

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
        // Priorité au WebID saisi dans l'interface, sinon celui du .env.
        // En mode mock, le service Solid utilise son propre WebID simulé :
        // aucun WebID réel n'est donc requis.
        const webId = this.webIdInput.trim() || import.meta.env.VITE_SOLID_WEB_ID
        if (!webId && !isMockMode()) {
          throw new Error('Saisissez votre WebID ou configurez VITE_SOLID_WEB_ID.')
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

        // Recharge aussi le conteneur courant : « Actualiser » doit refléter
        // les fichiers ajoutés depuis un autre client, pas seulement la racine.
        const target = this.selectedContainer || root
        await this.loadResources(target)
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
        this.subContainers = items.filter((item) => item.isContainer)
        this.resources = items.filter((item) => !item.isContainer)
      } catch (error) {
        console.error('Erreur lors du chargement des ressources:', error)
        notifyError(this.$t('pod.notifications.loadContainerError', { error: this.friendlyError(error) }))
      } finally {
        this.isLoading = false
      }
    },

    async navigateToContainer (containerUrl) {
      if (!containerUrl || containerUrl === this.selectedContainer) return
      await this.loadResources(containerUrl)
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
        notifyError(this.$t('pod.notifications.selectContainer'))
        return
      }

      const webId = this.user?.webId
      if (!webId) {
        notifyError(this.$t('pod.notifications.noWebId'))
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
        notifyError(this.$t('pod.notifications.createError', { error: this.friendlyError(error) }))
        this.isLoading = false
        return
      }

      if (this.newDocument.shareWithOthers) {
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
          indexWarning = this.$t('pod.notifications.albertIndexFailed', {
            error: this.friendlyError(error)
          })
        }
      } else {
        indexWarning = this.$t('pod.notifications.notShared')
      }

      try {
        // Relance le listing pour afficher le nouveau fichier
        await this.loadResources(target)
      } finally {
        this.isLoading = false
      }

      this.newDocument = { title: '', content: '', shareWithOthers: true }
      this.showCreateForm = false

      if (indexWarning) {
        notifyWarning(
          this.$t('pod.notifications.createdNotIndexed', { url: documentUrl }) +
          '\n\n' + indexWarning
        )
      } else {
        notifySuccess(this.$t('pod.notifications.created', { url: documentUrl }))
      }
    },

    async handleFileUpload (event) {
      const files = Array.from(event.target.files || [])
      event.target.value = ''
      if (files.length === 0) return

      const target = this.selectedContainer || this.podRoot
      if (!target) {
        notifyError(this.$t('pod.notifications.selectContainer'))
        return
      }

      const base = target.endsWith('/') ? target : `${target}/`
      this.isLoading = true
      let imported = 0
      let failed = 0

      for (const file of files) {
        try {
          const url = `${base}${encodeURIComponent(file.name)}`
          await writeBlobAtUrl(
            url,
            file,
            file.type || 'application/octet-stream'
          )
          imported++
        } catch (error) {
          failed++
          console.error(`Import de ${file.name} impossible :`, error)
        }
      }

      try {
        await this.loadResources(target)
      } finally {
        this.isLoading = false
      }

      if (failed > 0) {
        notifyWarning(this.$t('pod.upload.partial', { imported, failed }))
      } else {
        notifySuccess(this.$t('pod.upload.success', { count: imported }))
      }
    },

    async createFolder () {
      const name = this.newFolder.name.trim()
      if (!name) {
        notifyError(this.$t('pod.notifications.folderNameRequired'))
        return
      }

      const target = this.selectedContainer || this.podRoot
      if (!target) {
        notifyError(this.$t('pod.notifications.selectContainer'))
        return
      }

      const base = target.endsWith('/') ? target : `${target}/`
      const folderUrl = `${base}${encodeURIComponent(this.slugify(name))}/`

      this.isLoading = true
      try {
        await ensureContainer(folderUrl)
        this.newFolder = { name: '' }
        this.showCreateFolderForm = false
        await this.loadResources(target)
        notifySuccess(this.$t('pod.notifications.folderCreated', { url: folderUrl }))
      } catch (error) {
        console.error('Erreur lors de la création du dossier :', error)
        notifyError(this.$t('pod.notifications.folderError', { error: this.friendlyError(error) }))
      } finally {
        this.isLoading = false
      }
    },

    closeCreateFolderForm () {
      this.showCreateFolderForm = false
      this.newFolder = { name: '' }
    },

    async viewResource (resource) {
      const url = typeof resource === 'string' ? resource : resource.url
      const name = typeof resource === 'string'
        ? this.containerName(url)
        : resource.name
      const isText = this.isTextResource(name)

      this.viewer = {
        open: true,
        title: name,
        url,
        content: '',
        loading: isText,
        error: ''
      }

      if (!isText) return

      try {
        const content = await readFileInPod(url)
        let title = name
        let body = content

        if (/\.(md|markdown)$/i.test(name)) {
          const { frontmatter, body: markdownBody } = parseDocumentMarkdown(content)
          title = frontmatter.name || name
          body = markdownBody.trim()
        }

        this.viewer = {
          open: true,
          title,
          url,
          content: body,
          loading: false,
          error: ''
        }
      } catch (error) {
        console.error('Erreur lors de la lecture du fichier:', error)
        this.viewer = {
          open: true,
          title: name,
          url,
          content: '',
          loading: false,
          error: this.$t('pod.notifications.readError', { error: this.friendlyError(error) })
        }
      }
    },

    closeViewer () {
      this.viewer = {
        open: false,
        title: '',
        url: '',
        content: '',
        loading: false,
        error: ''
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
          notifyWarning(this.$t('pod.notifications.reindexWarning', {
            ids: result.failed_deletions.join(', ')
          }))
        } else {
          notifySuccess(this.$t('pod.notifications.reindexed', { name: resource.name }))
        }
      } catch (error) {
        console.error('Erreur lors de la réindexation :', error)
        notifyError(this.$t('pod.notifications.reindexError', {
          name: resource.name,
          error: this.friendlyError(error)
        }))
      } finally {
        this.isLoading = false
      }
    },

    /** Seuls les fichiers Markdown peuvent être édités et forkés. */
    isEditable (resource) {
      return /\.(md|markdown)$/i.test(resource.name)
    },

    isTextResource (name) {
      return /\.(md|markdown|txt|html?|json|jsonld|ttl|csv)$/i.test(name)
    },

    /** Formats texte déplaçables sans perte de contenu. */
    isMovable (resource) {
      return /\.(md|markdown|txt|html|json|ttl)$/i.test(resource.name)
    },

    formatResourceDate (value) {
      if (!value) return ''
      return new Date(value).toLocaleString(this.$i18n.locale, {
        dateStyle: 'short',
        timeStyle: 'short'
      })
    },

    formatFileSize (bytes) {
      if (bytes === null || bytes === undefined) return ''
      const locale = this.$i18n.locale
      if (bytes < 1024) {
        return new Intl.NumberFormat(locale, {
          style: 'unit',
          unit: 'byte',
          unitDisplay: 'short'
        }).format(bytes)
      }
      if (bytes < 1024 * 1024) {
        return new Intl.NumberFormat(locale, {
          style: 'unit',
          unit: 'kilobyte',
          unitDisplay: 'short',
          maximumFractionDigits: 1
        }).format(bytes / 1024)
      }
      return new Intl.NumberFormat(locale, {
        style: 'unit',
        unit: 'megabyte',
        unitDisplay: 'short',
        maximumFractionDigits: 1
      }).format(bytes / (1024 * 1024))
    },

    openMoveResource (resource) {
      this.moveSource = { resource }
      this.showFolderPicker = true
      this.showCreateForm = false
      this.showCreateFolderForm = false
      this.showEditForm = false
      this.showForkForm = false
    },

    closeFolderPicker () {
      this.showFolderPicker = false
      this.moveSource = null
    },

    openShareResource (resource) {
      this.shareSource = { resource }
      this.shareWebId = ''
      this.shareRead = true
      this.showShareForm = true
      this.showCreateForm = false
      this.showCreateFolderForm = false
      this.showEditForm = false
      this.showForkForm = false
    },

    closeShareForm () {
      this.showShareForm = false
      this.shareSource = null
      this.shareWebId = ''
      this.shareRead = true
    },

    async shareResource () {
      if (!this.shareSource || !this.shareWebId.trim()) return

      this.isLoading = true
      try {
        await shareResourceWithAgent(
          this.shareSource.resource.url,
          this.shareWebId.trim(),
          { read: this.shareRead }
        )
        notifySuccess(this.$t('pod.share.success', {
          webId: this.shareWebId.trim()
        }))
        this.closeShareForm()
      } catch (error) {
        console.error('Partage de la ressource impossible :', error)
        notifyError(this.$t('pod.share.error', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.isLoading = false
      }
    },

    async handleFolderSelected (target) {
      const resource = this.moveSource?.resource
      this.showFolderPicker = false
      this.moveSource = null
      if (resource && target) {
        await this.moveResourceTo(resource, target)
      }
    },

    cutResource (resource) {
      this.clipboard = {
        mode: 'cut',
        resource,
        sourceContainer: this.selectedContainer
      }
      notifyInfo(this.$t('pod.clipboard.cutNotice', { name: resource.name }))
    },

    copyResource (resource) {
      this.clipboard = {
        mode: 'copy',
        resource,
        sourceContainer: this.selectedContainer
      }
      notifyInfo(this.$t('pod.clipboard.copyNotice', { name: resource.name }))
    },

    clearClipboard () {
      this.clipboard = null
    },

    async pasteClipboard () {
      if (!this.clipboard || this.clipboardBusy) return

      const { mode, resource, sourceContainer } = this.clipboard
      const target = this.selectedContainer

      if (!target) return
      if (target === sourceContainer) {
        notifyError(this.$t('pod.clipboard.sameContainer'))
        return
      }

      this.clipboardBusy = true
      try {
        const success = mode === 'cut'
          ? await this.moveResourceTo(resource, target)
          : await this.copyResourceTo(resource, target)

        if (success) {
          this.clipboard = null
        }
      } catch (error) {
        console.error('Collage impossible :', error)
        notifyError(this.$t('pod.clipboard.pasteError', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.clipboardBusy = false
      }
    },

    async moveResourceTo (resource, target) {
      const sourceContainer = resource.url.slice(
        0,
        resource.url.lastIndexOf('/') + 1
      )

      if (!target || target === sourceContainer) {
        notifyError(this.$t('pod.move.same'))
        return false
      }

      this.isLoading = true
      try {
        const base = target.endsWith('/') ? target : `${target}/`
        const filename = resource.name
        const newUrl = `${base}${encodeURIComponent(filename)}`

        // Évite d'écraser une ressource existante dans le conteneur cible.
        const targetItems = await listContainer(target)
        if (targetItems.some((item) => item.name === filename)) {
          notifyError(this.$t('pod.move.exists'))
          return false
        }

        const content = await readFileInPod(resource.url)
        let newContent = content

        if (this.isEditable(resource)) {
          const { frontmatter, body } = parseDocumentMarkdown(content)
          newContent = buildDocumentMarkdown({
            uri: newUrl,
            title: frontmatter.name || filename.replace(/\.(md|markdown)$/i, ''),
            body: body.trim(),
            author: frontmatter.author || this.user?.webId || '',
            date: this.normalizeDate(frontmatter.date),
            parentUri: frontmatter.parentUri || null,
            forkUris: Array.isArray(frontmatter.forkUris) ? frontmatter.forkUris : []
          })
        }

        await writeFileAtUrl(
          newUrl,
          newContent,
          this.isEditable(resource)
            ? 'text/markdown;charset=utf-8'
            : 'text/plain;charset=utf-8'
        )
        await deleteFileInPod(resource.url)

        // Mise à jour de l'index Albert :
        // - document déjà indexé : réindexation avec la nouvelle URI ;
        // - document non indexé : signalement explicite ;
        // - statut inconnu : invitation à réindexer manuellement.
        let indexWarning = ''
        let indexNotice = ''

        if (this.isIndexable(resource)) {
          try {
            const documents = await listDocuments()
            const isIndexed = (documents?.data || [])
              .some((document) => document.name === filename)

            if (isIndexed) {
              let metadata
              if (this.isEditable(resource)) {
                const { frontmatter } = parseDocumentMarkdown(newContent)
                metadata = buildDocumentMetadata({
                  uri: newUrl,
                  author: frontmatter.author || this.user?.webId || '',
                  date: this.normalizeDate(frontmatter.date),
                  parentUri: frontmatter.parentUri || null,
                  forkUris: Array.isArray(frontmatter.forkUris)
                    ? frontmatter.forkUris
                    : []
                })
              } else {
                metadata = buildDocumentMetadata({
                  uri: newUrl,
                  author: this.user?.webId || '',
                  date: new Date().toISOString()
                })
              }

              await reindexDocument({
                content: newContent,
                fileName: filename,
                metadata
              })
            } else {
              indexNotice = this.$t('pod.notifications.moveNotIndexed', {
                name: filename
              })
            }
          } catch (error) {
            console.warn('Mise à jour de l\'index après déplacement impossible :', error.message)
            indexWarning = this.$t('pod.notifications.moveIndexUnknown', {
              error: this.friendlyError(error)
            })
          }
        }

        if (this.editingResource?.url === resource.url) this.closeEditForm()
        if (this.forkSource?.resource.url === resource.url) this.closeForkForm()

        await this.loadResources(target)

        const movedMessage = this.$t('pod.move.moved', { url: newUrl })
        if (indexWarning) {
          notifyWarning(movedMessage + '\n\n' + indexWarning)
        } else if (indexNotice) {
          notifyInfo(movedMessage + '\n\n' + indexNotice)
        } else {
          notifySuccess(movedMessage)
        }

        return true
      } catch (error) {
        console.error('Erreur lors du déplacement :', error)
        notifyError(this.$t('pod.move.error', {
          name: resource.name,
          error: this.friendlyError(error)
        }))
        return false
      } finally {
        this.isLoading = false
      }
    },

    async copyResourceTo (resource, target) {
      if (!this.isMovable(resource)) return false

      const base = target.endsWith('/') ? target : `${target}/`
      const date = new Date().toISOString()
      const webId = this.user?.webId || ''

      this.isLoading = true
      try {
        if (this.isEditable(resource)) {
          const markdown = await readFileInPod(resource.url)
          const { frontmatter } = parseDocumentMarkdown(markdown)
          const parentUri = frontmatter.uri || resource.url
          const title = this.$t('pod.clipboard.forkTitle', {
            name: frontmatter.name || resource.name.replace(/\.(md|markdown)$/i, '')
          })
          const filename = `${this.slugify(title)}-${Date.now()}.md`
          const forkUri = `${base}${encodeURIComponent(filename)}`

          const targetItems = await listContainer(target)
          if (targetItems.some((item) => item.name === filename)) {
            notifyError(this.$t('pod.move.exists'))
            return false
          }

          const forkMarkdown = buildForkMarkdown({
            parentMarkdown: markdown,
            parentUri,
            forkUri,
            forkTitle: title,
            author: webId || frontmatter.author || '',
            date
          })
          const parentMarkdown = addForkUriToParentMarkdown({
            parentMarkdown: markdown,
            forkUri,
            parentUriFallback: resource.url,
            authorFallback: webId || frontmatter.author || ''
          })
          const parentFrontmatter = parseDocumentMarkdown(parentMarkdown).frontmatter

          await writeFileAtUrl(forkUri, forkMarkdown, 'text/markdown;charset=utf-8')
          await writeFileAtUrl(resource.url, parentMarkdown, 'text/markdown;charset=utf-8')

          let warning = ''
          try {
            await reindexDocument({
              content: forkMarkdown,
              fileName: filename,
              metadata: buildDocumentMetadata({
                uri: forkUri,
                author: webId || frontmatter.author || '',
                date,
                parentUri,
                forkUris: []
              })
            })
            await reindexDocument({
              content: parentMarkdown,
              fileName: resource.name,
              metadata: buildDocumentMetadata({
                uri: parentFrontmatter.uri || resource.url,
                author: parentFrontmatter.author || webId,
                date: this.normalizeDate(parentFrontmatter.date),
                parentUri: parentFrontmatter.parentUri || null,
                forkUris: Array.isArray(parentFrontmatter.forkUris)
                  ? parentFrontmatter.forkUris
                  : []
              })
            })
          } catch (error) {
            console.warn('Réindexation du fork impossible :', error.message)
            warning = this.$t('pod.notifications.forkReindexFailed', {
              error: this.friendlyError(error)
            })
          }

          await this.loadResources(target)
          if (warning) {
            notifyWarning(
              this.$t('pod.clipboard.pasted', { url: forkUri }) +
              '\n\n' + warning
            )
          } else {
            notifySuccess(this.$t('pod.clipboard.pasted', { url: forkUri }))
          }

          return true
        }

        const content = await readFileInPod(resource.url)
        const extension = resource.name.includes('.')
          ? `.${resource.name.split('.').pop()}`
          : ''
        const baseName = resource.name.replace(/\.[^.]+$/, '')
        const filename = `${baseName}-copie-${Date.now()}${extension}`
        const newUrl = `${base}${encodeURIComponent(filename)}`

        await writeFileAtUrl(newUrl, content, 'text/plain;charset=utf-8')
        await this.loadResources(target)
        notifySuccess(this.$t('pod.clipboard.pasted', { url: newUrl }))
        return true
      } catch (error) {
        console.error('Erreur lors de la copie :', error)
        notifyError(this.$t('pod.clipboard.pasteError', {
          error: this.friendlyError(error)
        }))
        return false
      } finally {
        this.isLoading = false
      }
    },

    slugify (value) {
      return value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9-_]+/gi, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase()
    },

    containerName (url) {
      if (!url) return ''
      const clean = String(url).replace(/\/+$/, '')
      const segment = clean.split('/').filter(Boolean).pop()
      try {
        return decodeURIComponent(segment || url)
      } catch {
        return segment || url
      }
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
        notifyError(this.$t('pod.notifications.editReadError', { error: this.friendlyError(error) }))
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
        notifyError(this.$t('pod.notifications.noWebId'))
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
        notifyError(this.$t('pod.notifications.editError', { error: this.friendlyError(error) }))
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
        warning = this.$t('pod.notifications.editReindexFailed', {
          error: this.friendlyError(error)
        })
      }

      await this.loadResources(this.selectedContainer)
      this.closeEditForm()
      this.isLoading = false

      if (warning) {
        notifyWarning(
          this.$t('pod.notifications.editedNotIndexed', { url: resource.url }) +
          '\n\n' + warning
        )
      } else {
        notifySuccess(this.$t('pod.notifications.edited', { url: resource.url }))
      }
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
        notifyError(this.$t('pod.notifications.forkReadError', { error: this.friendlyError(error) }))
      } finally {
        this.isLoading = false
      }
    },

    async createFork () {
      if (!this.forkSource || !this.forkDocument.title) return

      const source = this.forkSource
      const webId = this.user?.webId || source.frontmatter.author
      if (!webId) {
        notifyError(this.$t('pod.notifications.noWebId'))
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
        notifyError(this.$t('pod.notifications.forkError', { error: this.friendlyError(error) }))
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
        warning = this.$t('pod.notifications.forkReindexFailed', {
          error: this.friendlyError(error)
        })
      }

      await this.loadResources(container)
      this.closeForkForm()
      this.isLoading = false

      if (warning) {
        notifyWarning(
          this.$t('pod.notifications.forkedNotIndexed', { url: forkUri }) +
          '\n\n' + warning
        )
      } else {
        notifySuccess(this.$t('pod.notifications.forked', { url: forkUri }))
      }
    },

    async unpublishResource (resource) {
      this.isLoading = true
      try {
        const result = await unpublishDocument({ fileName: resource.name })
        const count = Array.isArray(result?.deleted_document_ids)
          ? result.deleted_document_ids.length
          : 0

        if (count > 0) {
          notifySuccess(this.$t('pod.notifications.unpublished', {
            count,
            name: resource.name
          }))
        } else {
          notifyInfo(this.$t('pod.notifications.notPublished', { name: resource.name }))
        }
      } catch (error) {
        console.error('Erreur lors de la dépublication :', error)
        notifyError(this.$t('pod.notifications.unpublishError', {
          name: resource.name,
          error: this.friendlyError(error)
        }))
      } finally {
        this.isLoading = false
      }
    },

    async deleteResource (resource) {
      const confirmed = await confirmAction({
        title: this.$t('pod.notifications.deleteConfirmTitle'),
        message: this.$t('pod.notifications.deleteConfirmMessage', { name: resource.name }),
        confirmLabel: this.$t('common.delete'),
        cancelLabel: this.$t('common.cancel'),
        danger: true
      })
      if (!confirmed) {
        return
      }

      this.isLoading = true
      let warning = ''

      try {
        try {
          await unpublishDocument({ fileName: resource.name })
        } catch (error) {
          console.error('Erreur lors de la suppression Albert :', error)
          warning = this.$t('pod.notifications.deleteUnpublishFailed', {
            error: this.friendlyError(error)
          })
        }

        await deleteFileInPod(resource.url)

        if (this.editingResource?.url === resource.url) {
          this.closeEditForm()
        }
        if (this.forkSource?.resource.url === resource.url) {
          this.closeForkForm()
        }

        await this.loadResources(this.selectedContainer)

        if (warning) {
          notifyWarning(
            this.$t('pod.notifications.deletedNotUnpublished', { url: resource.url }) +
            '\n\n' + warning
          )
        } else {
          notifySuccess(this.$t('pod.notifications.deleted', { url: resource.url }))
        }
      } catch (error) {
        console.error('Erreur lors de la suppression du document :', error)
        notifyError(this.$t('pod.notifications.deleteError', {
          name: resource.name,
          error: this.friendlyError(error)
        }))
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

.webid-field {
  max-width: 32rem;
  margin: 1.25rem auto;
  text-align: left;
}

.webid-field input {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-family: inherit;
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

.resource-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  color: #6c757d;
  font-size: 0.8rem;
  margin: 0.25rem 0 0;
}

.resource-filter {
  margin-bottom: 1rem;
}

.filter-empty {
  margin-bottom: 1rem;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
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

.subcontainers {
  margin: 1.5rem 0;
}

.subcontainer-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.subcontainer-item {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 0.8rem;
  border: 1px solid #90caf9;
  border-radius: 6px;
  background: #e3f2fd;
  color: #0d47a1;
  font: inherit;
  font-weight: bold;
  cursor: pointer;
}

.subcontainer-item:hover:not(:disabled),
.subcontainer-item:focus-visible {
  background: #bbdefb;
}

.subcontainer-item:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.resources-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.resources-header h3 {
  margin: 0;
}

.container-url {
  margin: 0.25rem 0 1rem;
  overflow-wrap: anywhere;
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

.btn:focus-visible,
.subcontainer-item:focus-visible {
  outline: 2px solid #1565C0;
  outline-offset: 2px;
}

@media (max-width: 640px) {
  .pod-info {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .form-actions {
    text-align: left;
  }
}

/* ============================================================
   Navigateur de Pod mobile-first
   ============================================================ */
.page-title {
  margin: 0 0 1rem;
  font-size: 1.35rem;
}

.pod-shell {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.browser {
  background: #ffffff;
  border: 1px solid #dee2e6;
  border-radius: 14px;
  padding: 0.75rem;
}

.browser-toolbar {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.browser-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

.icon-btn {
  min-width: 2.75rem;
  min-height: 2.75rem;
  border-radius: 10px;
  border: 1px solid #cfd8dc;
  background: #ffffff;
  color: #455a64;
  font-size: 1.2rem;
  cursor: pointer;
}

.icon-btn:hover,
.icon-btn:focus-visible {
  background: #eceff1;
}

.icon-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.browser-search input {
  width: 100%;
  min-height: 2.75rem;
  padding: 0.6rem 0.8rem;
  border: 1px solid #cfd8dc;
  border-radius: 10px;
  font: inherit;
}

.browser-loading {
  color: #6c757d;
  text-align: center;
  padding: 0.5rem;
}

.clipboard-bar {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  background: #e3f2fd;
  border: 1px solid #90caf9;
  border-radius: 10px;
  padding: 0.6rem 0.75rem;
  margin-top: 0.5rem;
}

.clipboard-label {
  font-size: 0.85rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.clipboard-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

[data-theme="dark"] .clipboard-bar {
  background: #1e3a5f;
  border-color: #3a6a9a;
}

.browser-section {
  margin-top: 1rem;
}

.section-title {
  margin: 0 0 0.5rem;
  font-size: 0.78rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #607d8b;
}

.browser-path {
  margin: 0 0 0.5rem;
  font-size: 0.75rem;
  color: #90a4ae;
  overflow-wrap: anywhere;
}

.entry-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.35rem;
}

.entry-item {
  display: flex;
  align-items: stretch;
  gap: 0.25rem;
}

.entry-row {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 3.5rem;
  padding: 0.5rem 0.75rem;
  border: none;
  border-radius: 10px;
  background: #f8f9fa;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.entry-row:hover,
.entry-row:focus-visible {
  background: #e3f2fd;
}

.entry-icon {
  flex: none;
  width: 2rem;
  text-align: center;
  font-size: 1.35rem;
}

.entry-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.entry-name {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.entry-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  font-size: 0.78rem;
  color: #6c757d;
}

.entry-chevron {
  flex: none;
  color: #90a4ae;
  font-size: 1.5rem;
  line-height: 1;
}

.entry-menu {
  position: relative;
  z-index: 1;
  flex: none;
  width: 3rem;
  min-height: 3.5rem;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: #546e7a;
  font-size: 1.4rem;
  cursor: pointer;
}

.entry-menu:hover,
.entry-menu:focus-visible {
  background: #eceff1;
}

.fab {
  position: fixed;
  right: 1rem;
  bottom: calc(1rem + env(safe-area-inset-bottom));
  z-index: 1500;
  width: 3.75rem;
  height: 3.75rem;
  border-radius: 50%;
  border: none;
  background: #1976D2;
  color: #ffffff;
  font-size: 1.8rem;
  line-height: 1;
  box-shadow: 0 8px 24px rgba(25, 118, 210, 0.4);
  cursor: pointer;
}

.fab:focus-visible {
  outline: 3px solid #90caf9;
  outline-offset: 3px;
}

.desktop-new {
  display: none;
}

[data-theme="dark"] .browser {
  background: #1e1e1e;
  border-color: #3a3a3a;
}

[data-theme="dark"] .icon-btn,
[data-theme="dark"] .browser-search input {
  background: #262626;
  color: #e6e6e6;
  border-color: #3a3a3a;
}

[data-theme="dark"] .entry-row {
  background: #262626;
  color: #e6e6e6;
}

[data-theme="dark"] .entry-row:hover,
[data-theme="dark"] .entry-row:focus-visible {
  background: #2f3b45;
}

[data-theme="dark"] .entry-menu {
  color: #b0bec5;
}

[data-theme="dark"] .entry-menu:hover,
[data-theme="dark"] .entry-menu:focus-visible {
  background: #2f3b45;
}

[data-theme="dark"] .section-title {
  color: #90a4ae;
}

[data-theme="dark"] .browser-path {
  color: #78909c;
}

@media (min-width: 720px) {
  .browser-toolbar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }

  .browser-actions {
    justify-content: flex-end;
  }

  .desktop-new {
    display: inline-flex;
  }

  .fab {
    display: none;
  }

  .entry-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
