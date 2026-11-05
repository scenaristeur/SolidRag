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
      command: 'NO_PROXY=localhost,127.0.0.1,::1 VITE_SOLID_MOCK=1 npm run dev -- --port 3105 --strictPort',
      url: 'http://localhost:3105',
      reuseExistingServer: false,
      timeout: 120000
    },
    {
      command: 'npm run dev:proxy',
      url: 'http://localhost:8787/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120000
    }
  ]
})
