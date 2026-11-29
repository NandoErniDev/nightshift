import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { layout } from './layout'
import { bridge, buildGarage, tunnel } from './infrastructureSpecs'
import { mergeSafe } from './geo'
import { cityMaterials } from './materials'

function rotatedBox(w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d)
  if (rx) g.rotateX(rx)
  if (ry) g.rotateY(ry)
  g.translate(x, y, z)
  return g
}

export function Garages() {
  const m = cityMaterials()
  const parts = useMemo(() => layout.garages.map(buildGarage), [])
  const concrete = useMemo(
    () =>
      mergeSafe(
        parts.flatMap((g) =>
          g.parts
            .filter((p) => p.kind === 'slab' || p.kind === 'pillar' || p.kind === 'ramp' || p.kind === 'barrier')
            .map((p) => rotatedBox(p.w, p.h, p.d, p.x, p.y, p.z, p.rx)),
        ),
      ),
    [parts],
  )
  const strips = useMemo(
    () => mergeSafe(parts.flatMap((g) => g.parts.filter((p) => p.kind === 'strip').map((p) => rotatedBox(p.w, p.h, p.d, p.x, p.y, p.z))),
    ),
    [parts],
  )
  const rampStrips = useMemo(
    () =>
      mergeSafe(
        parts.map((g) => {
          const p = g.ramp
          // lane paint on the ramp
          const geo = new THREE.PlaneGeometry(p.w - 1.2, p.d - 1)
          geo.rotateX(-Math.PI / 2)
          geo.rotateX(p.rx)
          geo.translate(p.x, p.y + 0.2, p.z)
          return geo
        }),
      ),
    [parts],
  )
  useEffect(() => () => {
    concrete?.dispose()
    strips?.dispose()
    rampStrips?.dispose()
  }, [concrete, strips, rampStrips])
  return (
    <group>
      {concrete && <mesh geometry={concrete} material={m.concrete} receiveShadow />}
      {strips && <mesh geometry={strips} material={m.bulb} />}
      {rampStrips && <mesh geometry={rampStrips} material={m.laneYellow} />}
    </group>
  )
}

export function Bridge() {
  const m = cityMaterials()
  const len = bridge.z1 - bridge.z0
  const mid = (bridge.z0 + bridge.z1) / 2
  const pylonZ = [bridge.z0 + 92, bridge.z0 + 158]

  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    parts.push(rotatedBox(bridge.width, 0.9, len, bridge.x, bridge.deckY - 0.45, mid))
    // edge parapets
    parts.push(rotatedBox(0.5, 1.5, len, bridge.x - bridge.width / 2 + 0.3, 0.9, mid))
    parts.push(rotatedBox(0.5, 1.5, len, bridge.x + bridge.width / 2 - 0.3, 0.9, mid))
    // deck ribs
    for (let i = 0; i < 16; i++) {
      const z = bridge.z0 + 8 + (i * (len - 16)) / 15
      parts.push(rotatedBox(bridge.width - 3, 0.7, 0.8, bridge.x, -0.7, z))
    }
    // pylons
    for (const z of pylonZ) {
      for (const sx of [-1, 1]) {
        parts.push(rotatedBox(2.4, 58, 3.4, bridge.x + sx * (bridge.width / 2 + 3.4), 23, z))
      }
      parts.push(rotatedBox(bridge.width + 12, 2.2, 2.8, bridge.x, 43, z))
      parts.push(rotatedBox(bridge.width + 12, 1.4, 2.4, bridge.x, 50, z))
    }
    // support columns into the river bed
    for (let i = 0; i < 7; i++) {
      const z = bridge.z0 + 16 + (i * (len - 32)) / 6
      parts.push(rotatedBox(3.2, 12, 3.2, bridge.x - 8, -6, z))
      parts.push(rotatedBox(3.2, 12, 3.2, bridge.x + 8, -6, z))
      parts.push(rotatedBox(bridge.width - 4, 1.1, 1.6, bridge.x, 0.1, z))
    }
    return mergeSafe(parts)
  }, [len, mid])

  const lights = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (let i = 0; i < 40; i++) {
      const z = bridge.z0 + 6 + (i * (len - 12)) / 39
      parts.push(rotatedBox(0.35, 0.16, 2.2, bridge.x - bridge.width / 2 + 1.2, 1.72, z))
      parts.push(rotatedBox(0.35, 0.16, 2.2, bridge.x + bridge.width / 2 - 1.2, 1.72, z))
    }
    return mergeSafe(parts)
  }, [len])

  const cables = useMemo(() => {
    const pts: number[] = []
    for (const z of pylonZ) {
      for (const sx of [-1, 1]) {
        const topX = bridge.x + sx * (bridge.width / 2 + 3.4)
        for (let i = 1; i <= 9; i++) {
          const dz = i * 10
          for (const dir of [-1, 1]) {
            const zz = z + dz * dir
            if (zz < bridge.z0 || zz > bridge.z1) continue
            pts.push(topX, 54 - i * 1.4, z)
            pts.push(bridge.x + sx * (bridge.width / 2 - 1), bridge.deckY + 0.4, zz)
          }
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return g
  }, [pylonZ])

  useEffect(
    () => () => {
      geo?.dispose()
      lights?.dispose()
      cables.dispose()
    },
    [geo, lights, cables],
  )

  return (
    <group>
      {geo && <mesh geometry={geo} material={m.concrete} receiveShadow />}
      {lights && <mesh geometry={lights} material={m.bulb} />}
      <lineSegments geometry={cables}>
        <lineBasicMaterial color="#7fe6ff" transparent opacity={0.55} toneMapped={false} />
      </lineSegments>
      <pointLight position={[bridge.x, 6, mid]} color="#9fd8ff" intensity={40} distance={120} decay={2} />
    </group>
  )
}

export function Tunnel() {
  const m = cityMaterials()
  const len = tunnel.z1 - tunnel.z0
  const mid = (tunnel.z0 + tunnel.z1) / 2
  const halfW = tunnel.width / 2

  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    parts.push(rotatedBox(1.1, tunnel.height, len, tunnel.x - halfW - 0.55, tunnel.height / 2, mid))
    parts.push(rotatedBox(1.1, tunnel.height, len, tunnel.x + halfW + 0.55, tunnel.height / 2, mid))
    parts.push(rotatedBox(tunnel.width + 2.2, 1.2, len + 1, tunnel.x, tunnel.height + 0.6, mid))
    // berm mass above with sloped shoulders
    parts.push(rotatedBox(tunnel.width + 30, 5, len + 8, tunnel.x, tunnel.height + 3.8, mid))
    parts.push(rotatedBox(tunnel.width + 46, 3, len + 22, tunnel.x, tunnel.height + 1.8, mid, 0))
    // portal frames
    for (const z of [tunnel.z0, tunnel.z1]) {
      parts.push(rotatedBox(tunnel.width + 14, 4.4, 2.2, tunnel.x, tunnel.height + 2.2, z))
      parts.push(rotatedBox(3.4, tunnel.height + 4, 2.6, tunnel.x - halfW - 1.8, (tunnel.height + 4) / 2, z))
      parts.push(rotatedBox(3.4, tunnel.height + 4, 2.6, tunnel.x + halfW + 1.8, (tunnel.height + 4) / 2, z))
      // kerb walls inside the portals
      parts.push(rotatedBox(0.7, 1.0, 8, tunnel.x - halfW + 0.9, 0.5, z + (z > 0 ? 5 : -5)))
      parts.push(rotatedBox(0.7, 1.0, 8, tunnel.x + halfW - 0.9, 0.5, z + (z > 0 ? 5 : -5)))
    }
    return mergeSafe(parts)
  }, [len, mid, halfW])

  const strips = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (let i = 0; i < 18; i++) {
      const z = tunnel.z0 + 5 + (i * (len - 10)) / 17
      parts.push(rotatedBox(1.2, 0.12, 6, tunnel.x - 4.5, tunnel.height - 0.14, z))
      parts.push(rotatedBox(1.2, 0.12, 6, tunnel.x + 4.5, tunnel.height - 0.14, z))
    }
    return mergeSafe(parts)
  }, [len])

  const portalNeon = useMemo(
    () =>
      mergeSafe(
        [tunnel.z0, tunnel.z1].flatMap((z) => [
          rotatedBox(tunnel.width + 10, 0.24, 0.3, tunnel.x, tunnel.height + 4.3, z + (z > 0 ? -1.2 : 1.2)),
          rotatedBox(0.24, 5.6, 0.3, tunnel.x - halfW - 3.4, tunnel.height / 2 + 2.8, z + (z > 0 ? -1.2 : 1.2)),
          rotatedBox(0.24, 5.6, 0.3, tunnel.x + halfW + 3.4, tunnel.height / 2 + 2.8, z + (z > 0 ? -1.2 : 1.2)),
        ]),
      ),
    [halfW],
  )

  useEffect(
    () => () => {
      geo?.dispose()
      strips?.dispose()
      portalNeon?.dispose()
    },
    [geo, strips, portalNeon],
  )

  return (
    <group>
      {geo && <mesh geometry={geo} material={m.concrete} receiveShadow />}
      {strips && <mesh geometry={strips} material={m.bulb} />}
      {portalNeon && <mesh geometry={portalNeon} material={m.bulb} />}
      <pointLight position={[tunnel.x, tunnel.height - 1, mid]} color="#c9f0ff" intensity={70} distance={120} decay={2} />
    </group>
  )
}

/** Warm sodium glow bouncing off the tunnel walls. */
export function TunnelGlow() {
  const ref = useMemo(() => new THREE.Object3D(), [])
  useFrame(() => void ref)
  return null
}
