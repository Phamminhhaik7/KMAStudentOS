import path from 'path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vite';

const rawPort = process.env.PORT || '3000';
const port = Number(rawPort) || 3000;
const basePath = process.env.BASE_PATH || '/';
const apiPort = process.env.API_PORT || '5000';

export default defineConfig(({ mode }) => ({
  base: basePath,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      disable: mode === 'android' || process.env.CAPACITOR_BUILD === 'true',
      registerType: 'autoUpdate',
      manifest: false,
      includeAssets: [
        'favicon.png',
        'favicon.svg',
        'kma-logo.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'site.webmanifest',
      ],
      workbox: {
        clientsClaim: true,
        skipWaiting: true,
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,webmanifest}'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/robots\.txt$/, /^\/sitemap\.xml$/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-stylesheets',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              cacheableResponse: {
                statuses: [0, 200],
              },
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@api-lib': path.resolve(import.meta.dirname, '..', 'api-server', 'src', 'lib'),
      '@workspace/api-zod': path.resolve(import.meta.dirname, '..', '..', 'lib', 'api-zod', 'src', 'index.ts'),
      '@assets': path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'attached_assets',
      ),
      // Keep workspace packages and the app on the exact same React runtime.
      // Without explicit aliases, pnpm's symlink layout can make Vite
      // optimize React through two module paths and trigger invalid-hook-call
      // errors in route components.
      'react': path.resolve(import.meta.dirname, 'node_modules', 'react'),
      'react-dom': path.resolve(import.meta.dirname, 'node_modules', 'react-dom'),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: false,
    host: '0.0.0.0',
    // Replit's preview proxy uses a generated *.replit.dev hostname.
    // Allow it so Vite does not reject browser requests before the app loads.
    allowedHosts: true,
    fs: {
      strict: false,
    },
    proxy: {
      '/api': {
        target: `http://localhost:${apiPort}`,
        changeOrigin: true,
      },
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
  },
}));
