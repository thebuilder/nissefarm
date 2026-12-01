/** Plain data shared by the simulation, the script runtime and the views. */

export const directions = ["north", "east", "south", "west"] as const
export type Direction = (typeof directions)[number]

export type Command =
  | { readonly kind: "move"; readonly dir: Direction }
  | { readonly kind: "plant" }
  | { readonly kind: "harvest" }
  | { readonly kind: "wait" }

export type ActionKind = Command["kind"]

export interface Crop {
  readonly age: number
  readonly ripeAt: number
}

export interface TileView {
  readonly x: number
  readonly y: number
  readonly crop: Crop | null
}

export interface Outcome {
  readonly kind: ActionKind | "none"
  readonly ok: boolean
  readonly gained: number
}

export interface FarmView {
  readonly tick: number
  readonly bot: { readonly x: number; readonly y: number }
  readonly carrots: number
  readonly last: Outcome
  /** Row by row from the south-west corner: index = y * size + x. */
  readonly tiles: ReadonlyArray<TileView>
}

export interface Day {
  readonly id: number
  readonly title: string
  readonly size: number
  readonly ticks: number
  /** Seeds the scenery, so a day always looks the same. */
  readonly seed: number
  /** A carrot is ripe this many ticks after planting. */
  readonly ripens: number
  /** Carrots needed for one, two and three stars. The third is the day's goal. */
  readonly stars: readonly [number, number, number]
  /** What the player needs to know before writing a line, shown above the editor. `Backticks` mark code. */
  readonly rules: ReadonlyArray<string>
  readonly starter: string
}
