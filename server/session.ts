/**
 * Who is signed in, kept in a signed cookie. Nothing is stored on the server:
 * the cookie carries the person's Slack id, name and picture, and the
 * signature proves this server wrote it.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"

export interface Person {
  /** The Slack user id. */
  readonly id: string
  readonly name: string
  readonly picture: string | null
}

export const slack = () => {
  const id = process.env.SLACK_CLIENT_ID
  const secret = process.env.SLACK_CLIENT_SECRET
  return id && secret ? { id, secret, team: process.env.SLACK_TEAM_ID || null } : null
}

/** The signing key comes from the Slack client secret, so there is no second secret to set up. */
const key = (): Buffer | null => {
  const app = slack()
  return app === null ? null : createHmac("sha256", app.secret).update("nissefarm session v1").digest()
}

const sign = (text: string, secret: Buffer) => createHmac("sha256", secret).update(text).digest("base64url")

/** Packs a value into a tamper-evident string that expires. */
export const seal = (value: unknown, seconds: number): string | null => {
  const secret = key()
  if (secret === null) return null
  const body = Buffer.from(JSON.stringify({ value, until: Date.now() + seconds * 1000 })).toString("base64url")
  return `${body}.${sign(body, secret)}`
}

export const unseal = <T>(sealed: string | undefined): T | null => {
  const secret = key()
  if (secret === null || sealed === undefined) return null
  const [body, signature] = sealed.split(".")
  if (body === undefined || signature === undefined) return null
  const expected = Buffer.from(sign(body, secret))
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const { value, until } = JSON.parse(Buffer.from(body, "base64url").toString()) as { value: T; until: number }
    return Date.now() < until ? value : null
  } catch {
    return null
  }
}

export const cookies = (request: Request): Record<string, string> =>
  Object.fromEntries((request.headers.get("cookie") ?? "").split(";").flatMap((pair) => {
    const at = pair.indexOf("=")
    return at < 0 ? [] : [[pair.slice(0, at).trim(), decodeURIComponent(pair.slice(at + 1).trim())]]
  }))

export const cookie = (name: string, value: string, seconds: number): string =>
  `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`

export const sessionCookie = "nf_session"
export const stateCookie = "nf_state"
export const sessionSeconds = 60 * 60 * 24 * 60

export const whoIs = (request: Request): Person | null => unseal<Person>(cookies(request)[sessionCookie])

export const token = (): string => randomBytes(24).toString("base64url")

/** Only paths on this site are followed after signing in. */
export const safePath = (path: string | null): string =>
  path !== null && /^\/(?!\/)[\w\-/]*$/.test(path) ? path : "/"
