/** The page's view of the calendar. Day content comes from the server, one opened day at a time. */
import type { Day } from "./sim/types.ts"

export interface Door {
  readonly id: number
  readonly opensAt: number
  readonly open: boolean
  /** False for a door that has opened before its day was written. */
  readonly ready: boolean
}

export interface Calendar {
  /** The server's clock when it answered, for counting down without trusting this device's. */
  readonly now: number
  readonly days: ReadonlyArray<Door>
}

export type DayAnswer =
  | { readonly kind: "open"; readonly day: Day }
  | { readonly kind: "locked"; readonly opensAt: number; readonly now: number }
  | { readonly kind: "unwritten" }

export const loadCalendar = async (): Promise<Calendar> => {
  const response = await fetch("/api/days")
  if (!response.ok) throw new Error("The calendar could not be reached")
  return response.json()
}

export const loadDay = async (id: number): Promise<DayAnswer> => {
  const response = await fetch(`/api/day?id=${id}`)
  if (response.ok) return { kind: "open", day: await response.json() }
  if (response.status === 403) return { kind: "locked", ...(await response.json()) }
  if (response.status === 404) return { kind: "unwritten" }
  throw new Error("The day could not be reached")
}
