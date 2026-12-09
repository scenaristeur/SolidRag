# Déploiement : GitHub Pages + proxy Albert sur Worker

Cette cible garde le front **100 % statique** sur GitHub Pages et déplace le
seul service qui doit connaître la clé Albert dans un **Cloudflare Worker**.
Le Pod Solid reste la source de vérité : ni le front ni le Worker ne stockent
de données applicatives.

## Pourquoi ce découpage

- Un Pod Solid stocke et contrôle des ressources (LDP, WebID, ACL, inbox). Il
  n'exécute pas de code applicatif arbitraire : on n'y met pas de `POST /api`.
- La clé `ALBERT_API_KEY` ne peut pas être embarquée dans le bundle front ni
  dans un fichier du Pod : elle doit vivre dans un secret côté serveur.
- Le front fonctionne déjà sans Albert (Pod, carnet, notifications). Le Worker
  n'est donc qu'un service de recherche/chat/indexation, jamais un
  authenticateur ni un stockage.

Voir [`ARCHITECTURE.md`](./ARCHITECTURE.md) pour les flux détaillés.

## 1. Préparer le dépôt GitHub

Dans **Settings → Pages → Build and deployment**, choisir la source
**GitHub Actions**. Le workflow `.github/workflows/deploy-pages.yml` publie
`dist/`.

Définir ensuite les **variables de dépôt** (`Settings → Secrets and variables
→ Actions → Variables`) :

| Variable | Exemple | Rôle |
|---|---|---|
| `VITE_BASE_PATH` | `/SolidRag/` | Préfixe pour une page de projet (laisser vide pour `compte.github.io`) |
| `VITE_APP_BASE_URL` | `https://compte.github.io/SolidRag` | URL publique de l'app, utilisée pour le retour OIDC |
| `VITE_ALBERT_PROXY_URL` | `https://solid-albert-bridge-proxy.<compte>.workers.dev` | URL publique du Worker |
| `VITE_PROXY_AUTH_TOKEN` | vide ou jeton simple | Filtre applicatif, **pas** un secret fort |
| `VITE_ALBERT_COLLECTION_ID` | vide | Laisser le Worker créer/resoudre la collection privée |

Le build génère aussi `dist/404.html` : GitHub Pages ne sait pas renvoyer
`index.html` pour `/carnet` ou `/redirect`, donc ce fichier renvoie vers la
racine et l'URL demandée est restaurée avant le montage du routeur.

## 2. Déployer le Worker

1. Créer le Worker : `npx wrangler deploy` (ou le workflow manuel
   `deploy-worker.yml` avec `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID`).
2. Stocker la clé : `wrangler secret put ALBERT_API_KEY`.
3. Dans `wrangler.toml`, remplacer `ALLOWED_ORIGINS` par l'**origine** de la page
   (`https://compte.github.io`, sans slash final ni nom de dépôt). Ajouter
   `http://localhost:3000` pour développer en local avec `wrangler dev`.
4. Ajuster `RATE_LIMIT_MAX` et `PROXY_AUTH_TOKEN` si besoin.

En local :

```bash
npx wrangler dev
npm run dev
```

Le client lit `VITE_ALBERT_PROXY_URL` : pour `wrangler dev`, mettre
`http://localhost:8787` dans un `.env` local (non versionné).

Le Worker expose exactement les mêmes routes que `server/index.js` :
`/health`, `/v1/chat/completions`, `/v1/search`, `/v1/rerank`,
`/v1/collections/ensure`, `/v1/documents` (GET/POST) et
`/v1/documents/unpublish`. Il applique les mêmes garde-fous : CORS strict,
jeton applicatif, limitation de débit, erreurs localisées FR/EN. La limitation
est locale à chaque isolate Workers : elle est approximative et ne remplace pas
un vrai contrôle de quota.

## 3. Déclarer l'URL de retour OIDC

Chez le fournisseur Solid, enregistrer comme URI de redirection :

```
https://compte.github.io/SolidRag/redirect
```

(ou `https://compte.github.io/redirect` pour une page racine). Sans cela, la
connexion réelle échouera après le retour du fournisseur.

## 4. Données privées dans le Pod

Les fichiers `public/needs.md` et `public/carnet.md` sont **publics par design**
(partage des possibles). Pour des informations confidentielles :

- écrire dans un conteneur hors de `public/`, avec des ACL qui n'autorisent que
  le propriétaire et les WebID explicitement choisis ;
- lire avec le `fetch` authentifié de la session Solid (déjà utilisé par
  `src/services/solid.js`) ;
- ne jamais indexer ces fichiers dans Albert : l'index est un dérivé public.

Les notifications Solid sont un complément, pas un backend : un `Update`
déclenche une relecture de la ressource avec `cache: 'no-store'` puis une
vérification de signature. Le polling reste le repli lorsque le serveur n'a pas
de canal.

## 5. Vérifications

```bash
npm run lint
npm test
npm run test:proxy
npm run test:worker
npm run build
npm run test:e2e
```

`npm run test:worker` teste le Worker sans réseau ni compte Cloudflare (les
appels à Albert sont simulés).

## Limites et pistes suivantes

- **Fediverse / ActivityPod** : utile pour une couche sociale (suivre, répondre,
  fédérer), mais ce n'est ni un hébergeur de code ni un stockage sûr pour des
  secrets. Les ACL du Pod et le Worker restent nécessaires.
- **Autre hébergeur gratuit** : Vercel/Netlify Functions ou Fly.io peuvent
  remplacer le Worker avec le même contrat d'API ; la clé reste un secret
  serveur.
- **Sans aucun backend** : possible en désactivant le RAG ; le front, le carnet
  et les notifications fonctionnent déjà uniquement avec le Pod.
