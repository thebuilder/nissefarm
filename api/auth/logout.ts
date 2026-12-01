import { cookie, sessionCookie } from "../../server/session.js"

export default {
  fetch(request: Request): Response {
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } })
    return new Response(null, { status: 204, headers: { "set-cookie": cookie(sessionCookie, "", 0), "cache-control": "no-store" } })
  }
}
