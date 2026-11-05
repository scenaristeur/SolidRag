# Solid-Albert Bridge

Application web combinant les technologies Solid Protocol et Albert RAG, permettant de publier des documents sur des Pods décentralisés et de les interroger via une recherche sémantique.

## Fonctionnalités

### 1. Gestion de Pod Solid
- Connexion sécurisée à des Pods décentralisés
- Navigation dans les conteneurs de documents
- Création et publication de documents Markdown avec frontmatter YAML-LD
- Modification d'un document et réindexation automatique
- Fork d'un document avec mise à jour des URI parent/descendants
- Dépublication (retrait d'Albert sans supprimer le fichier du Pod)
- Suppression d'un document du Pod et de la collection Albert
- Indexation et réindexation des documents dans la collection Albert du projet

### 2. Recherche Sémantique (RAG)
- Interface de chat avec Albert RAG
- Recherche sémantique/hybride/lexicale dans les documents publiés
- Réglages de pertinence : mode direct ou étendu, nombre de documents
- Filtres par auteur, URI ou date
- Génération de réponses synthétiques avec sources cliquables
- Indicateur de progression pendant la recherche et la génération

### 3. Gestion des Besoins Utilisateurs
- Expression des besoins en mots simples
- Persistance des besoins dans `needs.json` sur le Pod
- Publication des besoins partagés dans `public/needs.json`
- Indexation des besoins partagés dans Albert via `shared-needs.md`
- Utilisation d'un besoin actif pour orienter la recherche RAG
- Suppression et retrait du partage des besoins

## Architecture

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
├── services/
│   ├── albert.js        # Client du proxy Albert (recherche, chat, indexation)
│   ├── document.js      # Sérialisation Markdown + frontmatter YAML-LD
│   └── solid.js         # Accès au Pod Solid (session, conteneurs, CRUD)
├── views/               # Vues de l'application
├── store/               # Gestion d'état Vuex
├── router.js            # Configuration du routeur
└── main.js              # Point d'entrée (branchement router + store)

server/
└── index.js             # Proxy Express sécurisé vers l'API Albert

.env                     # Configuration locale (NE JAMAIS versionner)
.env.example             # Modèle de configuration documenté
```

### Sécurité : proxy backend non négociable
La clé API Albert ne doit **jamais** transiter côté client. Le front-end
appelle uniquement le proxy Express (`server/index.js`) qui injecte la clé
`ALBERT_API_KEY` (lue depuis `.env`) avant de relayer vers l'API Albert.
Seules les origines listées dans `ALLOWED_ORIGINS` sont autorisées en CORS.

Le proxy expose trois routes :

| Route | Rôle |
|---|---|
| `GET /v1/collections/ensure` | Crée si besoin et renvoie la collection privée du projet |
| `POST /v1/search` | Recherche RAG, filtrée via `collection_ids` |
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

Les besoins personnels sont enregistrés dans un fichier JSON-LD à la racine
du Pod :

```text
<racine-du-pod>/needs.json
```

Les besoins marqués comme partagés sont également publiés dans :

```text
<racine-du-pod>/public/needs.json
```

Ils sont également regroupés dans un document Markdown `shared-needs.md` indexé
dans la collection Albert. Ce document permet au chat de retrouver les besoins
partagés, y compris depuis le compte d'un autre utilisateur. L'indexation
Albert peut être différée de quelques secondes après le partage.

Le conteneur `public/` est créé automatiquement s'il n'existe pas. Le fichier
public est accessible en lecture aux autres utilisateurs du Web ; le fichier
personnel reste privé.

> Limite actuelle : la découverte automatique des besoins publiés par les
> autres utilisateurs (annuaire de Pods) n'est pas encore implémentée. La
> section « Besoins partagés » affiche les besoins partagés depuis le Pod
> courant.

Les auteurs sont affichés avec un identifiant court (par exemple `connect`
pour `https://connect.solidcommunity.net/profile/card#me`) et un lien vers
leur profil Solid.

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

## Tests E2E (Playwright)

Les tests d'interface utilisateur sont écrits avec [Playwright](https://playwright.dev).
Ils couvrent la navigation, la gestion des besoins, le Pod Solid et le chat RAG.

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

## Développement Agile

Le projet suit une approche Agile avec :
- **Backlog de développement** : Liste des fonctionnalités à implémenter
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