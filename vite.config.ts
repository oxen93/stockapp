import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// Fournis par le déploiement. En local : racine du serveur et version de test.
const base = process.env.BASE_PATH ?? '/';
const isProduction = process.env.VITE_CHANNEL === 'production';
const appName = isProduction ? 'Stockapp' : 'Stockapp test';

export default defineConfig({
  base,
  // IndexedDB simulée, à charger avant Dexie.
  test: { setupFiles: ['fake-indexeddb/auto'] },
  plugins: [
    react(),
    {
      name: 'app-title',
      transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', appName),
    },
    VitePWA({
      registerType: 'prompt',
      manifest: {
        id: base,
        start_url: base,
        scope: base,
        name: appName,
        short_name: appName,
        lang: 'fr',
        display: 'standalone',
        background_color: '#f4f6f3',
        theme_color: '#1f6f4a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        // Le .wasm du lecteur de codes-barres doit être disponible hors ligne.
        globPatterns: ['**/*.{js,css,html,png,wasm}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
