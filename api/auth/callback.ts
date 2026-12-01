import { cookie, cookies, seal, sessionCookie, sessionSeconds, slack, stateCookie, unseal, type Person } from "../../server/session.js"

const refuse = (reason: string) => new Response(`Sign-in did not complete: ${reason}`, { status: 400, headers: { "cache-control": "no-store" } })

/** Slack sends the visitor back here. Swap the code for their identity and start a session. */
export default {
  async fetch(request: Request): Promise<Response> {
    const app = slack()
    if (app === null) return new Response("Sign-in is not set up on this deployment.", { status: 503 })
    const url = new URL(request.url)
    const begun = unseal<{ state: string; back: string }>(cookies(request)[stateCookie])
    const code = url.searchParams.get("code")
    if (begun === null || code === null || url.searchParams.get("state") !== begun.state) return refuse("the request did not start here, or took too long. Try again.")

    const exchanged = await fetch("https://slack.com/api/openid.connect.token", {
      method: "POST",
      body: new URLSearchParams({ client_id: app.id, client_secret: app.secret, code, grant_type: "authorization_code", redirect_uri: `${url.origin}/api/auth/callback` })
    }).then((response) => response.json() as Promise<{ ok: boolean; access_token?: string; error?: string }>)
    if (!exchanged.ok || exchanged.access_token === undefined) return refuse(`Slack said "${exchanged.error ?? "no"}".`)

    const info = await fetch("https://slack.com/api/openid.connect.userInfo", {
      headers: { authorization: `Bearer ${exchanged.access_token}` }
    }).then((response) => response.json() as Promise<Record<string, unknown>>)
    const id = info["https://slack.com/user_id"] ?? info.sub
    if (info.ok !== true || typeof id !== "string") return refuse("Slack did not say who you are.")
    if (app.team !== null && info["https://slack.com/team_id"] !== app.team) return refuse("this farm is for another Slack workspace.")

    const picture = info["https://slack.com/user_image_72"] ?? info.picture
    const person: Person = {
      id,
      name: typeof info.name === "string" && info.name !== "" ? info.name.slice(0, 80) : "Someone",
      picture: typeof picture === "string" && picture.startsWith("https://") ? picture : null
    }
    const headers = new Headers({ location: begun.back, "cache-control": "no-store" })
    headers.append("set-cookie", cookie(sessionCookie, seal(person, sessionSeconds) ?? "", sessionSeconds))
    headers.append("set-cookie", cookie(stateCookie, "", 0))
    return new Response(null, { status: 302, headers })
  }
}
