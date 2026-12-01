/**
 * Draws a run of the farm. It reads frames (plain data) and never touches the
 * simulation, so the same view shows your own run or anyone else's replay.
 */
import { Container3D, DirectionalLight, PointLight, Vector3, View3D } from "@pixi/3d"
import { BloomEffect, ConeShape, OrbitCamera, ParticleSystem3D, SsaoEffect } from "@pixi/3d/extras"
import { Application, Container, Graphics, Point, Text, Texture } from "pixi.js"
import type { Frame } from "../runtime/execute.ts"
import type { Day } from "../sim/types.ts"
import { group, islandRock, islandSnow, paint, part, shape, twoSided } from "./kit.ts"
import { bed, cabin, christmasTree, crate, drift, lantern, looseCarrot, nisse as makeNisse, pine, reindeer, snowman, tone } from "./props.ts"

export interface FarmView {
  /** Shows the run at a playhead position: 12.5 is halfway between tick 12 and tick 13. */
  readonly show: (frames: ReadonlyArray<Frame>, playhead: number) => void
  /** The day is done: confetti, a cheering nisse and a hopping reindeer. */
  readonly celebrate: () => void
  /** Stops or resumes drawing, for when the farm is covered by another page. */
  readonly pause: (paused: boolean) => void
}

const softDot = (): Texture => {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 64
  const context = canvas.getContext("2d")
  if (context !== null) {
    const fade = context.createRadialGradient(32, 32, 0, 32, 32, 32)
    fade.addColorStop(0, "rgba(255,255,255,1)")
    fade.addColorStop(0.45, "rgba(255,255,255,0.55)")
    fade.addColorStop(1, "rgba(255,255,255,0)")
    context.fillStyle = fade
    context.fillRect(0, 0, 64, 64)
  }
  return Texture.from(canvas)
}

/** The same "random" numbers every time, so the sky and the snow do not reshuffle on reload. */
const scatter = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}

export const createFarmView = async (host: HTMLElement, day: Day): Promise<FarmView> => {
  const app = new Application()
  await app.init({
    resizeTo: host,
    backgroundAlpha: 0,
    antialias: true,
    resolution: Math.min(globalThis.devicePixelRatio || 1, 2),
    autoDensity: true
  })
  host.appendChild(app.canvas)
  // The panel can change size without the window doing so, when the divider is dragged.
  new ResizeObserver(() => app.resize()).observe(host)
  const calm = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  const random = scatter(day.seed)

  // Behind the island: stars, a moon and drifting cloud banks
  const sky = new Container()
  app.stage.addChild(sky)
  const stars = Array.from({ length: 90 }, () => {
    const size = 0.6 + random() * 1.5
    const star = new Graphics().circle(0, 0, size).fill({ color: random() > 0.8 ? 0xffe2a8 : 0xdfe8ff })
    sky.addChild(star)
    return { star, x: random(), y: random() * 0.8, pulse: random() * 6, level: 0.35 + random() * 0.6 }
  })
  const moon = new Graphics()
    .circle(0, 0, 88).fill({ color: 0xfff3d1, alpha: 0.05 })
    .circle(0, 0, 60).fill({ color: 0xfff3d1, alpha: 0.08 })
    .circle(0, 0, 38).fill({ color: 0xfff6dd })
    .circle(-11, -8, 7).fill({ color: 0xe9dcbb, alpha: 0.7 })
    .circle(9, 10, 5).fill({ color: 0xe9dcbb, alpha: 0.6 })
    .circle(12, -14, 3.5).fill({ color: 0xe9dcbb, alpha: 0.5 })
  sky.addChild(moon)
  const clouds = Array.from({ length: 5 }, (_, index) => {
    const cloud = new Graphics()
    for (let i = 0; i < 5; i++) cloud.ellipse((i - 2) * 46, Math.sin(i * 2.1) * 8, 70 - Math.abs(i - 2) * 12, 20 - Math.abs(i - 2) * 3).fill({ color: 0x9fb0e6, alpha: 0.07 })
    sky.addChild(cloud)
    return { cloud, x: random(), y: 0.25 + index * 0.15 + random() * 0.05, speed: 0.004 + random() * 0.006 }
  })
  const farSnow = new Container()
  sky.addChild(farSnow)

  // The 3D scene
  const ssao = new SsaoEffect({ radius: 0.45, intensity: 1.1 })
  const bloom = new BloomEffect({ intensity: 0.45, radius: 0.55 })
  const view = new View3D({
    autoResize: true,
    shadowQuality: "high",
    toneMapping: "aces",
    environment: { skyColor: 0x9db4ff, groundColor: 0x5b5f9c, intensity: 0.62 },
    passes: [ssao, bloom]
  })
  app.stage.addChild(view)
  const scene = new Container3D()
  view.root.addChild(scene)

  const moonlight = new DirectionalLight({ color: 0xd3deff, intensity: 2.5, castShadow: true })
  moonlight.position.set(-7, 10, -2.5)
  scene.addChild(moonlight)
  moonlight.lookAt({ x: 0, y: 0, z: 0 })

  const size = day.size
  const half = (size - 1) / 2
  const top = 0.16
  /** Tile coordinates to world space: x runs east along +X, y runs north along -Z. */
  const place = (x: number, y: number) => ({ x: x - half, z: half - y })
  const edge = size / 2

  // The island sits a little behind and to the right of the field, leaving room for the cabin.
  const radius = edge + 3
  const middle = { x: 0.6, z: -0.6 }
  const land = group(scene, { at: [middle.x, 0, middle.z] })
  /** Pulls a spot back from the island's wobbly edge, so nothing stands in thin air. */
  const ashore = (x: number, z: number, room: number): [number, number] => {
    const reach = Math.hypot(x - middle.x, z - middle.z)
    const limit = radius * 0.86 - room
    if (reach <= limit) return [x, z]
    return [middle.x + ((x - middle.x) / reach) * limit, middle.z + ((z - middle.z) / reach) * limit]
  }
  part(land, islandSnow(radius), twoSided(tone.snow), { shadow: false })
  part(land, islandRock(radius), twoSided(tone.rock), { shadow: false })
  for (const [angle, reach, length] of [[0.4, 0.8, 0.5], [1.5, 0.74, 0.8], [2.6, 0.82, 0.4], [3.5, 0.7, 0.9], [4.6, 0.8, 0.6], [5.6, 0.76, 0.7]] as const) {
    part(land, shape.cone(0.16, length, 5), paint(0xbfd3f5, 0, 0.3), {
      at: [Math.cos(angle) * radius * reach, -0.5 - length / 2, Math.sin(angle) * radius * reach], turn: [Math.PI, 0, 0], shadow: false
    })
  }
  for (const [x, y, z, scale] of [[-6.2, -1.4, 1.6, 0.5], [5.6, -2.1, 3.4, 0.36], [-4.6, -2.8, 4.6, 0.26]] as const) {
    const rock = group(scene, { at: [x, y, z], size: scale })
    part(rock, shape.ball(1), paint(tone.rock), { size: [1, 0.8, 1], shadow: false })
    part(rock, shape.ball(1), paint(tone.snow), { at: [0, 0.42, 0], size: [0.92, 0.45, 0.92], shadow: false })
  }

  // The field: a timber frame with a bed per tile
  const timber = paint(tone.wood)
  const frameLength = size + 0.36
  for (const side of [-1, 1]) {
    part(scene, shape.box(frameLength, 0.24, 0.14), timber, { at: [0, 0.12, side * (edge + 0.11)] })
    part(scene, shape.box(0.14, 0.24, frameLength), timber, { at: [side * (edge + 0.11), 0.12, 0] })
    part(scene, shape.box(frameLength, 0.05, 0.16), paint(tone.snow), { at: [0, 0.26, side * (edge + 0.11)], shadow: false })
    part(scene, shape.box(0.16, 0.05, frameLength), paint(tone.snow), { at: [side * (edge + 0.11), 0.26, 0], shadow: false })
    for (const other of [-1, 1]) {
      part(scene, shape.box(0.2, 0.4, 0.2), paint(tone.woodDark), { at: [side * (edge + 0.11), 0.2, other * (edge + 0.11)] })
      part(scene, shape.ball(0.14, 0), paint(tone.snow), { at: [side * (edge + 0.11), 0.42, other * (edge + 0.11)], size: [1, 0.6, 1], shadow: false })
    }
  }
  part(scene, shape.box(size + 0.1, 0.1, size + 0.1), paint(tone.woodDark), { at: [0, 0.05, 0], shadow: false })
  const tiles = Array.from({ length: size * size }, (_, index) => {
    const at = place(index % size, Math.floor(index / size))
    return { ...bed(scene, at.x, at.z, top, index * 7 + 3), ripe: 0, speed: 0, phase: index * 1.7 }
  })

  // Scenery
  const home = cabin(scene, edge + 1.75, -edge - 0.75, -0.28)
  const pile = crate(scene, edge + 1.5, -1)
  const stock = Array.from({ length: 9 }, (_, index) => {
    const carrot = looseCarrot(pile.pile)
    carrot.position.set(((index % 3) - 1) * 0.15, 0.05 + Math.floor(index / 3) * 0.05, (Math.floor(index / 3) - 1) * 0.1)
    carrot.rotation.set(1.2, index * 0.9, 0.3)
    carrot.visible = false
    return carrot
  })
  const deer = reindeer(scene, edge + 1.9, 0.9, -1.1)
  const festive = christmasTree(scene, ...ashore(-edge - 1.5, -edge - 1.4, 0.7))
  for (const [x, z, scale, dark] of [
    [-1.2, -edge - 1.7, 1.3, false], [0.5, -edge - 2.4, 1.05, true], [-edge - 2.3, -0.9, 1.1, false],
    [-edge - 1.7, -2, 0.8, true], [1.7, -edge - 2.6, 0.85, false], [-3, -edge - 2.2, 0.9, true]
  ] as const) pine(scene, ...ashore(x, z, 0.55 * scale), scale, dark)
  snowman(scene, ...ashore(-edge - 1.3, edge - 0.6, 0.45), 0.9)
  lantern(scene, -edge - 0.5, edge + 0.5)
  lantern(scene, edge + 0.5, edge + 0.5).rotation.y = Math.PI
  for (const [x, z, scale] of [[-3.6, -2.6, 1.3], [3.1, 2.7, 1], [-1.4, 3.3, 0.9], [4.6, -0.6, 1.1], [0.4, -4.3, 1.2], [-4.1, 1.9, 0.8], [1.9, 3.5, 0.7], [4.2, -3.9, 0.9]] as const) {
    drift(scene, ...ashore(x, z, 0.5 * scale), scale)
  }

  const glow = (x: number, y: number, z: number, color: number, intensity: number, range: number) => {
    const light = new PointLight({ color, intensity, range })
    light.position.set(x, y, z)
    scene.addChild(light)
    return light
  }
  const windowLight = glow(edge + 1.85, 0.7, -edge + 0.5, 0xffb45e, 6, 4.5)
  glow(-edge - 0.3, 0.75, edge + 0.4, 0xffc978, 5, 3.2)
  glow(edge + 0.3, 0.75, edge + 0.4, 0xffc978, 5, 3.2)
  glow(-edge - 1.1, 1.3, -edge - 0.8, 0xffd9a0, 1, 3)

  if (!calm) {
    const smoke = new ParticleSystem3D({
      texture: softDot(),
      capacity: 60,
      emitRate: 5,
      shape: new ConeShape({ angle: 9, radius: 0.04 }),
      life: [2.2, 3.4],
      speed: [0.3, 0.45],
      size: [0.16, 0.24],
      sizeEnd: [0.55, 0.8],
      alpha: 0.42,
      alphaEnd: 0,
      color: 0xdfe6f7,
      colorEnd: 0xaab6da,
      position: { x: 0, y: 0, z: 0 },
      parent: scene
    })
    const chimney = new Vector3()
    home.home.toGlobal({ x: -0.45, y: 2.1, z: -0.2 }, chimney)
    smoke.position.set(chimney.x, chimney.y, chimney.z)
  }

  const nisse = makeNisse(scene)
  nisse.figure.scale.set(1.45, 1.45, 1.45)
  const wilted = Array.from({ length: 4 }, () => {
    const sprout = group(scene)
    part(sprout, shape.cone(0.05, 0.2, 5), paint(0xc9a27a), { at: [0, -0.1, 0], turn: [Math.PI, 0, 0], shadow: false })
    for (const lean of [-0.9, 0.9, 0.2]) part(sprout, shape.cone(0.035, 0.22, 4), paint(0x8a9a5b), { at: [lean * 0.06, 0.06, 0], turn: [0.5, 0, lean], shadow: false })
    sprout.visible = false
    return { sprout, age: 1, from: { x: 0, z: 0 } }
  })
  const flying = Array.from({ length: 6 }, () => {
    const carrot = looseCarrot(scene)
    carrot.visible = false
    return { carrot, age: 1, from: { x: 0, z: 0 } }
  })

  // Camera: an isometric look you can turn and zoom
  const camera = view.camera
  camera.mode = "orthographic"
  camera.position.set(14, 13.5, 16)
  const focus = { x: 0.85, y: 0.35, z: -0.75 }
  camera.position.set(focus.x + 14, focus.y + 13.5, focus.z + 16)
  camera.lookAt(focus)
  const fit = () => {
    const reach = radius + 1.1
    camera.orthographicSize = Math.max(reach, reach * 0.72 * (app.screen.width / Math.max(1, app.screen.height)))
  }
  fit()
  app.renderer.on("resize", fit)
  new OrbitCamera({
    view,
    target: focus,
    enableDamping: true,
    enablePan: false,
    minPolarAngle: 0.5,
    maxPolarAngle: 1.25,
    minZoom: 0.8,
    maxZoom: 2.4
  })

  // In front of the island: compass letters, falling snow and harvest pops
  const overlay = new Container()
  app.stage.addChild(overlay)
  const labelStyle = { fontFamily: "'Fredoka', ui-rounded, sans-serif", fontSize: 15, fontWeight: "600", fill: 0xf6ecd9, stroke: { color: 0x101b33, width: 4 } } as const
  const compass = ([["N", 0, -edge - 0.75], ["E", edge + 0.75, 0], ["S", 0, edge + 0.75], ["W", -edge - 0.75, 0]] as const).map(([letter, x, z]) => {
    const label = new Text({ text: letter, style: labelStyle })
    label.anchor.set(0.5)
    label.alpha = 0.85
    overlay.addChild(label)
    return { label, at: new Vector3(x, 0.3, z) }
  })
  const flake = (layer: Container, near: boolean) => {
    const sprite = new Graphics().circle(0, 0, near ? 1.4 + random() * 2.2 : 0.8 + random()).fill({ color: 0xffffff, alpha: near ? 0.5 + random() * 0.4 : 0.3 + random() * 0.3 })
    layer.addChild(sprite)
    return { sprite, x: random(), y: random(), speed: (near ? 32 : 14) * (0.7 + random() * 0.7), sway: random() * 6 }
  }
  const flakes = [...Array.from({ length: 60 }, () => flake(farSnow, false)), ...Array.from({ length: 34 }, () => flake(overlay, true))]
  const pops: Array<{ label: Text; age: number }> = []
  const confetti: Array<{ piece: Graphics; vx: number; vy: number; spin: number }> = []
  let party = 0

  let frames: ReadonlyArray<Frame> = []
  let playhead = 0
  let shownTick = 0
  let clock = 0
  let cheer = 1
  let heading = 0
  let sway = 0
  let tumble = 0
  const screen = new Point()
  const world = new Vector3()
  /** The figure faces +Z at rest; north is -Z. */
  const facing = { north: Math.PI, south: 0, east: Math.PI / 2, west: -Math.PI / 2 } as const
  const crateAt = { x: edge + 1.5, y: 0.5, z: -1 }

  const draw = (seconds: number) => {
    const index = Math.min(frames.length - 1, Math.max(0, Math.floor(playhead)))
    const current = frames[index]
    if (current === undefined) return
    const next = frames[index + 1]
    const part01 = next === undefined ? 0 : playhead - index

    current.tiles.forEach((now, i) => {
      const tile = tiles[i]
      if (tile === undefined) return
      const then = next?.tiles[i] ?? now
      const planted = now >= 0
      tile.cover.visible = !planted
      tile.soil.visible = planted
      tile.plant.visible = planted
      // A spring gives the carrot a little bounce as it ripens, and settles it when the timeline jumps.
      const target = planted && now >= 100 ? 1 : 0
      tile.speed += ((target - tile.ripe) * 90 - tile.speed * 9) * seconds
      tile.ripe = Math.max(-0.2, Math.min(1.5, tile.ripe + tile.speed * seconds))
      if (!planted) {
        tile.ripe = 0
        tile.speed = 0
        return
      }
      const grown = Math.min(1, (now + (then >= 0 ? (then - now) * part01 : 0)) / 100)
      const leaf = 0.16 + Math.pow(grown, 0.8) * 0.84
      tile.leaves.scale.set(leaf, leaf * (1 + tile.ripe * 0.12), leaf)
      tile.plant.position.y = top + tile.ripe * 0.2
      tile.root.visible = grown > 0.55
      tile.plant.rotation.z = target === 1 && !calm ? Math.sin(clock * 2.6 + tile.phase) * 0.06 : 0
    })

    // The nisse hops from the current tile to the next one. A step into the fence lunges, bounces back and falls over.
    const from = place(current.x, current.y)
    const to = next === undefined ? from : place(next.x, next.y)
    const moving = next?.action === "move"
    const bump = moving && !next.ok
    const ease = part01 * part01 * (3 - 2 * part01)
    const arc = Math.sin(part01 * Math.PI)
    const scale = 1
    if (next?.toward) heading = facing[next.toward]
    else if (current.toward) heading = facing[current.toward]
    const lunge = bump ? Math.sin(Math.min(1, part01 * 1.6) * Math.PI) * 0.42 : 0
    nisse.root.position.set(
      from.x + (to.x - from.x) * ease + Math.sin(heading) * lunge,
      top + (moving ? arc * (bump ? 0.12 : 0.26) : 0),
      from.z + (to.z - from.z) * ease + Math.cos(heading) * lunge
    )
    // Turn towards the heading the short way round.
    const turn = Math.atan2(Math.sin(heading - nisse.figure.rotation.y), Math.cos(heading - nisse.figure.rotation.y))
    nisse.figure.rotation.y += turn * Math.min(1, seconds * 14)
    // After a crash the nisse lies on its back until the next run.
    const down = current.action === "move" && !current.ok ? 1 : bump ? Math.max(0, part01 * 2.5 - 1.5) : 0
    tumble += (down - tumble) * Math.min(1, seconds * 12)

    const working = next !== undefined && (next.action === "plant" || next.action === "harvest")
    const dip = working ? arc : 0
    const failed = working && !next.ok
    const breathe = calm ? 0 : Math.sin(clock * 2.2) * 0.015
    nisse.figure.rotation.x = dip * (next?.action === "harvest" ? -0.25 : 0.55) - tumble * 1.45
    nisse.figure.position.y = tumble * 0.16
    nisse.head.rotation.y = failed ? Math.sin(part01 * Math.PI * 6) * 0.5 : 0
    // Squash on landing and stretch in the air; pulling a carrot stretches too.
    const stretch = (moving ? arc * 0.14 - (1 - arc) * 0.04 : 0) + (next?.action === "harvest" ? dip * 0.16 : -dip * 0.1) + breathe
    nisse.root.scale.set(scale * (1 - stretch * 0.5), scale * (1 + stretch), scale * (1 - stretch * 0.5))
    for (const [i, arm] of nisse.arms.entries()) arm.rotation.x = (moving ? Math.sin(part01 * Math.PI * 2) * (i === 0 ? 0.7 : -0.7) : 0) - dip * 1.5
    // The hat tip trails behind the movement.
    const lean = moving ? Math.cos(part01 * Math.PI) * 0.6 : 0
    sway += (lean - sway) * Math.min(1, seconds * 10)
    nisse.tip.rotation.x = -0.35 - sway * 0.8 + breathe * 4
    nisse.hat.rotation.x = -0.12 - sway * 0.25

    const filled = Math.min(stock.length, Math.ceil((current.carrots / day.stars[2]) * stock.length))
    stock.forEach((carrot, i) => {
      carrot.visible = i < filled
    })
  }

  const say = (text: string, fill: number, x: number, z: number) => {
    if (pops.length >= 6) return
    const label = new Text({ text, style: { ...labelStyle, fontSize: 22, fill } })
    label.anchor.set(0.5)
    world.set(x, 1.1, z)
    const spot = view.worldToScreen(world, screen)
    if (spot === null) return
    label.position.copyFrom(spot)
    overlay.addChild(label)
    pops.push({ label, age: 0 })
  }
  /** A carrot pulled too early: a limp sprout is tossed aside. */
  const waste = (frame: Frame) => {
    const at = place(frame.x, frame.y)
    const free = wilted.find((item) => item.age >= 1)
    if (free !== undefined && !calm) {
      free.age = 0
      free.from = at
      free.sprout.visible = true
    }
    say("lost", 0xff8b7e, at.x, at.z)
  }
  const harvest = (frame: Frame) => {
    const at = place(frame.x, frame.y)
    const free = flying.find((item) => item.age >= 1)
    if (free !== undefined && !calm) {
      free.age = 0
      free.from = at
      free.carrot.visible = true
    }
    say(`+${frame.gained}`, 0xffb061, at.x, at.z)
  }

  app.ticker.add((ticker) => {
    const seconds = Math.min(0.05, ticker.deltaMS / 1000)
    clock += seconds
    const width = app.screen.width
    const height = app.screen.height

    moon.position.set(width * 0.84, Math.max(96, height * 0.17))
    for (const item of stars) {
      item.star.position.set(item.x * width, item.y * height)
      item.star.alpha = item.level * (calm ? 1 : 0.7 + Math.sin(clock * 1.3 + item.pulse) * 0.3)
    }
    for (const item of clouds) {
      if (!calm) item.x = (item.x + item.speed * seconds) % 1.3
      item.cloud.position.set(item.x * (width + 400) - 200, item.y * height)
    }
    for (const item of flakes) {
      if (!calm) {
        item.y += (item.speed * seconds) / Math.max(1, height)
        if (item.y > 1.02) item.y = -0.02
      }
      item.sprite.position.set(((item.x + Math.sin(clock * 0.6 + item.sway) * 0.012 + 1) % 1) * width, item.y * height)
    }
    for (const item of compass) {
      const spot = view.worldToScreen(item.at, screen)
      item.label.visible = spot !== null
      if (spot !== null) item.label.position.copyFrom(spot)
    }

    for (const item of flying) {
      if (item.age >= 1) continue
      item.age = Math.min(1, item.age + seconds / 0.6)
      const t = item.age
      item.carrot.position.set(
        item.from.x + (crateAt.x - item.from.x) * t,
        top + 0.3 + (crateAt.y - top - 0.3) * t + Math.sin(t * Math.PI) * 1.5,
        item.from.z + (crateAt.z - item.from.z) * t
      )
      item.carrot.rotation.set(t * 9, t * 5, 0)
      if (item.age >= 1) {
        item.carrot.visible = false
        cheer = 0
      }
    }
    for (const item of wilted) {
      if (item.age >= 1) continue
      item.age = Math.min(1, item.age + seconds / 0.7)
      const t = item.age
      item.sprout.position.set(item.from.x + t * 0.5, top + 0.25 + Math.sin(t * Math.PI) * 0.7 - t * 0.2, item.from.z + t * 0.5)
      item.sprout.rotation.set(t * 4, 0, t * 6)
      const size = 1.6 * (1 - t * t)
      item.sprout.scale.set(size, size, size)
      if (item.age >= 1) item.sprout.visible = false
    }
    // The reindeer nods along, and hops when a carrot lands in the crate.
    cheer = Math.min(1, cheer + seconds / 0.45)
    deer.deer.position.y = Math.sin(cheer * Math.PI) * 0.12
    deer.neck.rotation.x = calm ? 0 : Math.sin(clock * 0.9) * 0.08 + Math.sin(cheer * Math.PI) * 0.35
    deer.head.rotation.y = calm ? 0 : Math.sin(clock * 0.5) * 0.25
    pile.box.scale.y = 1 - Math.sin(cheer * Math.PI) * 0.08
    if (!calm) {
      festive.star.rotation.y = clock * 1.2
      windowLight.intensity = 6 + Math.sin(clock * 7) * 0.5 + Math.sin(clock * 13.3) * 0.4
    }

    for (let i = pops.length - 1; i >= 0; i--) {
      const item = pops[i]!
      item.age += seconds
      item.label.y -= 40 * seconds
      item.label.scale.set(1 + Math.max(0, 0.25 - item.age) * 2)
      item.label.alpha = Math.max(0, 1 - item.age / 0.8)
      if (item.age >= 0.8) {
        item.label.destroy()
        pops.splice(i, 1)
      }
    }
    draw(seconds)

    if (party > 0) {
      party = Math.max(0, party - seconds)
      const fade = Math.min(1, party)
      // Arms up, hopping on the spot; the reindeer joins in.
      nisse.root.position.y += Math.abs(Math.sin(clock * 9)) * 0.32 * fade
      for (const arm of nisse.arms) arm.rotation.x = -2.7 * fade
      if (cheer >= 1) cheer = 0
    }
    for (let i = confetti.length - 1; i >= 0; i--) {
      const item = confetti[i]!
      item.vy += 520 * seconds
      item.vx *= 1 - 0.8 * seconds
      item.piece.x += item.vx * seconds
      item.piece.y += item.vy * seconds
      item.piece.rotation += item.spin * seconds
      if (item.piece.y > height + 20) {
        item.piece.destroy()
        confetti.splice(i, 1)
      }
    }
  })

  return {
    pause(paused) {
      if (paused) app.ticker.stop()
      else app.ticker.start()
    },
    celebrate() {
      party = 3.5
      if (calm) return
      const colors = [0xc8322b, 0xffcf70, 0xf6ecd9, 0x58b56a, 0xf58a2c]
      for (let i = 0; i < 110; i++) {
        const side = i % 2 === 0 ? 0.22 : 0.78
        const piece = new Graphics().rect(-4, -2.5, 8, 5).fill({ color: colors[i % colors.length]! })
        piece.position.set(app.screen.width * side, app.screen.height * 0.62)
        overlay.addChild(piece)
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.5
        const speed = 380 + Math.random() * 420
        confetti.push({ piece, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, spin: (Math.random() - 0.5) * 16 })
      }
    },
    show(nextFrames, nextPlayhead) {
      frames = nextFrames
      playhead = nextPlayhead
      const tick = Math.floor(playhead)
      // Effects only for ticks the playhead just played through, not for a jump along the timeline.
      if (tick > shownTick && tick - shownTick <= 8) {
        for (let i = shownTick + 1; i <= tick; i++) {
          const passed = frames[i]
          if (passed === undefined) continue
          if (passed.gained > 0) harvest(passed)
          else if (passed.action === "harvest" && (frames[i - 1]?.tiles[passed.y * size + passed.x] ?? -1) >= 0) waste(passed)
        }
      }
      shownTick = tick
    }
  }
}
