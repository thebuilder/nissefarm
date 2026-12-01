import { doors, isOpen, opensAt } from "../server/calendar.js"
import { days } from "../server/days.js"

/** The calendar: which doors are open right now, by the server's clock. No day content. */
export default {
  fetch(): Response {
    const now = Date.now()
    return Response.json({
      now,
      days: Array.from({ length: doors }, (_, index) => {
        const id = index + 1
        return { id, opensAt: opensAt(id), open: isOpen(id, now), ready: days.some((day) => day.id === id) }
      })
    }, { headers: { "cache-control": "no-store" } })
  }
}
