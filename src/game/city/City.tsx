import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { CITY, type QualityPreset } from '../config'
import { layout, type Block, type ChunkData } from './layout'
import { Chunk, type ChunkDetail } from './Chunk'
import { cityMaterials, getNeonMaterial } from './materials'
import { mergeSafe } from './geo'
import { StreetLamps, TrafficSignals } from './StreetFurniture'
import { Bridge, Garages, Tunnel } from './Infrastructure'
import { FerrisWheel, Monorail, NeonArch, RadioMast, Stadium, TowerCrown } from './Landmarks'
import { staticColliders } from './infrastructureSpecs'
import { billboardTexture, skyTexture, waterTexture } from './textures'
import { worldStatus } from '../worldStatus'

const AVENUES = CITY.avenueLines
const STREETS = CITY.streetLines

/* --------------------------------------------------------------- ground ---- */

function Ground() {
  const m = cityMaterials()
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -117]} receiveShadow>
      <planeGeometry args={[1720, 1390]} />
      <primitive object={m.asphalt} attach="material" />
    </mesh>
  )
}

function Sidewalks() {
  const m = cityMaterials()
  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (const b of layout.blocks) {
      if (b.kind === 'water') continue
      const w = b.x1 - b.x0 + 6
      const d = b.z1 - b.z0 + 6
      const g = new THREE.BoxGeometry(w, 0.18, d)
      g.translate(b.cx, 0.07, b.cz)
      parts.push(g)
    }
    // waterfront promenade
    const prom = new THREE.BoxGeometry(1120, 0.18, 10)
    prom.translate(0, 0.07, 548)
    parts.push(prom)
    return mergeSafe(parts)
  }, [])
  useEffect(() => () => geo?.dispose(), [geo])
  if (!geo) return null
  return <mesh geometry={geo} material={m.sidewalk} receiveShadow />
}

function ParkGround() {
  const parks = useMemo(() => layout.blocks.filter((b) => b.kind === 'park'), [])
  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (const b of parks) {
      const g = new THREE.BoxGeometry(b.x1 - b.x0, 0.22, b.z1 - b.z0)
      g.translate(b.cx, 0.2, b.cz)
      parts.push(g)
      const path = new THREE.BoxGeometry(b.x1 - b.x0, 0.26, 6)
      path.translate(b.cx, 0.22, b.cz)
      parts.push(path)
      const path2 = new THREE.BoxGeometry(6, 0.26, b.z1 - b.z0)
      path2.translate(b.cx, 0.22, b.cz)
      parts.push(path2)
    }
    return mergeSafe(parts)
  }, [parks])
  useEffect(() => () => geo?.dispose(), [geo])
  return (
    <group>
      {geo && (
        <mesh geometry={geo}>
          <meshStandardMaterial color="#0f1f16" roughness={0.95} />
        </mesh>
      )}
    </group>
  )
}

/* -------------------------------------------------------------- markings ---- */

function near(list: readonly number[], v: number, tol: number) {
  for (const p of list) if (Math.abs(p - v) < tol) return true
  return false
}

function RoadMarkings() {
  const m = cityMaterials()
  const { dashes, yellow } = useMemo(() => {
    const dashes: THREE.BufferGeometry[] = []
    const yellow: THREE.BufferGeometry[] = []
    const dash = (x: number, z: number, sx: number, sz: number) => {
      const g = new THREE.BoxGeometry(sx, 0.02, sz)
      g.translate(x, 0.035, z)
      dashes.push(g)
    }
    for (const pos of AVENUES) {
      const half = CITY.avenueWidth / 2
      for (let z = -CITY.extent + 6; z < CITY.extent - 6; z += 9) {
        if (near(STREETS, z, CITY.streetWidth / 2 + 4)) continue
        dash(pos - half / 2, z, 0.16, 3.4)
        dash(pos + half / 2, z, 0.16, 3.4)
        const g = new THREE.BoxGeometry(0.14, 0.02, 3.2)
        g.translate(pos - 0.3, 0.04, z)
        yellow.push(g)
        const g2 = new THREE.BoxGeometry(0.14, 0.02, 3.2)
        g2.translate(pos + 0.3, 0.04, z)
        yellow.push(g2)
      }
      for (let x = -CITY.extent + 6; x < CITY.extent - 6; x += 9) {
        if (near(STREETS, x, CITY.streetWidth / 2 + 4)) continue
        const g = new THREE.BoxGeometry(3.4, 0.02, 0.16)
        g.translate(x, 0.035, pos - half / 2)
        dashes.push(g)
        const g2 = new THREE.BoxGeometry(3.4, 0.02, 0.16)
        g2.translate(x, 0.035, pos + half / 2)
        dashes.push(g2)
        const y1 = new THREE.BoxGeometry(3.2, 0.02, 0.14)
        y1.translate(x, 0.04, pos - 0.3)
        yellow.push(y1)
        const y2 = new THREE.BoxGeometry(3.2, 0.02, 0.14)
        y2.translate(x, 0.04, pos + 0.3)
        yellow.push(y2)
      }
    }
    for (const pos of STREETS) {
      for (let z = -CITY.extent + 6; z < CITY.extent - 6; z += 10) {
        if (near([...AVENUES, ...STREETS], z, 20)) continue
        const g = new THREE.BoxGeometry(0.14, 0.02, 2.6)
        g.translate(pos, 0.035, z)
        dashes.push(g)
      }
      for (let x = -CITY.extent + 6; x < CITY.extent - 6; x += 10) {
        if (near([...AVENUES, ...STREETS], x, 20)) continue
        const g = new THREE.BoxGeometry(2.6, 0.02, 0.14)
        g.translate(x, 0.035, pos)
        dashes.push(g)
      }
    }
    return { dashes, yellow }
  }, [])

  const dashGeo = useMemo(() => mergeSafe(dashes), [dashes])
  const yellowGeo = useMemo(() => mergeSafe(yellow), [yellow])
  useEffect(
    () => () => {
      dashGeo?.dispose()
      yellowGeo?.dispose()
    },
    [dashGeo, yellowGeo],
  )
  return (
    <group>
      {dashGeo && <mesh geometry={dashGeo} material={m.laneWhite} />}
      {yellowGeo && <mesh geometry={yellowGeo} material={m.laneYellow} />}
      <Crosswalks />
    </group>
  )
}

function Crosswalks() {
  const m = cityMaterials()
  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (const it of layout.intersections) {
      const { x, z, sizeX, sizeZ } = it
      const add = (bx: number, bz: number, sx: number, sz: number) => {
        const g = new THREE.BoxGeometry(sx, 0.02, sz)
        g.translate(bx, 0.042, bz)
        parts.push(g)
      }
      const halfX = sizeX / 2
      const halfZ = sizeZ / 2
      const off = 3.4
      const bars = Math.max(4, Math.floor((sizeX - 4) / 2.1))
      for (let i = 0; i < bars; i++) {
        const bx = x - halfX + 2 + (i * (sizeX - 4)) / (bars - 1)
        add(bx, z - halfZ - off, 0.75, 3.2)
        add(bx, z + halfZ + off, 0.75, 3.2)
      }
      const barsZ = Math.max(4, Math.floor((sizeZ - 4) / 2.1))
      for (let i = 0; i < barsZ; i++) {
        const bz = z - halfZ + 2 + (i * (sizeZ - 4)) / (barsZ - 1)
        add(x - halfX - off, bz, 3.2, 0.75)
        add(x + halfX + off, bz, 3.2, 0.75)
      }
    }
    return mergeSafe(parts)
  }, [])
  useEffect(() => () => geo?.dispose(), [geo])
  if (!geo) return null
  return <mesh geometry={geo} material={m.laneWhite} />
}

/* ----------------------------------------------------------------- water ---- */

function Waterfront() {
  const mat = useMemo(() => {
    const material = cityMaterials().water.clone()
    material.map = waterTexture().clone()
    material.map.needsUpdate = true
    return material
  }, [])
  useFrame((_, dt) => {
    if (mat.map) {
      mat.map.offset.x += dt * 0.004
      mat.map.offset.y += dt * 0.0025
    }
  })
  const m = cityMaterials()
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -6, 742]}>
        <planeGeometry args={[1660, 380]} />
        <primitive object={mat} attach="material" />
      </mesh>
      <mesh position={[0, -2.4, 566]}>
        <boxGeometry args={[1660, 7.4, 3]} />
        <primitive object={m.concrete} attach="material" />
      </mesh>
      <mesh position={[0, 0.12, 566.4]}>
        <boxGeometry args={[1660, 0.4, 3.4]} />
        <primitive object={m.sidewalk} attach="material" />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ neon ---- */

function NeonSigns() {
  const signs = useMemo(() => layout.chunks.flatMap((c) => c.neon), [])
  const groups = useMemo(() => {
    const map = new Map<string, { material: THREE.Material; geoms: THREE.BufferGeometry[] }>()
    for (const s of signs) {
      const key = `${s.text}-${s.hue}-${s.vertical}`
      let entry = map.get(key)
      if (!entry) {
        entry = { material: getNeonMaterial(s.text, s.hue, s.vertical), geoms: [] }
        map.set(key, entry)
      }
      const g = new THREE.PlaneGeometry(s.w, s.h)
      g.rotateY(s.rot)
      g.translate(s.x, s.y, s.z)
      entry.geoms.push(g)
    }
    return [...map.entries()].map(([key, entry]) => ({ key, material: entry.material, geometry: mergeSafe(entry.geoms) }))
  }, [signs])
  useEffect(
    () => () =>
      groups.forEach((g) => {
        g.geometry?.dispose()
      }),
    [groups],
  )
  return (
    <group>
      {groups.map((g) =>
        g.geometry ? <mesh key={g.key} geometry={g.geometry} material={g.material} /> : null,
      )}
    </group>
  )
}

function Billboards() {
  const boards = useMemo(() => layout.chunks.flatMap((c) => c.billboards), [])
  const mats = useMemo(() => [0, 1, 2].map((i) => new THREE.MeshBasicMaterial({ map: billboardTexture(i), toneMapped: false })), [])
  const frames = useMemo(
    () =>
      mergeSafe(
        boards.flatMap((b) => {
          const parts: THREE.BufferGeometry[] = []
          const f = new THREE.BoxGeometry(b.w + 1.4, b.h + 1.4, 0.5)
          f.rotateY(b.rot)
          f.translate(b.x, b.y, b.z)
          parts.push(f)
          const post = new THREE.BoxGeometry(1.1, b.y, 1.1)
          post.translate(b.x, b.y / 2, b.z)
          parts.push(post)
          return parts
        }),
      ),
    [boards],
  )
  useEffect(() => () => frames?.dispose(), [frames])
  return (
    <group>
      {frames && <mesh geometry={frames} material={cityMaterials().metal} />}
      {boards.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, b.z]} rotation={[0, b.rot, 0]} material={mats[b.art]}>
          <planeGeometry args={[b.w, b.h]} />
        </mesh>
      ))}
    </group>
  )
}

/* -------------------------------------------------------- chunk streaming ---- */

const CHUNK_RADIUS: Record<string, number> = { low: 300, medium: 420, high: 520 }

function Chunks({ quality }: { quality: QualityPreset }) {
  const camera = useThree((s) => s.camera)
  const [active, setActive] = useState<{ chunk: ChunkData; detail: ChunkDetail }[]>([])
  const viewDist = CHUNK_RADIUS[quality.label.toLowerCase()] ?? 420
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _activeLen = active.length
  const info = useRef<{ chunk: ChunkData; detail: ChunkDetail }[]>([])

  useEffect(() => {
    const sorted = [...layout.chunks].sort(
      (a, b) => a.cx * a.cx + a.cz * a.cz - (b.cx * b.cx + b.cz * b.cz),
    )
    worldStatus.needed = sorted.filter((c) => Math.hypot(c.cx, c.cz) < 260).length
    let mounted = new Set<string>()
    const tick = () => {
      const p = camera.position
      const near = sorted
        .map((c) => ({ c, d: Math.hypot(c.cx - p.x, c.cz - p.z) }))
        .filter((o) => o.d < viewDist)
        .sort((a, b) => a.d - b.d)

      worldStatus.ticks++
      worldStatus.camX = Math.round(p.x)
      worldStatus.camZ = Math.round(p.z)
      worldStatus.inRange = near.length
      const previous = info.current
      const current = new Map(previous.map((e) => [e.chunk.key, e]))
      const next: { chunk: ChunkData; detail: ChunkDetail }[] = []
      let added = 0
      for (const { c, d } of near) {
        const prev = current.get(c.key)
        if (prev) {
          let detail = prev.detail
          if (detail === 'lo' && d < 210) detail = 'hi'
          else if (detail === 'hi' && d > 280) detail = 'lo'
          next.push({ chunk: c, detail })
        } else if (added < 4) {
          next.push({ chunk: c, detail: d < 240 ? 'hi' : 'lo' })
          added++
        }
      }
      // keep already-mounted far chunks until the queue catches up? no — unload them
      mounted = new Set(next.map((n) => n.chunk.key))
      worldStatus.loaded = mounted.size
      worldStatus.ready = worldStatus.loaded > 0
      info.current = next
      const changed =
        next.length !== previous.length ||
        next.some((n, i) => n.chunk.key !== previous[i]?.chunk.key || n.detail !== previous[i]?.detail)
      if (changed) setActive(next)
    }
    tick()
    const id = window.setInterval(tick, 220)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, viewDist])

  return (
    <group>
      {active.map(({ chunk, detail }) => (
        <Chunk key={chunk.key} chunk={chunk} detail={detail} />
      ))}
    </group>
  )
}

/* -------------------------------------------------------------- colliders ---- */

function StaticColliders() {
  const { world, rapier } = useRapier()
  useEffect(() => {
    const body = world.createRigidBody(rapier.RigidBodyDesc.fixed())
    const boxes = staticColliders()
    const colliders = boxes.map((b) => {
      const desc = rapier.ColliderDesc.cuboid(b.w / 2, b.h / 2, b.d / 2)
        .setTranslation(b.x, b.y, b.z)
        .setFriction(0.55)
        .setRestitution(0.05)
      if (b.rx) {
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(b.rx, 0, 0))
        desc.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
      }
      return world.createCollider(desc, body)
    })
    const ground = world.createCollider(
      rapier.ColliderDesc.cuboid(1000, 0.5, 1000).setTranslation(0, -0.5, 0).setFriction(0.95),
      body,
    )
    return () => {
      colliders.forEach((c) => world.removeCollider(c, false))
      world.removeCollider(ground, false)
      world.removeRigidBody(body)
    }
  }, [world, rapier])
  return null
}

/* ------------------------------------------------------------------- sky ---- */

function Sky() {
  const tex = useMemo(() => skyTexture(), [])
  const stars = useMemo(() => {
    const count = 700
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const y = 0.18 + Math.random() * 0.8
      const r = 1250
      const s = Math.sqrt(1 - y * y)
      positions[i * 3] = Math.cos(a) * s * r
      positions[i * 3 + 1] = y * r
      positions[i * 3 + 2] = Math.sin(a) * s * r
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return g
  }, [])
  return (
    <group>
      <mesh scale={[-1, 1, 1]} renderOrder={-10}>
        <sphereGeometry args={[1350, 32, 16]} />
        <meshBasicMaterial map={tex} side={THREE.BackSide} fog={false} depthWrite={false} color="#8f9ab4" />
      </mesh>
      <points geometry={stars}>
        <pointsMaterial color="#cfe3ff" size={1.6} sizeAttenuation={false} transparent opacity={0.55} fog={false} depthWrite={false} />
      </points>
      <mesh position={[-360, 420, -700]}>
        <sphereGeometry args={[26, 16, 16]} />
        <meshBasicMaterial color="#dbe7ff" fog={false} toneMapped={false} />
      </mesh>
      <sprite position={[-360, 420, -700]} scale={[220, 220, 1]}>
        <spriteMaterial color="#6f88c0" transparent opacity={0.22} depthWrite={false} fog={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  )
}

/* ------------------------------------------------------------------ city ---- */

export function City({ quality }: { quality: QualityPreset }) {
  return (
    <group>
      <Sky />
      <Ground />
      <Sidewalks />
      <ParkGround />
      <RoadMarkings />
      <Waterfront />
      <Chunks quality={quality} />
      <NeonSigns />
      <Billboards />
      <StreetLamps pools={quality.reflectPool} />
      <TrafficSignals />
      <Garages />
      <Bridge />
      <Tunnel />
      <TowerCrown />
      <NeonArch />
      <Stadium />
      <Monorail />
      <RadioMast />
      <FerrisWheel />
      <StaticColliders />
    </group>
  )
}
