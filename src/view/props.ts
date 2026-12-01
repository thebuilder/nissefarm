/** The things that stand on the island. Every builder returns the node it added. */
import { Container3D } from "@pixi/3d"
import { group, paint, part, shape } from "./kit.ts"

export const tone = {
  snow: 0xe6edfb,
  snowShade: 0xc9d6f2,
  rock: 0x4a4f7d,
  wood: 0x7a5236,
  woodDark: 0x4a3226,
  soil: 0x54382b,
  soilLight: 0x6b4a37,
  leaf: 0x58b56a,
  leafDark: 0x3d9457,
  carrot: 0xf58a2c,
  carrotDark: 0xd96c1b,
  pine: 0x2f6e58,
  pineDark: 0x255a4b,
  red: 0xc8322b,
  redDark: 0x9c241f,
  cream: 0xf6ecd9,
  wool: 0x8b93a6,
  skin: 0xf0c4a0,
  nose: 0xe59a86,
  fur: 0x8a5a3a,
  furLight: 0xc9a47c,
  antler: 0xd9c19a,
  coal: 0x22232e,
  gold: 0xffcf70,
  brick: 0x8f4a3c
} as const

const snow = () => paint(tone.snow)

export const pine = (parent: Container3D, x: number, z: number, scale: number, dark = false) => {
  const tree = group(parent, { at: [x, 0, z], size: scale, turn: [0, x * 1.7 + z, 0] })
  const green = paint(dark ? tone.pineDark : tone.pine)
  // The lowest branches sweep the snow, and a mound of it gathers round the trunk.
  part(tree, shape.tube(0.09, 0.12, 0.2, 6), paint(tone.woodDark), { at: [0, 0.1, 0] })
  part(tree, shape.ball(0.5), snow(), { at: [0, 0, 0], size: [1.1, 0.16, 1.1], shadow: false })
  const tiers: ReadonlyArray<readonly [number, number, number]> = [[0.62, 0.72, 0.42], [0.48, 0.64, 0.8], [0.34, 0.56, 1.15], [0.2, 0.46, 1.46]]
  for (const [radius, height, y] of tiers) {
    part(tree, shape.cone(radius, height, 7), green, { at: [0, y, 0] })
    // Snow sits on each tier as a thinner cone of its own.
    part(tree, shape.cone(radius * 0.8, height * 0.62, 7), snow(), { at: [0.02, y + height * 0.22, 0.02], shadow: false })
  }
  return tree
}

export const christmasTree = (parent: Container3D, x: number, z: number) => {
  const tree = pine(parent, x, z, 1.25, true)
  const baubles = [tone.red, tone.gold, 0x6fb7ff, tone.gold, tone.red, 0x6fb7ff, tone.red, tone.gold]
  baubles.forEach((color, index) => {
    const angle = index * 2.4
    const y = 0.36 + (index % 4) * 0.32
    const reach = 0.5 - (index % 4) * 0.11
    part(tree, shape.ball(0.05, 0), paint(color, 2), { at: [Math.cos(angle) * reach, y, Math.sin(angle) * reach], shadow: false })
  })
  const star = group(tree, { at: [0, 1.78, 0] })
  part(star, shape.cone(0.07, 0.2, 4), paint(tone.gold, 2.6), { at: [0, 0.06, 0], shadow: false })
  part(star, shape.cone(0.07, 0.2, 4), paint(tone.gold, 2.6), { at: [0, -0.06, 0], turn: [Math.PI, 0, 0], shadow: false })
  return { tree, star }
}

export const cabin = (parent: Container3D, x: number, z: number, turn: number) => {
  const home = group(parent, { at: [x, 0, z], turn: [0, turn, 0] })
  const red = paint(tone.red)
  const trim = paint(tone.cream)
  // Stone footing, plank walls and white corner boards
  part(home, shape.box(1.7, 0.12, 1.4), paint(0x6c7190), { at: [0, 0.06, 0] })
  part(home, shape.box(1.6, 0.86, 1.3), red, { at: [0, 0.55, 0] })
  for (let i = 0; i < 4; i++) part(home, shape.box(1.62, 0.015, 1.32), paint(tone.redDark), { at: [0, 0.28 + i * 0.18, 0], shadow: false })
  for (const [cx, cz] of [[-0.8, -0.65], [0.8, -0.65], [-0.8, 0.65], [0.8, 0.65]] as const) {
    part(home, shape.box(0.09, 0.9, 0.09), trim, { at: [cx, 0.55, cz] })
  }
  // Gables: a square turned on its corner, its lower half hidden in the walls
  for (const gx of [-0.78, 0.78]) part(home, shape.box(0.04, 0.92, 0.92), red, { at: [gx, 0.98, 0], turn: [Math.PI / 4, 0, 0] })
  // Roof boards with a thick layer of snow on top
  for (const side of [-1, 1]) {
    part(home, shape.box(1.9, 0.07, 1.08), paint(tone.woodDark), { at: [0, 1.28, side * 0.36], turn: [side * (Math.PI / 4), 0, 0] })
    part(home, shape.box(1.96, 0.13, 1.1), snow(), { at: [0, 1.36, side * 0.37], turn: [side * (Math.PI / 4), 0, 0] })
  }
  part(home, shape.box(2, 0.12, 0.2), snow(), { at: [0, 1.74, 0], shadow: false })
  // Chimney
  part(home, shape.box(0.26, 0.6, 0.26), paint(tone.brick), { at: [-0.45, 1.75, -0.2] })
  part(home, shape.box(0.32, 0.08, 0.32), snow(), { at: [-0.45, 2.08, -0.2] })
  // Door with a wreath, and lit windows
  part(home, shape.box(0.36, 0.6, 0.05), paint(tone.wood), { at: [-0.3, 0.42, 0.66] })
  part(home, shape.box(0.44, 0.05, 0.07), trim, { at: [-0.3, 0.75, 0.66], shadow: false })
  part(home, shape.ball(0.025, 0), paint(tone.gold, 2.5), { at: [-0.18, 0.42, 0.7], shadow: false })
  const wreath = part(home, shape.ring(0.09, 0.03), paint(tone.pine), { at: [-0.3, 0.56, 0.7], turn: [Math.PI / 2, 0, 0], shadow: false })
  part(home, shape.ball(0.03, 0), paint(tone.red, 1.4), { at: [-0.3, 0.47, 0.72], shadow: false })
  const glass = paint(0xffc56b, 2.6)
  const window = (wx: number, wy: number, wz: number, sideways: boolean) => {
    const pane = group(home, { at: [wx, wy, wz], turn: [0, sideways ? Math.PI / 2 : 0, 0] })
    part(pane, shape.box(0.4, 0.36, 0.03), glass, { shadow: false })
    part(pane, shape.box(0.46, 0.05, 0.06), trim, { at: [0, 0.2, 0], shadow: false })
    part(pane, shape.box(0.5, 0.06, 0.1), snow(), { at: [0, -0.2, 0.02], shadow: false })
    part(pane, shape.box(0.03, 0.36, 0.05), trim, { shadow: false })
    part(pane, shape.box(0.4, 0.03, 0.05), trim, { shadow: false })
  }
  window(0.35, 0.62, 0.66, false)
  window(0.81, 0.62, 0, true)
  return { home, wreath }
}

export const crate = (parent: Container3D, x: number, z: number) => {
  const box = group(parent, { at: [x, 0, z], turn: [0, 0.3, 0] })
  part(box, shape.box(0.56, 0.3, 0.42), paint(tone.wood), { at: [0, 0.15, 0] })
  for (const y of [0.08, 0.22]) part(box, shape.box(0.58, 0.03, 0.44), paint(tone.woodDark), { at: [0, y, 0], shadow: false })
  const pile = group(box, { at: [0, 0.3, 0] })
  return { box, pile }
}

/** One carrot for the crate or for flying through the air: root pointing along -Y, leaves on top. */
export const looseCarrot = (parent: Container3D) => {
  const carrot = group(parent)
  part(carrot, shape.cone(0.07, 0.3, 6), paint(tone.carrot), { at: [0, -0.15, 0], turn: [Math.PI, 0, 0] })
  part(carrot, shape.cone(0.05, 0.16, 5), paint(tone.leaf), { at: [0, 0.07, 0], shadow: false })
  return carrot
}

export const reindeer = (parent: Container3D, x: number, z: number, turn: number) => {
  const deer = group(parent, { at: [x, 0, z], turn: [0, turn, 0] })
  const fur = paint(tone.fur)
  const pale = paint(tone.furLight)
  const body = group(deer, { at: [0, 0.5, 0] })
  part(body, shape.box(0.3, 0.3, 0.62), fur)
  part(body, shape.box(0.24, 0.12, 0.5), pale, { at: [0, -0.12, 0], shadow: false })
  part(body, shape.ball(0.07, 0), paint(tone.cream), { at: [0, 0.08, -0.33] })
  for (const [lx, lz] of [[-0.1, 0.22], [0.1, 0.22], [-0.1, -0.22], [0.1, -0.22]] as const) {
    part(deer, shape.box(0.07, 0.36, 0.07), fur, { at: [lx, 0.2, lz] })
    part(deer, shape.box(0.08, 0.06, 0.08), paint(tone.coal), { at: [lx, 0.03, lz], shadow: false })
  }
  const neck = group(deer, { at: [0, 0.62, 0.3] })
  part(neck, shape.box(0.16, 0.34, 0.16), fur, { at: [0, 0.12, 0.04], turn: [0.45, 0, 0] })
  part(neck, shape.box(0.17, 0.16, 0.12), pale, { at: [0, 0.02, 0.1], turn: [0.45, 0, 0], shadow: false })
  const head = group(neck, { at: [0, 0.34, 0.14] })
  part(head, shape.box(0.2, 0.18, 0.22), fur)
  part(head, shape.box(0.14, 0.12, 0.16), pale, { at: [0, -0.03, 0.17] })
  part(head, shape.ball(0.045, 0), paint(0xff3b30, 3.5), { at: [0, 0, 0.27], shadow: false })
  for (const side of [-1, 1]) {
    part(head, shape.ball(0.022, 0), paint(tone.coal), { at: [side * 0.1, 0.03, 0.06], shadow: false })
    part(head, shape.box(0.05, 0.1, 0.03), fur, { at: [side * 0.13, 0.1, -0.06], turn: [0, 0, side * -0.6] })
    const antler = group(head, { at: [side * 0.07, 0.1, -0.04], turn: [0, 0, side * -0.35] })
    part(antler, shape.box(0.03, 0.3, 0.03), paint(tone.antler), { at: [0, 0.15, 0] })
    part(antler, shape.box(0.03, 0.14, 0.03), paint(tone.antler), { at: [side * 0.05, 0.2, 0], turn: [0, 0, side * -0.8] })
    part(antler, shape.box(0.03, 0.12, 0.03), paint(tone.antler), { at: [side * -0.03, 0.27, 0.03], turn: [0.5, 0, side * 0.5] })
  }
  // A red harness, because this one is on duty soon.
  part(body, shape.box(0.32, 0.31, 0.06), paint(tone.red), { at: [0, 0, 0.2], shadow: false })
  part(body, shape.ball(0.035, 0), paint(tone.gold, 2.5), { at: [0, -0.17, 0.24], shadow: false })
  return { deer, neck, head }
}

export const snowman = (parent: Container3D, x: number, z: number, turn: number) => {
  const man = group(parent, { at: [x, 0, z], turn: [0, turn, 0] })
  part(man, shape.ball(0.3), snow(), { at: [0, 0.24, 0], size: [1, 0.9, 1] })
  part(man, shape.ball(0.22), snow(), { at: [0, 0.62, 0] })
  part(man, shape.ball(0.16), snow(), { at: [0, 0.92, 0] })
  part(man, shape.cone(0.035, 0.18, 5), paint(tone.carrot), { at: [0, 0.92, 0.2], turn: [Math.PI / 2, 0, 0] })
  for (const side of [-1, 1]) {
    part(man, shape.ball(0.022, 0), paint(tone.coal), { at: [side * 0.06, 0.98, 0.14], shadow: false })
    part(man, shape.box(0.3, 0.025, 0.025), paint(tone.woodDark), { at: [side * 0.32, 0.68, 0], turn: [0, 0, side * 0.5] })
  }
  for (const y of [0.52, 0.64, 0.74]) part(man, shape.ball(0.022, 0), paint(tone.coal), { at: [0, y, 0.2], shadow: false })
  part(man, shape.ring(0.15, 0.04), paint(tone.red), { at: [0, 0.79, 0], shadow: false })
  part(man, shape.box(0.07, 0.2, 0.03), paint(tone.red), { at: [0.1, 0.7, 0.14], turn: [0, 0, -0.2], shadow: false })
  // A tin bucket for a hat
  part(man, shape.tube(0.1, 0.13, 0.16, 8), paint(0x7c86a8, 0, 0.5), { at: [0, 1.1, 0], turn: [0.12, 0, 0.1] })
  return man
}

export const lantern = (parent: Container3D, x: number, z: number) => {
  const post = group(parent, { at: [x, 0, z] })
  part(post, shape.box(0.07, 0.8, 0.07), paint(tone.woodDark), { at: [0, 0.4, 0] })
  part(post, shape.box(0.3, 0.05, 0.05), paint(tone.woodDark), { at: [0.1, 0.78, 0] })
  part(post, shape.box(0.13, 0.16, 0.13), paint(tone.gold, 3), { at: [0.22, 0.64, 0], shadow: false })
  part(post, shape.cone(0.12, 0.08, 4), paint(tone.coal), { at: [0.22, 0.76, 0], turn: [0, Math.PI / 4, 0], shadow: false })
  part(post, shape.ball(0.07, 0), snow(), { at: [0, 0.83, 0], size: [1, 0.6, 1], shadow: false })
  return post
}

export const drift = (parent: Container3D, x: number, z: number, scale: number) =>
  part(parent, shape.ball(0.5), snow(), { at: [x, -0.02, z], size: [scale, scale * 0.32, scale * 0.8], turn: [0, x * 3 + z, 0], shadow: false })

export const nisse = (parent: Container3D) => {
  const root = group(parent)
  const figure = group(root)
  const wool = paint(tone.wool)
  // Clogs, coat, belt
  for (const side of [-1, 1]) part(figure, shape.box(0.1, 0.07, 0.16), paint(tone.woodDark), { at: [side * 0.08, 0.035, 0.03] })
  part(figure, shape.tube(0.13, 0.21, 0.32, 8), wool, { at: [0, 0.22, 0] })
  part(figure, shape.tube(0.175, 0.185, 0.05, 8), paint(tone.coal), { at: [0, 0.2, 0], shadow: false })
  part(figure, shape.box(0.06, 0.06, 0.02), paint(tone.gold, 1.5), { at: [0, 0.2, 0.18], shadow: false })
  const arms = [-1, 1].map((side) => {
    const arm = group(figure, { at: [side * 0.16, 0.34, 0] })
    part(arm, shape.box(0.07, 0.2, 0.08), wool, { at: [side * 0.03, -0.08, 0], turn: [0, 0, side * 0.35] })
    part(arm, shape.ball(0.05, 0), paint(tone.red), { at: [side * 0.07, -0.19, 0] })
    return arm
  })
  // Head: mostly beard and nose, the eyes stay under the hat
  const head = group(figure, { at: [0, 0.44, 0] })
  part(head, shape.ball(0.14), paint(tone.skin), { at: [0, 0.04, 0] })
  part(head, shape.ball(0.15), paint(tone.cream), { at: [0, -0.05, 0.07], size: [1, 0.9, 0.7] })
  part(head, shape.cone(0.12, 0.24, 6), paint(tone.cream), { at: [0, -0.17, 0.1], turn: [Math.PI - 0.2, 0, 0] })
  part(head, shape.ball(0.055, 0), paint(tone.nose), { at: [0, 0.04, 0.15], shadow: false })
  // The hat: a brim, a tall cone, and a tip that lags behind when it moves
  const hat = group(head, { at: [0, 0.1, -0.01], turn: [-0.12, 0, 0] })
  part(hat, shape.ring(0.14, 0.035), paint(tone.cream), { at: [0, 0.01, 0], shadow: false })
  part(hat, shape.tube(0.07, 0.16, 0.3, 8), paint(tone.red), { at: [0, 0.16, 0] })
  const tip = group(hat, { at: [0, 0.3, 0] })
  part(tip, shape.cone(0.07, 0.26, 8), paint(tone.red), { at: [0, 0.12, 0] })
  part(tip, shape.ball(0.05, 0), paint(tone.cream), { at: [0, 0.27, 0] })
  return { root, figure, head, hat, tip, arms }
}

/** One bed in the field: snow until something is planted, then soil with a carrot growing in it. */
export const bed = (parent: Container3D, x: number, z: number, top: number, seed: number) => {
  const tile = group(parent, { at: [x, 0, z] })
  part(tile, shape.box(0.9, top - 0.02, 0.9), paint(tone.soil), { at: [0, (top - 0.02) / 2, 0] })
  const cover = group(tile, { at: [0, top, 0] })
  part(cover, shape.box(0.92, 0.07, 0.92), snow(), { at: [0, 0.015, 0], shadow: false })
  part(cover, shape.ball(0.5), paint(tone.snow), { at: [(seed % 3) * 0.05 - 0.05, 0.02, ((seed >> 2) % 3) * 0.05 - 0.05], size: [0.78, 0.13, 0.78], shadow: false })
  const soil = group(tile, { at: [0, top, 0] })
  for (const row of [-0.26, 0, 0.26]) part(soil, shape.box(0.8, 0.045, 0.15), paint(tone.soilLight), { at: [0, 0.01, row], shadow: false })
  const plant = group(tile, { at: [0, top, 0], turn: [0, seed * 1.3, 0] })
  const root = part(plant, shape.cone(0.14, 0.42, 7), paint(tone.carrot), { at: [0, -0.21, 0], turn: [Math.PI, 0, 0] })
  part(plant, shape.tube(0.1, 0.14, 0.02, 7), paint(tone.carrotDark), { at: [0, 0.001, 0], shadow: false }).visible = false
  const leaves = group(plant)
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2
    const leaf = group(leaves, { turn: [0, angle, 0] })
    part(leaf, shape.cone(0.055, 0.42, 4), paint(i % 2 === 0 ? tone.leaf : tone.leafDark), { at: [0, 0.19, 0.06], turn: [0.42, 0, 0] })
  }
  part(leaves, shape.cone(0.05, 0.46, 4), paint(tone.leaf), { at: [0, 0.22, 0] })
  return { tile, cover, soil, plant, root, leaves }
}
