# Solid-Albert Bridge

Application web combinant les technologies Solid Protocol et Albert RAG, permettant de publier des documents sur des Pods décentralisés et de les interroger via une recherche sémantique.

## Fonctionnalités

### 1. Gestion de Pod Solid
- Connexion sécurisée à des Pods décentralisés
- Navigation dans les conteneurs de documents
- Création et publication de documents Markdown
- Support du "fork" de documents

### 2. Recherche Sémantique (RAG)
- Interface de chat avec Albert RAG
- Recherche sémantique dans les documents publiés
- Génération de réponses basées sur le contexte trouvé

### 3. Gestion des Besoins Utilisateurs
- Expression des besoins en mots simples
- Partage des besoins avec la communauté
- Utilisation des besoins pour améliorer les résultats de recherche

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
├── components/          # Composants réutilisables
├── services/            # Services clients (albert.js → proxy)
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

> **Pourquoi `axios` ?** Le proxy utilise `axios` (et non le `fetch` natif de
> Node) pour ses appels vers l'API Albert. En environnement d'entreprise,
> le `fetch` natif ignore les variables `HTTPS_PROXY`/`HTTP_PROXY`, ce qui
> provoque des erreurs `fetch failed`, alors que `axios` respecte ces
> variables et traverse correctement le proxy sortant. Si vous utilisez
> l'application hors de ce contexte, le comportement reste identique.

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
# renseignez ALBERT_API_KEY, ALLOWED_ORIGINS, ...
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

> Les tests s'appuient sur les serveurs `npm run dev` (port 3000) et `npm run dev:proxy` (port 8787).
> Si vous les avez déjà lancés dans des terminaux séparés, Playwright les réutilisera
> automatiquement (`reuseExistingServer`) ; sinon il les démarre lui-même via `playwright.config.js`.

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