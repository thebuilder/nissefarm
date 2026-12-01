/**
 * The leaderboard, as the page sees it. A submitted run is its moves, never
 * its code: the server replays the moves to score them, and watching
 * someone's farm replays them here.
 *
 * When the deployment has Slack sign-in and a database, the board is shared.
 * Without them (local development) scores stay in this browser.
 */
import { replay } from "../runtime/execute.ts"
import type { Day } from "../sim/types.ts"
import { better, type Ranked } from "./rank.ts"

export { better }

export interface Entry extends Ranked {
  readonly id: string
  readonly name: string
  readonly picture: string | null
  readonly mine: boolean
  readonly moves: string
}

export interface Scores {
  /** True when everyone who opens the page sees the same board. */
  readonly shared: boolean
  /** The signed-in person, on a shared board. */
  readonly person: { readonly name: string; readonly picture: string | null } | null
  readonly list: (day: Day) => Promise<ReadonlyArray<Entry>>
  /** Submits a run. On a shared board this needs a signed-in person. */
  readonly submit: (day: Day, run: { moves: string; chars: number }) => Promise<void>
}

/** Where to send someone to sign in, coming back to the page they are on. */
export const signInUrl = (): string => `/api/auth/login?return=${encodeURIComponent(location.pathname)}`

export const signOut = async (): Promise<void> => {
  await fetch("/api/auth/logout", { method: "POST" })
  location.reload()
}

/** A row is only shown if its moves really are a run of this day. */
const checked = (day: Day, raw: unknown): { moves: string; chars: number; carrots: number; ticks: number } | null => {
  if (typeof raw !== "object" || raw === null) return null
  const { moves, chars } = raw as { moves?: unknown; chars?: unknown }
  if (typeof moves !== "string" || moves.length > day.ticks || !/^[neswph.]*$/.test(moves)) return null
  if (typeof chars !== "number" || !Number.isFinite(chars) || chars < 0) return null
  const run = replay(day, moves)
  return run.error === null ? { moves, chars: Math.floor(chars), carrots: run.carrots, ticks: run.ticks } : null
}

const local: Scores = {
  shared: false,
  person: null,
  async list(day) {
    try {
      const mine = checked(day, JSON.parse(localStorage.getItem(`nissefarm:score:${day.id}`) ?? "null"))
      return mine === null ? [] : [{ id: "me", name: "You", picture: null, mine: true, ...mine }]
    } catch {
      return []
    }
  },
  async submit(day, run) {
    try {
      localStorage.setItem(`nissefarm:score:${day.id}`, JSON.stringify(run))
    } catch {
      // Without storage a local score lasts as long as the page.
    }
  }
}

export const connect = async (): Promise<Scores> => {
  const me = await fetch("/api/me").then((response) => response.ok ? response.json() : null).catch(() => null) as
    { signIn: boolean; board: boolean; person: { name: string; picture: string | null } | null } | null
  if (me === null || !me.signIn || !me.board) return local
  return {
    shared: true,
    person: me.person,
    async list(day) {
      const response = await fetch(`/api/scores?day=${day.id}`)
      if (!response.ok) throw new Error("The leaderboard could not be reached")
      const rows = await response.json() as ReadonlyArray<Record<string, unknown>>
      return rows.flatMap((row) => {
        const run = checked(day, row)
        if (run === null || typeof row.id !== "string") return []
        const picture = typeof row.picture === "string" && row.picture.startsWith("https://") ? row.picture : null
        return [{ id: row.id, name: typeof row.name === "string" ? row.name : "Someone", picture, mine: row.mine === true, ...run }]
      }).sort(better)
    },
    async submit(day, run) {
      const response = await fetch("/api/scores", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ day: day.id, ...run })
      })
      if (!response.ok) throw new Error("The run could not be submitted")
    }
  }
}
