import * as THREE from 'three'
import { layout, type Garage } from './layout'

export interface BoxSpec {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  rx?: number
  ry?: number
}

export interface GaragePart extends BoxSpec {
  kind: 'slab' | 'pillar' | 'ramp' | 'barrier' | 'strip'
}

export interface GarageBuild {
  parts: GaragePart[]
  deck: { x: number; z: number; w: number; d: number; y: number }
  ramp: { x: number; z: number; w: number; d: number; y: number; rx: number }
}

/** Multi-level-styled parking garage: open deck on pillars, front ramp to the roof deck. */
export function buildGarage(g: Garage): GarageBuild {
  const w = g.w
  const d = 48
  const deckY = 4.9
  const deckDepth = d
  const deckZ = g.z - 12
  const rampLen = 23
  const rampWidth = 12
  const rampZ = deckZ + deckDepth / 2 + rampLen / 2
  const rampX = g.x - (w / 2 - rampWidth / 2 - 2)
  const parts: GaragePart[] = []
  const angle = -Math.atan2(deckY + 0.15, rampLen)

  // deck
  parts.push({ kind: 'slab', x: g.x, y: deckY, z: deckZ, w, h: 0.34, d: deckDepth })
  // roof barrier
  const bx = w / 2
  const bz = deckDepth / 2
  parts.push({ kind: 'barrier', x: g.x, y: deckY + 0.7, z: deckZ - bz, w, h: 1.1, d: 0.28 })
  parts.push({ kind: 'barrier', x: g.x - bx, y: deckY + 0.7, z: deckZ, w: 0.28, h: 1.1, d: deckDepth })
  parts.push({ kind: 'barrier', x: g.x + bx, y: deckY + 0.7, z: deckZ, w: 0.28, h: 1.1, d: deckDepth })
  // front barrier either side of the ramp gap
  const gapLeft = rampX - rampWidth / 2
  const gapRight = rampX + rampWidth / 2
  const frontZ = deckZ + bz
  const leftW = gapLeft - (g.x - bx)
  if (leftW > 1)
    parts.push({ kind: 'barrier', x: g.x - bx + leftW / 2, y: deckY + 0.7, z: frontZ, w: leftW, h: 1.1, d: 0.28 })
  const rightW = g.x + bx - gapRight
  if (rightW > 1)
    parts.push({ kind: 'barrier', x: gapRight + rightW / 2, y: deckY + 0.7, z: frontZ, w: rightW, h: 1.1, d: 0.28 })

  // pillars
  const cols = 4
  const rows = 3
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++) {
      const px = g.x - w / 2 + 6 + (c * (w - 12)) / (cols - 1)
      const pz = deckZ - deckDepth / 2 + 5 + (r * (deckDepth - 10)) / (rows - 1)
      parts.push({ kind: 'pillar', x: px, y: deckY / 2, z: pz, w: 0.75, h: deckY, d: 0.75 })
    }

  // ramp
  parts.push({
    kind: 'ramp',
    x: rampX,
    y: (deckY + 0.15) / 2,
    z: rampZ,
    w: rampWidth,
    h: 0.34,
    d: rampLen / Math.cos(angle),
    rx: angle,
  })

  // ceiling light strips under the deck
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 3; r++)
      parts.push({
        kind: 'strip',
        x: g.x - w / 2 + 6 + (c * (w - 12)) / (cols - 1),
        y: deckY - 0.24,
        z: deckZ - deckDepth / 2 + 5 + (r * (deckDepth - 10)) / (rows - 1),
        w: 3.4,
        h: 0.1,
        d: 0.5,
      })

  return {
    parts,
    deck: { x: g.x, z: deckZ, w, d: deckDepth, y: deckY },
    ramp: { x: rampX, z: rampZ, w: rampWidth, d: rampLen / Math.cos(angle), y: (deckY + 0.15) / 2, rx: angle },
  }
}

export const bridge = layout.bridge
export const tunnel = layout.tunnel

export function staticColliders(): BoxSpec[] {
  const out: BoxSpec[] = []
  for (const b of layout.buildings) {
    out.push({ x: b.x, y: b.baseY + b.h / 2, z: b.z, w: b.w, h: b.h, d: b.d })
  }
  // bridge
  const bLen = bridge.z1 - bridge.z0
  const bMid = (bridge.z0 + bridge.z1) / 2
  out.push({ x: bridge.x, y: bridge.deckY - 0.45, z: bMid, w: bridge.width, h: 0.9, d: bLen })
  out.push({ x: bridge.x - bridge.width / 2 + 0.3, y: 0.9, z: bMid, w: 0.5, h: 1.5, d: bLen })
  out.push({ x: bridge.x + bridge.width / 2 - 0.3, y: 0.9, z: bMid, w: 0.5, h: 1.5, d: bLen })

  // tunnel
  const tLen = tunnel.z1 - tunnel.z0
  const tMid = (tunnel.z0 + tunnel.z1) / 2
  out.push({ x: tunnel.x - tunnel.width / 2 - 0.5, y: tunnel.height / 2, z: tMid, w: 1, h: tunnel.height, d: tLen })
  out.push({ x: tunnel.x + tunnel.width / 2 + 0.5, y: tunnel.height / 2, z: tMid, w: 1, h: tunnel.height, d: tLen })
  out.push({ x: tunnel.x, y: tunnel.height + 0.6, z: tMid, w: tunnel.width + 2, h: 1.2, d: tLen + 1 })

  // garages
  for (const g of layout.garages) {
    for (const p of buildGarage(g).parts) {
      if (p.kind === 'strip') continue
      out.push({ x: p.x, y: p.y, z: p.z, w: p.w, h: p.h, d: p.d, rx: p.rx })
    }
  }

  // neon arch legs at the downtown gate
  out.push({ x: -17, y: 11, z: 132, w: 4, h: 22, d: 4 })
  out.push({ x: 17, y: 11, z: 132, w: 4, h: 22, d: 4 })

  return out
}

export function rotatePart(p: BoxSpec): THREE.Quaternion {
  const e = new THREE.Euler(p.rx ?? 0, p.ry ?? 0, 0)
  return new THREE.Quaternion().setFromEuler(e)
}
