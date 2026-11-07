import { defineConfig, devices } from '@playwright/test'

/**
 * Configuration Playwright pour le projet Solid-Albert Bridge.
 * Deux serveurs web sont démarrés automatiquement :
 *  - l'application Vite (instance dédiée aux tests sur le port 3105, mode mock Solid)
 *  - le proxy Express vers l'API Albert (sur le port 8787)
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',

  timeout: 30000,

  use: {
    baseURL: 'http://localhost:3105',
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

  webServer: [
    {
      // Instance Vite dédiée aux tests, en mode "mock Solid" :
      // VITE_SOLID_MOCK=1 -> le service Solid fournit des données simulées
      // (pas de redirection OIDC vers un provider externe, tests déterministes).
      // Le port 3105 est dédié aux tests pour ne pas entrer en conflit avec
      // le serveur de développement de l'utilisateur (port 3000).
      // On neutralise la configuration Albert réelle pour que les tests
      // n'indexent aucun document dans la vraie collection du projet.
      // Le proxy de test utilise un port dédié (8788) pour ne jamais
      // réutiliser un proxy de développement lancé avec la vraie clé.
      command: 'NO_PROXY=localhost,127.0.0.1,::1 VITE_SOLID_MOCK=1 VITE_ALBERT_COLLECTION_ID= VITE_ALBERT_PROXY_URL=http://localhost:8788 npm run dev -- --port 3105 --strictPort',
      url: 'http://localhost:3105',
      reuseExistingServer: false,
      timeout: 120000
    },
    {
      // Clé vide : dotenv ne l'écrase pas, le proxy reste hors ligne côté Albert.
      command: 'PORT=8788 ALBERT_API_KEY= ALLOWED_ORIGINS=http://localhost:3105 RATE_LIMIT_MAX=1000 npm run dev:proxy',
      url: 'http://localhost:8788/health',
      reuseExistingServer: false,
      timeout: 120000
    }
  ]
})
