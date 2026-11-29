import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

// https://vitejs.dev/config/
export default defineConfig({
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
        start_url: '/',
        scope: '/',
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
        navigateFallback: '/index.html'
      }
    })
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