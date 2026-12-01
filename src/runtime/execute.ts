/**
 * Runs one farm program to the end of the day's tick budget and records every
 * tick, so a run is a replay: views scrub through the frames, and a server can
 * run the same program again to check a score.
 */
import { createFarm } from "../sim/game.js"
import type { ActionKind, Command, Day, Direction, FarmView } from "../sim/types.js"
import { directions } from "../sim/types.js"

export interface Frame {
  readonly tick: number
  readonly x: number
  readonly y: number
  readonly action: ActionKind | "none"
  /** Which way a move went, or tried to go. */
  readonly toward: Direction | null
  readonly ok: boolean
  readonly gained: number
  readonly carrots: number
  /** Per tile: -1 when empty, else growth from 0 to 100 (100 is ripe). */
  readonly tiles: ReadonlyArray<number>
  /** Where in the program the action was called, when known. */
  readonly at: Location | null
}

export interface Location {
  readonly line: number
  readonly column: number
}

export interface LogLine {
  readonly tick: number
  readonly text: string
}

export interface RunResult {
  readonly frames: ReadonlyArray<Frame>
  readonly logs: ReadonlyArray<LogLine>
  readonly carrots: number
  readonly ticks: number
  /** One letter per tick: n, e, s, w for moves, p plant, h harvest and . for a wait. Enough to replay the run. */
  readonly moves: string
  readonly error: { readonly message: string; readonly at: Location | null } | null
}

/** The functions a farm program can call. Their docs live in api.d.ts. */
export interface Api {
  readonly SIZE: number
  readonly move: (direction: Direction) => void
  readonly canMove: (direction: Direction) => boolean
  readonly plant: () => boolean
  readonly harvest: () => number
  readonly wait: (ticks?: number) => void
  readonly canHarvest: () => boolean
  readonly isEmpty: () => boolean
  readonly position: () => { x: number; y: number }
  readonly carrots: () => number
  readonly tick: () => number
  readonly log: (...values: ReadonlyArray<unknown>) => void
}

/** The order a program receives its API in. The worker and the tests share it. */
export const apiNames = ["SIZE", "move", "canMove", "plant", "harvest", "wait", "canHarvest", "isEmpty", "position", "carrots", "tick", "log"] as const satisfies ReadonlyArray<keyof Api>

const DayOver = Symbol("DayOver")

const steps: Record<string, { x: number; y: number }> = { north: { x: 0, y: 1 }, east: { x: 1, y: 0 }, south: { x: 0, y: -1 }, west: { x: -1, y: 0 } }

const growth = (view: FarmView): Array<number> =>
  view.tiles.map((tile) => tile.crop === null ? -1 : Math.min(100, Math.floor((tile.crop.age / tile.crop.ripeAt) * 100)))

const show = (value: unknown): string => {
  if (typeof value === "string") return value
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}

export interface Hooks {
  /** Where the running program currently is, read from the call stack. */
  readonly locate?: () => Location | null
  /** Where an error thrown by the program came from. */
  readonly locateError?: (error: unknown) => Location | null
}

export const execute = (day: Day, program: (api: Api) => void, hooks: Hooks = {}): RunResult => {
  const farm = createFarm(day)
  let view = farm.view()
  const frames: Array<Frame> = [{
    tick: 0, x: view.bot.x, y: view.bot.y, action: "none", toward: null, ok: true, gained: 0, carrots: 0, tiles: growth(view), at: null
  }]
  const logs: Array<LogLine> = []
  let moves = ""

  const act = (command: Command): FarmView => {
    if (view.tick >= day.ticks) throw DayOver
    view = farm.step(command)
    moves += command.kind === "move" ? command.dir[0] : command.kind === "wait" ? "." : command.kind[0]
    frames.push({
      tick: view.tick,
      x: view.bot.x,
      y: view.bot.y,
      action: view.last.kind,
      toward: command.kind === "move" ? command.dir : null,
      ok: view.last.ok,
      gained: view.last.gained,
      carrots: view.carrots,
      tiles: growth(view),
      at: hooks.locate?.() ?? null
    })
    return view
  }
  const here = () => view.tiles[view.bot.y * day.size + view.bot.x]!

  const api: Api = {
    SIZE: day.size,
    move(direction) {
      if (!directions.includes(direction)) throw new TypeError(`move() needs "north", "east", "south" or "west", got ${show(direction)}`)
      if (!act({ kind: "move", dir: direction }).last.ok) {
        throw new Error(`The nisse walked ${direction} into the fence at x ${view.bot.x}, y ${view.bot.y}. canMove("${direction}") checks before stepping.`)
      }
    },
    canMove(direction) {
      const step = steps[direction]
      if (step === undefined) return false
      const x = view.bot.x + step.x
      const y = view.bot.y + step.y
      return x >= 0 && y >= 0 && x < day.size && y < day.size
    },
    plant: () => act({ kind: "plant" }).last.ok,
    harvest: () => act({ kind: "harvest" }).last.gained,
    wait(ticks = 1) {
      const count = Math.max(1, Math.floor(Number(ticks)) || 1)
      for (let i = 0; i < count; i++) act({ kind: "wait" })
    },
    canHarvest() {
      const crop = here().crop
      return crop !== null && crop.age >= crop.ripeAt
    },
    isEmpty: () => here().crop === null,
    position: () => ({ x: view.bot.x, y: view.bot.y }),
    carrots: () => view.carrots,
    tick: () => view.tick,
    log(...values) {
      if (logs.length < 200) logs.push({ tick: view.tick, text: values.map(show).join(" ") })
    }
  }

  let error: RunResult["error"] = null
  try {
    program(api)
  } catch (thrown) {
    if (thrown !== DayOver) {
      error = {
        message: thrown instanceof Error ? `${thrown.name}: ${thrown.message}` : show(thrown),
        at: hooks.locateError?.(thrown) ?? null
      }
    }
  }
  return { frames, logs, carrots: view.carrots, ticks: view.tick, moves, error }
}

const lettered: Record<string, (api: Api) => void> = {
  n: (api) => api.move("north"),
  e: (api) => api.move("east"),
  s: (api) => api.move("south"),
  w: (api) => api.move("west"),
  p: (api) => void api.plant(),
  h: (api) => void api.harvest(),
  ".": (api) => api.wait()
}

/**
 * Plays a recorded run again without its program. A leaderboard keeps only
 * the moves, so a score is whatever the replay says it is, and watching
 * someone's farm never runs their code.
 */
export const replay = (day: Day, moves: string): RunResult =>
  execute(day, (api) => {
    for (const letter of moves.slice(0, day.ticks)) lettered[letter]?.(api)
  })
