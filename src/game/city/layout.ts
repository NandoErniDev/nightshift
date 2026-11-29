import { CITY } from '../config'
import { mulberry32, chance, pick, rand, randInt, type Rng } from '../rng'

export type District = 'downtown' | 'midtown' | 'residential' | 'industrial' | 'waterfront'
export type FacadeVariant = 'office' | 'residential' | 'industrial'

export interface Building {
  id: number
  x: number
  z: number
  w: number
  d: number
  h: number
  baseY: number
  variant: FacadeVariant
  seed: number
  crown: boolean
  antenna: boolean
  district: District
  rooftop: boolean
}

export interface Block {
  index: number
  x0: number
  x1: number
  z0: number
  z1: number
  cx: number
  cz: number
  district: District
  kind: 'buildings' | 'tower' | 'park' | 'garage' | 'plaza' | 'water'
}

export interface RoadStrip {
  axis: 'x' | 'z'
  pos: number
  width: number
  kind: 'avenue' | 'street' | 'quay'
  from: number
  to: number
}

export interface Intersection {
  x: number
  z: number
  sizeX: number
  sizeZ: number
  avenue: boolean
}

export interface Lamp {
  x: number
  z: number
  rot: number
  big: boolean
}

export interface NeonSign {
  x: number
  y: number
  z: number
  rot: number
  w: number
  h: number
  text: string
  vertical: boolean
  hue: number
}

export interface Billboard {
  x: number
  y: number
  z: number
  rot: number
  w: number
  h: number
  art: number
}

export interface Tree {
  x: number
  z: number
  s: number
}

export interface ParkedCar {
  x: number
  z: number
  rot: number
  color: string
}

export interface Garage {
  x: number
  z: number
  w: number
  d: number
  levels: number
  rot: number
}

export interface ChunkData {
  key: string
  cx: number
  cz: number
  indexX: number
  indexZ: number
  buildings: Building[]
  lamps: Lamp[]
  trees: Tree[]
  parked: ParkedCar[]
  neon: NeonSign[]
  billboards: Billboard[]
}

export interface TrafficNode {
  id: number
  x: number
  z: number
  sizeX: number
  sizeZ: number
  avenue: boolean
}

export interface TrafficEdge {
  a: number
  b: number
  axis: 'x' | 'z'
  length: number
  width: number
}

export interface TunnelSpec {
  x: number
  z0: number
  z1: number
  width: number
  height: number
}

export interface BridgeSpec {
  x: number
  z0: number
  z1: number
  width: number
  deckY: number
  waterY: number
}

export interface CityLayout {
  blocks: Block[]
  buildings: Building[]
  roads: RoadStrip[]
  intersections: Intersection[]
  chunks: ChunkData[]
  garages: Garage[]
  tunnel: TunnelSpec
  bridge: BridgeSpec
  trafficNodes: TrafficNode[]
  trafficEdges: TrafficEdge[]
  trafficAdjacency: number[][]
  facadeCounts: Record<FacadeVariant, number>
}

const AVENUES = CITY.avenueLines
const STREETS = CITY.streetLines
const AVENUE_SET = new Set<number>(CITY.avenueLines)
const AV_W = CITY.avenueWidth
const ST_W = CITY.streetWidth
const EXT = CITY.extent

const DISTRICTS_BY_BLOCK = new Map<string, Block['kind']>()

/** Axis intervals between road edges — used to lay out city blocks. */
function axisBlocks() {
  const lines: { pos: number; width: number }[] = []
  for (const p of AVENUES) lines.push({ pos: p, width: AV_W })
  for (const p of STREETS) lines.push({ pos: p, width: ST_W })
  lines.sort((a, b) => a.pos - b.pos)
  const bands: { from: number; to: number }[] = []
  for (let i = 0; i < lines.length; i++) {
    const cur = lines[i]
    const next = lines[i + 1]
    const from = cur.pos + cur.width / 2
    const to = next ? next.pos - next.width / 2 : EXT
    if (to - from > 24) bands.push({ from, to })
    if (i === 0) {
      const edge = -EXT
      if (from - edge > 24) bands.unshift({ from: edge, to: from })
      else bands.unshift({ from: edge, to: lines[0].pos - lines[0].width / 2 })
    }
  }
  return bands
}

function districtOf(cx: number, cz: number): District {
  if (cz > 430) return 'waterfront'
  const d = Math.max(Math.abs(cx), Math.abs(cz))
  if (d < 200) return 'downtown'
  if (cx < -290 && cz > 110) return 'industrial'
  if (d > 372) return 'residential'
  return 'midtown'
}

export function buildCityLayout(): CityLayout {
  const rng = mulberry32(0x9e3779b9)
  const xBands = axisBlocks()
  const zBands = axisBlocks()

  /* ----- roads -------------------------------------------------------- */
  const roads: RoadStrip[] = []
  for (const p of AVENUES) {
    roads.push({ axis: 'z', pos: p, width: AV_W, kind: 'avenue', from: -EXT, to: EXT })
    roads.push({ axis: 'x', pos: p, width: AV_W, kind: 'avenue', from: -EXT, to: EXT })
  }
  for (const p of STREETS) {
    roads.push({ axis: 'z', pos: p, width: ST_W, kind: 'street', from: -EXT, to: EXT })
    roads.push({ axis: 'x', pos: p, width: ST_W, kind: 'street', from: -EXT, to: EXT })
  }
  // waterfront promenade + bridge approach
  roads.push({ axis: 'x', pos: 552, width: 20, kind: 'quay', from: -EXT, to: EXT })
  // central avenue continues onto the bridge
  roads.push({ axis: 'z', pos: 0, width: 26, kind: 'avenue', from: EXT, to: 565 })

  const xLines = [...AVENUES.map((p) => ({ p, w: AV_W, av: true })), ...STREETS.map((p) => ({ p, w: ST_W, av: false }))]
  const zLines = xLines

  const intersections: Intersection[] = []
  for (const a of xLines)
    for (const b of zLines) intersections.push({ x: a.p, z: b.p, sizeX: a.w, sizeZ: b.w, avenue: a.av && b.av })

  /* ----- blocks ------------------------------------------------------- */
  const blocks: Block[] = []
  let bi = 0
  for (const xb of xBands) {
    for (const zb of zBands) {
      const cx = (xb.from + xb.to) / 2
      const cz = (zb.from + zb.to) / 2
      const district = districtOf(cx, cz)
      let kind: Block['kind'] = 'buildings'
      if (cz > 500) kind = 'water'
      else if (Math.abs(cx - 63) < 50 && Math.abs(cz - 63) < 50) kind = 'tower'
      else if (Math.abs(cx - 176) < 40 && Math.abs(cz + 176) < 40) kind = 'park'
      else if (Math.abs(cx + 63) < 40 && Math.abs(cz - 176) < 40) kind = 'garage'
      else if (Math.abs(cx - 303) < 40 && Math.abs(cz - 63) < 40) kind = 'garage'
      else if (Math.abs(cx + 176) < 40 && Math.abs(cz + 63) < 40) kind = 'plaza'
      else if (district === 'industrial' && chance(rng, 0.18)) kind = 'plaza'
      blocks.push({
        index: bi++,
        x0: xb.from + 3,
        x1: xb.to - 3,
        z0: zb.from + 3,
        z1: zb.to - 3,
        cx,
        cz,
        district,
        kind,
      })
      DISTRICTS_BY_BLOCK.set(`${Math.round(cx)}:${Math.round(cz)}`, kind)
    }
  }

  /* ----- buildings ---------------------------------------------------- */
  const buildings: Building[] = []
  let bid = 0
  const addBuilding = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    baseY: number,
    variant: FacadeVariant,
    district: District,
  ) => {
    buildings.push({
      id: bid++,
      x,
      z,
      w,
      d,
      h,
      baseY,
      variant,
      seed: rng(),
      crown: h > 46 && chance(rng, 0.65),
      antenna: h > 70 && chance(rng, 0.5),
      district,
      rooftop: h > 18 && chance(rng, 0.85),
    })
  }

  for (const b of blocks) {
    if (b.kind === 'water' || b.kind === 'park' || b.kind === 'plaza') continue
    if (b.kind === 'garage') continue
    const bw = b.x1 - b.x0
    const bd = b.z1 - b.z0
    const inset = 5
    const ax0 = b.x0 + inset
    const ax1 = b.x1 - inset
    const az0 = b.z0 + inset
    const az1 = b.z1 - inset

    if (b.kind === 'tower') {
      addBuilding(b.cx, b.cz, 46, 42, 13, 0, 'office', b.district)
      addBuilding(b.cx, b.cz, 30, 28, 118, 13, 'office', b.district)
      addBuilding(b.cx, b.cz, 20, 19, 62, 131, 'office', b.district)
      continue
    }

    if (b.district === 'downtown' || b.district === 'midtown') {
      const split = chance(rng, 0.55)
      const towers = split ? 2 : 1
      if (towers === 2) {
        const along = chance(rng, 0.5)
        const half = along ? (ax1 - ax0) / 2 : (az1 - az0) / 2
        for (let t = 0; t < 2; t++) {
          const ox = along ? ax0 + half * 0.5 + t * half : b.cx
          const oz = along ? b.cz : az0 + half * 0.5 + t * half
          const w = (along ? half : ax1 - ax0) * rand(rng, 0.6, 0.86)
          const d = (along ? az1 - az0 : half) * rand(rng, 0.6, 0.86)
          const h = rand(rng, b.district === 'downtown' ? 48 : 20, b.district === 'downtown' ? 175 : 62)
          const podiumH = chance(rng, 0.55) ? rand(rng, 7, 16) : 0
          if (podiumH > 0) addBuilding(ox, oz, w + rand(rng, 2, 8), d + rand(rng, 2, 8), podiumH, 0, 'office', b.district)
          addBuilding(ox, oz, w * rand(rng, 0.62, 0.9), d * rand(rng, 0.62, 0.9), h - podiumH, podiumH, chance(rng, 0.5) ? 'office' : 'residential', b.district)
        }
      } else {
        const w = (ax1 - ax0) * rand(rng, 0.52, 0.82)
        const d = (az1 - az0) * rand(rng, 0.52, 0.82)
        const h = rand(rng, 18, b.district === 'downtown' ? 130 : 48)
        const podiumH = chance(rng, 0.4) ? rand(rng, 6, 12) : 0
        if (podiumH) addBuilding(b.cx + rand(rng, -6, 6), b.cz + rand(rng, -6, 6), w * 1.15, d * 1.15, podiumH, 0, 'office', b.district)
        addBuilding(b.cx + rand(rng, -6, 6), b.cz + rand(rng, -6, 6), w, d, h, podiumH, chance(rng, 0.6) ? 'office' : 'residential', b.district)
      }
    } else if (b.district === 'residential') {
      const cols = randInt(rng, 2, 3)
      const rows = randInt(rng, 2, 3)
      const cw = (ax1 - ax0) / cols
      const cd = (az1 - az0) / rows
      for (let c = 0; c < cols; c++)
        for (let r = 0; r < rows; r++) {
          if (chance(rng, 0.14)) continue
          const w = cw * rand(rng, 0.55, 0.8)
          const d = cd * rand(rng, 0.55, 0.8)
          addBuilding(ax0 + cw * (c + 0.5), az0 + cd * (r + 0.5), w, d, rand(rng, 9, 27), 0, 'residential', b.district)
        }
    } else if (b.district === 'industrial') {
      const units = randInt(rng, 1, 2)
      for (let u = 0; u < units; u++) {
        const w = (ax1 - ax0) * rand(rng, 0.6, 0.95)
        const d = (az1 - az0) * (units === 2 ? rand(rng, 0.3, 0.44) : rand(rng, 0.55, 0.9))
        const ox = units === 2 ? ax0 + w / 2 + rand(rng, 0, 6) : b.cx
        const oz = units === 2 ? az0 + d / 2 + u * (az1 - az0) * 0.5 : b.cz
        addBuilding(ox, oz, w, d, rand(rng, 7, 15), 0, 'industrial', b.district)
      }
    } else if (b.district === 'waterfront') {
      const count = randInt(rng, 1, 2)
      for (let u = 0; u < count; u++) {
        const w = (ax1 - ax0) * rand(rng, 0.45, 0.7)
        const d = (az1 - az0) * rand(rng, 0.5, 0.8)
        addBuilding(b.cx + (u === 0 ? -1 : 1) * (ax1 - ax0) * 0.22, b.cz, w, d, rand(rng, 14, 54), 0, chance(rng, 0.6) ? 'residential' : 'office', b.district)
      }
    }
  }

  /* ----- props: lamps, trees, parked cars, neon ------------------------ */
  const lamps: Lamp[] = []
  for (const road of roads) {
    for (let t = road.from + 26; t < road.to - 20; t += 46) {
      const sideSign = Math.round(t / 46) % 2 === 0 ? 1 : -1
      const off = road.width / 2 + 3.6
      if (road.axis === 'z') {
        lamps.push({ x: road.pos + off * sideSign, z: t, rot: sideSign > 0 ? -Math.PI / 2 : Math.PI / 2, big: road.kind === 'avenue' })
      } else {
        lamps.push({ x: t, z: road.pos + off * sideSign, rot: sideSign > 0 ? Math.PI : 0, big: road.kind === 'avenue' })
      }
    }
  }

  const trees: Tree[] = []
  const parked: ParkedCar[] = []
  for (const b of blocks) {
    if (b.kind === 'park') {
      for (let i = 0; i < 30; i++) trees.push({ x: rand(rng, b.x0 + 4, b.x1 - 4), z: rand(rng, b.z0 + 4, b.z1 - 4), s: rand(rng, 0.8, 1.4) })
    } else if (b.district === 'residential') {
      for (let i = 0; i < 6; i++) trees.push({ x: rand(rng, b.x0 + 2, b.x1 - 2), z: rand(rng, b.z0 + 2, b.z1 - 2), s: rand(rng, 0.7, 1.15) })
    } else if (b.district === 'waterfront') {
      for (let i = 0; i < 10; i++) trees.push({ x: rand(rng, b.x0 + 2, b.x1 - 2), z: rand(rng, b.z0 + 2, b.z1 - 2), s: rand(rng, 0.8, 1.2) })
    }
    if (b.kind === 'buildings' || b.kind === 'garage') {
      // parked cars along block edges
      const edges = randInt(rng, 0, 3)
      for (let e = 0; e < edges; e++) {
        const alongZ = chance(rng, 0.5)
        const t = rand(rng, alongsideStart(b, alongZ), alongsideEnd(b, alongZ))
        const side = chance(rng, 0.5) ? 0 : 1
        if (alongZ)
          parked.push({
            x: side ? b.x1 - 3.4 : b.x0 + 3.4,
            z: t,
            rot: Math.PI / 2,
            color: pick(rng, ['#232a36', '#11151d', '#3a4152', '#4a2230', '#1c3040', '#2c2c2c']),
          })
        else
          parked.push({
            x: t,
            z: side ? b.z1 - 3.4 : b.z0 + 3.4,
            rot: 0,
            color: pick(rng, ['#232a36', '#11151d', '#3a4152', '#4a2230', '#1c3040', '#2c2c2c']),
          })
      }
    }
  }

  const NEON_TEXTS = [
    'NIGHTSHIFT', 'HOTEL', 'RAMEN', '24H', 'SYNTH', 'ARCADE', 'DINER', 'MOTEL',
    'KARAOKE', 'NOODLES', 'PACHINKO', 'CLUB 88', 'OPEN LATE', 'GARAGE', 'VHS', 'NEON',
  ]
  const neon: NeonSign[] = []
  for (const b of buildings) {
    if (b.h < 16 || b.w < 12) continue
    if (!chance(rng, b.district === 'downtown' || b.district === 'waterfront' ? 0.3 : 0.12)) continue
    const vertical = chance(rng, 0.45)
    const w = vertical ? rand(rng, 2.6, 4.2) : rand(rng, 8, 17)
    const h = vertical ? rand(rng, 8, 16) : rand(rng, 2.4, 4.4)
    const faceSide = chance(rng, 0.5)
    const y = rand(rng, 4.5, Math.min(b.h - 3, 34))
    neon.push({
      x: b.x + (faceSide ? 0 : 0) + (b.w / 2 + 0.4) * (chance(rng, 0.5) ? 1 : -1) * 0,
      y,
      z: b.z,
      rot: 0,
      w,
      h,
      text: pick(rng, NEON_TEXTS),
      vertical,
      hue: pick(rng, [190, 320, 45, 285, 160, 20]),
    })
    // place on a block-facing facade
    const s = neon[neon.length - 1]
    if (faceSide) {
      s.x = b.x
      s.z = b.z + b.d / 2 + 0.35
      s.rot = 0
    } else {
      s.x = b.x + b.w / 2 + 0.35
      s.z = b.z
      s.rot = Math.PI / 2
    }
    if (s.rot === 0 && b.z < 0) {
      s.z = b.z - b.d / 2 - 0.35
      s.rot = Math.PI
    } else if (s.rot === Math.PI / 2 && b.x < 0) {
      s.x = b.x - b.w / 2 - 0.35
      s.rot = -Math.PI / 2
    }
  }

  const billboards: Billboard[] = []
  for (let i = 0; i < 8; i++) {
    const downtown = i < 5
    const ang = rand(rng, 0, Math.PI * 2)
    billboards.push({
      x: downtown ? rand(rng, -180, 180) : rand(rng, -420, 420),
      y: rand(rng, 18, 46),
      z: downtown ? rand(rng, -180, 180) : rand(rng, -420, 420),
      rot: ang,
      w: rand(rng, 18, 30),
      h: rand(rng, 9, 15),
      art: i % 3,
    })
  }
  // Billboards stand on the sidewalk flank of an avenue and face across it. They used
  // to sit on the avenue centreline, which planted a mast in the middle of the spawn view
  // and in the driving line of every run. Mid-block z values keep them off the crossings.
  const BILLBOARD_Z = [-300, -180, -60, 60, 180, 300, -420, 420]
  billboards.forEach((bb, i) => {
    const side = i % 2 === 0 ? -1 : 1
    bb.x = side * (CITY.avenueWidth / 2 + CITY.sidewalk * 0.55)
    bb.z = BILLBOARD_Z[i % BILLBOARD_Z.length]
    bb.rot = side > 0 ? -Math.PI / 2 : Math.PI / 2
  })

  /* ----- garages ------------------------------------------------------ */
  const garages: Garage[] = blocks
    .filter((b) => b.kind === 'garage')
    .map((b) => ({ x: b.cx, z: b.cz, w: Math.min(62, b.x1 - b.x0 - 4), d: Math.min(62, b.z1 - b.z0 - 4), levels: 3, rot: 0 }))

  /* ----- chunks ------------------------------------------------------- */
  const chunkSize = CITY.chunkSize
  const chunkCount = Math.ceil((EXT * 2) / chunkSize)
  const chunkMap = new Map<string, ChunkData>()
  const chunkOf = (x: number, z: number) => {
    const ix = Math.min(chunkCount - 1, Math.max(0, Math.floor((x + EXT) / chunkSize)))
    const iz = Math.min(chunkCount - 1, Math.max(0, Math.floor((z + EXT) / chunkSize)))
    return { ix, iz, key: `${ix}-${iz}` }
  }
  const getChunk = (x: number, z: number): ChunkData => {
    const { ix, iz, key } = chunkOf(x, z)
    let c = chunkMap.get(key)
    if (!c) {
      c = {
        key,
        cx: -EXT + (ix + 0.5) * chunkSize,
        cz: -EXT + (iz + 0.5) * chunkSize,
        indexX: ix,
        indexZ: iz,
        buildings: [],
        lamps: [],
        trees: [],
        parked: [],
        neon: [],
        billboards: [],
      }
      chunkMap.set(key, c)
    }
    return c
  }
  buildings.forEach((b) => getChunk(b.x, b.z).buildings.push(b))
  lamps.forEach((l) => getChunk(l.x, l.z).lamps.push(l))
  trees.forEach((t) => getChunk(t.x, t.z).trees.push(t))
  parked.forEach((p) => getChunk(p.x, p.z).parked.push(p))
  neon.forEach((n) => getChunk(n.x, n.z).neon.push(n))
  billboards.forEach((b) => getChunk(b.x, b.z).billboards.push(b))

  /* ----- traffic graph ------------------------------------------------- */
  const nodePositionsX = [...AVENUES, ...STREETS].sort((a, b) => a - b)
  const nodePositionsZ = nodePositionsX
  const trafficNodes: TrafficNode[] = []
  const nodeIndex = new Map<string, number>()
  for (const x of nodePositionsX)
    for (const z of nodePositionsZ) {
      const avenueX = AVENUE_SET.has(x)
      const avenueZ = AVENUE_SET.has(z)
      const id = trafficNodes.length
      trafficNodes.push({
        id,
        x,
        z,
        sizeX: avenueX ? AV_W : ST_W,
        sizeZ: avenueZ ? AV_W : ST_W,
        avenue: avenueX && avenueZ,
      })
      nodeIndex.set(`${x}:${z}`, id)
    }
  const trafficEdges: TrafficEdge[] = []
  const trafficAdjacency: number[][] = trafficNodes.map(() => [])
  const connect = (a: TrafficNode, b: TrafficNode, axis: 'x' | 'z', width: number) => {
    const id = trafficEdges.length
    trafficEdges.push({ a: a.id, b: b.id, axis, length: Math.hypot(a.x - b.x, a.z - b.z), width })
    trafficAdjacency[a.id].push(id)
    trafficAdjacency[b.id].push(id)
  }
  for (const x of nodePositionsX)
    for (let i = 0; i < nodePositionsZ.length - 1; i++) {
      const a = trafficNodes[nodeIndex.get(`${x}:${nodePositionsZ[i]}`)!]
      const b = trafficNodes[nodeIndex.get(`${x}:${nodePositionsZ[i + 1]}`)!]
      connect(a, b, 'z', AVENUE_SET.has(x) ? AV_W : ST_W)
    }
  for (const z of nodePositionsZ)
    for (let i = 0; i < nodePositionsX.length - 1; i++) {
      const a = trafficNodes[nodeIndex.get(`${nodePositionsX[i]}:${z}`)!]
      const b = trafficNodes[nodeIndex.get(`${nodePositionsX[i + 1]}:${z}`)!]
      connect(a, b, 'x', AVENUE_SET.has(z) ? AV_W : ST_W)
    }

  const facadeCounts: Record<FacadeVariant, number> = { office: 0, residential: 0, industrial: 0 }
  buildings.forEach((b) => facadeCounts[b.variant]++)

  return {
    blocks,
    buildings,
    roads,
    intersections,
    chunks: [...chunkMap.values()],
    garages,
    tunnel: { x: 240, z0: -78, z1: 78, width: 33, height: 7.6 },
    bridge: { x: 0, z0: 552, z1: 800, width: 27, deckY: 0.08, waterY: -6 },
    trafficNodes,
    trafficEdges,
    trafficAdjacency,
    facadeCounts,
  }
}

function alongsideStart(b: Block, alongZ: boolean) {
  return alongZ ? b.z0 + 8 : b.x0 + 8
}
function alongsideEnd(b: Block, alongZ: boolean) {
  return alongZ ? b.z1 - 8 : b.x1 - 8
}

export const layout = buildCityLayout()

/** Snap a world position to the nearest road centre-line, for vehicle resets. */
export function snapToRoad(x: number, z: number) {
  const lines = [...AVENUES, ...STREETS]
  let best = { dist: Infinity, pos: 0, vertical: true }
  for (const l of lines) {
    const d = Math.abs(x - l)
    if (d < best.dist) best = { dist: d, pos: l, vertical: true }
  }
  let horizontal = { dist: Infinity, pos: 0 }
  for (const l of lines) {
    const d = Math.abs(z - l)
    if (d < horizontal.dist) horizontal = { dist: d, pos: l }
  }
  if (horizontal.dist < best.dist) {
    return { x, z: horizontal.pos, heading: Math.PI / 2 }
  }
  return { x: best.pos, z, heading: 0 }
}

export function districtAt(x: number, z: number): string {
  const d = districtOf(x, z)
  return d.toUpperCase()
}

export type { Rng }
