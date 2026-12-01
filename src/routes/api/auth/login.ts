import { createFileRoute } from "@tanstack/react-router"
import handler from "../../../../server/http/login.js"

export const Route = createFileRoute("/api/auth/login")({
  server: {
    handlers: {
      GET: ({ request }) => handler.fetch(request)
    }
  }
})
