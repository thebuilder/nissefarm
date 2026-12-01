/** The page side of a run: wraps a compiled program with the runtime and runs it in a throwaway Worker. */
import runtimeSource from "../generated/runtime.js?raw"
import { apiNames, type RunResult } from "./execute.ts"
import type { Day } from "../sim/types.ts"

/** Worker globals a farm program has no use for; they are shadowed with undefined. */
const hidden = ["self", "globalThis", "postMessage", "close", "fetch", "importScripts", "XMLHttpRequest", "WebSocket", "indexedDB", "caches", "navigator", "__nisse"]

const timeoutMs = 5000

export const runProgram = (js: string, day: Day): Promise<RunResult> =>
  new Promise((resolve) => {
    const { starter: _starter, rules: _brief, ...rules } = day
    const open = `${runtimeSource}\n;__nisse.run(${JSON.stringify(rules)}, FIRST_LINE, function(${[...apiNames, ...hidden].join(", ")}) {\n`
    const firstLine = open.split("\n").length
    const source = `${open.replace("FIRST_LINE", String(firstLine))}${js}\n});`
    const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }))
    const worker = new Worker(url)

    const finish = (result: RunResult) => {
      clearTimeout(timer)
      worker.terminate()
      URL.revokeObjectURL(url)
      resolve(result)
    }
    const failed = (message: string, line: number | null): RunResult => ({
      frames: [],
      logs: [],
      carrots: 0,
      ticks: 0,
      moves: "",
      error: { message, at: line === null || line < 1 ? null : { line, column: 1 } }
    })
    const timer = setTimeout(() => finish(failed("Stopped after 5 seconds. A loop that never ends needs move(), plant(), harvest() or wait() inside it.", null)), timeoutMs)

    worker.onmessage = (event: MessageEvent<RunResult>) => finish(event.data)
    worker.onerror = (event) => {
      event.preventDefault()
      finish(failed(event.message || "The program could not start", event.lineno > 0 ? event.lineno - firstLine + 1 : null))
    }
  })
