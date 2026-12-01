import { cookie, safePath, seal, slack, stateCookie, token } from "../../server/session.js"

/** Sends the visitor to Slack to sign in, remembering where they came from. */
export default {
  fetch(request: Request): Response {
    const app = slack()
    if (app === null) return new Response("Sign-in is not set up on this deployment.", { status: 503 })
    const url = new URL(request.url)
    const state = token()
    const sealed = seal({ state, back: safePath(url.searchParams.get("return")) }, 600)
    const to = new URL("https://slack.com/openid/connect/authorize")
    to.search = new URLSearchParams({
      response_type: "code",
      scope: "openid profile",
      client_id: app.id,
      redirect_uri: `${url.origin}/api/auth/callback`,
      state,
      nonce: token(),
      ...(app.team === null ? {} : { team: app.team })
    }).toString()
    return new Response(null, { status: 302, headers: { location: to.href, "set-cookie": cookie(stateCookie, sealed ?? "", 600), "cache-control": "no-store" } })
  }
}
