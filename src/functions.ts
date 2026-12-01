/**
 * Everything the pages ask the server for. Each of these runs only on the
 * server; in the browser a call becomes a request.
 */
import { createServerFn } from "@tanstack/react-start"
import { getRequest, setResponseHeader } from "@tanstack/react-start/server"
import { calendar } from "../server/calendar.js"
import { days } from "../server/days.js"
import { answerFor, newest } from "../server/gate.js"
import { hasBoard, judge, keepRun, listRuns } from "../server/runs.js"
import { cookie, sessionCookie, slack, whoIs } from "../server/session.js"

const wholeNumber = (value: unknown): number => {
  const id = Number(value)
  if (!Number.isInteger(id)) throw new Error("A day is a whole number.")
  return id
}

/** The newest day that can be played, for the front door. */
export const newestDay = createServerFn({ method: "GET" }).handler(() => newest(Date.now()))

/** One day's page: the calendar, what is behind this door right now, and who is asking. */
export const loadDay = createServerFn({ method: "GET" })
  .validator((data: { id: number; by?: string }) => ({ id: wholeNumber(data.id), by: typeof data.by === "string" ? data.by.slice(0, 40) : undefined }))
  .handler(async ({ data: { id, by } }) => {
    const now = Date.now()
    const site = process.env.VERCEL_PROJECT_PRODUCTION_URL
    const answer = answerFor(id, now)
    const person = whoIs(getRequest())
    /** True when this deployment has sign-in and a database, so the board is shared. */
    const shared = slack() !== null && hasBoard()
    // The board rides along with an open day, so the leaderboard page has nothing left to wait for.
    const board = shared && answer.kind === "open"
      ? await listRuns(id).then((rows) => rows.map((row) => ({ ...row, mine: row.id === person?.id })), () => null)
      : []
    return {
      id,
      now,
      doors: calendar(now),
      answer,
      person: person === null ? null : { name: person.name, picture: person.picture },
      shared,
      /** Best run first. Null when the database could not be reached. */
      board,
      /** The run behind a challenge link, as the board holds it, so a link cannot claim a score nobody made. */
      challenge: board?.filter((row) => row.id === by).map(({ name, carrots, ticks }) => ({ name, carrots, ticks }))[0] ?? null,
      site: site ? `https://${site}` : ""
    }
  })

/** Submits the signed-in person's run. The score is whatever replaying the moves gives. */
export const submitRun = createServerFn({ method: "POST" })
  .validator((data: { day: number; moves: string; chars: number }) => data)
  .handler(async ({ data }) => {
    const person = whoIs(getRequest())
    if (person === null) throw new Error("Sign in to submit a run.")
    const answer = answerFor(wholeNumber(data.day), Date.now())
    const day = days.find((entry) => entry.id === data.day)
    if (answer.kind !== "open" || day === undefined) throw new Error("That day is not open.")
    const run = judge(day, data)
    if (typeof run === "string") throw new Error(run)
    return { kept: await keepRun(day.id, person, run) }
  })

export const signOut = createServerFn({ method: "POST" }).handler(() => {
  setResponseHeader("set-cookie", cookie(sessionCookie, "", 0))
  return null
})
