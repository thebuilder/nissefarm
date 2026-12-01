/** A compass direction. North is away from the camera. */
type Direction = "north" | "east" | "south" | "west"

/** The farm is SIZE by SIZE tiles. */
declare const SIZE: number

/**
 * Walk one tile. Costs 1 tick.
 *
 * The field is fenced. Walking into the fence throws an error, which stops the program.
 */
declare function move(direction: Direction): void

/** Is there a tile to step onto in this direction? Free. */
declare function canMove(direction: Direction): boolean

/**
 * Plant a carrot on this tile. Costs 1 tick.
 *
 * @returns false when the tile already has a carrot.
 */
declare function plant(): boolean

/**
 * Pull up whatever grows on this tile. Costs 1 tick.
 *
 * A carrot pulled before it is ripe is lost.
 *
 * @returns the number of carrots gained: 1 for a ripe carrot, otherwise 0.
 */
declare function harvest(): number

/** Do nothing while the carrots grow. Costs 1 tick per tick waited. */
declare function wait(ticks?: number): void

/** Is the carrot on this tile ripe? Free. */
declare function canHarvest(): boolean

/** Is this tile bare snow? Free. */
declare function isEmpty(): boolean

/** Where the nisse stands. x grows east and y grows north, both from 0. Free. */
declare function position(): { x: number; y: number }

/** Carrots harvested so far. Free. */
declare function carrots(): number

/** Ticks used so far. Free. */
declare function tick(): number

/** Print values to the log under the editor. Free. */
declare function log(...values: unknown[]): void
