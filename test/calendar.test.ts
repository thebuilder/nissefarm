import { describe, expect, it } from "vitest"
import { calendar, opensAt } from "../server/calendar.ts"
import { answerFor, newest } from "../server/gate.ts"

const at = (iso: string) => new Date(iso).getTime()

describe("the calendar", () => {
  it("opens each door at midnight in Copenhagen", () => {
    expect(new Date(opensAt(1)).toISOString()).toBe("2026-11-30T23:00:00.000Z")
    expect(new Date(opensAt(24)).toISOString()).toBe("2026-12-23T23:00:00.000Z")
  })

  it("keeps a day's content back until its door opens", () => {
    expect(answerFor(1, at("2026-11-30T22:59:59Z"))).toEqual({ kind: "locked", opensAt: opensAt(1) })
    expect(answerFor(1, at("2026-11-30T23:00:00Z"))).toMatchObject({ kind: "open", day: { id: 1, ticks: 100 } })
  })

  it("does not hand out a later day, or one that does not exist", () => {
    const now = at("2026-12-01T10:00:00Z")
    expect(answerFor(2, now).kind).toBe("locked")
    expect(answerFor(25, now).kind).toBe("none")
    expect(answerFor(0, now).kind).toBe("none")
    expect(answerFor(1.5, now).kind).toBe("none")
  })

  it("says a day is unwritten when its door is open but its content is not there", () => {
    expect(answerFor(24, at("2026-12-24T12:00:00Z"))).toEqual({ kind: "unwritten" })
  })

  it("lists every door without any day content", () => {
    const doors = calendar(at("2026-12-03T08:00:00Z"))
    expect(doors).toHaveLength(24)
    expect(doors.filter((door) => door.open).map((door) => door.id)).toEqual([1, 2, 3])
    expect(Object.keys(doors[0]!).sort()).toEqual(["id", "open", "opensAt"])
  })

  it("leads the front door to the newest day that is written", () => {
    expect(newest(at("2026-11-01T00:00:00Z"))).toBe(1)
    expect(newest(at("2026-12-24T12:00:00Z"))).toBe(1)
  })
})
