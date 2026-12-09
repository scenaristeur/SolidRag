# Réutiliser Solid-Albert Bridge dans une autre application

Ce projet est structuré pour servir de socle : l’interface peut être remplacée
sans réécrire les services Solid, Albert, profil, inbox ou index. Ce guide
présente les briques extractibles, leurs dépendances et la marche à suivre.

Pour comprendre les flux internes, lire d’abord
[l’architecture](./ARCHITECTURE.md).

## 1. Choisir son niveau de réutilisation

| Scénario | Ce que vous gardez | Ce que vous remplacez | Effort |
|---|---|---|---|
| Application forkée | Tout le dépôt | Logo, textes, collection, configuration | Faible |
| Nouveau front, même moteur | `src/services/`, `src/utils/`, `src/i18n/`, `server/` | `src/views/`, `src/components/`, `src/store/`, routeur | Moyen |
| Backend RAG seul | `server/` | Tout le front | Faible |
| Service Solid seul | `src/services/solid.js`, `document.js`, `profile.js` | Albert, inbox, UI | Faible à moyen |
| Utilitaires seuls | `src/utils/`, parties pures de `src/services/` | reste | Très faible |

La couche la plus stable est `src/services/`. Les vues ne contiennent aucune
logique réseau critique : elles orchestrent les services et affichent les
résultats.

## 2. Dépendances par brique

| Brique | Fichiers | Dépendances npm | Particularités |
|---|---|---|---|
| Proxy Albert | `server/index.js`, `server/rerank.js` | `express`, `cors`, `helmet`, `express-rate-limit`, `dotenv`, `axios` | Node, variables sans `VITE_` |
| Accès Pod | `src/services/solid.js` | `@inrupt/solid-client`, `@inrupt/solid-client-authn-browser`, `vue-i18n`, `offline.js` | Navigateur, `window`, `sessionStorage` |
| Comptes Solid | `src/services/accounts.js` | `localStorage` | Liste des WebID et compte actif, sans toucher aux besoins personnels |
| Mode hors ligne | `src/services/offline.js` | `localStorage`, `navigator` | Aucune dépendance Vue/i18n/solid : le rejeu reçoit un `executor` |
| Signature des messages | `src/services/messageSignature.js` | Web Crypto, `localStorage` | Aucune dépendance Vue/i18n/solid : les clés publiques sont injectées |
| Documents | `src/services/document.js`, `fork.js` | `js-yaml` | Presque pur ; dépend de `utils/webid.js` |
| Albert client | `src/services/albert.js` | `vue-i18n` | `fetch`, `localStorage`, `import.meta.env` |
| Besoins | `src/services/needs.js` | services `solid`, `document`, `albert` | Un seul fichier Markdown public |
| Carnet / Auberges | `src/services/carnet.js`, `auberges.js` | services `solid`, `document`, `albert`, `matching` | Collections Markdown publiques, vues agrégées sans classement |
| Index | `src/services/indexStatus.js` | services `solid`, `albert`, `document`, `needs`, `carnet`, `auberges`, `reindexHistory` | Cache hash et historique dans `localStorage` |
| Historique d'index | `src/services/reindexHistory.js` | `localStorage` | Décision pure si réglages/historique sont injectés |
| Profil / amis | `src/services/profile.js`, `profileEdit.js`, `friends.js`, `profileMock.js` | `@inrupt/solid-client`, `vue-i18n` | RDF, `foaf:knows`, `schema:skills` |
| Matching | `src/services/matching.js` | aucune | 100 % pur : à copier tel quel |
| Inbox | `src/services/inbox.js`, `inboxState.js`, `inboxModeration.js` | `@inrupt/solid-client`, `js-yaml`, `vue-i18n` | Badge et modération dans `localStorage` |
| Recherche / cohérence / suggestions | `search.js`, `coherence.js`, `suggestions.js` | services ci-dessus | Parties pures facilement testables |
| Multi-Pod | `src/services/multiPod.js`, `accounts.js`, `coherence.js` | services `solid`, `profile` | Candidats dédupliqués, lecture publique de `public/` uniquement |
| UI générique | `confirm.js`, `notifications.js` | `vue` | Peuvent être remplacées par l’hôte |

Si l’application cible n’utilise pas Vue ou Vite, il faut fournir de petits
adaptateurs pour `t()` (i18n), `import.meta.env` (configuration), `localStorage`
et `window`. Les fonctions pures de `src/utils/` et de `document.js` sont
directement réutilisables en Node.

## 3. Intégration minimale

### 3.1 Copier le proxy

1. Copier `server/` et `.env.example`.
2. Installer les dépendances serveur.
3. Renseigner au minimum :

```bash
NODE_ENV=production
ALBERT_API_KEY=...
ALBERT_API_URL=https://albert.api.etalab.gouv.fr/v1/
ALBERT_COLLECTION_NAME=mon-application
ALLOWED_ORIGINS=https://mon-app.example
```

4. Démarrer avec `node server/index.js`.
5. Pointer le front vers `VITE_ALBERT_PROXY_URL=https://mon-app.example`.

Ne jamais déplacer `ALBERT_API_KEY` dans une variable `VITE_*`.

### 3.2 Copier les services

Copier les fichiers utiles de `src/services/` et `src/utils/`, puis conserver
les imports relatifs. Le couple `document.js` + `solid.js` + `albert.js` suffit
pour publier et interroger des documents.

Exemple : publier un document puis l’indexer.

```js
import {
  getPodRoot,
  writeFileToPod,
  getSessionInfo
} from './services/solid'
import {
  buildDocumentMarkdown,
  buildDocumentMetadata
} from './services/document'
import { reindexDocument } from './services/albert'

const { webId } = getSessionInfo()
const uri = `${await getPodRoot()}public/note.md`
const title = 'Ma note'
const body = 'Contenu de la note.'

const markdown = buildDocumentMarkdown({ uri, title, body, author: webId })

await writeFileToPod(
  `${await getPodRoot()}public/`,
  'note.md',
  markdown,
  'text/markdown'
)

await reindexDocument({
  content: markdown,
  fileName: 'note.md',
  metadata: buildDocumentMetadata({ uri, author: webId })
})
```

Conserver un `fileName` stable : le remplacement d’une ancienne version par
Albert repose sur ce nom.

Exemple : recherche RAG.

```js
import { searchAlbert, chatCompletion } from './services/albert'

const results = await searchAlbert(question, {
  collectionIds: [347486],
  method: 'hybrid',
  limit: 5,
  rerank: true,
  llm_filter: true
})

const answer = await chatCompletion([
  { role: 'system', content: 'Réponds uniquement avec les sources fournies.' },
  { role: 'user', content: question }
])
```

`collectionIds` est normalisé par le client en `collection_ids` à la racine du
payload. Conserver ce contrat si vous remplacez le client.

### 3.3 Réutiliser les besoins partagés

```js
import {
  loadSharedNeedsFromPod,
  saveSharedNeedsToPod,
  syncSharedNeedsToAlbert
} from './services/needs'

const { needs } = await loadSharedNeedsFromPod()
const saved = await saveSharedNeedsToPod([
  { id: 1, text: 'Comprendre les protocoles décentralisés', author: webId }
])
await syncSharedNeedsToAlbert(needs, saved.url, saved.markdown)
```

Règles à conserver :

- un seul fichier `public/needs.md` ;
- pas de JSON ;
- les besoins personnels restent locaux ;
- le même Markdown est indexé sous `shared-needs.md`.

### 3.4 Réutiliser la découverte d’amis

```js
import { loadFriendDiscovery } from './services/friends'

const {
  friends,
  needs,
  resources,
  ownSkills,
  loadedAt
} = await loadFriendDiscovery(webId)
```

La découverte lit uniquement `foaf:knows` et les ressources `public/` des amis.
Ne pas ajouter de parcours global du Pod : ce serait une rupture de
confidentialité et une source de requêtes CORS inutiles.

### 3.5 Réutiliser l’inbox

```js
import { getInboxUrl, sendInboxMessage, listInboxMessages } from './services/inbox'

await sendInboxMessage({
  recipientWebId,
  subject: 'À propos de votre ressource',
  body: 'Bonjour…',
  senderWebId: webId,
  senderName: 'Alice',
  resourceUrl: 'https://alice.example.com/public/note.md',
  resourceTitle: 'Ma note'
})

const messages = await listInboxMessages()
```

Conserver le frontmatter Markdown et `threadId` / `inReplyTo` pour garder les
fils de discussion.

#### Modération locale

```js
import {
  blockWebId,
  reportMessage,
  canSendMessage,
  MAX_MESSAGE_LENGTH
} from './services/inboxModeration'

blockWebId('https://bob.example.com/profile/card#me')
reportMessage(message, 'spam')

if (!canSendMessage()) throw new Error('Trop de messages envoyés')
```

Les décisions de fenêtre sont pures (`canSendWithTimestamps`) et les données
restent dans `localStorage` sous le préfixe `solid-inbox-`. Adapter `getStorage()`
si l'application hôte a son propre stockage. Ne pas présenter ce filtre comme
une sécurité serveur : un vrai blocage nécessite une modification des ACL du Pod.

### 3.6 Réutiliser le suivi d’index

```js
import {
  getPublicIndexStatus,
  reindexPublicFolder,
  hashContent
} from './services/indexStatus'

const status = await getPublicIndexStatus({ deepCheck: true })
// status.files, status.orphans, status.counts

const result = await reindexPublicFolder({
  folderUrl: 'https://alice.example.com/public/projets/',
  onProgress: ({ current, total }) => console.log(current, total)
})
```

Le hash est stocké dans `localStorage` sous `solid-albert-index-hashes`. Si
l’application hôte a son propre stockage, remplacer `loadIndexHashes()` et
`saveIndexHashes()`.

### 3.7 Réutiliser le matching besoin ↔ compétences

```js
import { matchFriendsToNeed, mergeSkillMatches } from './services/matching'

const matches = matchFriendsToNeed(friends, activeNeed)
// matches[0].matchScore, matches[0].matchedSkills

const suggestions = mergeSkillMatches(albertSuggestions, matches, { limit: 8 })
```

`matching.js` ne dépend de rien : ni Vue, ni i18n, ni réseau, ni store. Il peut
être copié tel quel dans une autre application ou testé directement en Node.

### 3.8 Réutiliser l'historique et la réindexation planifiée

```js
import {
  getReindexSettings,
  readReindexHistory,
  shouldRunScheduledReindex
} from './services/reindexHistory'

if (shouldRunScheduledReindex({
  status,
  settings: getReindexSettings(),
  history: readReindexHistory()
})) {
  await reindexPublicFolder({ onlyStale: true, trigger: 'scheduled' })
}
```

Conserver l'opt-in : `enabled` vaut `false` par défaut. Si l'hôte n'a pas de
`localStorage`, fournir ses propres `readReindexHistory()` /
`saveReindexSettings()` ou adapter `getStorage()`.

### 3.9 Réutiliser le multi-compte et la comparaison de Pods

```js
import {
  getSavedAccounts,
  rememberAccount,
  setActiveAccountWebId
} from './services/accounts'
import { switchSolidAccount } from './services/solid'
import { buildAccountCandidates, resolveComparisonAccounts } from './services/multiPod'
import { analyzeAccounts } from './services/coherence'

rememberAccount({ webId, name: 'Alice' })
setActiveAccountWebId(webId)

// Un vrai WebID différent redemande une authentification OIDC.
await switchSolidAccount(otherWebId, { name: 'Bob', redirectUrl })

const candidates = buildAccountCandidates({
  currentWebId: webId,
  savedAccounts: getSavedAccounts(),
  friends: friendsFromDiscovery
})
const accounts = await resolveComparisonAccounts(candidates)
const comparison = await analyzeAccounts({ accounts })
// comparison.suggestions[].files[].sourceName indique le Pod d'origine.
```

Règles à conserver :

- les besoins personnels et le besoin actif ne sont **jamais** effacés lors d'un
  changement de compte : seules les données liées au Pod sont réinitialisées ;
- ne comparer que `public/`, en lecture publique (`credentials: 'omit'`) ;
- ignorer les comptes sans racine de Pod accessible plutôt que d'échouer toute
  l'analyse ;
- conserver la provenance (`sourceWebId`, `sourceName`, `publicRead`) sur les
  fichiers et les suggestions ;
- en mode mock, seuls les comptes connus de `MOCK_ACCOUNTS` sont sélectionnables.

### 3.10 Réutiliser le mode hors ligne

```js
import {
  setOfflineEnabled,
  getOfflineStatus,
  cacheText,
  enqueueOfflineWrite,
  replayOfflineWrites
} from './services/offline'

setOfflineEnabled(true) // opt-in explicite, désactivé par défaut

// Mise en cache d'une lecture (le service solid.js le fait déjà).
cacheText(webId, url, content, 'text/markdown')

// File d'attente d'une écriture, avec empreinte de la version de référence.
enqueueOfflineWrite(webId, {
  type: 'writeText',
  url,
  content: 'Nouveau contenu',
  base: fingerprintAncienContenu
})

// Rejeu manuel au retour du réseau. L'executor est fourni par l'hôte :
// readFingerprint() compare la version distante, apply() écrit réellement.
const summary = await replayOfflineWrites(webId, {
  readFingerprint: async (operation) => lireEmpreinteDistante(operation.url),
  apply: async (operation) => ecrireSurLePod(operation)
})
// summary.conflicts contient les écritures dont la base a changé.
```

Règles à conserver :

- activation **opt-in** (`solid-offline-enabled`), jamais par défaut ;
- cache et file séparés par WebID (`solid-offline-cache-v1`,
  `solid-offline-queue-v1`), vidés lors d'un changement de compte ;
- ne jamais mettre en cache les lectures publiques d'un autre Pod ;
- limiter le cache (7 jours, 40 conteneurs, 80 documents, 512 Ko par binaire) ;
- ne résoudre aucun conflit automatiquement : l'utilisateur choisit de forcer
  l'écriture ou de conserver la version distante ;
- adapter `getStorage()` / `navigator.onLine` si l'hôte n'utilise pas le
  navigateur ; fournir un `executor` reconnecté au Pod de l'hôte pour le rejeu.

### 3.11 Réutiliser la signature des messages

```js
import {
  createMessageProof,
  verifyMessageProof,
  proofFieldsFromMessage,
  SIGNATURE_STATUS
} from './services/messageSignature'

const keys = {
  readPublicKey: async (webId) => lireJwkDansLeProfil(webId),
  publishPublicKey: async (webId, jwk) => ecrireJwkDansLeProfil(webId, jwk)
}

const fields = {
  type: 'Message',
  from: webIdExpediteur,
  fromName: 'Alice',
  to: webIdDestinataire,
  date: new Date().toISOString(),
  subject: 'Objet',
  body: 'Bonjour',
  resource: 'https://example.org/note.md',
  resourceTitle: 'Ma note',
  threadId: '',
  inReplyTo: ''
}

const proof = await createMessageProof(fields, webIdExpediteur, keys)
// À sérialiser dans le frontmatter Markdown du message.
const result = await verifyMessageProof(fields, proof, keys)
// result.status ∈ SIGNATURE_STATUS
```

Règles à conserver :

- ne jamais publier la clé privée : elle reste dans `localStorage` sous
  `solid-message-signing-key-v1`, isolée par WebID ;
- publier la clé publique JWK dans le profil avec
  `https://w3id.org/security#publicKeyJwk`, en lecture publique côté
  vérification ;
- signer la charge canonique produite par `proofFieldsFromMessage()` : tout
  champ modifié (y compris `resource`) doit invalider la preuve ;
- refuser l'envoi si la clé publiée ne correspond pas à la clé locale, plutôt
  que d'envoyer un message non signé silencieusement ;
- ne jamais présenter `unsigned`, `invalid`, `unknownKey` ou `unavailable`
  comme vérifié ; une rotation de clé invalide les preuves antérieures ;
- fournir des adaptateurs de clés adaptés à l'hôte (profil Solid, registre ou
  service externe) : le service lui-même reste sans Vue, sans i18n et sans
  dépendance aux autres services.

### 3.12 Réutiliser le carnet et les Auberges et relais

```js
import {
  loadSharedCarnetFromPod,
  saveSharedCarnetToPod,
  syncSharedCarnetToAlbert,
  buildCarnetView
} from './services/carnet'
import {
  loadSharedAubergesFromPod,
  saveSharedAubergesToPod,
  syncSharedAubergesToAlbert,
  buildAubergeDirectory
} from './services/auberges'

const { entries } = await loadSharedAubergesFromPod()
const saved = await saveSharedAubergesToPod([
  {
    id: 'auberge-1',
    kind: 'lieu',
    name: 'La Halte des possibles',
    territory: 'Villeurbanne',
    themes: ['numérique', 'jardinage'],
    description: 'Une salle ouverte pour des ateliers.',
    author: webId
  }
])
await syncSharedAubergesToAlbert(entries, saved.url, saved.markdown)

const directory = buildAubergeDirectory({
  ownEntries: entries,
  friendAuberges: friendDiscovery.auberges
})
```

Règles à conserver :

- un seul fichier `public/auberges.md` (type `AubergeCollection`) et un seul
  `public/carnet.md` (type `CarnetCollection`) ;
- `auberges.md` → `shared-auberges.md` et `carnet.md` → `shared-carnet.md`
  dans Albert, avec le même Markdown que le Pod ;
- les cinq types d’auberge sont `lieu`, `organisation`, `competence`, `idee`,
  `participation` ; aucun champ de score, de rang ou de rémunération ;
- `buildAubergeDirectory()` ne lit que les entrées fournies (Pod courant et
  `public/auberges.md` des amis) : ne pas ajouter de crawl global ;
- une indexation Albert en échec après une écriture Pod réussie est non fatale :
  le fichier Markdown reste la source de vérité ;
- ne pas exposer `matchScore` ou un classement comme valeur d’une personne ou
  d’un lieu.

## 4. Points d’extension

| Besoin | Où intervenir |
|---|---|
| Changer de fournisseur RAG | Remplacer `src/services/albert.js` et/ou `server/index.js` |
| Ajouter une langue | Copier la structure de `messages.fr` dans `messages.<locale>.js` (voir `messages.de.js`), l'importer dans `messages.js`, ajouter le code à `SUPPORTED_LOCALES`, `LOCALE_LABELS`, à la détection du navigateur et du chat (`utils/language.js`), puis fournir un manifest PWA et des tests |
| Changer de store | Réimplémenter les actions de `src/store/index.js` en Pinia ou équivalent |
| Changer de modèle de documents | Adapter `buildDocumentMarkdown()` / `parseDocumentMarkdown()` et les tests |
| Ajouter une source de découverte | Étendre `src/services/friends.js`, sans supprimer le mode `foaf:knows` |
| Ajouter un compte à la comparaison | Passer `fixedAccounts` à `buildAccountCandidates()` ou enregistrer le WebID dans `accounts.js` |
| Remplacer les toasts | Garder l’API `notify*` ou fournir un adaptateur du même nom |
| Héberger le proxy ailleurs | Modifier `VITE_ALBERT_PROXY_URL` et `ALLOWED_ORIGINS` |

## 5. Checklist avant réutilisation

- [ ] Renommer l’application et la collection Albert par défaut.
- [ ] Vérifier que chaque langue de `SUPPORTED_LOCALES` a un manifest PWA et
      des clés de messages identiques (les tests le contrôlent).
- [ ] Si vous ajoutez une langue, mettre à jour les indices de détection et
      `CHAT_STRINGS` dans `utils/language.js`, ainsi que les tests unitaires
      et E2E de l'interface.
- [ ] Copier `.env.example` et vérifier qu’aucun secret n’est préfixé `VITE_`.
- [ ] Déclarer les origines autorisées dans `ALLOWED_ORIGINS`.
- [ ] Décider si les besoins sont partagés ou restent locaux.
- [ ] Vérifier que `collection_ids` est à la racine des requêtes `/v1/search`.
- [ ] Conserver `cache: 'no-store'` pour les listes Solid.
- [ ] Conserver `credentials: 'omit'` pour les lectures publiques des amis et
      des autres Pods comparés.
- [ ] Préserver les besoins personnels lors d'un changement de compte.
- [ ] Garder le scoring besoin ↔ compétences pur si vous réutilisez `matching.js`.
- [ ] Garder le blocage et les signalements locaux ; ne pas les présenter comme
      une modération serveur.
- [ ] Laisser la réindexation planifiée désactivée par défaut (opt-in explicite).
- [ ] Laisser le mode hors ligne désactivé par défaut, isoler cache et file par
      WebID et ne jamais résoudre les conflits automatiquement.
- [ ] Ne jamais publier la clé privée de signature ; garder les clés isolées par
      WebID et refuser un envoi dont la clé publiée ne correspond pas à la
      clé locale.
- [ ] Conserver les formats Markdown (document, besoin, carnet, auberges,
      message) ou fournir un parseur compatible.
- [ ] Ne pas transformer l’annuaire des Auberges en plateforme centrale : le
      Pod courant et les amis `foaf:knows` restent le périmètre de lecture.
- [ ] Adapter les sélecteurs de tests si l’UI change (`entry-row`, `entry-item`,
      `file-row` notamment).
- [ ] Relancer `npm run lint`, `npm test`, `npm run test:proxy` et `npm run build`.

## 6. À ne pas faire

- Ne pas exposer `ALBERT_API_KEY` au navigateur.
- Ne pas utiliser de secret Solid préfixé `VITE_`.
- Ne pas remplacer un filtre LLM vide (`[]`) par « tous les documents ».
- Ne pas crawler tous les Pods pour découvrir des ressources.
- Ne pas parcourir les dossiers privés d'un autre compte lors d'une comparaison.
- Ne pas présenter le blocage local d'un expéditeur comme une modification des
  ACL du Pod.
- Ne pas déclencher de réindexation planifiée sans opt-in explicite.
- Ne pas activer le mode hors ligne par défaut, ni mettre en cache les lectures
  publiques d'un autre Pod, ni écraser une version distante modifiée sans
  accord explicite de l'utilisateur.
- Ne pas présenter un message non signé, invalide ou sans clé comme vérifié, ni
  envoyer un message sans preuve quand l'expéditeur est connu.
- Ne pas supprimer automatiquement les doublons détectés par l’analyse de
  cohérence.
- Ne pas perdre le `fileName` Albert lors d’un renommage : prévoir une
  dépublication puis une réindexation explicite.
- Ne pas remplacer les fichiers Pod du carnet ou des Auberges par une base
  centralisée (Supabase ou autre), ni ajouter de points/karma/score de
  contribution à l’annuaire territorial.

## 7. Miniature de démarrage

```bash
# 1. Backend
cp .env.example .env
# renseigner ALBERT_API_KEY et ALLOWED_ORIGINS
npm run dev:proxy

# 2. Front
npm run dev

# 3. Sans Pod réel
VITE_SOLID_MOCK=1 npm run dev
```

Le mode mock fournit un Pod factice (`alice.example.com`) et un second compte
(`bob.example.com`), à la fois ami et compte sélectionnable, avec des
ressources publiques : idéal pour valider le changement de compte et la
comparaison multi-Pod avant de brancher un vrai WebID.
