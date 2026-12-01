import { createContext, useContext } from "react"
import type { Entry } from "./scores/scores.ts"
import type { Day } from "./sim/types.ts"

/** What an open day shares with the pages laid over it. */
export interface Farm {
  readonly day: Day
  readonly entries: ReadonlyArray<Entry>
  readonly shared: boolean
  /** True when the shared board could not be read. */
  readonly failed: boolean
  /** Replays a run on the farm underneath. */
  readonly watch: (entry: Entry) => void
}

// Lives in a module of its own: route files are split into chunks, and a context must exist exactly once.
export const FarmContext = createContext<Farm | null>(null)

/** The open day this page is under, or null when its door is still shut. */
export const useFarm = (): Farm | null => useContext(FarmContext)
