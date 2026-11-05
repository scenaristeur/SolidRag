# Solid vs Albert RAG

## User

- https://solidproject.org/TR/protocol
- https://guides.ia.numerique.gouv.fr/albert-api/guides/rag#step-1-recherche-des-extraits-de-textes-pertinents-par-rapport-a-une-question

## DeepSeek

Vos deux sources décrivent des mécanismes de **récupération d'informations** (retrieval), mais ils répondent à des problématiques et s'appuient sur des architectures radicalement différentes.

Voici une analyse comparative de la façon dont le **Solid Protocol** et le **guide RAG d'Albert API** abordent la recherche et l'accès à la donnée.

### 🔍 Solid Protocol : Une découverte par le Web des Données Liées

Le Solid Protocol n'est pas un moteur de recherche, mais une spécification qui définit comment des applications interagissent avec des données stockées de manière décentralisée dans des **Pods** (Personal Online Datastores)[reference:0][reference:1].

*   **Paradigme** : **Décentralisé et basé sur les ressources**. La découverte repose sur le suivi de liens (principe du "follow your nose") et sur l'architecture du Web (HTTP, URIs)[reference:2][reference:3].
*   **Unité d'accès** : La **ressource** individuelle, identifiée par une URI et généralement structurée en RDF (JSON-LD, Turtle)[reference:4]. Ces ressources sont organisées dans des **conteneurs LDP** (Linked Data Platform) qui agissent comme des collections hiérarchiques[reference:5][reference:6].
*   **Mécanisme de requête** : L'accès se fait par des requêtes HTTP standard (GET, POST, etc.) sur les ressources[reference:7]. Pour des requêtes plus complexes, le protocole s'appuie sur **SPARQL**, le langage de requête standard du Web Sémantique, qui permet d'interroger la structure des graphes RDF[reference:8][reference:9].
*   **Portée de la recherche** : La recherche peut être locale à un Pod ou **fédérée** à travers plusieurs sources de données décentralisées en utilisant SPARQL[reference:10].

### 🧠 Albert API (RAG) : Une recherche sémantique dans un corpus centralisé

Le guide Albert API décrit une approche de **RAG** (Retrieval-Augmented Generation), dont l'objectif est de fournir à un LLM un contexte pertinent pour limiter ses hallucinations[reference:11].

*   **Paradigme** : **Centralisé et vectoriel**. La recherche s'effectue dans une **base de données vectorielle** (vector store) gérée par l'API[reference:12].
*   **Unité d'accès** : Le **chunk** (fragment de texte). Les documents importés sont découpés en morceaux, puis convertis en **vecteurs** (embeddings) qui capturent leur sens sémantique[reference:13][reference:14].
*   **Mécanisme de requête** : L'API propose un point de terminaison `/v1/search`. La recherche peut être :
    *   **Sémantique** : Basée sur la similarité cosinus entre le vecteur de la requête et ceux des chunks[reference:15].
    *   **Lexicale** : Recherche par mots-clés classique.
    *   **Hybride** : Combine les deux approches, souvent via un algorithme de **Reciprocal Rank Fusion (RRF)** pour fusionner les classements[reference:16][reference:17].
*   **Portée de la recherche** : La recherche est circonscrite aux **collections** de documents préalablement importées et indexées dans le vector store de l'API[reference:18][reference:19]. Il ne s'agit pas d'une découverte sur le Web ouvert, mais d'une interrogation d'un corpus maîtrisé.

### 💎 En résumé : Deux philosophies opposées

La différence fondamentale réside dans leur finalité :

*   **Solid Protocol** fournit les **règles de l'interopérabilité** pour un écosystème de données décentralisées. Il permet à un agent de **découvrir et de requêter** des données réparties sur le Web, en respectant les permissions. La pertinence dépend de la structure RDF et de la puissance de SPARQL.
*   **Albert API (RAG)** fournit un **service de recherche sémantique** sur un corpus de documents centralisé. Il permet de retrouver les **passages (chunks) les plus pertinents** pour une question, en se basant sur la similarité de sens (embeddings), afin d'alimenter un LLM.

En somme, Solid Protocol est une infrastructure pour un **Web de données décentralisées**, tandis que le RAG d'Albert API est un outil pour **interroger efficacement une base de connaissances fermée**.

## User

Creons une librairie js que l'on peut importer dans n'importe quelle page web permettant de saisir des informations sur un Pod Solid et de les publier dans une collection Albert

## DeepSeek

Créer une librairie JavaScript qui fait le pont entre un Pod Solid et une collection Albert est un projet très intéressant. Il s'agit de combiner deux mondes : la lecture de données décentralisées (Solid) et l'écriture dans un service de recherche vectorielle centralisé (Albert API).

Voici une proposition d'architecture et d'implémentation pour une telle librairie, que nous pourrions appeler **`solid-albert-bridge`**.

### 🏗️ Architecture et Composants Clés

La librairie devra orchestrer trois étapes principales, chacune s'appuyant sur des bibliothèques ou des API spécifiques :

1.  **Authentification à Solid** : Utiliser `@inrupt/solid-client-authn-browser` pour gérer la connexion de l'utilisateur à son Pod[reference:0].
2.  **Lecture des Données du Pod** : Utiliser `@inrupt/solid-client` pour lire le contenu des ressources (fichiers, données structurées) auxquelles l'utilisateur a accès[reference:1]. L'accès se fait via des requêtes HTTP standard (GET) sur les ressources, organisées dans des conteneurs LDP[reference:2].
3.  **Publication vers Albert** : Utiliser l'API REST d'Albert pour créer une collection (si besoin) et y uploader les données extraites. L'authentification se fait via un **Bearer Token** (clé API Albert)[reference:3].

### 💻 Exemple d'Implémentation (Code)

Voici à quoi pourrait ressembler le cœur de la librairie. Ce code est conçu pour être importé dans un projet utilisant un bundler (Vite, Webpack, etc.).

```javascript
// solid-albert-bridge.js
import { login, handleIncomingRedirect, getDefaultSession } from '@inrupt/solid-client-authn-browser';
import { getFile, getSolidDataset, getStringNoLocale, getThing } from '@inrupt/solid-client';

export class SolidAlbertBridge {
  constructor(config) {
    if (!config.albertApiKey || !config.albertBaseUrl) {
      throw new Error('Les configurations albertApiKey et albertBaseUrl sont requises.');
    }
    this.albertApiKey = config.albertApiKey;
    this.albertBaseUrl = config.albertBaseUrl.replace(/\/$/, ''); // Supprime le slash final
  }

  // --- Authentification Solid ---

  async login(oidcIssuer) {
    await login({
      oidcIssuer,
      redirectUrl: new URL("/", window.location.href).toString(),
      clientName: "Solid-Albert Bridge App"
    });
  }

  async handleRedirect() {
    const session = await handleIncomingRedirect();
    if (session.info.isLoggedIn) {
      console.log(`Connecté en tant que ${session.info.webId}`);
    }
    return session;
  }

  getSession() {
    return getDefaultSession();
  }

  // --- Lecture depuis le Pod Solid ---

  /**
   * Récupère le contenu texte d'une ressource du Pod.
   * @param {string} resourceUrl L'URL complète de la ressource sur le Pod.
   * @returns {Promise<string>} Le contenu textuel.
   */
  async fetchResourceContent(resourceUrl) {
    const session = this.getSession();
    if (!session.info.isLoggedIn) {
      throw new Error('Utilisateur non connecté à Solid.');
    }
    // Utilise fetch authentifié de la session Inrupt pour les ressources privées
    const response = await session.fetch(resourceUrl);
    if (!response.ok) {
      throw new Error(`Échec de la récupération de la ressource: ${response.statusText}`);
    }
    // Si la ressource est du texte brut (ex: .txt, .md)
    const contentType = response.headers.get('Content-Type') || '';
    if (contentType.includes('text/plain') || contentType.includes('text/markdown')) {
        return await response.text();
    }
    // Pour les données RDF (JSON-LD, Turtle), on peut extraire une valeur textuelle.
    // Ceci est un exemple simplifié : il faudrait cibler le bon prédicat.
    // ...
    throw new Error('Type de contenu non supporté pour l\'extraction directe.');
  }

  // --- Publication vers Albert API ---

  /**
   * Crée une nouvelle collection dans Albert.
   * @param {string} name Le nom de la collection.
   * @returns {Promise<Object>} L'objet collection créé (avec son id).
   */
  async createAlbertCollection(name) {
    const response = await fetch(`${this.albertBaseUrl}/v1/collections`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.albertApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: name,
        visibility: 'private' // ou 'public' selon le besoin
      })
    });
    if (!response.ok) {
      throw new Error(`Erreur lors de la création de la collection Albert: ${await response.text()}`);
    }
    return await response.json();
  }

  /**
   * Upload un fichier (ou un contenu texte) dans une collection Albert.
   * @param {number} collectionId L'ID de la collection cible.
   * @param {string | Blob} content Le contenu à uploader.
   * @param {string} fileName Le nom du fichier.
   */
  async uploadToAlbert(collectionId, content, fileName = 'document.txt') {
    const formData = new FormData();
    // Si le contenu est une chaîne, on le transforme en Blob pour l'upload
    const fileBlob = content instanceof Blob ? content : new Blob([content], { type: 'text/plain' });
    formData.append('file', fileBlob, fileName);
    formData.append('collection_id', collectionId.toString());

    const response = await fetch(`${this.albertBaseUrl}/v1/documents`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.albertApiKey}`
        // 'Content-Type': 'multipart/form-data' est défini automatiquement par fetch avec FormData
      },
      body: formData
    });

    if (!response.ok) {
      throw new Error(`Erreur lors de l'upload vers Albert: ${await response.text()}`);
    }
    return await response.json(); // Retourne l'objet document créé (avec son id)
  }

  /**
   * Méthode de commodité pour lire un fichier du Pod et l'envoyer vers Albert.
   */
  async publishResourceToAlbert(resourceUrl, collectionName) {
    const content = await this.fetchResourceContent(resourceUrl);
    const collection = await this.createAlbertCollection(collectionName);
    return await this.uploadToAlbert(collection.id, content, resourceUrl.split('/').pop());
  }
}
```

### ⚠️ Points d'Attention et Défis Techniques

1.  **CORS et Sécurité de la Clé API** : L'API Albert utilise l'authentification Bearer[reference:4]. Si vous exposez votre librairie sur une page web publique, la clé API Albert sera visible par tous les utilisateurs. **Il est fortement recommandé de ne jamais exposer une clé API côté client.** La solution la plus sûre est de passer par un **petit serveur proxy** (backend) que vous contrôlez. La librairie JS enverrait les données à votre proxy, qui se chargerait ensuite des appels à Albert avec la clé secrète. Ce proxy devrait également gérer les en-têtes CORS pour autoriser votre page web.

2.  **Formats de Données Hétérogènes** : Le Pod Solid peut contenir des données RDF structurées (JSON-LD, Turtle)[reference:5], du texte brut, ou des fichiers binaires. La fonction `fetchResourceContent` de l'exemple est simplifiée. Une vraie librairie devrait proposer des "extracteurs" pour différents types de contenu (par exemple, extraire toutes les valeurs d'un prédicat RDF spécifique, ou convertir un fichier Markdown en texte brut).

3.  **Gestion de l'Authentification** : Le flux OIDC de Solid nécessite des redirections. La librairie doit être initialisée avec `handleRedirect()` au chargement de la page pour finaliser une connexion en cours[reference:6].

### 💎 En Résumé

La librairie `solid-albert-bridge` agirait comme un **adaptateur** : elle authentifie l'utilisateur sur Solid, extrait le contenu pertinent de son Pod, et le pousse vers le vector store d'Albert pour le rendre interrogeable. L'implémentation la plus robuste et sécurisée passerait par un composant backend pour protéger la clé API Albert.

## User

Une appli pwa vuejs (option api, pas composition api) 
Backlog: 
- En tant qu'utilisateur, je veux pouvoir utiliser un formulaire pour publier des informations au format markdowne et yaml-ld sur mon pod et les enregistrer comme document dans la collection publique spécifique au projet.
-as user : Je veux pouvoir utiliser les modeles llm Albert qui trouvera les documents de la collection publique du projet en rapport avec ma requête . Et me repondra en conséquence.
- as user: cette application doit être simple, friendly,  pour facilement publier sur mon pod, naviguer dans les containers de celui-ci  modifier les ressources et mettre à jour le Rag,  CRUD,  la collection doit inclure comme metadata l'uri du doc, le webid de l'auteur, la date, 
- on doit pouvoir forker un document. Mettre à jours dans les metadatas, les forks descendants et référence aux parents d'un document via les Uri .


## DeepSeek

Voici une proposition d'architecture complète pour votre PWA Vue.js (Options API), pensée pour répondre à l'ensemble de votre backlog.

---

## 🏗️ Architecture et Stack Technique

L'application repose sur une séparation claire entre **l'accès aux données décentralisées (Solid)** et **le service de recherche sémantique (Albert)** .

**Stack recommandée :**
- **Framework :** Vue 3 avec **Options API** (comme exigé).
- **Build :** Vite.
- **PWA :** `vite-plugin-pwa` (support natif de Vue 3 et Workbox pour le cache offline)[reference:0].
- **Solid :** `@inrupt/solid-client-authn-browser` pour l'authentification OIDC et `@inrupt/solid-client` pour les opérations CRUD (LDP)[reference:1].
- **UI :** Une librairie légère comme **PrimeVue** ou **Vuetify** pour un rendu "friendly" et accessible.

**Point de sécurité critique :** La clé API Albert **ne doit jamais être exposée dans le code client** de la PWA. Il est indispensable de passer par un **petit proxy backend** (Node.js/Express, par exemple) qui détiendra la clé secrète. La PWA appellera votre proxy, qui relaiera les requêtes vers Albert. Ce proxy gérera aussi les en-têtes CORS.

---

## 🗂️ Structure du Projet

```
src/
├── main.js                 # Point d'entrée, init PWA + Session Solid
├── App.vue                 # Layout principal (sidebar + router-view)
├── router/
│   └── index.js
├── services/
│   ├── solid.js            # Wrapper pour @inrupt/solid-client (CRUD, navigation)
│   └── albert.js           # Wrapper pour appels au proxy Albert
├── components/
│   ├── SolidLogin.vue
│   ├── ContainerBrowser.vue
│   ├── DocumentForm.vue
│   ├── ForkModal.vue
│   └── RagChat.vue
├── views/
│   ├── PodExplorer.vue
│   ├── PublishView.vue
│   └── ChatView.vue
└── mixins/
    └── solidSession.js     # Mixin réutilisable pour exposer la session Solid
```

---

## 🔑 Composant Central : Le Mixin de Session Solid

Pour respecter l'**Options API**, un **mixin** est idéal pour partager l'état de la session Solid entre les composants sans recourir à Pinia/Vuex.

```javascript
// src/mixins/solidSession.js
import { getDefaultSession, handleIncomingRedirect } from '@inrupt/solid-client-authn-browser';

export default {
  data() {
    return {
      solidSession: getDefaultSession(),
      isLoggedIn: false,
      webId: null,
    };
  },
  async mounted() {
    // Finalise la connexion si on revient d'une redirection OIDC
    await handleIncomingRedirect();
    this.updateSessionState();
    // Écoute les changements d'état de la session
    this.solidSession.events.on('login', () => this.updateSessionState());
    this.solidSession.events.on('logout', () => this.updateSessionState());
  },
  methods: {
    updateSessionState() {
      this.isLoggedIn = this.solidSession.info.isLoggedIn;
      this.webId = this.solidSession.info.webId;
    },
    getAuthenticatedFetch() {
      return this.solidSession.fetch.bind(this.solidSession);
    },
  },
  beforeUnmount() {
    this.solidSession.events.off('login');
    this.solidSession.events.off('logout');
  },
};
```

> La connexion est finalisée via `handleIncomingRedirect()` au montage. L'URL de redirection doit être **statique** (ex: `new URL("/redirect", window.location.href).toString()`) pour éviter les boucles avec le router d'une SPA[reference:2].

---

## 📂 Navigation et CRUD sur le Pod (LDP)

La découverte des ressources se fait via l'API LDP. Un conteneur est un `SolidDataset` contenant des liens vers ses enfants.

**Service `solid.js` :**

```javascript
// src/services/solid.js
import {
  getSolidDataset,
  getContainedResourceUrlAll,
  saveSolidDatasetAt,
  deleteSolidDataset,
  createContainerAt,
} from '@inrupt/solid-client';

export async function listContainer(containerUrl, fetch) {
  const dataset = await getSolidDataset(containerUrl, { fetch });
  return getContainedResourceUrlAll(dataset); // Retourne un tableau d'URLs[reference:3]
}

export async function readResource(url, fetch) {
  // Pour du texte/markdown, on peut utiliser fetch directement
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Erreur lecture: ${response.statusText}`);
  return await response.text();
}

export async function writeResource(url, content, contentType, fetch) {
  // Utilise fetch authentifié pour un PUT (création/mise à jour)
  const response = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: content,
  });
  if (!response.ok) throw new Error(`Erreur écriture: ${response.statusText}`);
  return response;
}

export async function removeResource(url, fetch) {
  await deleteSolidDataset(url, { fetch });
}
```

> `getContainedResourceUrlAll` respecte la sémantique des slashs de Solid et lève une erreur si le dataset n'est pas un conteneur[reference:4].

---

## 📝 Formulaire de Publication (Markdown + YAML-LD)

Le formulaire doit générer un fichier **Markdown** avec un **frontmatter YAML-LD**. Ce fichier est ensuite stocké sur le Pod, puis envoyé à Albert.

**Exemple de ressource générée :**

```markdown
---
@context: "https://www.w3.org/ns/activitystreams"
type: "Document"
name: "Mon document"
author: "https://mon-pod.solidcommunity.net/profile/card#me"
date: "2026-11-01"
parentUri: null
forkUris: []
---

# Contenu du document

Ceci est le corps en Markdown.
```

**Composant `DocumentForm.vue` (extrait) :**

```vue
<script>
import { writeResource } from '@/services/solid';
import { uploadToAlbert } from '@/services/albert';

export default {
  data() {
    return {
      title: '',
      body: '',
      containerUrl: '', // URL du conteneur cible sur le Pod
    };
  },
  methods: {
    async publish() {
      const webId = this.$parent.webId; // Via le mixin
      const docUri = `${this.containerUrl}${Date.now()}-doc.md`;
      const frontmatter = [
        '---',
        `@context: "https://www.w3.org/ns/activitystreams"`,
        `type: "Document"`,
        `name: "${this.title}"`,
        `author: "${webId}"`,
        `date: "${new Date().toISOString()}"`,
        `parentUri: null`,
        `forkUris: []`,
        '---',
        '',
        this.body,
      ].join('\n');

      // 1. Écriture sur le Pod
      await writeResource(docUri, frontmatter, 'text/markdown', this.getAuthenticatedFetch());

      // 2. Upload vers Albert (via le proxy)
      await uploadToAlbert({
        content: frontmatter,
        fileName: docUri.split('/').pop(),
        metadata: { // Métadonnées demandées dans le backlog
          uri: docUri,
          author: webId,
          date: new Date().toISOString(),
        },
      });

      this.$router.push('/pod');
    },
  },
};
</script>
```

**Service `albert.js` (appel au proxy) :**

```javascript
// src/services/albert.js
const PROXY_URL = import.meta.env.VITE_ALBERT_PROXY_URL;

export async function uploadToAlbert({ content, fileName, metadata }) {
  const formData = new FormData();
  formData.append('file', new Blob([content], { type: 'text/markdown' }), fileName);
  formData.append('collection_id', import.meta.env.VITE_ALBERT_COLLECTION_ID);
  // Les métadonnées sont ajoutées au chunk par Albert si fournies[reference:5]
  formData.append('metadata', JSON.stringify(metadata));

  const response = await fetch(`${PROXY_URL}/v1/documents`, {
    method: 'POST',
    body: formData, // Le proxy ajoutera le Bearer token
  });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

export async function searchAlbert(query) {
  const response = await fetch(`${PROXY_URL}/v1/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query,
      collection_ids: [Number(import.meta.env.VITE_ALBERT_COLLECTION_ID)],
      method: 'hybrid', // Sémantique + lexical[reference:6]
    }),
  });
  return response.json();
}
```

> L'endpoint `/v1/documents` accepte un champ `metadata` (JSON stringifié) qui est attaché à chaque chunk[reference:7]. L'endpoint `/v1/search` permet de cibler une ou plusieurs collections via `collection_ids`[reference:8].

---

## 🔀 Logique de Fork

Le fork consiste à :
1. Lire le document parent (son contenu et ses métadonnées YAML-LD).
2. Créer une **nouvelle ressource** sur le Pod avec un nouvel URI.
3. Mettre à jour les métadonnées :
   - `parentUri` de la copie → URI du parent.
   - `forkUris` du parent → ajout de l'URI de la copie.
4. Ré-indexer les deux documents dans Albert (le parent mis à jour et la copie).

```javascript
// Dans un service ou composant dédié
async function forkDocument(parentUri, newContainerUrl, fetch) {
  const parentContent = await readResource(parentUri, fetch);
  const parentFrontmatter = parseFrontmatter(parentContent); // Fonction utilitaire

  const forkUri = `${newContainerUrl}${Date.now()}-fork.md`;
  const forkFrontmatter = {
    ...parentFrontmatter,
    parentUri: parentUri,
    forkUris: [],
    date: new Date().toISOString(),
  };

  // Écriture du fork
  await writeResource(forkUri, stringifyWithFrontmatter(forkFrontmatter, parentFrontmatter.body), 'text/markdown', fetch);

  // Mise à jour du parent (ajout du descendant)
  parentFrontmatter.forkUris = [...(parentFrontmatter.forkUris || []), forkUri];
  await writeResource(parentUri, stringifyWithFrontmatter(parentFrontmatter, parentFrontmatter.body), 'text/markdown', fetch);

  // Ré-indexation Albert pour les deux
  await uploadToAlbert({ content: forkContent, fileName: 'fork.md', metadata: { uri: forkUri, parentUri } });
  await uploadToAlbert({ content: parentUpdatedContent, fileName: 'parent.md', metadata: { uri: parentUri, forkUris: parentFrontmatter.forkUris } });

  return forkUri;
}
```

---

## 💬 Interface de Chat RAG

Le chat utilise les modèles Albert pour répondre aux questions en s'appuyant sur la collection publique du projet.

```vue
<!-- RagChat.vue (extrait) -->
<script>
import { searchAlbert } from '@/services/albert';
import { getDefaultSession } from '@inrupt/solid-client-authn-browser';

export default {
  data() {
    return { messages: [], userInput: '', loading: false };
  },
  methods: {
    async sendMessage() {
      if (!this.userInput.trim()) return;
      const question = this.userInput;
      this.messages.push({ role: 'user', content: question });
      this.userInput = '';
      this.loading = true;

      try {
        // 1. Récupération des chunks pertinents
        const searchResult = await searchAlbert(question);
        const context = searchResult.data.map(c => c.chunk.content).join('\n\n');

        // 2. Appel au proxy pour le chat completion avec le contexte
        const response = await fetch(`${import.meta.env.VITE_ALBERT_PROXY_URL}/v1/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'openweight-medium', // Modèle Albert[reference:9]
            messages: [
              { role: 'system', content: `Tu es un assistant. Réponds en te basant sur ce contexte :\n${context}` },
              ...this.messages,
            ],
          }),
        });
        const data = await response.json();
        this.messages.push({ role: 'assistant', content: data.choices[0].message.content });
      } catch (e) {
        this.messages.push({ role: 'assistant', content: `Erreur : ${e.message}` });
      } finally {
        this.loading = false;
      }
    },
  },
};
</script>
```

---

## 📱 Configuration PWA (Vite)

```javascript
// vite.config.js
import { VitePWA } from 'vite-plugin-pwa';

export default {
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png'],
      manifest: {
        name: 'Solid-Albert Bridge',
        short_name: 'SAB',
        description: 'Publier sur Solid et interroger Albert',
        theme_color: '#1976D2',
        icons: [/* ... */],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
    }),
  ],
};
```

`vite-plugin-pwa` s'intègre nativement à Vue 3 et génère le service worker via Workbox pour le mode offline[reference:10].

---

## ⚠️ Points d'Attention

1.  **Sécurité de la clé API** : Le proxy backend est **non négociable**. La PWA ne doit contenir que l'URL du proxy, jamais le token Albert.
2.  **Gestion du frontmatter** : Le parsing et la sérialisation du YAML-LD doivent être robustes. Utilisez `js-yaml` côté client pour manipuler le frontmatter sans casser la structure.
3.  **Session Solid persistante** : Par défaut, rafraîchir la page déconnecte l'utilisateur. Activez la restauration de session dans `@inrupt/solid-client-authn-browser` pour une meilleure expérience utilisateur[reference:11].
4.  **Indexation Albert** : Après chaque CRUD sur un document du Pod, pensez à **ré-uploader** la version à jour vers Albert pour que le RAG reste synchronisé.

---

## 📋 Plan de Développement Suggéré

| Phase | Tâches |
|-------|--------|
| **1. Fondations** | Init Vite + Vue 3 + PWA. Mettre en place le proxy Albert (Node.js/Express). |
| **2. Authentification** | Intégrer `solid-client-authn-browser`, créer le mixin de session, page de login. |
| **3. Navigation Pod** | Composant `ContainerBrowser` avec `getContainedResourceUrlAll`. |
| **4. CRUD & Publication** | Formulaire Markdown+YAML-LD, écriture sur le Pod, upload vers Albert. |
| **5. Fork** | Logique de fork avec mise à jour des métadonnées parent/descendant. |
| **6. Chat RAG** | Interface de chat, appel `/v1/search` puis `/v1/chat/completions`. |
| **7. Polish** | Design "friendly", gestion des erreurs, tests offline. |

Cette architecture respecte l'ensemble de votre backlog tout en posant les bases d'une application maintenable et sécurisée.


# Complément Première Application
- possibilité pour chaque utilisateur de saisir ses besoins avec ses propres mots et de les partager. 