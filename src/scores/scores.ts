/**
 * The leaderboard. A submitted run is stored as its moves, never its code:
 * the score shown is always recomputed by replaying those moves, so a row
 * cannot claim more than its run earned.
 *
 * Two homes for the data: the shared store of a published Claude artifact,
 * or this browser alone when there is none (local development). A hosted
 * version adds a third by returning the same `Scores` shape from `connect`.
 */
import { replay } from "../runtime/execute.ts"
import type { Day } from "../sim/types.ts"

export interface Entry {
  readonly id: string
  readonly name: string
  readonly mine: boolean
  readonly carrots: number
  readonly ticks: number
  /** Characters of code, not counting whitespace. The tie-break after carrots and ticks. */
  readonly chars: number
  readonly moves: string
}

export interface Scores {
  /** True when everyone who opens the page sees the same board. */
  readonly shared: boolean
  readonly list: (day: Day) => Promise<ReadonlyArray<Entry>>
  readonly submit: (day: Day, run: { moves: string; chars: number }) => Promise<void>
}

/** More carrots first, then fewer ticks, then less code. */
export const better = (a: Pick<Entry, "carrots" | "ticks" | "chars">, b: Pick<Entry, "carrots" | "ticks" | "chars">): number =>
  b.carrots - a.carrots || a.ticks - b.ticks || a.chars - b.chars

interface Stored {
  readonly moves: string
  readonly chars: number
}

/** Stored rows are whatever someone wrote; keep only what a replay can vouch for. */
const read = (day: Day, raw: unknown): (Stored & { carrots: number; ticks: number }) | null => {
  if (typeof raw !== "object" || raw === null) return null
  const { moves, chars } = raw as { moves?: unknown; chars?: unknown }
  if (typeof moves !== "string" || moves.length > day.ticks || !/^[neswph.]*$/.test(moves)) return null
  if (typeof chars !== "number" || !Number.isFinite(chars) || chars < 0) return null
  const run = replay(day, moves)
  if (run.error !== null) return null
  return { moves, chars: Math.floor(chars), carrots: run.carrots, ticks: run.ticks }
}

const local: Scores = {
  shared: false,
  async list(day) {
    try {
      const mine = read(day, JSON.parse(localStorage.getItem(`nissefarm:score:${day.id}`) ?? "null"))
      return mine === null ? [] : [{ id: "me", name: "You", mine: true, ...mine }]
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

// The parts of a Claude artifact's runtime this file uses.
interface Snapshot { readonly id: string; readonly exists: boolean; data(): Record<string, unknown> | undefined }
interface Doc { get(): Promise<Snapshot>; set(data: Record<string, unknown>): Promise<void> }
interface Store { collection(path: string): { get(): Promise<{ docs: ReadonlyArray<Snapshot> }>; doc(id: string): Doc } }
interface People { id(): Promise<string | null>; profiles(ids: ReadonlyArray<string>): Promise<Record<string, { name?: string } | undefined>> }
interface Host { use(name: string): Promise<unknown> }

/** Finds the shared store when the page runs as a Claude artifact; otherwise scores stay in this browser. */
export const connect = async (): Promise<Scores> => {
  const host = (globalThis as { claude?: Host }).claude
  if (host === undefined) return local
  const [db, people] = (await Promise.all([host.use("db"), host.use("user")]).catch(() => [null, null])) as [Store | null, People | null]
  const me = (await people?.id()) ?? null
  if (db === null || people === null || me === null) return local
  // One document per person, holding their best run for each day under d1, d2, ...
  const board = db.collection("scores")
  return {
    shared: true,
    async list(day) {
      const rows = (await board.get()).docs.flatMap((doc) => {
        const entry = read(day, doc.data()?.[`d${day.id}`])
        return entry === null ? [] : [{ id: doc.id, ...entry }]
      })
      const names = await people.profiles(rows.map((row) => row.id)).catch(() => ({}) as Record<string, { name?: string } | undefined>)
      return rows.map((row) => ({ ...row, mine: row.id === me, name: names[row.id]?.name || "Someone" })).sort(better)
    },
    async submit(day, run) {
      const mine = board.doc(me)
      const before = (await mine.get()).data() ?? {}
      await mine.set({ ...before, [`d${day.id}`]: { moves: run.moves, chars: run.chars, at: Date.now() } })
    }
  }
}
