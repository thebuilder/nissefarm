import { afterEach, describe, expect, it, vi } from "vitest"
import day from "../api/day.ts"
import calendar from "../api/days.ts"
import { opensAt } from "../server/calendar.ts"

const at = (iso: string) => vi.useFakeTimers({ now: new Date(iso) })
const ask = (id: string) => day.fetch(new Request(`https://nissefarm.test/api/day?id=${id}`))

afterEach(() => vi.useRealTimers())

describe("the calendar", () => {
  it("opens each door at midnight in Copenhagen", () => {
    expect(new Date(opensAt(1)).toISOString()).toBe("2026-11-30T23:00:00.000Z")
    expect(new Date(opensAt(24)).toISOString()).toBe("2026-12-23T23:00:00.000Z")
  })

  it("keeps a day's content back until its door opens", async () => {
    at("2026-11-30T22:59:59Z")
    const early = ask("1")
    expect(early.status).toBe(403)
    expect(await early.json()).toEqual({ opensAt: opensAt(1), now: Date.now() })

    at("2026-11-30T23:00:00Z")
    const open = ask("1")
    expect(open.status).toBe(200)
    expect(await open.json()).toMatchObject({ id: 1, ticks: 100 })
  })

  it("does not hand out a later day, or one that does not exist", () => {
    at("2026-12-01T10:00:00Z")
    expect(ask("2").status).toBe(403)
    expect(ask("25").status).toBe(400)
    expect(ask("x").status).toBe(400)
  })

  it("says a day is unwritten when its door is open but its content is not there", () => {
    at("2026-12-24T12:00:00Z")
    expect(ask("24").status).toBe(404)
  })

  it("lists every door without any day content", async () => {
    at("2026-12-03T08:00:00Z")
    const body = await calendar.fetch().json() as { days: Array<Record<string, unknown>> }
    expect(body.days).toHaveLength(24)
    expect(body.days.filter((entry) => entry.open).map((entry) => entry.id)).toEqual([1, 2, 3])
    expect(Object.keys(body.days[0]!).sort()).toEqual(["id", "open", "opensAt", "ready"])
  })
})
