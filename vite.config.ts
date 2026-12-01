import { defineConfig } from "vite"

export default defineConfig({
  base: "./",
  worker: { format: "es" },
  build: {
    target: "es2023",
    // Monaco's icon font is inlined so the page needs no font files of its own.
    assetsInlineLimit: 200_000,
    chunkSizeWarningLimit: 6000
  }
})
