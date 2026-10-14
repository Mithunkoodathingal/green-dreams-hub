import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  nitro: {
    preset: "node-server",
  },

  vite: {
    plugins: [
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: null,
        devOptions: { enabled: false },
        strategies: "generateSW",
        filename: "sw.js",
        manifest: false,
        workbox: {
          globPatterns: ["**/*.{js,css,png,jpg,woff2}"],
          globIgnores: ["**/green-dreams-logo.png"],
          navigateFallback: null,
          runtimeCaching: [
            {
              urlPattern: ({ request, url }) =>
                request.mode === "navigate" &&
                !url.pathname.startsWith("/~oauth"),
              handler: "NetworkFirst",
              options: {
                cacheName: "gd-pages",
                networkTimeoutSeconds: 5,
              },
            },
            {
              urlPattern: ({ url }) =>
                url.origin === self.location.origin &&
                /\/assets\/.*-[\w-]+\.(js|css|png|jpg|woff2)$/.test(
                  url.pathname,
                ),
              handler: "CacheFirst",
              options: {
                cacheName: "gd-assets",
                expiration: { maxEntries: 100 },
              },
            },
          ],
        },
      }),
    ],
  },

  tanstackStart: {
    server: { entry: "server" },
  },
});
