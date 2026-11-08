import { defineConfig, devices } from '@playwright/test'
import 'dotenv/config'

/**
 * Configuration Playwright pour les tests réellement connectés à Albert.
 *
 * - Vite tourne en mode Solid mock (pas d'OIDC réel).
 * - Le proxy réel utilise la clé ALBERT_API_KEY et une collection temporaire.
 * - La collection est supprimée par le teardown global.
 *
 * Exécution :
 *   npm run test:e2e:live
 */
const LIVE_COLLECTION_NAME = `solid-albert-bridge-e2e-ui-${Date.now()}`
process.env.LIVE_COLLECTION_NAME = LIVE_COLLECTION_NAME

export default defineConfig({
  testDir: './e2e-live',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120000,
  reporter: 'line',

  use: {
    baseURL: 'http://localhost:3106',
    locale: 'fr-FR',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure'
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ],

  globalTeardown: './e2e-live/teardown.js',

  webServer: [
    {
      command: 'NO_PROXY=localhost,127.0.0.1,::1 VITE_SOLID_MOCK=1 VITE_ALBERT_COLLECTION_ID= VITE_PROXY_AUTH_TOKEN= VITE_ALBERT_PROXY_URL=http://localhost:8790 npm run dev -- --port 3106 --strictPort',
      url: 'http://localhost:3106',
      reuseExistingServer: false,
      timeout: 120000
    },
    {
      command: `PORT=8790 ALBERT_COLLECTION_NAME=${LIVE_COLLECTION_NAME} ALLOWED_ORIGINS=http://localhost:3106 RATE_LIMIT_MAX=1000 PROXY_AUTH_TOKEN= npm run dev:proxy`,
      url: 'http://localhost:8790/health',
      reuseExistingServer: false,
      timeout: 120000
    }
  ]
})
