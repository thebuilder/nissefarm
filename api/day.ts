import { isDoor, isOpen, opensAt } from "../server/calendar.js"
import { days } from "../server/days.js"

/** One day's content, handed out only once its door has opened. */
export default {
  fetch(request: Request): Response {
    const id = Number(new URL(request.url).searchParams.get("id"))
    const now = Date.now()
    const headers = { "cache-control": "no-store" }
    if (!isDoor(id)) return Response.json({ error: "There are 24 days, numbered 1 to 24." }, { status: 400, headers })
    if (!isOpen(id, now)) return Response.json({ opensAt: opensAt(id), now }, { status: 403, headers })
    const day = days.find((entry) => entry.id === id)
    if (day === undefined) return Response.json({ error: "This day has not been written yet." }, { status: 404, headers })
    return Response.json(day, { headers })
  }
}
