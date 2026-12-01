import { isDoor, isOpen } from "../server/calendar.js"
import { days } from "../server/days.js"
import { hasBoard, judge, keepRun, listRuns } from "../server/runs.js"
import { whoIs } from "../server/session.js"

const headers = { "cache-control": "no-store" }
const say = (status: number, error: string) => Response.json({ error }, { status, headers })

/** GET lists a day's board. POST submits the signed-in person's run for a day. */
export default {
  async fetch(request: Request): Promise<Response> {
    if (!hasBoard()) return say(503, "The shared leaderboard is not set up on this deployment.")
    const posting = request.method === "POST"
    if (!posting && request.method !== "GET") return new Response(null, { status: 405, headers: { allow: "GET, POST" } })
    const body = posting ? await request.json().catch(() => null) as Record<string, unknown> | null : null
    const id = Number(posting ? body?.day : new URL(request.url).searchParams.get("day"))
    const day = days.find((entry) => entry.id === id)
    if (!isDoor(id) || day === undefined || !isOpen(id, Date.now())) return say(404, "That day is not open.")
    const person = whoIs(request)

    if (!posting) {
      const rows = await listRuns(id)
      return Response.json(rows.map((row) => ({ ...row, mine: row.id === person?.id })), { headers })
    }
    if (person === null) return say(401, "Sign in to submit a run.")
    const run = judge(day, body)
    if (typeof run === "string") return say(422, run)
    return Response.json({ kept: await keepRun(id, person, run), ...run }, { headers })
  }
}
