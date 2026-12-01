/**
 * The leaderboard, as the page sees it. A submitted run is its moves, never
 * its code: the server replays the moves to score them, and watching
 * someone's farm replays them here.
 *
 * When the deployment has Slack sign-in and a database, the board is shared
 * and comes from the server. Without them (local development) a player's
 * runs stay in this browser, through the two functions at the bottom.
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

/** Where to send someone to sign in, coming back to the page they are on. */
export const signInUrl = (from: string): string => `/api/auth/login?return=${encodeURIComponent(from)}`

/** This browser's own run of a day, checked by replaying it. */
export const localRuns = (day: Day): ReadonlyArray<Entry> => {
  try {
    const raw = JSON.parse(localStorage.getItem(`nissefarm:score:${day.id}`) ?? "null") as { moves?: unknown; chars?: unknown } | null
    if (raw === null || typeof raw.moves !== "string" || typeof raw.chars !== "number") return []
    if (raw.moves.length > day.ticks || !/^[neswph.]*$/.test(raw.moves)) return []
    const run = replay(day, raw.moves)
    if (run.error !== null) return []
    return [{ id: "me", name: "You", picture: null, mine: true, moves: raw.moves, chars: Math.floor(raw.chars), carrots: run.carrots, ticks: run.ticks }]
  } catch {
    return []
  }
}

export const keepLocal = (day: Day, run: { moves: string; chars: number }): void => {
  try {
    localStorage.setItem(`nissefarm:score:${day.id}`, JSON.stringify(run))
  } catch {
    // Without storage a local score lasts as long as the page.
  }
}
