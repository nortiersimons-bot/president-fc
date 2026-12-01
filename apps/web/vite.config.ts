import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Le jeu est publié sur GitHub Pages sous /president-fc/.
const base = process.env.PFC_BASE ?? '/president-fc/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Prototype Phaser et illustrations générées : chargés à la demande, pas au premier lancement.
        globIgnores: ['**/phaser*.js', '**/PhaserCampus*.js', '**/art/**'],
        runtimeCaching: [
          // Le manifeste des illustrations : le réseau d'abord, pour voir arriver les nouvelles images.
          { urlPattern: /\/art\/manifest\.json$/, handler: 'NetworkFirst', options: { cacheName: 'pfc-art-manifest', networkTimeoutSeconds: 4 } },
          // Les images : une fois vues, gardées pour jouer hors ligne.
          { urlPattern: /\/art\/.+\.(?:webp|png|jpg|jpeg|avif)$/, handler: 'CacheFirst', options: { cacheName: 'pfc-art', expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 90 } } },
        ],
      },
      manifest: {
        name: 'Président FC',
        short_name: 'Président FC',
        description: 'Dirigez un club de football depuis le fauteuil du président.',
        lang: 'fr',
        id: base,
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'any',
        background_color: '#0a0f15',
        theme_color: '#0a0f15',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
