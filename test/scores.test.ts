import { describe, expect, it } from "vitest"
import { execute, replay } from "../src/runtime/execute.ts"
import { better } from "../src/scores/scores.ts"
import { days } from "../src/sim/days.ts"

const day = days[0]!

describe("replays", () => {
  it("reproduces a run from its moves alone", () => {
    const run = execute(day, (api) => {
      api.plant(); api.move("east"); api.plant(); api.move("west")
      while (!api.canHarvest()) api.wait()
      api.harvest(); api.move("east"); api.harvest()
    })
    expect(run.moves).toMatch(/^pepw\.+heh$/)
    const again = replay(day, run.moves)
    expect(again.carrots).toBe(run.carrots)
    expect(again.ticks).toBe(run.ticks)
    expect(again.frames.map((frame) => frame.tiles)).toEqual(run.frames.map((frame) => frame.tiles))
  })

  it("cannot be talked into a score the moves did not earn", () => {
    expect(replay(day, "phphph").carrots).toBe(0)
    expect(replay(day, "wwww").error).not.toBeNull()
  })

  it("ranks by carrots, then ticks, then code size", () => {
    const rows = [
      { carrots: 16, ticks: 80, chars: 100 },
      { carrots: 16, ticks: 71, chars: 300 },
      { carrots: 8, ticks: 40, chars: 10 },
      { carrots: 16, ticks: 71, chars: 200 }
    ]
    expect(rows.toSorted(better)).toEqual([rows[3], rows[1], rows[0], rows[2]])
  })
})
