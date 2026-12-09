# Solid-Albert Bridge

Application web combinant les technologies Solid Protocol et Albert RAG, permettant de publier des documents sur des Pods décentralisés et de les interroger via une recherche sémantique.

## Fonctionnalités

### 1. Gestion de Pod Solid
- Connexion sécurisée à des Pods décentralisés
- Navigateur **mobile-first** : lignes tactiles, bouton flottant, menus d'actions en bottom sheet
- Navigation dans les conteneurs de documents, avec fil d'Ariane et sous-conteneurs
- Création de dossiers et déplacement vers n'importe quel dossier (sélecteur de dossier)
- Presse-papiers **Couper / Copier / Coller** (copier = créer un fork)
- Déplacement avec réindexation Albert automatique ou signalement explicite si l'index doit être mis à jour
- Glisser-déposer d'un fichier vers un dossier du Pod
- Multi-sélection et suppression groupée de ressources
- Renommage et suppression récursive de dossiers, avec réindexation Albert best-effort et avertissements explicites
- Filtrage, tri par nom / date / taille / type (croissant ou décroissant) et affichage des métadonnées
- Vues liste et grille, avec vignettes des images
- Formulaires de création / modification / fork / déplacement en modales
- Création et publication de documents Markdown avec frontmatter YAML-LD
- Modification d'un document et réindexation automatique
- Fork d'un document avec mise à jour des URI parent/descendants
- Dépublication (retrait d'Albert sans supprimer le fichier du Pod)
- Suppression d'un document du Pod et de la collection Albert
- Indexation et réindexation des documents dans la collection Albert du projet
- Upload de fichiers binaires (images, PDF, audio, vidéo)
- Aperçu intégré des images, PDF, audio et vidéo
- Partage ciblé d'une ressource avec un WebID (WAC/ACP)
- Découverte des besoins, ressources et compétences publiques des amis déclarés avec `foaf:knows`
- Gestion CRUD des amis (`foaf:knows`) et des compétences (`schema:skills`) directement dans le profil WebID
- Visualiseur de document intégré (Markdown rendu, lien vers la source)
- Mode hors ligne **opt-in** : cache des listes/documents et file d'attente des écritures, avec rejeu et conflits explicites
- Notifications non bloquantes et confirmations accessibles

### 2. Recherche Sémantique (RAG)
- Interface de chat avec Albert RAG
- Interface quadrilingue FR/EN/ES/DE avec sélecteur de langue persistant
- Recherche sémantique/hybride/lexicale dans les documents publiés
- Élargissement des candidats (20–50), déduplication par document puis re-ranking Albert (`openweight-rerank`)
- Réglage « Reclasser les résultats » activé par défaut
- Filtre de pertinence LLM après re-ranking (`openweight-small`), réglage « Filtrer par pertinence (LLM) » activé par défaut
- Un document long ne peut plus monopoliser les résultats : un seul chunk par document est conservé avant classement
- Réglages de pertinence : mode direct ou étendu, nombre de documents
- Filtres par auteur, URI ou date
- Génération de réponses synthétiques avec sources cliquables
- Panneau de sources repliable sous chaque réponse
- Clic sur une source ou un lien cité : ouverture du document dans le visualiseur intégré
- Sources filtrées : seuls les documents réellement cités sont affichés
- Remplacement automatique des références « Document N » par le titre réel
- Réponse dans la langue de la question (français, anglais, espagnol ou allemand)
- Suggestions de contacts à partir du besoin actif, du besoin partagé et des compétences des amis
- Matching besoin ↔ compétences réutilisable (`src/services/matching.js`, fonction pure)
- Affichage systématique des documents trouvés (titre + lien)
- Règles de grounding pour éviter les connaissances externes
- Indicateur de progression pendant la recherche et la génération

### 3. Gestion des Besoins Utilisateurs
- Expression des besoins en mots simples
- Besoins personnels conservés localement dans le navigateur
- Liste unique des besoins partagés dans `public/needs.md`
- Indexation du même contenu Markdown dans Albert via `shared-needs.md`
- Utilisation d'un besoin actif pour orienter la recherche RAG
- Suppression et retrait du partage des besoins

### 4. Réseau d'échanges entre utilisateurs
- Découverte de l'inbox Solid depuis le WebID (`solid:inbox` / `ldp:inbox`)
- Envoi de messages Markdown dans l'inbox d'un autre utilisateur
- Page **Messages** pour lire les messages reçus
- Bouton **Contacter** sur les besoins partagés
- Bouton **Contacter** sur les documents trouvés dans le chat
- Lien vers la ressource concernée dans le formulaire de contact et les messages
- Réponse à un message depuis l'inbox
- Fils de discussion dans la page Messages
- Badge de messages non lus dans la navigation
- Rafraîchissement automatique de l'inbox et notification des nouveaux messages
- Auteurs reliés à leur profil Solid
- Signalement local d'un message et blocage d'un expéditeur (filtre local de l'inbox)
- Limite de taille des messages et de nombre d'envois (10 messages / 10 minutes)
- **Signature LD** des messages envoyés (ECDSA P-256 / ES256) et vérification de
  l'expéditeur avec la clé publique de son profil WebID
- Badge d'authenticité dans la page **Messages** : vérifié, non signé, signature
  invalide, clé introuvable ou vérification indisponible

### 5. État de l'index Albert
- Page **Index** : liste des fichiers indexables du dossier public du Pod, y compris les sous-dossiers
- Statut par fichier : à jour, obsolète, non indexé, vide, à vérifier
- Comparaison par hash du contenu (cache local) en priorité, avec repli sur les dates Pod/Albert
- Seuls les fichiers du dossier public sont affichés
- Réindexation individuelle, par sous-dossier ou complète du dossier public
- Réindexation ciblée des seuls fichiers obsolètes ou non indexés
- Historique local des exécutions (date, origine, périmètre, succès, échecs)
- Réindexation planifiée **opt-in** au chargement, avec intervalle configurable
- L'historique empêche deux réindexations trop rapprochées, même après une exécution manuelle
- Aucune écriture Albert tant que l'option planifiée n'est pas activée explicitement
- Progression de la réindexation et résumé des succès / échecs

### 6. Personnalisation
- Interface quadrilingue FR/EN/ES/DE avec sélecteur de langue persistant
- Mode clair / sombre avec préférence système et mémorisation
- Sélecteur de compte Solid pour changer de Pod sans effacer les besoins personnels
- Comptes connus mémorisés localement ; changement de WebID avec nouvelle authentification OIDC si nécessaire
- Sélection de la collection Albert depuis le chat (résolution automatique ou saisie de l'ID)

### 7. Cohérence du Pod
- Page **Cohérence** : analyse des ressources texte du Pod
- Détection des doublons exacts, contenus proches et noms identiques
- Comparaison optionnelle des dossiers publics de plusieurs Pods (comptes
  enregistrés, compte courant, amis `foaf:knows`), avec provenance affichée
- Suggestions de fusion, renommage, déplacement ou archivage
- Aucune action automatique : l'utilisateur garde le contrôle
- Aperçu du contenu de chaque ressource signalée

### 8. Recherche globale
- Page **Recherche**
- Recherche dans les noms de fichiers du Pod
- Recherche dans le contenu indexé Albert
- Historique des recherches récentes
- Ouverture des résultats dans le visualiseur
- Contact direct des auteurs depuis les résultats

### 9. Carnet des possibles et valeurs non marchandes
- Accueil posant la question « Qu’aimerais-tu voir exister ? »
- Page **Carnet** agrégeant envies/besoins, capacités, réalisations et
  disponibilités depuis les sources existantes du Pod
- `public/carnet.md` pour les possibles sans autre foyer, lisible et exportable
  en Markdown simple
- Type de document « Réalisation » (question, lieu, ressources, déroulé,
  apprentissages)
- Verbe **révéler** (route `/carnet`) composant exploration, personnes et
  carnet, même sans Albert
- Aucun points, karma, score de contribution ni registre de mérite : les
  signatures prouvent l’auteur, jamais sa valeur

### 10. Plan territorial : Auberges et relais
- Manifeste « une fonction sociale avant d’être un bâtiment »
- Trois portes d’entrée : j’ai un lieu, je représente une organisation, je veux
  participer
- Formulaire universel pour cinq types de contribution (`lieu`, `organisation`,
  `competence`, `idee`, `participation`)
- Contributions publiées dans `public/auberges.md` et indexées sous
  `shared-auberges.md`
- Annuaire du Pod courant et des `public/auberges.md` des amis `foaf:knows`,
  sans plateforme centrale, sans classement et sans commission

## Architecture

Cette structure et ces services sont conçus pour être réutilisables dans
d'autres applications :

- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) : couches, flux de données,
  contrats Markdown/RDF, configuration et limites ;
- [`docs/REUSE.md`](./docs/REUSE.md) : briques extractibles, dépendances,
  exemples d'import et checklist d'intégration.

### Technologies utilisées
- **Vue 3** avec Composition API
- **Vite** pour le build et le développement
- **Vuex** pour la gestion d'état
- **Vite PWA** pour le mode hors ligne
- **Solid Client Authn** pour l'authentification Solid
- **Express** pour le proxy backend sécurisé vers l'API Albert

### Structure du projet
```
src/
├── assets/              # Ressources statiques (CSS…)
├── components/          # Composants réutilisables (toasts, dialogues, visualiseur…)
├── i18n/                # Messages FR/EN/ES/DE et configuration vue-i18n
├── services/
│   ├── accounts.js      # Comptes Solid enregistrés et compte actif (localStorage)
│   ├── albert.js        # Client du proxy Albert (recherche, chat, indexation)
│   ├── auberges.js      # Auberges et relais : collection publique et annuaire
│   ├── carnet.js        # Carnet des possibles agrégé et fichier public léger
│   ├── coherence.js     # Analyse de cohérence, comparaison multi-Pod
│   ├── confirm.js       # Modale de confirmation globale
│   ├── document.js      # Sérialisation Markdown + frontmatter YAML-LD
│   ├── fork.js          # Création de forks et mise à jour des URI parent/descendants
│   ├── friends.js       # Découverte des amis foaf:knows et de leurs ressources publiques
│   ├── inbox.js         # Découverte d'inbox, envoi et lecture de messages
│   ├── inboxModeration.js # Blocage, signalements et limites d'envoi locales
│   ├── inboxState.js    # Badge et suivi des messages non lus
│   ├── indexStatus.js   # État de l'index Albert, hash et réindexation ciblée
│   ├── matching.js      # Scoring pur besoin ↔ compétences des amis
│   ├── messageSignature.js # Preuves ES256 et vérification de l'expéditeur
│   ├── multiPod.js      # Candidats et racines publiques pour la comparaison
│   ├── needs.js         # Besoins partagés (needs.md ↔ shared-needs.md)
│   ├── offline.js       # Cache local et file d'attente des écritures (opt-in)
│   ├── reindexHistory.js # Historique local et réindexation planifiée opt-in
│   ├── notifications.js # File de notifications (toasts)
│   ├── profile.js       # Lecture des profils WebID (nom, stockage, amis, compétences)
│   ├── profileEdit.js   # CRUD des amis et compétences dans le profil WebID
│   ├── profileMock.js   # Profil simulé pour le mode mock
│   ├── search.js        # Recherche globale (Pod + Albert)
│   ├── sharing.js       # Partage ciblé WAC/ACP
│   ├── solid.js         # Accès au Pod Solid (session, conteneurs, CRUD)
│   └── suggestions.js   # Suggestions de contacts à partir des besoins
├── utils/               # Fonctions pures (Markdown, sources, langue, thème, erreurs, WebID)
├── views/               # Vues de l'application
├── store/               # Gestion d'état Vuex
├── router.js            # Configuration du routeur (chargement paresseux des vues)
└── main.js              # Point d'entrée (branchement router + store)

server/
├── index.js             # Proxy Express sécurisé vers l'API Albert
└── rerank.js            # Déduplication, re-ranking et filtre de pertinence

docs/
├── ARCHITECTURE.md      # Couches, flux, contrats de données et configuration
└── REUSE.md             # Guide pour réutiliser les modules dans d'autres applis

e2e/                     # Tests Playwright (Pod, chat, besoins, inbox, index…)
.env                     # Configuration locale (NE JAMAIS versionner)
.env.example             # Modèle de configuration documenté
```

### Sécurité : proxy backend non négociable
La clé API Albert ne doit **jamais** transiter côté client. Le front-end
appelle uniquement le proxy Express (`server/index.js`) qui injecte la clé
`ALBERT_API_KEY` (lue depuis `.env`) avant de relayer vers l'API Albert.
Seules les origines listées dans `ALLOWED_ORIGINS` sont autorisées en CORS ;
une origine inconnue reçoit une réponse `403`.

Le proxy applique également :

- une limitation de débit par IP (`RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX`) ;
- les en-têtes de sécurité Helmet ;
- un jeton optionnel `PROXY_AUTH_TOKEN` / `VITE_PROXY_AUTH_TOKEN` (filtre
  simple, pas un secret fort puisque le jeton est visible côté front) ;
- un arrêt au démarrage en production si `ALBERT_API_KEY` est absente ;
- `TRUST_PROXY=1` si le proxy est derrière un reverse proxy.

Le proxy expose les routes suivantes :

| Route | Rôle |
|---|---|
| `GET /v1/collections/ensure` | Crée si besoin et renvoie la collection privée du projet |
| `POST /v1/search` | Recherche RAG, filtrée via `collection_ids`, avec déduplication, re-ranking et filtre de pertinence optionnels |
| `POST /v1/rerank` | Re-ranking des résultats via `openweight-rerank` |
| `POST /v1/chat/completions` | Génération de la réponse avec le contexte |
| `POST /v1/documents` | Indexation d'un document Markdown dans la collection |
| `POST /v1/documents/unpublish` | Retrait d'un document de la collection, sans toucher au Pod |

Le proxy gère automatiquement une **collection privée** nommée par
`ALBERT_COLLECTION_NAME` (par défaut `solid-albert-bridge`). Au premier usage,
il vérifie qu'elle existe et la crée sinon. L'ID est ensuite mis en cache.

`VITE_ALBERT_COLLECTION_ID` reste disponible comme surcharge optionnelle côté
client. S'il est vide, le proxy résout la collection automatiquement : il
suffit donc de renseigner `ALBERT_API_KEY` pour que l'indexation fonctionne.

> **Pourquoi `axios` ?** Le proxy utilise `axios` (et non le `fetch` natif de
> Node) pour ses appels vers l'API Albert. En environnement d'entreprise,
> le `fetch` natif ignore les variables `HTTPS_PROXY`/`HTTP_PROXY`, ce qui
> provoque des erreurs `fetch failed`, alors que `axios` respecte ces
> variables et traverse correctement le proxy sortant. Si vous utilisez
> l'application hors de ce contexte, le comportement reste identique.

## Besoins utilisateurs et Pod

Les besoins personnels sont conservés localement dans le navigateur
(`localStorage`) et ne sont pas publiés sur le Pod.

Les besoins partagés sont écrits dans un unique fichier Markdown public :

```text
<racine-du-pod>/public/needs.md
```

Ce même contenu Markdown est indexé dans la collection Albert sous le nom
`shared-needs.md`. Il n'y a donc pas de fichier JSON de besoins : une seule
liste Markdown sert à la fois de source Pod et de contenu indexé. Ce document
permet au chat de retrouver les besoins partagés, y compris depuis le compte
d'un autre utilisateur. L'indexation Albert peut être différée de quelques
secondes après le partage.

L'ancien fichier `public/needs.json` est migré automatiquement vers
`public/needs.md`, puis supprimé.

Le bouton **« Synchroniser les besoins partagés »** réécrit
`public/needs.md` et réindexe exactement le même contenu dans Albert, puis
affiche le nombre de besoins synchronisés et l'horodatage. En cas d'échec de
l'indexation Albert, un message d'erreur est affiché et la synchronisation
peut être relancée.

Le conteneur `public/` est créé automatiquement s'il n'existe pas. Le fichier
public est accessible en lecture aux autres utilisateurs du Web.

### Découverte via les amis

La page **Découverte** s'appuie sur la liste d'amis déclarée dans le profil
WebID de l'utilisateur avec `foaf:knows`. Pour chaque ami :

1. le profil WebID est lu pour récupérer son nom, son stockage Solid
   (`solid:storage`, `pim:storage` ou `pim:space`) et ses compétences
   (`schema:skills` ou `schema:knowsAbout`, y compris via `solid:publicId`) ;
2. le fichier `<pod-ami>/public/needs.md` est chargé et analysé ;
3. le contenu de `<pod-ami>/public/` est listé, y compris ses sous-dossiers
   (profondeur maximale de 3, 100 ressources par ami).

Seules les ressources publiques sont lues. Un ami sans stockage déclaré ou
dont le profil/Pod est inaccessible est signalé sans bloquer la découverte
des autres ; un fichier `needs.md` absent est simplement ignoré. Les besoins
trouvés peuvent être utilisés comme besoin actif du chat ; les compétences de
l’auteur sont alors transmises au modèle. Les ressources s’ouvrent dans le
visualiseur intégré (Markdown, images, PDF, audio, vidéo).

> Il n'existe pas d'annuaire global de Pods : la découverte repose uniquement
> sur la liste `foaf:knows` du profil. Pour être découvert, un utilisateur doit
> être ajouté en `foaf:knows` et publier ses besoins ou ressources dans son
> conteneur `public/`. Les profils sans `storage` explicite sont ignorés.

La page permet aussi de gérer ces données :

- ajouter ou retirer un ami (`foaf:knows`) ;
- ajouter, renommer ou retirer une compétence (`schema:skills`).

Les modifications sont écrites dans le document de profil WebID avec
`saveSolidDatasetAt`, en conservant les autres triplets du profil. Une
compétence ajoutée suit le format des profils Solid existants : un nœud
`<#skill-uuid>` porte `solid:publicId <skill:uuid>`, et le nom
`schema:name` est stocké sur le nœud public. Le profil doit donc être
accessible en écriture avec la session Solid courante. En cas de conflit
d'écriture (ETag obsolète), une nouvelle tentative est effectuée.

Les auteurs sont affichés avec un identifiant court (par exemple `connect`
pour `https://connect.solidcommunity.net/profile/card#me`) et un lien vers
leur profil Solid.

Quand un besoin est actif, la page propose aussi les amis dont les compétences
correspondent à ce besoin (`matching.js`). Le même score est fusionné avec les
suggestions issues d'Albert dans le chat, sans doublon de WebID. Le scoring est
une fonction pure : aucune lecture réseau, aucun i18n et aucun store.

Depuis la page **Mes Besoins**, le bouton « Utiliser ce besoin » place le
besoin dans le contexte du chat RAG. Il est alors affiché comme « Besoin
actif » et utilisé pour enrichir la requête de recherche.

## Authentification Solid (OIDC)

L'authentification au Pod Solid repose sur **Solid OIDC** via la bibliothèque
`@inrupt/solid-client-authn-browser`.

- **WebID** : l'identité de l'utilisateur. Elle est configurée dans `.env`
  via la variable `VITE_SOLID_WEB_ID` :
  ```
  VITE_SOLID_WEB_ID="https://connect.solidcommunity.net/profile/card#me"
  ```
- **Flux** : à la connexion, l'application découvre l'issuer OIDC déclaré
  dans le WebID (`oidcIssuer`), redirige le navigateur vers le fournisseur
  d'identité, puis revient sur la route `/redirect` (`RedirectView.vue`)
  qui finalise la session via `handleIncomingRedirect`.

### Mode mock (tests et développement sans Pod)

Pour tester l'application **sans vrai Pod ni redirection OIDC externe**, on
utilise un mode simulé déterministe activé par la variable
`VITE_SOLID_MOCK=1` :

```bash
VITE_SOLID_MOCK=1 npm run dev
```

Dans ce mode, le service Solid (`src/services/solid.js`) fournit un Pod
factice (`https://alice.example.com/`) avec des conteneurs et fichiers
simulés, et la connexion se fait instantanément sans interaction externe.
**Important** : la valeur de `VITE_SOLID_WEB_ID` est ignorée en mode mock ;
le WebID simulé `https://alice.example.com/profile/card#me` est toujours
utilisé pour rester cohérent avec les données factices.

**Note d'implémentation** : la propriété `session.info` de la classe
`Session` d'Inrupt est en **lecture seule**. On ne peut donc pas l'affecter
(`session.info = {...}` étant sans effet). En mode mock, le service expose
l'état via `getSessionInfo()`, qui s'appuie sur un état interne simulé
(`mockState`) plutôt que sur `session.info`.

### Comptes multiples

Le sélecteur de la page **Pod** permet de changer de WebID. Les comptes
connus sont enregistrés dans `localStorage` (`solid-accounts` et
`solid-active-account`) et le changement ne supprime jamais les besoins
personnels ni le besoin actif, qui restent globaux. Seul l'état lié au Pod
est réinitialisé : besoins partagés, URL de synchronisation, découverte et
cache de profil.

Avec un vrai fournisseur Solid, changer de compte déclenche une nouvelle
authentification OIDC (déconnexion de la session courante si nécessaire, puis
retour sur `/redirect`). En mode mock, seuls les comptes simulés Alice et Bob
sont disponibles : le bouton de connexion normal continue de forcer Alice,
le changement passe uniquement par le sélecteur.

### Mode hors ligne (expérimental, opt-in)

La case **Activer le cache et la file d’attente** de la page **Pod** active le
mode hors ligne. Il est **désactivé par défaut** : ne l'activez que si un usage
mobile le justifie. Quand le réseau est coupé :

- les listes de conteneurs et les documents déjà consultés sont lus depuis un
  cache local (7 jours, tailles et nombres d'entrées limités) ;
- les lectures publiques des amis et des autres Pods comparés ne sont jamais
  mises en cache ;
- les créations, modifications, suppressions et créations de dossiers sont
  mises en file d'attente au lieu d'échouer, avec une notification explicite ;
- au retour du réseau, le bouton **Synchroniser les écritures** rejoue la file
  dans l'ordre. Une écriture dont la version distante a changé est marquée en
  conflit : l'utilisateur choisit de l'appliquer quand même ou de conserver la
  version distante. Aucun conflit n'est résolu automatiquement.

Le cache et la file sont stockés dans `localStorage`, séparés par WebID, et
vidés lors d'un changement de compte. Les binaires de plus de 512 Ko ne sont
pas mis en cache ni mis en file. Le service réutilisable est
`src/services/offline.js` : il ne dépend ni de Vue ni de l'i18n et reçoit un
`executor` pour le rejeu.

### Signature des messages et authenticité

Les messages envoyés depuis l'application sont signés automatiquement quand
l'expéditeur est connecté :

- la preuve est stockée dans le frontmatter Markdown sous la clé `proof`
  (`JsonWebSignature2020`, algorithme `ES256`, `proofPurpose: assertionMethod`) ;
- elle porte sur une sérialisation JSON canonique des champs du message
  (expéditeur, destinataire, date, objet, corps, ressource liée, fil) ;
- la clé privée ECDSA P-256 reste dans le `localStorage` du navigateur, sous
  `solid-message-signing-key-v1`, séparée par WebID ; la clé publique JWK est
  publiée dans le profil WebID avec le prédicat
  `https://w3id.org/security#publicKeyJwk` ;
- un envoi échoue explicitement si la clé publique déjà publiée ne correspond
  pas à la clé locale (autre appareil ou rotation) : aucun message n'est envoyé
  silencieusement sans preuve ;
- un message sans `senderWebId` reste non signé pour la compatibilité avec les
  anciens échanges.

À la lecture, chaque message reçoit un statut d'authenticité affiché dans la
page **Messages** :

| Statut | Signification |
|---|---|
| `verified` | Signature valide avec la clé publique du profil de l'expéditeur |
| `unsigned` | Aucune preuve dans le message |
| `invalid` | Preuve mal formée, expéditeur différent ou signature qui ne vérifie pas |
| `unknownKey` | Aucune clé publique déclarée dans le profil de l'expéditeur |
| `unavailable` | Web Crypto ou lecteur de clé indisponible |

La rotation de clé invalide les anciennes signatures : les messages restent
lisibles mais leur badge passe en `invalid`. Le service réutilisable
`src/services/messageSignature.js` ne dépend ni de Vue, ni de l'i18n, ni des
services Solid : il reçoit des adaptateurs `readPublicKey` / `publishPublicKey`.

## Installation

1. Clonez le dépôt :
```bash
git clone <repository-url>
cd solid-albert-bridge
```

1-bis. :
```
npm warn EBADENGINE Unsupported engine {
npm warn EBADENGINE   package: '@inrupt/solid-client@2.1.2',
npm warn EBADENGINE   required: { node: '^18.0.0 || ^20.0.0 || ^22.0.0' },
npm warn EBADENGINE   current: { node: 'v24.13.1', npm: '11.8.0' }
npm warn EBADENGINE }

```

-> nvm install 22 
-> nvm use 22



2. Installez les dépendances :
```bash
npm install
```

3. Configurez l'environnement (proxy + variables Vite) :
```bash
cp .env.example .env
# renseignez au minimum ALBERT_API_KEY et ALLOWED_ORIGINS
# la collection privée est créée automatiquement au premier usage
```

4. Démarrez le proxy Albert (dans un terminal dédié) :
```bash
npm run dev:proxy
```

5. Démarrez le serveur de développement :
```bash
npm run dev
```

6. Construisez pour la production :
```bash
npm run build
```

## Tests unitaires (Vitest)

Les services sont couverts par des tests unitaires (sérialisation YAML-LD,
client Albert) :

```bash
# Exécution unique (CI)
npm test

# Mode watch pendant le développement
npm run test:watch
```

## Tests d'intégration du proxy

Le proxy Express est testé avec le lanceur natif de Node (`node --test`) :
santé, jeton, CORS, validation des payloads, limitation de débit,
déduplication par document, re-ranking et filtre de pertinence.

```bash
npm run test:proxy
```

Pour lancer l'ensemble des tests automatisés (hors E2E) :

```bash
npm run test:all
```

## Tests E2E (Playwright)

Les tests d'interface utilisateur sont écrits avec [Playwright](https://playwright.dev).
Ils couvrent la navigation, la gestion des besoins, le Pod Solid (dont
multi-sélection, glisser-déposer, dossiers, tri et vue grille), la découverte
des amis `foaf:knows`, le matching compétences ↔ besoins, la modération de
l'inbox, l'historique et la réindexation planifiée de l'index, le changement
de compte multi-Pod, la comparaison de plusieurs Pods (FR/EN/ES/DE), le mode hors
ligne (lecture en cache, rejeu et conflits), la signature des messages et le
chat RAG.

```bash
# Installer le navigateur Chromium (une seule fois)
npx playwright install chromium

# Lancer la suite complète (headless)
npm run test:e2e

# Lancer avec l'interface visuelle Playwright
npm run test:e2e:ui

# Lancer en mode visible (avec fenêtre)
npm run test:e2e:headed
```

> Les tests s'appuient sur les serveurs `npm run dev` (instance Vite dédiée,
> port 3105, lancée en mode mock Solid) et `npm run dev:proxy` (port 8787).
> La configuration `playwright.config.js` démarre ces serveurs automatiquement.

Le rapport HTML des résultats est généré dans `playwright-report/` et consultable
avec `npx playwright show-report`.

## Tests live (services réels)

En plus des tests mockés, quatre suites optionnelles utilisent de vrais
services. Elles ne sont **pas** lancées par défaut ni dans la CI.

### 1. Proxy + Albert + Pod réels

```bash
npm run test:live
```

Cette suite :

- crée une **collection Albert temporaire** unique ;
- indexe un document de test ;
- vérifie la recherche réelle ;
- réindexe le document et vérifie le remplacement ;
- **écrit un document sur le Pod Solid réel** via le token OAuth ;
- l'indexe dans Albert via le proxy réel ;
- vérifie qu'il est retrouvé ;
- vérifie le re-ranking réel ;
- vérifie que le filtre LLM écarte un document musical hors sujet pour
  une question sur la nourriture ;
- nettoie le Pod et la collection Albert.

Prérequis : `ALBERT_API_KEY`, `SOLID_RAG_TOKEN_IDENTIFIER` et
`SOLID_RAG_TOKEN_SECRET` dans `.env`.

> ⚠️ Ne jamais préfixer les secrets par `VITE_`. Vite exposerait le secret
> dans le bundle navigateur. Les variables de test sont volontairement
> nommées `SOLID_RAG_TOKEN_*`, sans préfixe `VITE_`.

### 2. E2E navigateur + Albert réel

```bash
npm run test:e2e:live
```

Cette suite :

- lance Vite en mode **Solid mock** et le proxy réel ;
- crée une collection Albert temporaire ;
- crée un document via l'interface Pod ;
- vérifie qu'il est indexé et retrouvé dans le chat réel ;
- nettoie la collection.

Prérequis : `ALBERT_API_KEY` dans `.env`.

### 3. Solid réel en écriture

```bash
npm run test:live:solid:write
```

Cette suite :

- obtient un token OAuth `client_credentials` ;
- crée un conteneur temporaire sur le Pod réel ;
- écrit, liste, lit et met à jour un document Markdown ;
- supprime le document et le conteneur.

Prérequis : `SOLID_RAG_TOKEN_IDENTIFIER` et `SOLID_RAG_TOKEN_SECRET`.

### 4. Solid réel en lecture seule

```bash
npm run test:live:solid
```

Cette suite liste et lit un conteneur public Solid réel, sans écriture,
avec le fetch authentifié et avec un fetch public sans credentials. Elle lit
aussi un profil WebID public pour vérifier l'extraction du stockage et de
`foaf:knows`. Conteneur par défaut :
`https://spoggy32.solidcommunity.net/public/`. Il peut être changé avec
`SOLID_LIVE_PUBLIC_CONTAINER`.

> Les tests authentifiés en écriture sur un Pod réel nécessitent un Pod de test
> et des identifiants OIDC dédiés ; ils ne sont pas inclus par défaut.

## Intégration continue

Le workflow GitHub Actions `.github/workflows/ci.yml` exécute :

- `npm run lint` ;
- `npm test` (Vitest) ;
- `npm run test:proxy` (intégration du proxy) ;
- `npm run build` ;
- `npx playwright test` avec publication du rapport en artefact.

## Déploiement en production

Deux cibles sont documentées :

- serveur statique + proxy Express : la section ci-dessous ;
- **GitHub Pages + proxy Albert sur Cloudflare Worker** :
  [`docs/DEPLOY_PAGES.md`](./docs/DEPLOY_PAGES.md). Dans ce mode, le front est
  construit avec `VITE_BASE_PATH=/<repo>/` et `VITE_APP_BASE_URL` pointant vers
  Pages, et la clé Albert reste un secret du Worker. Les workflows
  `deploy-pages.yml` et `deploy-worker.yml` sont fournis.

### 1. Construire le front

```bash
npm ci
npm run build
```

Le dossier `dist/` contient l'application statique, le manifest PWA et le
service worker. Servez-le avec un serveur HTTP quelconque (nginx, Caddy…),
en redirigeant les routes inconnues vers `index.html` (SPA).

### 2. Configurer le proxy

Variables minimales :

```bash
NODE_ENV=production
ALBERT_API_KEY=...
ALLOWED_ORIGINS=https://votre-domaine.example
ALBERT_COLLECTION_NAME=solid-albert-bridge
```

Recommandations :

- placez le proxy derrière HTTPS et un reverse proxy authentifié ;
- définissez `TRUST_PROXY=1` si un reverse proxy transmet `X-Forwarded-For` ;
- ajustez `RATE_LIMIT_MAX` selon l'usage ;
- activez éventuellement `PROXY_AUTH_TOKEN` / `VITE_PROXY_AUTH_TOKEN` (filtre
  simple, pas un secret fort) ;
- en production, le proxy refuse de démarrer sans `ALBERT_API_KEY`.

### 3. Exemple nginx

```nginx
server {
  listen 443 ssl;
  server_name votre-domaine.example;

  root /var/www/solid-albert-bridge/dist;
  index index.html;

  location / {
    try_files $uri $uri/ /index.html;
  }

  location /v1/ {
    proxy_pass http://127.0.0.1:8787;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

Le front doit alors pointer vers ce proxy via `VITE_ALBERT_PROXY_URL`
(par exemple `https://votre-domaine.example`), puis être reconstruit.

## PWA

L'application est installable :

- manifest en français (`lang: fr`) ;
- icônes `pwa-192x192.png`, `pwa-512x512.png` et
  `pwa-maskable-512x512.png` ;
- `favicon.ico`, `icon.svg` et `apple-touch-icon.png` ;
- service worker Workbox généré au build ;
- fallback SPA `navigateFallback: '/index.html'` pour les routes de
  l'application en mode hors ligne.

Le build de production copie ces ressources dans `dist/` et génère
`manifest.webmanifest` et `sw.js`.

## Accessibilité et UX

- Lien d'évitement « Aller au contenu principal ».
- Navigation principale avec état actif (`aria-current` via le routeur).
- Notifications non bloquantes (`role="status"` / `role="alert"`) à la place
  des `alert()` natifs.
- Confirmation destructive dans une modale `role="alertdialog"`, focus placé
  sur « Annuler » par défaut.
- Visualiseur de document `role="dialog"` : focus initial, fermeture par
  `Échap`, clic sur l'arrière-plan ou bouton dédié.
- Fil d'Ariane `nav aria-label="Fil d'Ariane"` pour la navigation multi-niveaux.
- Libellés explicites sur les champs de formulaire et le champ de question du chat.
- Mise en page responsive (navigation, cartes de besoins, réglages du chat).

## Internationalisation

L'interface est disponible en **français**, en **anglais**, en **espagnol** et
en **allemand** :

- messages FR/EN centralisés dans `src/i18n/messages.js`, espagnol dans
  `src/i18n/messages.es.js` et allemand dans `src/i18n/messages.de.js` (mêmes
  clés et mêmes paramètres, vérifiés par les tests) ;
- configuration `vue-i18n` dans `src/i18n/index.js` (`SUPPORTED_LOCALES`) ;
- sélecteur de langue dans l'en-tête, généré depuis les langues supportées ;
- choix mémorisé dans `localStorage` (`solid-locale`) ;
- détection de la langue du navigateur au premier chargement (préfixe `fr`,
  `en`, `es` ou `de`, sinon français) ;
- dates et heures formatées avec `Intl` dans la langue active ;
- attribut `lang` du document mis à jour automatiquement ;
- description, titre et manifest PWA localisés (`manifest.fr.webmanifest`,
  `manifest.en.webmanifest`, `manifest.es.webmanifest`,
  `manifest.de.webmanifest`) ;
- messages d'erreur des services et du proxy localisés (`Accept-Language`).

Le chat possède en plus sa propre détection de langue (FR/EN/ES/DE) : il répond
dans la langue de la question, indépendamment de la langue de l'interface. Le
prompt reste rédigé en français, mais les libellés affichés et la consigne de
langue sont adaptés (l'allemand est ainsi demandé comme « allemand »). Pour
ajouter une langue, copier la structure des clés FR et fournir un manifest PWA
localisé.

## Développement Agile

Le projet suit une approche Agile avec :
- **Roadmap** : voir [`ROADMAP.md`](./ROADMAP.md) (interface orientée actions sur le Pod)
- **Backlog de développement** : voir [`BACKLOG.md`](./BACKLOG.md)
- **Sprints** : Développement par itérations
- **Tests automatisés** : Validation continue
- **Révision et rétrospective** : Amélioration continue

## Contribuer

1. Fork le projet
2. Créez une branche pour votre fonctionnalité (`git checkout -b feature/nouvelle-fonctionnalite`)
3. Committez vos modifications (`git commit -am 'Ajout d'une nouvelle fonctionnalité'`)
4. Poussez la branche (`git push origin feature/nouvelle-fonctionnalite`)
5. Créez une Pull Request

## Licence

MIT