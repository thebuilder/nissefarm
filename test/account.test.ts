import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import login from "../api/auth/login.ts"
import me from "../api/me.ts"
import { days } from "../server/days.ts"
import { judge } from "../server/runs.ts"
import { cookie, safePath, seal, sessionCookie, unseal, whoIs } from "../server/session.ts"
import { execute } from "../src/runtime/execute.ts"

const day = days[0]!

beforeEach(() => {
  vi.stubEnv("SLACK_CLIENT_ID", "123.456")
  vi.stubEnv("SLACK_CLIENT_SECRET", "not-a-real-secret")
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe("sessions", () => {
  it("round-trips a signed value and rejects a tampered one", () => {
    const sealed = seal({ id: "U1", name: "Nisse" }, 60)!
    expect(unseal(sealed)).toEqual({ id: "U1", name: "Nisse" })
    const [body, signature] = sealed.split(".")
    const forged = Buffer.from(JSON.stringify({ value: { id: "U2", name: "Someone else" }, until: Date.now() + 60_000 })).toString("base64url")
    expect(unseal(`${forged}.${signature}`)).toBeNull()
    expect(unseal(`${body}.`)).toBeNull()
    expect(unseal(undefined)).toBeNull()
  })

  it("expires", () => {
    vi.useFakeTimers({ now: new Date("2026-12-01T10:00:00Z") })
    const sealed = seal("x", 60)!
    vi.setSystemTime(new Date("2026-12-01T10:01:01Z"))
    expect(unseal(sealed)).toBeNull()
  })

  it("reads the signed-in person from the request's cookie", () => {
    const person = { id: "U1", name: "Nisse", picture: null }
    const header = cookie(sessionCookie, seal(person, 60)!, 60).split(";")[0]!
    expect(whoIs(new Request("https://nissefarm.test/", { headers: { cookie: header } }))).toEqual(person)
    expect(whoIs(new Request("https://nissefarm.test/"))).toBeNull()
  })

  it("is switched off without a Slack app", () => {
    vi.stubEnv("SLACK_CLIENT_SECRET", "")
    expect(seal("x", 60)).toBeNull()
    expect(login.fetch(new Request("https://nissefarm.test/api/auth/login")).status).toBe(503)
  })

  it("only returns to paths on this site", () => {
    expect(safePath("/day/3/leaderboard")).toBe("/day/3/leaderboard")
    expect(safePath("//evil.example")).toBe("/")
    expect(safePath("https://evil.example")).toBe("/")
    expect(safePath(null)).toBe("/")
  })
})

describe("signing in", () => {
  it("sends the visitor to Slack's OpenID page with a state it can check later", () => {
    const response = login.fetch(new Request("https://nissefarm.test/api/auth/login?return=/day/1"))
    expect(response.status).toBe(302)
    const to = new URL(response.headers.get("location")!)
    expect(to.origin + to.pathname).toBe("https://slack.com/openid/connect/authorize")
    expect(to.searchParams.get("scope")).toBe("openid profile")
    expect(to.searchParams.get("redirect_uri")).toBe("https://nissefarm.test/api/auth/callback")
    const kept = unseal<{ state: string; back: string }>(decodeURIComponent(response.headers.get("set-cookie")!.split(";")[0]!.split("=")[1]!))
    expect(kept).toEqual({ state: to.searchParams.get("state"), back: "/day/1" })
  })

  it("tells the page what this deployment has set up", async () => {
    expect(await me.fetch(new Request("https://nissefarm.test/api/me")).json()).toEqual({ signIn: true, board: false, person: null })
  })
})

describe("judging a submitted run", () => {
  const run = execute(day, (api) => { api.plant(); while (!api.canHarvest()) api.wait(); api.harvest() })

  it("scores the moves by replaying them, whatever the submission claims", () => {
    expect(judge(day, { moves: run.moves, chars: 40, carrots: 999 })).toEqual({ moves: run.moves, chars: 40, carrots: 1, ticks: run.ticks })
  })

  it("turns away what is not a run of this day", () => {
    expect(judge(day, { moves: "pxh", chars: 10 })).toBeTypeOf("string")
    expect(judge(day, { moves: "p".repeat(day.ticks + 1), chars: 10 })).toBeTypeOf("string")
    expect(judge(day, { moves: "wwww", chars: 10 })).toBeTypeOf("string")
    expect(judge(day, { moves: "ph", chars: 10 })).toBeTypeOf("string")
    expect(judge(day, { moves: run.moves, chars: 1.5 })).toBeTypeOf("string")
    expect(judge(day, null)).toBeTypeOf("string")
  })
})
