/**
 * The farm simulation. Headless and deterministic: the same seed and the same
 * commands always produce the same farm, in the browser, in a worker or in Node.
 */
import { Descriptor, Schema } from "@typeonce/ritmo"
import type { Command, Crop, Day, FarmView, Outcome } from "./types.js"

const delta = {
  north: { x: 0, y: 1 },
  east: { x: 1, y: 0 },
  south: { x: 0, y: -1 },
  west: { x: -1, y: 0 }
} as const

// Data
const Tile = Descriptor.TransientComponent<{ x: number; y: number; crop: Crop | null }>()("Farm/Tile")
const Rules = Descriptor.TransientResource<{ size: number; ripens: number }>()("Farm/Rules")
const Bot = Descriptor.TransientResource<{ x: number; y: number }>()("Farm/Bot")
const Carrots = Descriptor.TransientResource<number>()("Farm/Carrots")
const Ticks = Descriptor.TransientResource<number>()("Farm/Ticks")
const Last = Descriptor.TransientResource<Outcome>()("Farm/Last")
const Order = Descriptor.Event<Command>()("Farm/Order")

const schema = Schema.fragment({
  components: { Tile },
  resources: { Rules, Bot, Carrots, Ticks, Last },
  events: { Order }
})
type SchemaOf = typeof schema
export interface FarmSchema extends SchemaOf {}
const named: FarmSchema = schema
const Game = Schema.bind(named, Schema.defineRoot("Farm"))

// Rules
const Spawn = Game.System("Farm/Spawn", {
  resources: { rules: Game.System.readResource(Rules) },
  commands: Game.System.commands(Game.System.spawns(Tile))
}, ({ resources, commands }) => {
  const { size } = resources.rules.get()
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) commands.spawn(Game.Command.spawn([Tile, { x, y, crop: null }]))
  }
})

const tiles = Game.Query({ selection: { tile: Game.Query.write(Tile) } })

/** Applies the one order the nisse was given this tick. */
const Act = Game.System("Farm/Act", {
  queries: { tiles },
  events: { order: Game.System.readEvent(Order) },
  resources: {
    rules: Game.System.readResource(Rules),
    bot: Game.System.writeResource(Bot),
    carrots: Game.System.writeResource(Carrots),
    last: Game.System.writeResource(Last)
  }
}, ({ queries, events, resources }) => {
  const order = events.order.all().at(-1)
  if (order === undefined) {
    resources.last.set({ kind: "none", ok: true, gained: 0 })
    return
  }
  const rules = resources.rules.get()
  const bot = resources.bot.get()
  if (order.kind === "wait") {
    resources.last.set({ kind: "wait", ok: true, gained: 0 })
    return
  }
  if (order.kind === "move") {
    const step = delta[order.dir]
    const x = bot.x + step.x
    const y = bot.y + step.y
    // The field is fenced: a step off the edge goes nowhere.
    const inside = x >= 0 && y >= 0 && x < rules.size && y < rules.size
    if (inside) resources.bot.set({ x, y })
    resources.last.set({ kind: "move", ok: inside, gained: 0 })
    return
  }
  const { data } = queries.tiles
  for (const entity of queries.tiles.each()) {
    const tile = data.tile.get(entity)
    if (tile.x !== bot.x || tile.y !== bot.y) continue
    if (order.kind === "plant") {
      if (tile.crop !== null) {
        resources.last.set({ kind: "plant", ok: false, gained: 0 })
        return
      }
      data.tile.set(entity, { x: tile.x, y: tile.y, crop: { age: 0, ripeAt: rules.ripens } })
      resources.last.set({ kind: "plant", ok: true, gained: 0 })
      return
    }
    // Harvest: a ripe carrot is one carrot, an unripe one is lost.
    if (tile.crop === null) {
      resources.last.set({ kind: "harvest", ok: false, gained: 0 })
      return
    }
    const gained = tile.crop.age >= tile.crop.ripeAt ? 1 : 0
    data.tile.set(entity, { x: tile.x, y: tile.y, crop: null })
    if (gained > 0) resources.carrots.update((count) => count + gained)
    resources.last.set({ kind: "harvest", ok: gained > 0, gained })
    return
  }
})

const Grow = Game.System("Farm/Grow", {
  queries: { tiles },
  resources: { ticks: Game.System.writeResource(Ticks) }
}, ({ queries, resources }) => {
  const { data } = queries.tiles
  for (const entity of queries.tiles.each()) {
    const tile = data.tile.get(entity)
    if (tile.crop !== null && tile.crop.age < tile.crop.ripeAt) {
      data.tile.set(entity, { x: tile.x, y: tile.y, crop: { age: tile.crop.age + 1, ripeAt: tile.crop.ripeAt } })
    }
  }
  resources.ticks.update((tick) => tick + 1)
})

const setup = Game.Schedule(Spawn, Game.Schedule.applyDeferred())
const update = Game.Schedule(Act, Grow)

// What hosts read: plain data.
const ReadFarm = Game.Inspector("Farm/Read", {
  queries: { tiles: Game.Query({ selection: { tile: Game.Query.read(Tile) } }) },
  resources: {
    rules: Game.System.readResource(Rules),
    bot: Game.System.readResource(Bot),
    carrots: Game.System.readResource(Carrots),
    ticks: Game.System.readResource(Ticks),
    last: Game.System.readResource(Last)
  }
}, ({ queries, resources }): FarmView => {
  const { size } = resources.rules.get()
  const list = queries.tiles.each().map((entity) => {
    const tile = queries.tiles.data.tile.get(entity)
    return { x: tile.x, y: tile.y, crop: tile.crop === null ? null : { age: tile.crop.age, ripeAt: tile.crop.ripeAt } }
  })
  list.sort((a, b) => a.y * size + a.x - (b.y * size + b.x))
  const bot = resources.bot.get()
  const last = resources.last.get()
  return {
    tick: resources.ticks.get(),
    bot: { x: bot.x, y: bot.y },
    carrots: resources.carrots.get(),
    last: { kind: last.kind, ok: last.ok, gained: last.gained },
    tiles: list
  }
})

export interface Farm {
  /** Gives the nisse one order and advances the farm by one tick. */
  readonly step: (command: Command) => FarmView
  readonly view: () => FarmView
}

export const createFarm = (day: Day): Farm => {
  const made = Game.Runtime.make({
    services: Game.Runtime.services(),
    resources: {
      Rules: { size: day.size, ripens: day.ripens },
      Bot: { x: 0, y: 0 },
      Carrots: 0,
      Ticks: 0,
      Last: { kind: "none", ok: true, gained: 0 }
    }
  })
  if (!made.ok) throw new Error("The farm could not start")
  const runtime = made.value
  runtime.tick(setup)
  return {
    step(command) {
      runtime.send(Order, command)
      runtime.tick(update)
      return runtime.inspect(ReadFarm)
    },
    view: () => runtime.inspect(ReadFarm)
  }
}
