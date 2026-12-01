import { createFileRoute, redirect } from "@tanstack/react-router"
import { newestDay } from "../functions.ts"

/** The front door leads straight to the newest day that can be played. */
export const Route = createFileRoute("/")({
  loader: async () => {
    throw redirect({ to: "/day/$id", params: { id: String(await newestDay()) }, replace: true })
  }
})
