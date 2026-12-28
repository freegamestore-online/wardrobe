/// <reference types="vitest/config" />
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  // Three.js comes with the kit, see kit/package.json.
  resolve: { alias: { three: fileURLToPath(new URL("./kit/node_modules/three", import.meta.url)) } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,ico,woff2,wasm,json}"],
        // People, clothes and places are many and big: each is kept the first time it is used.
        globIgnores: ["**/node_modules/**/*", "kit/**"],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }: { url: URL; sameOrigin: boolean }) => sameOrigin && url.pathname.startsWith("/kit/"),
            handler: "CacheFirst",
            options: { cacheName: "kit-1", expiration: { maxEntries: 400, purgeOnQuotaError: true }, cacheableResponse: { statuses: [200] } },
          },
          // The fonts are left to the browser. The page may load them, but the worker may not, so catching them here would lose them.
        ],
      },
      // `min_viewport_width` is a FreeGameStore field, not a standard manifest
      // member, so the type is widened to let it through.
      manifest: {
        name: "Wardrobe",
        short_name: "Wardrobe",
        description: "Shop for clothes, dress up in 3D, go out and take photos. Free forever.",
        start_url: "/",
        display: "standalone",
        background_color: "#fffaf3",
        theme_color: "#c0304c",
        orientation: "any",
        min_viewport_width: 320,
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      } as Record<string, unknown>,
    }),
  ],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts",
  },
});
