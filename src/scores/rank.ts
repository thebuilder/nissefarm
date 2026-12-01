/** How runs are ordered on the board. Shared by the page and the server, so it imports nothing. */
export interface Ranked {
  readonly carrots: number
  readonly ticks: number
  /** Characters of code, not counting whitespace. */
  readonly chars: number
}

/** More carrots first, then fewer ticks, then less code. Negative when `a` ranks above `b`. */
export const better = (a: Ranked, b: Ranked): number =>
  b.carrots - a.carrots || a.ticks - b.ticks || a.chars - b.chars
