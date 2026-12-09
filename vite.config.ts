import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// shown in the grown-ups' corner and on the start screen, so it is easy to tell which version a tablet has
const BUILD = new Date().toISOString().slice(0, 16).replace('T', ' ');

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD) },
  build: { target: 'es2020', chunkSizeWarningLimit: 1200 },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      // Only set (to 1) on the Cloudflare Pages build, where Cloudflare Access sits in front of the site. Without it the
      // browser asks for the manifest without the sign-in cookie and would be sent to the login page instead.
      // Unset (GitHub Pages) leaves the output exactly as before.
      useCredentials: process.env.PWA_USE_CREDENTIALS === '1',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'Chimp Treehouse',
        short_name: 'Chimps',
        description: 'A play-together game about looking after your chimp.',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#1f6f5b',
        theme_color: '#1f6f5b',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,mp3,webp,json}'],
        maximumFileSizeToCacheInBytes: 6_000_000,
      },
    }),
  ],
});
