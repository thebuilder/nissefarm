import { describe, expect, it } from "vitest"
import { fitToScope, openLoopNames } from "../src/editor/scope.ts"

const loop = "for (let ${1:i} = 0; ${1:i} < ${2:SIZE}; ${1:i}++) {\n\t$0\n}"
const grid = "for (let y = 0; y < SIZE; y++) {\n\tfor (let x = 0; x < SIZE; x++) {\n\t\t$0\n\t\tif (x < SIZE - 1) move(y % 2 === 0 ? \"east\" : \"west\")\n\t}\n}"

describe("loop variables", () => {
  it("finds the loops the cursor is inside", () => {
    expect(openLoopNames("for (let i = 0; i < 4; i++) {\n  ")).toEqual(["i"])
    expect(openLoopNames("for (let i = 0; i < 4; i++) {\n}\n")).toEqual([])
    expect(openLoopNames("for (let i = 0; i < 4; i++) {\n  if (canHarvest()) {\n    for (const j of list) {\n")).toEqual(["i", "j"])
    expect(openLoopNames("// for (let i = 0;;) {\nlog(\"for (let k = 0;;) {\")\n")).toEqual([])
  })

  it("keeps i at the top level and after a closed loop", () => {
    expect(fitToScope(loop, "")).toBe(loop)
    expect(fitToScope(loop, "for (let i = 0; i < 4; i++) {\n  plant()\n}\n")).toBe(loop)
  })

  it("uses the next letter inside a loop", () => {
    expect(fitToScope(loop, "for (let i = 0; i < SIZE; i++) {\n  ")).toBe(loop.replaceAll("${1:i}", "${1:j}"))
    expect(fitToScope(loop, "for (let i = 0; i < SIZE; i++) {\n  for (let j = 0; j < SIZE; j++) {\n")).toBe(loop.replaceAll("${1:i}", "${1:k}"))
  })

  it("renames only the clashing variable of a grid, and leaves strings alone", () => {
    const fitted = fitToScope(grid, "for (let x = 0; x < 3; x++) {\n")
    expect(fitted).toContain("for (let y = 0; y < SIZE; y++)")
    expect(fitted).toContain("for (let i = 0; i < SIZE; i++)")
    expect(fitted).toContain("if (i < SIZE - 1) move(y % 2 === 0 ? \"east\" : \"west\")")
  })
})
