import type { Day } from "./types.ts"

export const days: ReadonlyArray<Day> = [
  {
    id: 1,
    title: "Carrots for the reindeer",
    size: 4,
    ticks: 100,
    seed: 20261201,
    ripens: 40,
    stars: [1, 8, 16],
    rules: [
      "`move`, `plant`, `harvest` and `wait` cost 1 tick each. Checks like `canHarvest()` are free.",
      "A carrot is ripe 40 ticks after planting. Pull it early and it is lost.",
      "The field is fenced. Walking into the fence stops the program; `canMove()` checks first."
    ],
    starter: `// One carrot. The field has room for 16.
plant()
while (!canHarvest()) {
  wait()
}
harvest()
`
  }
]

export const dayById = (id: number): Day => days.find((day) => day.id === id) ?? days[0]!
