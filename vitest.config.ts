import { defineConfig } from "vitest/config"

// The tests cover the simulation and the server's rules, neither of which needs the app's build plugins.
export default defineConfig({ test: { include: ["test/**/*.test.ts"] } })
