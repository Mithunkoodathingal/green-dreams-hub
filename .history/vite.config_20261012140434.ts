// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  vite: { plugins: [VitePWA({
    registerType: 'autoUpdate', injectRegister: null, devOptions: { enabled: false },
    strategies: 'generateSW', filename: 'sw.js', manifest: false,
    workbox: { globPatterns: ['**/*.{js,css,png,jpg,woff2}'],
      navigateFallback: null,
      runtimeCaching: [
        {urlPattern: ({request,url}) => request.mode === 'navigate' && !url.pathname.startsWith('/~oauth'), handler:'NetworkFirst', options:{cacheName:'gd-pages',networkTimeoutSeconds:5}},
        {urlPattern: ({url})=>url.origin===self.location.origin && /\/assets\/.*-[\w-]+\.(js|css|png|jpg|woff2)$/.test(url.pathname),handler:'CacheFirst',options:{cacheName:'gd-assets',expiration:{maxEntries:100}}}
      ]
    }
  })] },
    server: {
    allowedHosts: ["9f4c-223-185-249-157.ngrok-free.app"],
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
