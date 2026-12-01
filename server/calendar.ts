/** When each door opens. The server's clock decides, never the visitor's. */

export const year = 2026
export const doors = 24

/** Day N opens at midnight in Copenhagen on N December. Denmark is on CET then, one hour ahead of UTC. */
export const opensAt = (id: number): number => Date.UTC(year, 11, id) - 60 * 60 * 1000

export const isOpen = (id: number, now: number): boolean => now >= opensAt(id)

export const isDoor = (id: number): boolean => Number.isInteger(id) && id >= 1 && id <= doors

export interface Door {
  readonly id: number
  readonly opensAt: number
  readonly open: boolean
}

/** Every door and whether it is open, by the given clock. */
export const calendar = (now: number): ReadonlyArray<Door> =>
  Array.from({ length: doors }, (_, index) => ({ id: index + 1, opensAt: opensAt(index + 1), open: isOpen(index + 1, now) }))
