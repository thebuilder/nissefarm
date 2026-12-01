/**
 * The script side of a run. This file is built on its own into one classic
 * script (src/generated/runtime.js); the page puts the player's program after
 * it in a Blob and starts that as a Worker. No eval, so it also runs on pages
 * with a strict content security policy, and an endless loop is stopped by
 * terminating the worker.
 */
import { apiNames, execute, type Api, type Location, type RunResult } from "./execute.ts"
import type { Day } from "../sim/types.ts"

declare const self: { postMessage(message: RunResult): void }

/** Reads the first stack frame that lies inside the player's program. */
const locateIn = (stack: string | undefined, firstLine: number): Location | null => {
  if (stack === undefined) return null
  for (const frame of stack.split("\n")) {
    const match = /:(\d+):(\d+)\)?\s*$/.exec(frame)
    if (match === null) continue
    const line = Number(match[1]) - firstLine + 1
    if (line >= 1) return { line, column: Number(match[2]) }
  }
  return null
}

const run = (day: Day, firstLine: number, program: (...api: ReadonlyArray<unknown>) => void): void => {
  const result = execute(
    day,
    (api: Api) => program(...apiNames.map((name) => api[name])),
    {
      locate: () => locateIn(new Error().stack, firstLine),
      locateError: (error) => locateIn(error instanceof Error ? error.stack : undefined, firstLine)
    }
  )
  self.postMessage(result)
}

Object.assign(globalThis, { __nisse: { run } })
