import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Version publiée : écrite dans version.json (jamais mis en cache) pour comparer avec la version installée.
const VERSION = /'([\d.]+)'/.exec(readFileSync(new URL('../../packages/engine/src/version.ts', import.meta.url), 'utf8'))?.[1] ?? '0.0.0';
const BUILD = new Date().toISOString();

// Le jeu est publié sur GitHub Pages sous /president-fc/.
const base = process.env.PFC_BASE ?? '/president-fc/';

export default defineConfig({
  base,
  resolve: { alias: { '@pfc/jsx': fileURLToPath(new URL('./src/jsx', import.meta.url)) } },
  define: { __PFC_BUILD__: JSON.stringify(BUILD) },
  build: {
    rollupOptions: {
      // Le jeu, et l'archive de l'ancienne interface (page à part, sans lien).
      input: { index: 'index.html', classique: 'classique.html' },
    },
  },
  plugins: [
    // Chaque texte affiché passe par le dictionnaire du pays (src/v2/pays.ts).
    react({ jsxImportSource: '@pfc/jsx' }),
    {
      name: 'pfc-version',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: VERSION, build: BUILD }) });
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Le jeu tient dans un seul fichier de plus de 2 Mo : on le met quand même en cache pour jouer hors ligne.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // Prototype Phaser et illustrations générées : chargés à la demande, pas au premier lancement.
        globIgnores: ['**/phaser*.js', '**/PhaserCampus*.js', '**/art/**', '**/classique*'],
        navigateFallbackDenylist: [/classique\.html/],
        runtimeCaching: [
          // Le manifeste des illustrations : le réseau d'abord, pour voir arriver les nouvelles images.
          // La version publiée : toujours lue sur le réseau.
          { urlPattern: /\/version\.json/, handler: 'NetworkOnly' },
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
