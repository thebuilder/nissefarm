import { createFileRoute } from "@tanstack/react-router"
import handler from "../../../../server/http/callback.js"

export const Route = createFileRoute("/api/auth/callback")({
  server: {
    handlers: {
      GET: ({ request }) => handler.fetch(request)
    }
  }
})
