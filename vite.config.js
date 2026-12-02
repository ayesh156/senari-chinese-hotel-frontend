import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const isDemoMode = process.env.VITE_DEMO_MODE === 'true'
const demoSubpath = process.env.VITE_DEMO_SUBPATH || '/demo/restaurant-pos/'

/**
 * Updates the HTML <title> and meta description for Live Demo builds
 * while keeping index.html clean for main branch merges.
 */
function htmlBrandPlugin() {
  return {
    name: 'html-brand-transform',
    transformIndexHtml(html) {
      if (!isDemoMode) return html
      return html
        .replace(
          /<title>.*?<\/title>/,
          '<title>Golden Dragon Bistro — Live Demo</title>'
        )
        .replace(
          /content="Senari"/g,
          'content="Golden Dragon"'
        )
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: isDemoMode ? demoSubpath : '/',
  plugins: [
    react(),
    htmlBrandPlugin(),
    // Disable PWA service worker generation & registration in demo mode
    // to prevent Workbox non-precached-url errors under the subpath
    !isDemoMode &&
      VitePWA({
        registerType: 'autoUpdate',
        // Precache static assets in public/ so icons and manifest resolve offline
        includeAssets: [
          'favicon.ico',
          'favicon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-192x192.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          name: 'Senari Restaurant',
          short_name: 'Senari',
          description:
            'Order ahead for pick-up or dine-in at Senari Restaurant. Authentic Chinese food — Dim Sum, Noodles, Rice Dishes, Seafood and more.',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'any',
          theme_color: '#F59E0B',
          background_color: '#18181B',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // Precache built app shell assets
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2}'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          // CRITICAL: Never fall back to index.html for API, SSE, Socket.IO, or upload routes
          navigateFallbackDenylist: [/^\/api\//, /^\/socket\.io\//, /^\/uploads\//],
          runtimeCaching: [
            {
              // CRITICAL: Bypass SW cache for all /api/* endpoints (including SSE live kitchen queue)
              urlPattern: /\/api\//i,
              handler: 'NetworkOnly',
            },
            {
              // Bypass SW cache for Socket.IO real-time transport
              urlPattern: /\/socket\.io\//i,
              handler: 'NetworkOnly',
            },
          ],
        },
      }),
  ].filter(Boolean),
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) return 'vendor';
          if (id.includes('node_modules/react-router')) return 'vendor';
          if (id.includes('node_modules/lucide-react')) return 'icons';
          if (id.includes('node_modules/zustand')) return 'state';
          if (id.includes('node_modules/framer-motion') || id.includes('node_modules/motion')) return 'animations';
          if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-')) return 'charts';
        },
      },
    },
  },
})
