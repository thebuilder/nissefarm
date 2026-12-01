/** What a visitor may see of a day right now. Content leaves the server only through here. */
import { isDoor, isOpen, opensAt } from "./calendar.js"
import { days, type DayAnswer } from "./days.js"

export const answerFor = (id: number, now: number): DayAnswer => {
  if (!isDoor(id)) return { kind: "none" }
  if (!isOpen(id, now)) return { kind: "locked", opensAt: opensAt(id) }
  const day = days.find((entry) => entry.id === id)
  return day === undefined ? { kind: "unwritten" } : { kind: "open", day }
}

/** The newest day that is open and written; day 1 before anything is. */
export const newest = (now: number): number =>
  days.filter((day) => isOpen(day.id, now)).map((day) => day.id).sort((a, b) => b - a)[0] ?? 1
