/**
 * Submitted runs. A run is stored as its moves and judged by replaying them
 * here, so the board only ever holds what a run really earned.
 */
import { neon } from "@neondatabase/serverless"
import { replay } from "../src/runtime/execute.js"
import { better, type Ranked } from "../src/scores/rank.js"
import type { Day } from "../src/sim/types.js"
import type { Person } from "./session.js"

export interface Run extends Ranked {
  readonly moves: string
}

/** Checks a submission and works out what it scored. Returns a reason when it cannot stand. */
export const judge = (day: Day, body: unknown): Run | string => {
  if (typeof body !== "object" || body === null) return "A run needs moves and a code size."
  const { moves, chars } = body as { moves?: unknown; chars?: unknown }
  if (typeof moves !== "string" || moves.length === 0 || moves.length > day.ticks || !/^[neswph.]+$/.test(moves)) return "Those moves are not a run of this day."
  if (typeof chars !== "number" || !Number.isInteger(chars) || chars < 1 || chars > 100_000) return "The code size is not a whole number."
  const run = replay(day, moves)
  if (run.error !== null) return "That run crashes when replayed."
  if (run.carrots === 0) return "That run harvests nothing."
  return { moves, chars, carrots: run.carrots, ticks: run.ticks }
}

const address = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || null

export const hasBoard = (): boolean => address() !== null

let ready: Promise<unknown> | undefined
const database = async () => {
  const url = address()
  if (url === null) throw new Error("No database is connected")
  const sql = neon(url)
  ready ??= sql`
    create table if not exists runs (
      day integer not null,
      person text not null,
      name text not null,
      picture text,
      moves text not null,
      chars integer not null,
      carrots integer not null,
      ticks integer not null,
      submitted timestamptz not null default now(),
      primary key (day, person)
    )`
  await ready
  return sql
}

export interface Row extends Run {
  readonly id: string
  readonly name: string
  readonly picture: string | null
}

export const listRuns = async (day: number): Promise<ReadonlyArray<Row>> => {
  const sql = await database()
  const rows = await sql`
    select person as id, name, picture, moves, chars, carrots, ticks
    from runs where day = ${day}
    order by carrots desc, ticks asc, chars asc, submitted asc
    limit 200`
  return rows as unknown as ReadonlyArray<Row>
}

/** Keeps a person's best run for a day. Returns false when what they already have ranks at least as high. */
export const keepRun = async (day: number, person: Person, run: Run): Promise<boolean> => {
  const sql = await database()
  const [held] = await sql`select carrots, ticks, chars from runs where day = ${day} and person = ${person.id}`
  if (held !== undefined && better(run, held as Ranked) >= 0) {
    // Not an improvement, but keep the name and picture current.
    await sql`update runs set name = ${person.name}, picture = ${person.picture} where day = ${day} and person = ${person.id}`
    return false
  }
  await sql`
    insert into runs (day, person, name, picture, moves, chars, carrots, ticks)
    values (${day}, ${person.id}, ${person.name}, ${person.picture}, ${run.moves}, ${run.chars}, ${run.carrots}, ${run.ticks})
    on conflict (day, person) do update set
      name = excluded.name, picture = excluded.picture, moves = excluded.moves, chars = excluded.chars,
      carrots = excluded.carrots, ticks = excluded.ticks, submitted = now()`
  return true
}
