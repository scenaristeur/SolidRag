import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages sert les projets sous /<nom-du-repo>/. La base peut être
// fournie au build (VITE_BASE_PATH=/mon-repo/) sans rien changer en local.
const requestedBase = process.env.VITE_BASE_PATH || '/'
const base = requestedBase.endsWith('/') ? requestedBase : `${requestedBase}/`

// https://vitejs.dev/config/
export default defineConfig({
  base,
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.ico',
        'apple-touch-icon.png',
        'icon.svg',
        'pwa-maskable-512x512.png',
        'manifest.fr.webmanifest',
        'manifest.en.webmanifest',
        'manifest.es.webmanifest',
        'manifest.de.webmanifest'
      ],
      manifest: {
        name: 'Solid-Albert Bridge',
        short_name: 'SAB',
        description: 'Publier sur Solid et interroger Albert RAG',
        lang: 'fr',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#1976D2',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,webmanifest}'],
        navigateFallback: `${base}index.html`
      }
    }),
    {
      // GitHub Pages ne sait pas renvoyer index.html pour /carnet ou /redirect.
      // On génère donc un 404.html qui repart vers la racine de l'application ;
      // index.html restaure ensuite l'URL demandée avant le montage du routeur.
      name: 'github-pages-spa-fallback',
      closeBundle () {
        writeFileSync(resolve(process.cwd(), 'dist', '404.html'), `<!doctype html>
<html lang="fr">
  <head><meta charset="utf-8" /><title>Redirection…</title></head>
  <body>
    <p>Redirection vers l’accueil de l’application…</p>
    <script>
      try {
        sessionStorage.setItem('solid-albert-redirect', location.href)
      } catch (error) {
        // sessionStorage indisponible : la navigation reste utilisable.
      }
      location.replace('${base}')
    </script>
  </body>
</html>
`)
      }
    }
  ],
  server: {
    host: '0.0.0.0',
    port: 3000
  },
  build: {
    rollupOptions: {
      output: {
        // Sépare les grosses dépendances pour améliorer le cache navigateur
        // et éviter un unique chunk de plusieurs centaines de kilo-octets.
        manualChunks (id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('@inrupt')) return 'solid'
          if (id.includes('js-yaml')) return 'yaml'
          if (id.includes('vue')) return 'vue'
          return 'vendor'
        }
      }
    }
  }
})