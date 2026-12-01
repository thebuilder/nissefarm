import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import viteReact from "@vitejs/plugin-react"
import { nitro } from "nitro/vite"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [
    tanstackStart(),
    // Builds the server for wherever it is deployed; on Vercel, functions run in Stockholm, next to the database.
    nitro({ vercel: { functions: { regions: ["arn1"] } } }),
    viteReact()
  ],
  worker: { format: "es" },
  build: {
    target: "es2023",
    // Monaco's icon font is inlined so the page needs no font files of its own.
    assetsInlineLimit: 200_000,
    chunkSizeWarningLimit: 6000
  }
})
