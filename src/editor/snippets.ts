/**
 * The building blocks under the editor. One list feeds three places: the
 * buttons, the editor's completion list and the hint shown on hover.
 * Bodies are editor snippets: ${1:name} is a field to tab through, $0 is where the cursor ends.
 */
import apiTypes from "../runtime/api.d.ts?raw"
import { apiNames } from "../runtime/execute.ts"

export interface Block {
  readonly name: string
  readonly kind: "code" | "farm"
  readonly body: string
  /** What the hint shows: the code it writes, or the function's signature. */
  readonly shows: string
  readonly about: string
}

const code: ReadonlyArray<Block> = [
  {
    name: "for",
    kind: "code",
    body: "for (let ${1:i} = 0; ${1:i} < ${2:SIZE}; ${1:i}++) {\n\t$0\n}",
    shows: "for (let i = 0; i < SIZE; i++) {\n  \n}",
    about: "Repeat a number of times."
  },
  {
    name: "grid",
    kind: "code",
    body: "for (let y = 0; y < SIZE; y++) {\n\tfor (let x = 0; x < SIZE; x++) {\n\t\t$0\n\t\tif (x < SIZE - 1) move(y % 2 === 0 ? \"east\" : \"west\")\n\t}\n\tif (y < SIZE - 1) move(\"north\")\n}",
    shows: "for (let y = 0; y < SIZE; y++) {\n  for (let x = 0; x < SIZE; x++) {\n    \n    if (x < SIZE - 1) move(y % 2 === 0 ? \"east\" : \"west\")\n  }\n  if (y < SIZE - 1) move(\"north\")\n}",
    about: "Snake over every tile once, from the south-west corner: east along one row, west along the next."
  },
  {
    name: "forever",
    kind: "code",
    body: "while (true) {\n\t$0\n}",
    shows: "while (true) {\n  \n}",
    about: "Repeat until the day runs out of ticks."
  },
  {
    name: "if",
    kind: "code",
    body: "if (${1:canHarvest()}) {\n\t$0\n}",
    shows: "if (canHarvest()) {\n  \n}",
    about: "Do something only when a check passes."
  },
  {
    name: "function",
    kind: "code",
    body: "function ${1:tend}() {\n\t$0\n}",
    shows: "function tend() {\n  \n}",
    about: "Name a set of steps, then call it with tend()."
  }
]

const calls: Partial<Record<(typeof apiNames)[number], string>> = {
  SIZE: "SIZE",
  move: "move(\"${1|east,north,west,south|}\")",
  canMove: "canMove(\"${1|east,north,west,south|}\")",
  wait: "wait(${1:1})",
  log: "log($1)"
}

/** Reads each function's signature and first doc paragraph out of api.d.ts. */
const documented = new Map<string, { shows: string; about: string }>()
for (const match of apiTypes.matchAll(/\/\*\*([\s\S]*?)\*\/\s*declare (?:function|const) (\w+)([^\n]*)/g)) {
  const about = (match[1] ?? "").split("\n").map((line) => line.replace(/^\s*\*? ?/, "")).join("\n").trim().split("\n\n")[0] ?? ""
  documented.set(match[2] ?? "", { shows: `${match[2]}${match[3]}`, about: about.replace(/\n/g, " ") })
}

const farm: ReadonlyArray<Block> = apiNames.map((name) => ({
  name,
  kind: "farm",
  body: calls[name] ?? `${name}()`,
  shows: documented.get(name)?.shows ?? name,
  about: documented.get(name)?.about ?? ""
}))

export const blocks: ReadonlyArray<Block> = [...code, ...farm]
