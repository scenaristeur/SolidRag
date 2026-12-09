# Architecture de Solid-Albert Bridge

Ce document décrit l’architecture de l’application, les flux de données et les
contrats à respecter. Pour intégrer tout ou partie du projet dans une autre
application, voir le [guide de réutilisation](./REUSE.md).

## 1. Vue d’ensemble

L’application est une PWA Vue 3 qui combine deux systèmes :

- **Solid** : identité (WebID), Pod personnel, profil RDF, inbox, partage WAC/ACP ;
- **Albert** : collection privée, indexation de documents, recherche et génération RAG.

```mermaid
flowchart LR
  UI[Vues et composants Vue] --> Store[Vuex]
  UI --> Services[Services métier]
  Store --> Services
  Services --> Solid[Pod Solid / SDK Inrupt]
  Services --> Proxy[Proxy Express /v1]
  Proxy --> Albert[API Albert]
```

Principe fondamental : **la clé API Albert ne quitte jamais le serveur**. Le
navigateur parle uniquement au proxy Express, qui injecte la clé et applique
CORS, limitation de débit et en-têtes de sécurité.

## 2. Couches et responsabilités

| Couche | Emplacement | Rôle | Réutilisable ? |
|---|---|---|---|
| Présentation | `src/views/`, `src/components/`, `src/App.vue`, `src/router.js` | Écrans, formulaires, navigateur de Pod, chat, visualiseur, SPA et PWA | Partiellement : à remplacer selon l’UI cible |
| État applicatif | `src/store/index.js` | Session, besoins, besoin actif, découverte, cache métier | Facilement remplaçable par Pinia ou un store hôte |
| Services métier | `src/services/` | Solid, Albert, profil, amis, inbox, signature, index, cohérence, recherche | Oui : c’est la couche la plus réutilisable |
| Utilitaires | `src/utils/` | Markdown, sources du chat, langue, thème, erreurs, WebID | Oui, la plupart sont des fonctions pures |
| Internationalisation | `src/i18n/` | Messages FR/EN/ES/DE, configuration `vue-i18n` | Oui, extensible |
| Backend | `server/` | Proxy Albert sécurisé, re-ranking, filtre de pertinence | Oui, indépendant du front |
| Tests | `src/**/*.spec.js`, `server/*.spec.js`, `e2e/` | Unitaires, intégration proxy, navigateur, live optionnel | Oui, à adapter |

Les vues chargent les services directement ou passent par Vuex. Il n’y a pas
d’accès direct à l’API Albert depuis le navigateur.

## 3. Flux principaux

### 3.1 Indexation et suivi de l’index

1. `getPodRoot()` résout la racine du Pod connecté.
2. `collectPublicFiles()` parcourt `public/` (profondeur 4, 300 fichiers max).
3. `getIndexedDocuments()` liste les documents de la collection Albert.
4. `computeIndexStatus()` compare chaque fichier :
   - empreinte FNV-1a du contenu si un hash est connu (prioritaire) ;
   - sinon date de modification Pod / date de création Albert ;
   - la taille Albert n’est **pas** comparable à la taille du fichier Pod.
5. `reindexPublicFile()` réécrit le contenu via `reindexDocument()` ; Albert
   remplace l’ancienne version qui porte le même `fileName`.
6. `reindexPublicFolder()` peut cibler tout `public/` ou un sous-dossier.
7. Un hash est mémorisé localement après chaque réindexation, puis utilisé lors
   de la prochaine vérification.

Cas particuliers : les collections Markdown publiques sont indexées dans Albert
sous un nom stable qui ne dépend pas du propriétaire du Pod :

| Fichier Pod | Nom Albert |
|---|---|
| `public/needs.md` | `shared-needs.md` |
| `public/carnet.md` | `shared-carnet.md` |
| `public/auberges.md` | `shared-auberges.md` |

Le fichier Pod reste l’unique source de vérité. Une collection vide est
signalée par l’état `empty` (`no-carnet-entries`, `no-auberge-entries`) au lieu
d’être indexée comme un document ordinaire.

### 3.2 Chat RAG

1. La vue `ChatView` collecte la question, les réglages et le besoin actif.
2. `searchAlbert()` envoie `collection_ids` à la **racine** de la requête, avec
   la méthode, la limite, les filtres et les options `rerank` / `llm_filter`.
3. Le proxy :
   - élargit les candidats (20–50) ;
   - déduplique par document ;
   - applique `openweight-rerank` ;
   - applique le filtre de pertinence `openweight-small`.
4. `utils/language.js` détecte la langue de la question (FR/EN/ES/DE) et fournit
   les libellés fixes du chat (refus, titres de sources). Le prompt impose un
   grounding strict : uniquement les sources fournies, citations obligatoires,
   aucune connaissance externe, réponse dans la langue de la question.
5. `chatCompletion()` génère la réponse.
6. `replaceDocumentReferences()` et `filterCitedSources()` nettoient la sortie
   avant affichage ; les sources et liens cités ouvrent `DocumentViewer`.

Détail important : les valeurs par défaut du proxy (`rerank`/`llm_filter`
désactivés) sont volontairement différentes des valeurs par défaut de l’UI
(activées). Un filtre LLM qui renvoie `[]` signifie « aucun résultat pertinent »,
pas « utiliser tous les documents ».

### 3.3 Découverte des amis

1. Le profil de l’utilisateur connecté est lu pour obtenir `foaf:knows`.
2. Pour chaque ami, `fetchWebIdProfile()` lit le nom, le stockage et les
   compétences (`schema:skills` / `schema:knowsAbout`).
3. `<pod-ami>/public/needs.md` et `<pod-ami>/public/auberges.md` sont analysés
   séparément (`normalizeFriendNeeds`, `normalizeFriendAuberges`).
4. Le contenu de `<pod-ami>/public/` est parcouru récursivement
   (profondeur 3, 100 ressources par ami).
5. Les besoins, contributions territoriales et ressources sont normalisés,
   dédupliqués puis affichés. `needs.md`, `carnet.md` et `auberges.md` sont
   exclus des ressources génériques : ils ont leurs vues dédiées.

Il n’existe **pas d’annuaire global**. Les lectures publiques utilisent
`credentials: 'omit'` pour éviter d’envoyer le token de l’utilisateur courant à
un autre Pod et pour éviter les préflights CORS inutiles. L’annuaire des
Auberges ne lit donc que le Pod courant et les amis explicitement déclarés.

### 3.4 Inbox et échanges

- L’inbox est découverte via `solid:inbox`, puis `ldp:inbox`, dans le profil.
- Les messages sont des fichiers Markdown avec frontmatter YAML :
  `type`, `from`, `fromName`, `to`, `date`, `subject`, et optionnellement
  `resource`, `resourceTitle`, `threadId`, `inReplyTo`.
- Les fils de discussion reposent sur `threadId` et `inReplyTo`.
- Le badge de non-lus est local (`localStorage`) : Solid ne fournit pas
  d’accusé de lecture.
- Le rafraîchissement utilise un polling de 30 secondes, pas du SSE.
- La modération est locale (`inboxModeration.js`) : blocage d'un expéditeur,
  signalement d'un message, limite de taille et limite d'envoi par fenêtre.
- `listInboxMessages()` applique le blocage avant le tri et le badge non-lu : la
  vue et la navigation restent cohérentes. Aucun message n'est supprimé du Pod.

#### Signature et authenticité des messages

1. `sendInboxMessage()` construit un message signé dès que `senderWebId` est
   fourni. `createMessageProof()` (dans `messageSignature.js`) calcule une
   charge JSON canonique avec `proofFieldsFromMessage()` et la signe en ECDSA
   P-256 (ES256) via Web Crypto. La preuve est ajoutée au frontmatter sous
   `proof` (`type: JsonWebSignature2020`, `algorithm: ES256`,
   `proofPurpose: assertionMethod`, `verificationMethod: <WebID>`).
2. La paire de clés est générée une seule fois par WebID et stockée dans
   `localStorage` (`solid-message-signing-key-v1`). La clé publique JWK est
   publiée dans le profil par `setPublicKeyInProfile()` sous
   `https://w3id.org/security#publicKeyJwk` ; la clé privée n'est jamais
   publiée.
3. `ensureSigningIdentity()` refuse d'écrire si une clé publique différente est
   déjà publiée (rotation ou autre appareil) : l'envoi échoue avec une erreur
   localisée au lieu d'envoyer un message non signé.
4. `listInboxMessages()` vérifie chaque preuve avec la clé publique lue dans le
   profil de l'expéditeur (lecture publique, sans session). Le champ `resource`
   du message signé est remappé depuis `resourceUrl` avant vérification.
5. Cinq statuts sont possibles : `verified`, `unsigned`, `invalid`,
   `unknownKey`, `unavailable`. Un message sans preuve n'est jamais présenté
   comme vérifié ; une rotation de clé invalide les signatures précédentes.
6. `messageSignature.js` ne dépend ni de Vue, ni de l'i18n, ni des services
   Solid : `readPublicKey` et `publishPublicKey` sont injectés par `inbox.js`.

### 3.5 CRUD du profil WebID

`profileEdit.js` modifie le `SolidDataset` du profil avec
`saveSolidDatasetAt`, en conservant les autres triplets. Une nouvelle tentative
est effectuée en cas de conflit ETag.

Les compétences ajoutées suivent le format observé sur les profils Solid réels :

```turtle
<#skill-uuid> solid:publicId <skill:uuid> .
<skill:uuid> schema:name "JavaScript" .
```

Les compétences lues acceptent aussi les littéraux directs, les nœuds nommés
et les nœuds blank.

### 3.6 Matching besoin ↔ compétences

1. Le besoin actif vient du store ; les amis et leurs compétences viennent de
   `loadFriendDiscovery()`.
2. `matching.js` normalise les textes (accents, casse, pluriels/radicaux) et
   calcule un score purement local pour chaque compétence.
3. `matchFriendsToNeed()` classe les amis et expose `matchedSkills` ; aucun
   appel réseau, i18n ou store n'est utilisé dans ce module.
4. La page **Découverte** affiche les amis pertinents et permet de les contacter.
5. `getContactSuggestions()` fusionne ces correspondances avec les suggestions
   Albert via `mergeSkillMatches()`, en dédupliquant par WebID. Le chat affiche
   alors les compétences qui ont déclenché la suggestion.

### 3.7 Historique et réindexation planifiée

1. `reindexPublicFile()` et `reindexPublicFolder()` consignent chaque exécution
   dans `reindexHistory.js` : date, origine (`manual` / `scheduled`), périmètre,
   total, succès et échecs.
2. L'historique est stocké dans `localStorage` sous
   `solid-albert-reindex-history` (20 entrées maximum) ; il ne modifie ni le
   Pod ni Albert.
3. `reindexPublicFolder({ onlyStale: true })` ne traite que les fichiers
   `outdated` ou `missing`.
4. `shouldRunScheduledReindex()` est pure quand les réglages et l'historique
   sont fournis : elle exige l'opt-in, un index obsolète et un intervalle
   écoulé depuis la dernière exécution, y compris manuelle.
5. La réindexation planifiée reste désactivée par défaut
   (`solid-albert-reindex-schedule`, 1440 minutes). Aucune écriture Albert
   n'est déclenchée sans activation explicite.

### 3.8 Modération légère de l'inbox

1. `inboxModeration.js` stocke dans `localStorage` : les WebID bloqués, les
   signalements et les horodatages d'envoi de la fenêtre courante.
2. `sendInboxMessage()` refuse un corps de plus de 4000 caractères et plus de
   10 envois par fenêtre de 10 minutes. L'envoi réussi est ensuite enregistré.
3. `ContactDialog` applique les mêmes limites avant l'appel réseau et affiche un
   compteur de caractères ; le service reste autoritatif.
4. `listInboxMessages()` masque les messages dont le `from` est bloqué et
   plafonne la lecture à 50 fichiers. Le badge non-lu utilise la même fonction.
5. Un signalement est local et dédupliqué par URL du message ; il n'écrit rien
   dans le Pod. Le blocage est un filtre d'affichage, pas une modification ACL.

### 3.9 Comptes multiples et comparaison de Pods

1. `accounts.js` mémorise les WebID connus (`solid-accounts`) et le compte actif
   (`solid-active-account`) dans `localStorage`. Les besoins personnels
   (`solid-personal-needs`, `solid-active-need`) restent globaux.
2. `switchSolidAccount()` change de session. En mode réel, un WebID différent
   impose une déconnexion OIDC puis une nouvelle authentification ; en mode
   mock, seuls les comptes de `MOCK_ACCOUNTS` (Alice et Bob) sont acceptés.
   Le bouton de connexion normal continue de forcer Alice en mode mock.
3. L'action Vuex `switchAccount()` appelle le service, puis `login()` et
   `loadNeeds()`. Le mutation `CLEAR_POD_STATE` ne retire que les besoins
   partagés, l'URL de synchronisation et l'erreur de partage du store ; la
   découverte et le cache de profil sont vidés quand le WebID change.
4. `multiPod.js` fusionne les candidats (compte courant, comptes enregistrés,
   amis, comptes fournis par l'hôte en mode mock) sans doublon de WebID.
   `resolveComparisonAccounts()` déduit la racine du Pod du `storage` du profil
   public, ou de l'origine du WebID en mode mock.
5. `analyzeAccounts()` parcourt uniquement `<racine>/public/` de chaque compte
   avec `credentials: 'omit'` et partage l'analyse de `analyzePod()`. Chaque
   fichier et chaque suggestion conserve `sourceWebId`, `sourceName` et
   `publicRead` : la vue affiche le Pod d'origine sans jamais écrire chez
   l'autre utilisateur.

### 3.10 Mode hors ligne (opt-in)

1. `offline.js` stocke dans `localStorage` un cache par WebID
   (`solid-offline-cache-v1`) et une file d'attente d'écritures
   (`solid-offline-queue-v1`). L'activation (`solid-offline-enabled`) est
   **désactivée par défaut** ; le mode n'est réellement actif que si le réseau
   est coupé (`navigator.onLine === false`).
2. `solid.js` intercepte les lectures `listContainer()`, `readFileInPod()` et
   `readFileBlobInPod()` : hors ligne, elles lisent le cache et lèvent
   `errors.offlineUnavailable` si la ressource n'y est pas. Les lectures
   publiques (`{ public: true }`, amis et comparaison multi-Pod) ne sont jamais
   mises en cache.
3. En line, chaque lecture réussie alimente le cache (TTL 7 jours, 40
   conteneurs et 80 documents par compte, binaires limités à 512 Ko).
4. Les écritures Pod (`writeFileToPod`, `writeFileAtUrl`, `writeBlobAtUrl`,
   `ensureContainer`, `deleteFileInPod`, `deleteContainerInPod`) sont mises en
   file quand le réseau est coupé, avec une empreinte de la version lue
   localement. Aucune écriture n'est perdue ni envoyée partiellement.
5. `replayPendingOfflineWrites()` rejoue la file **manuellement** au retour du
   réseau, dans l'ordre. Si la version distante a changé depuis la mise en file,
   l'écriture est marquée en conflit et laissée dans la file : la vue **Pod**
   propose « Appliquer quand même » ou « Conserver la version distante ».
   Aucun conflit n'est résolu automatiquement.
6. `switchSolidAccount()` vide le cache et la file du WebID quitté. Les besoins
   personnels et le besoin actif restent globaux. Les données sont isolées par
   WebID et restent locales au navigateur.

### 3.11 Langues de l'interface

1. `SUPPORTED_LOCALES` (`fr`, `en`, `es`, `de`) pilote le sélecteur de l'en-tête,
   la détection du navigateur et la persistance (`solid-locale`).
2. `messages.js` contient FR/EN ; `messages.es.js` contient ES et
   `messages.de.js` contient DE, avec exactement les mêmes clés et paramètres.
   Les tests comparent les structures et les paramètres `{name}`, `{count}`,
   etc. entre toutes les langues.
3. `applyDocumentMetadata()` met à jour `lang`, le titre, la description et le
   lien vers `manifest.<locale>.webmanifest` (quatre manifests sont fournis).
4. La détection du chat est indépendante de la langue de l'interface : elle
   retourne `fr`, `en`, `es`, `de` ou `unknown` et retombe sur les libellés
   français pour une langue non supportée. Le prompt du chat restant rédigé en
   français, `CHAT_STRINGS.de.languageName` vaut `allemand` tandis que les
   libellés visibles sont en allemand.

### 3.12 Auberges et relais (plan territorial)

1. `src/services/auberges.js` porte le modèle `AubergeCollection` et les cinq
   types de contribution du formulaire universel : `lieu`, `organisation`,
   `competence`, `idee`, `participation`. Aucun type ne porte de score, de
   rang ou de compteur.
2. Le formulaire universel écrit un unique fichier `<pod>/public/auberges.md`
   avec `saveSharedAubergesToPod()`, puis indexe exactement le même Markdown
   sous `shared-auberges.md` avec `syncSharedAubergesToAlbert()`. Une
   indexation Albert en échec n’annule pas l’écriture Pod : le fichier public
   reste la source de vérité.
3. `buildAubergeDirectory({ ownEntries, friendAuberges })` agrège les
   contributions du Pod courant et celles des amis déclarés. Il normalise le
   type, déduplique par source et conserve l’ordre de publication : aucun
   classement, aucun `matchScore`, aucune mise en avant liée à la personne.
4. La vue `/auberges` (`AubergesView.vue`) affiche le manifeste, trois portes
   d’entrée (`?entree=lieu|organisation|participation`), le formulaire avec
   consentement explicite et l’annuaire en cartes `.auberge-card`. La page
   d’accueil expose la même campagne dans une section
   `data-testid="home-territory"`.
5. La découverte d’amis normalise `public/auberges.md` avec sa provenance
   (`sourceWebId`, `sourceName`, `sourceUrl`) et exclut ce fichier des
   ressources génériques, comme `needs.md` et `carnet.md`.
6. Garde-fous : aucune plateforme centralisée, aucun Supabase, aucun points /
   karma / registre de contribution. L’annuaire ne dépasse jamais le Pod
   courant et les amis `foaf:knows`. Les signatures prouvent l’auteur d’une
   contribution, jamais sa valeur.
7. L’index signale `auberges.md` vide (`no-auberge-entries`) et la
   réindexation ciblée réutilise le même Markdown plutôt que de reconstruire un
   contenu différent.

## 4. Contrats de données

### Document Markdown

```markdown
---
'@context': https://www.w3.org/ns/activitystreams
type: Document
uri: https://pod.example/public/note.md
name: Ma note
author: https://alice.example.com/profile/card#me
date: 2026-01-02T10:00:00.000Z
parentUri: null
forkUris: []
---

Corps du document.
```

Généré par `buildDocumentMarkdown()` et lu par `parseDocumentMarkdown()`.
`buildDocumentMetadata()` prépare les métadonnées scalaires envoyées à Albert
(valeurs limitées à 255 caractères).

### Besoins partagés

Un seul fichier `<pod>/public/needs.md`, de type `NeedCollection`, indexé dans
Albert sous `shared-needs.md`. Les besoins personnels restent dans
`localStorage` et ne sont jamais publiés.

### Carnet des possibles

`<pod>/public/carnet.md` est une collection `CarnetCollection` pour les
possibles sans autre foyer (envie, capacité, réalisation, disponibilité).
C’est une vue légère : elle ne duplique ni les besoins partagés, ni les
compétences du profil, ni les documents publiés. Le fichier est lisible comme
du Markdown simple et indexé sous `shared-carnet.md`.

### Auberges et relais

```markdown
---
'@context': https://www.w3.org/ns/activitystreams
type: AubergeCollection
uri: https://pod.example/public/auberges.md
name: Auberges et relais
date: 2026-01-06T10:00:00.000Z
count: 1
---

## Auberge 1
ID : auberge-1
Type : lieu
Titre : La Halte des possibles
Territoire : Villeurbanne
Thématiques : numérique, jardinage
Auteur : Alice
Profil : https://alice.example.com/profile/card
WebID : https://alice.example.com/profile/card#me
Date : 2026-01-06T10:00:00.000Z
Disponibilité : les samedis
Contact : https://alice.example.com/public/inbox/
Description : Une salle ouverte pour des ateliers et des rencontres.
```

Généré par `buildAubergeCollectionMarkdown()` et lu par
`parseAubergeCollectionMarkdown()`. Le type vaut `AubergeCollection`, le
`Type` d’une entrée appartient à `AUBERGE_KINDS`, et aucun champ de score ou de
classement n’est accepté.

### Message d’inbox

```markdown
---
type: Message
from: https://alice.example.com/profile/card#me
fromName: Alice
to: https://bob.example.com/profile/card#me
date: 2026-01-02T10:00:00.000Z
subject: À propos de votre document
resource: https://alice.example.com/public/note.md
resourceTitle: Ma note
threadId: thread-...
inReplyTo: ''
proof:                       # absent pour un message non signé
  type: JsonWebSignature2020
  algorithm: ES256
  created: 2026-01-02T10:00:00.000Z
  verificationMethod: https://alice.example.com/profile/card#me
  proofPurpose: assertionMethod
  signatureValue: <base64url>
---

Bonjour...
```

Le profil WebID publie la clé publique correspondante :

```turtle
<#me> <https://w3id.org/security#publicKeyJwk>
  "{\"kty\":\"EC\",\"crv\":\"P-256\",\"x\":\"...\",\"y\":\"...\"}" .
```

### Recherche Albert

```json
{
  "query": "Comment cuisiner les canelés ?",
  "collection_ids": [347486],
  "method": "hybrid",
  "limit": 5,
  "rerank": true,
  "llm_filter": true
}
```

`collection_ids` doit rester à la racine : c’est le contrat de l’API Albert.
`src/services/albert.js` accepte aussi `collectionIds` côté client et le
normalise avant l’envoi.

## 5. Principes de conception

- **Sécurité** : jamais de clé Albert ni de secret Solid préfixé `VITE_`.
- **Pod d’abord** : le Pod est la source de vérité ; Albert est un index.
- **Lecture fraîche** : les listes Solid utilisent `cache: 'no-store'`.
- **Lectures publiques** : `credentials: 'omit'` vers les Pods des amis et des
  autres comptes comparés.
- **Hors ligne opt-in** : cache et file d'attente désactivés par défaut,
  séparés par WebID, sans résolution automatique des conflits.
- **RAG strict** : pas de connaissance externe, sources citées obligatoires.
- **Découverte limitée** : uniquement `foaf:knows` et `public/`.
- **Territoire non marchand** : les Auberges et relais restent des fichiers Pod
  et un annuaire d’amis ; aucune plateforme centrale, aucun classement ni
  rémunération des contributions.
- **Besoins séparés du compte** : changer de Pod ne supprime jamais les besoins
  personnels ni le besoin actif.
- **Actions contrôlées** : la cohérence est en lecture seule ; les suppressions
  et renommages récursifs sont explicites et avertissent en cas d’échec.
- **Mode mock déterministe** : `VITE_SOLID_MOCK=1` permet de tester sans Pod ni
  OIDC externe.

## 6. Configuration

La configuration complète est documentée dans `.env.example`.

| Variable | Portée | Rôle |
|---|---|---|
| `ALBERT_API_KEY` | Serveur | Clé API, injectée uniquement par le proxy |
| `ALBERT_API_URL` | Serveur | URL de base de l’API Albert |
| `ALBERT_MODEL` | Serveur | Modèle de génération |
| `ALBERT_RERANK_MODEL` | Serveur | Modèle de re-ranking |
| `ALBERT_FILTER_MODEL` | Serveur | Modèle du filtre de pertinence |
| `ALBERT_COLLECTION_NAME` | Serveur | Collection privée créée au premier usage |
| `ALLOWED_ORIGINS` | Serveur | Origines CORS autorisées |
| `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX` | Serveur | Limitation de débit |
| `VITE_ALBERT_PROXY_URL` | Client | URL publique du proxy |
| `VITE_ALBERT_COLLECTION_ID` | Client | Surcharge optionnelle de la collection |
| `VITE_SOLID_WEB_ID` | Client | WebID utilisé pour la connexion |
| `VITE_SOLID_MOCK` | Client | Active le Pod simulé |
| `SOLID_RAG_TOKEN_IDENTIFIER`, `SOLID_RAG_TOKEN_SECRET` | Tests live | OAuth client_credentials, jamais exposés au front |

## 7. Tests

```bash
npm run lint          # ESLint
npm test              # Vitest (unitaires)
npm run test:proxy    # Intégration du proxy Express
npm run test:e2e      # Playwright, mode Solid mock
npm run build         # Build production
```

Suites optionnelles avec services réels :

```bash
npm run test:live
npm run test:live:solid
npm run test:live:solid:write
npm run test:e2e:live
```

Les tests live créent des collections temporaires et nettoient leurs écritures.

## 8. Limites connues

- Pas d’annuaire global de Pods ni de découverte hors `foaf:knows`. L’annuaire
  des Auberges suit la même limite : il n’agrège que le Pod courant et les
  fichiers `public/auberges.md` des amis déclarés.
- Pas de temps réel garanti pour l’inbox : polling par défaut.
- Pas d'accusé de lecture Solid ; le suivi des non-lus est local.
- Le blocage d'un expéditeur et les signalements sont locaux au navigateur :
  ils n'empêchent pas des écritures directes dans l'inbox et ne sont pas
  synchronisés entre appareils.
- Pas d'action automatique sur les doublons détectés par la page Cohérence.
- La réindexation planifiée est locale au navigateur et opt-in ; elle ne
  remplace pas une planification serveur partagée entre appareils.
- La comparaison multi-Pod ne lit que les dossiers `public/` : un Pod dont le
  profil n'expose pas de `storage` ou dont le dossier public est illisible est
  ignoré, sans bloquer les autres comptes.
- Le changement de compte réel repasse par OIDC ; la session précédente est
  déconnectée. Les comptes enregistrés et le compte actif restent locaux à un
  navigateur.
- Le mode hors ligne est opt-in et local au navigateur : en cas de conflit de
  version, l'utilisateur doit arbitrer explicitement. Le cache ne contient que
  les ressources déjà consultées et expire après 7 jours.
- La signature des messages protège l'intégrité du contenu, pas la confidentialité
  ni l'autorisation d'écrire dans l'inbox (WAC/ACP). Une clé privée stockée dans
  un navigateur compromis peut être utilisée par un tiers ; la rotation de clé
  invalide les preuves antérieures.
