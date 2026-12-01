import { defineConfig } from "vite"

// Builds the script runtime into one classic script the page can prepend to a program.
export default defineConfig({
  build: {
    outDir: "src/generated",
    emptyOutDir: false,
    lib: { entry: "src/runtime/worker-entry.ts", formats: ["iife"], name: "nisseRuntime", fileName: () => "runtime.js" }
  }
})
