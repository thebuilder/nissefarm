import { hasBoard } from "../server/runs.js"
import { slack, whoIs } from "../server/session.js"

/** Who is signed in, and whether this deployment has sign-in and a shared board set up at all. */
export default {
  fetch(request: Request): Response {
    return Response.json(
      { signIn: slack() !== null, board: hasBoard(), person: whoIs(request) },
      { headers: { "cache-control": "no-store" } }
    )
  }
}
