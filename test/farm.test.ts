import { describe, expect, it } from "vitest"
import { execute, type Api } from "../src/runtime/execute.ts"
import { days } from "../src/sim/days.ts"

const day = days[0]!

const tend = (api: Api) => {
  if (api.canHarvest()) api.harvest()
  if (api.isEmpty()) api.plant()
}

/** Visit every tile once, snaking up from the south-west corner. */
const snake = (api: Api, work: () => void) => {
  for (let y = 0; y < api.SIZE; y++) {
    for (let x = 0; x < api.SIZE; x++) {
      work()
      if (x < api.SIZE - 1) api.move(y % 2 === 0 ? "east" : "west")
    }
    if (y < api.SIZE - 1) api.move("north")
  }
}
const home = (api: Api) => {
  for (let i = 0; i < api.SIZE - 1; i++) api.move("south")
}
/** Plant the whole field, wait for the first carrot, harvest the whole field. */
const oneGo = (api: Api) => {
  snake(api, () => api.plant())
  home(api)
  while (!api.canHarvest()) api.wait()
  snake(api, () => api.harvest())
}

/** Reference programs. Their scores calibrate the stars in days.ts. */
const programs = {
  starter: (api: Api) => { api.plant(); while (!api.canHarvest()) api.wait(); api.harvest() },
  oneGo,
  again: (api: Api) => { for (;;) { oneGo(api); home(api) } },
  tendAllDay: (api: Api) => { for (;;) { snake(api, () => tend(api)); home(api) } }
}

describe("day 1", () => {
  it("is deterministic", () => {
    expect(execute(day, programs.tendAllDay)).toEqual(execute(day, programs.tendAllDay))
  })

  it("stops at the tick budget", () => {
    const run = execute(day, programs.tendAllDay)
    expect(run.ticks).toBe(day.ticks)
    expect(run.frames).toHaveLength(day.ticks + 1)
    expect(run.error).toBeNull()
  })

  it("loses a carrot harvested too early", () => {
    const run = execute(day, (api) => { api.plant(); api.harvest(); api.log(api.isEmpty()) })
    expect(run.carrots).toBe(0)
    expect(run.logs.at(-1)?.text).toBe("true")
  })

  it("stops the program when the nisse walks into the fence", () => {
    const run = execute(day, (api) => { api.move("east"); api.move("south"); api.plant() })
    expect(run.error?.message).toContain("fence")
    expect(run.ticks).toBe(2)
    expect(run.frames.at(-1)).toMatchObject({ x: 1, y: 0, action: "move", toward: "south", ok: false })
  })

  it("lets a program check the fence first", () => {
    const run = execute(day, (api) => { api.log(api.canMove("west"), api.canMove("east")); while (api.canMove("north")) api.move("north"); api.log(api.position()) })
    expect(run.error).toBeNull()
    expect(run.logs.map((line) => line.text)).toEqual(["false true", JSON.stringify({ x: 0, y: day.size - 1 })])
  })

  it("reports a program error with the frames so far", () => {
    const run = execute(day, (api) => { api.plant(); throw new Error("oops") })
    expect(run.error?.message).toContain("oops")
    expect(run.frames).toHaveLength(2)
  })

  it("gives three stars for one go: plant the field, wait, harvest the field", () => {
    const run = execute(day, programs.oneGo)
    expect(run.error).toBeNull()
    expect(run.carrots).toBe(day.size * day.size)
    expect(run.carrots).toBeGreaterThanOrEqual(day.stars[2])
    expect(run.ticks).toBeLessThanOrEqual(day.ticks)
  })

  it("gives the starter program its first star, and no more", () => {
    const carrots = execute(day, programs.starter).carrots
    expect(carrots).toBeGreaterThanOrEqual(day.stars[0])
    expect(carrots).toBeLessThan(day.stars[1])
  })

  it("has no more than one field of carrots to win, so ties are broken on ticks and code", () => {
    expect(execute(day, programs.again).carrots).toBe(day.stars[2])
    expect(execute(day, programs.tendAllDay).carrots).toBe(day.stars[2])
  })
})
