/** Small helpers for building low-poly models out of shared geometries and materials. */
import {
  ConeGeometry,
  Container3D,
  CubeGeometry,
  CylinderGeometry,
  Geometry3D,
  IcosahedronGeometry,
  Material3D,
  Mesh3D,
  TorusGeometry
} from "@pixi/3d"

export type Triple = readonly [number, number, number]

const cache = new Map<string, unknown>()
const once = <T>(key: string, make: () => T): T => {
  if (!cache.has(key)) cache.set(key, make())
  return cache.get(key) as T
}

/** A matte, faceted material. `glow` above 1 is picked up by bloom. */
export const paint = (color: number, glow = 0, roughness = 0.92): Material3D =>
  once(`paint:${color}:${glow}:${roughness}`, () => new Material3D({
    baseColor: glow > 0 ? 0x1a1410 : color,
    roughness,
    metallic: 0,
    flatShading: true,
    ...(glow > 0 ? { emissive: { color, strength: glow } } : {})
  }))

export const shape = {
  box: (w: number, h: number, d: number) => once(`box:${w}:${h}:${d}`, () => new CubeGeometry({ width: w, height: h, depth: d })),
  cone: (radius: number, height: number, sides = 7) => once(`cone:${radius}:${height}:${sides}`, () => new ConeGeometry({ radius, height, radialSegments: sides })),
  tube: (top: number, bottom: number, height: number, sides = 8) => once(`tube:${top}:${bottom}:${height}:${sides}`, () => new CylinderGeometry({ radiusTop: top, radiusBottom: bottom, height, radialSegments: sides })),
  ball: (radius: number, detail = 1) => once(`ball:${radius}:${detail}`, () => new IcosahedronGeometry({ radius, detail })),
  ring: (radius: number, tube: number) => once(`ring:${radius}:${tube}`, () => new TorusGeometry({ radius, tube, radialSegments: 6, tubularSegments: 12 }))
}

export interface Pose {
  readonly at?: Triple
  readonly turn?: Triple
  readonly size?: Triple | number
  readonly shadow?: boolean
}

const triple = (value: Triple | number | undefined, fallback: number) => {
  if (value === undefined) return { x: fallback, y: fallback, z: fallback }
  if (typeof value === "number") return { x: value, y: value, z: value }
  return { x: value[0], y: value[1], z: value[2] }
}

export const group = (parent: Container3D, pose: Pose = {}): Container3D => {
  const node = new Container3D({ position: triple(pose.at, 0), rotation: triple(pose.turn, 0), scale: triple(pose.size, 1) })
  parent.addChild(node)
  return node
}

export const part = (parent: Container3D, geometry: Geometry3D, material: Material3D, pose: Pose = {}): Mesh3D => {
  const mesh = new Mesh3D({
    geometry,
    material,
    position: triple(pose.at, 0),
    rotation: triple(pose.turn, 0),
    scale: triple(pose.size, 1),
    castShadow: pose.shadow ?? true,
    receiveShadow: true
  })
  parent.addChild(mesh)
  return mesh
}

/** A wobbly outline, so the island does not read as a regular polygon. */
const wobble = (angle: number) => 1 + 0.06 * Math.sin(3 * angle + 1.3) + 0.045 * Math.sin(5 * angle + 0.4) + 0.025 * Math.sin(9 * angle + 2.1)

/** Rings of vertices stitched into a closed surface, top first. Each ring is [radius factor, height, jitter]. */
const lathe = (radius: number, rings: ReadonlyArray<Triple>, capTop: boolean, tip: Triple | null, sides = 30): Geometry3D => {
  const positions: Array<number> = []
  const indices: Array<number> = []
  rings.forEach(([factor, height, jitter], ringIndex) => {
    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * Math.PI * 2
      const rough = 1 + jitter * Math.sin(angle * 7 + ringIndex * 2.3) * Math.cos(angle * 3 + ringIndex)
      const r = radius * factor * wobble(angle) * rough
      positions.push(Math.cos(angle) * r, height + jitter * 0.6 * Math.sin(angle * 5 + ringIndex), Math.sin(angle) * r)
    }
  })
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let i = 0; i < sides; i++) {
      const a = ring * sides + i
      const b = ring * sides + ((i + 1) % sides)
      indices.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  if (capTop) {
    const center = positions.length / 3
    positions.push(0, rings[0]![1], 0)
    for (let i = 0; i < sides; i++) indices.push(center, (i + 1) % sides, i)
  }
  if (tip !== null) {
    const point = positions.length / 3
    const last = (rings.length - 1) * sides
    positions.push(tip[0], tip[1], tip[2])
    for (let i = 0; i < sides; i++) indices.push(point, last + i, last + ((i + 1) % sides))
  }
  return new Geometry3D({ positions: new Float32Array(positions), indices: new Uint16Array(indices) })
}

export const islandSnow = (radius: number): Geometry3D =>
  lathe(radius, [[1, 0, 0], [1.035, -0.16, 0.012], [1.02, -0.36, 0.02], [0.94, -0.5, 0.02]], true, null)

export const islandRock = (radius: number): Geometry3D =>
  lathe(radius, [[0.95, -0.42, 0.02], [0.88, -0.95, 0.09], [0.66, -1.7, 0.14], [0.4, -2.5, 0.18], [0.18, -3.2, 0.12]], false, [0.15, -3.8, -0.1])

export const twoSided = (color: number): Material3D =>
  once(`two:${color}`, () => new Material3D({ baseColor: color, roughness: 0.95, metallic: 0, flatShading: true, doubleSided: true }))
