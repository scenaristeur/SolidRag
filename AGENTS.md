# AGENTS.md

## Commands
- Install/dev: `npm install`; `npm run dev` (Vite, port 3000); `npm run dev:proxy` (Express Albert proxy, port 8787).
- Build/lint: `npm run build`; `npm run lint` (ESLint over `src` only, `.js,.vue`). No typecheck script.
- Unit tests (Vitest, `src/**/*.{spec,test}.js`, jsdom, setup forces FR locale): `npm test`; single file: `npm test -- src/services/albert.spec.js`.
- Proxy/worker tests (Node test runner): `npm run test:proxy`; single file: `node --test server/index.spec.js`; worker: `npm run test:worker` / `node --test worker/index.spec.mjs`.
- E2E (Playwright, starts its own mock Vite on 3105 + mock proxy on 8788; `reuseExistingServer: false`): `npm run test:e2e`; single spec: `npx playwright test e2e/chat.spec.js`.
- CI (`.github/workflows/ci.yml`): lint, `npm test`, `npm run test:proxy`, `npm run test:worker`, build, then Playwright job. `npm run test:all` = vitest + proxy + worker only.
- Live tests (`test:live`, `test:live:solid`, `test:live:solid:write`, `test:e2e:live`) hit real services; require secrets/env and are not run in CI.

## Architecture (read before editing)
- Vue 3 + Vite SPA (`src/main.js` bootstraps i18n/theme, restores Solid session before mount except `/redirect`; `src/router.js` lazy-loads views; `src/store/index.js` is central Vuex state).
- `src/services/` holds business logic/integrations (Solid Pod access, Albert client, needs/carnet sync, inbox, discovery/matching, offline, index status). `src/utils/` holds pure helpers. `src/components/` + `src/views/` are UI.
- Two Albert proxy implementations with the same API surface: `server/index.js` (Express, local/prod server) and `worker/index.mjs` + `worker/albert.mjs` (Cloudflare Worker). Shared ranking/filter logic lives in `server/rerank.js` (CommonJS). Keep proxy/worker behavior and tests in sync when changing routes or payload rules.
- Docs worth consulting for deeper context: `README.md`, `docs/ARCHITECTURE.md`, `docs/REUSE.md`, `docs/DEPLOY_PAGES.md`.

## Project-specific rules / gotchas
- Albert key stays server-side (`ALBERT_API_KEY` in `.env` for local proxy/worker dev). Never introduce `VITE_` secrets; front uses `VITE_ALBERT_PROXY_URL` and optional `VITE_PROXY_AUTH_TOKEN` only.
- The proxy auto-ensures a private Albert collection (`ALBERT_COLLECTION_NAME`, default `solid-albert-bridge`) when no collection id is provided; keep this behavior compatible with `src/services/albert.js`.
- Solid mock mode (`VITE_SOLID_MOCK=1`) is deterministic and ignores `VITE_SOLID_WEB_ID`; mock accounts are fixed (Alice/Bob). Playwright and mock flows depend on this.
- Shared needs/carnet are Markdown on the Pod (`public/needs.md`, `public/carnet.md` patterns) and the same Markdown is indexed into Albert; personal needs stay in localStorage. Account switch clears Pod-scoped store state but preserves personal needs/active need.
- UI/i18n supports FR/EN/ES/DE (`src/i18n/messages*.js`); service errors use i18n keys. Unit tests assume French default locale (`src/test/setup.js`).
- For SPA base-path/GitHub Pages changes, preserve `VITE_BASE_PATH` handling and the `404.html` fallback in `vite.config.js`.
- Prefer updating existing tests alongside behavior changes; this repo has focused specs next to services (`src/services/*.spec.js`) and route/integration specs for proxy/worker/e2e.
