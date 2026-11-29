import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Building, ChunkData, Tree } from './layout'
import { boxAt, facadeBox } from './geo'
import { cityMaterials } from './materials'

export type ChunkDetail = 'hi' | 'lo'

export interface ChunkMesh {
  key: string
  geometry: THREE.BufferGeometry
  material: THREE.Material
}

function withColor(geo: THREE.BufferGeometry, color: string) {
  const n = geo.attributes.position.count
  const arr = new Float32Array(n * 3)
  const c = new THREE.Color(color)
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r
    arr[i * 3 + 1] = c.g
    arr[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  return geo
}

function mergeList(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (!list.length) return null
  const merged = mergeGeometries(list as THREE.BufferGeometry[], false)
  list.forEach((g) => g.dispose())
  return merged
}

const CROWN_COLORS = ['#5fe8ff', '#ff4fd8', '#ffb347', '#9d7bff', '#68ffb0']

export function buildChunkMeshes(chunk: ChunkData, detail: ChunkDetail): ChunkMesh[] {
  const m = cityMaterials()
  const office: THREE.BufferGeometry[] = []
  const residential: THREE.BufferGeometry[] = []
  const industrial: THREE.BufferGeometry[] = []
  const roofs: THREE.BufferGeometry[] = []
  const crowns: THREE.BufferGeometry[] = []
  const antennas: THREE.BufferGeometry[] = []
  const trunk: THREE.BufferGeometry[] = []
  const canopy: THREE.BufferGeometry[] = []
  const parked: THREE.BufferGeometry[] = []

  const add = (b: Building) => {
    const g = facadeBox(b.w, b.h, b.d)
    g.translate(b.x, b.baseY + b.h / 2, b.z)
    const band = b.seed * 5
    if (b.variant === 'office') office.push(g)
    else if (b.variant === 'residential') residential.push(g)
    else industrial.push(g)

    if (detail === 'lo') return

    roofs.push(boxAt(b.w + 0.55, 0.45, b.d + 0.55, b.x, b.baseY + b.h + 0.12, b.z))
    if (b.rooftop) {
      const rw = b.w * (0.18 + b.seed * 0.18)
      const rd = b.d * (0.18 + (1 - b.seed) * 0.18)
      roofs.push(boxAt(rw, 1.3, rd, b.x + b.w * 0.2, b.baseY + b.h + 0.8, b.z - b.d * 0.22))
      if (b.seed > 0.55) roofs.push(boxAt(1.1, 2.2, 1.1, b.x - b.w * 0.24, b.baseY + b.h + 1.2, b.z + b.d * 0.2))
    }
    if (b.crown) {
      const color = CROWN_COLORS[Math.floor(band) % CROWN_COLORS.length]
      crowns.push(withColor(boxAt(b.w + 0.4, 0.5, b.d + 0.4, b.x, b.baseY + b.h - 0.35, b.z), color))
      crowns.push(withColor(boxAt(b.w * 0.55, 0.28, b.d * 0.55, b.x, b.baseY + b.h + 0.4, b.z), color))
    }
    if (b.antenna) {
      const top = b.baseY + b.h
      const mast = new THREE.CylinderGeometry(0.11, 0.16, 7, 5)
      mast.translate(b.x, top + 3.5, b.z)
      antennas.push(mast)
      const beacon = withColor(boxAt(0.5, 0.5, 0.5, b.x, top + 7.2, b.z), '#ff3b30')
      crowns.push(beacon)
    }
  }

  chunk.buildings.forEach(add)

  if (detail === 'hi') {
    for (const t of chunk.trees) {
      const tr = (t: Tree) => {
        const h = 3.2 * t.s
        const g = new THREE.CylinderGeometry(0.16 * t.s, 0.24 * t.s, h, 5)
        g.translate(t.x, h / 2, t.z)
        trunk.push(g)
        const c = new THREE.IcosahedronGeometry(1.9 * t.s, 0)
        c.scale(1, 0.85, 1)
        c.translate(t.x, h + 1.4 * t.s, t.z)
        canopy.push(c)
      }
      tr(t)
    }

    for (const p of chunk.parked) {
      const body = new THREE.BoxGeometry(1.85, 0.65, 4.2)
      body.rotateY(p.rot)
      body.translate(p.x, 0.5, p.z)
      parked.push(withColor(body, p.color))
      const cabin = new THREE.BoxGeometry(1.6, 0.5, 2.1)
      cabin.rotateY(p.rot)
      cabin.translate(p.x + Math.sin(p.rot) * 0.25, 1.02, p.z + Math.cos(p.rot) * 0.25)
      parked.push(withColor(cabin, '#0b1018'))
    }
  }

  const out: ChunkMesh[] = []
  const push = (key: string, geoms: THREE.BufferGeometry[], material: THREE.Material, usesColor = false) => {
    const geometry = mergeList(geoms)
    if (geometry) {
      if (usesColor && !geometry.attributes.color) withColor(geometry, '#ffffff')
      out.push({ key, geometry, material })
    }
  }

  push('office', office, m.facadeOffice)
  push('residential', residential, m.facadeResidential)
  push('industrial', industrial, m.facadeIndustrial)
  push('roof', roofs, m.roof)
  push('crown', crowns, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }))
  push('antenna', antennas, m.metal)
  push('trunk', trunk, m.trunk)
  push('canopy', canopy, m.canopy)
  push(
    'parked',
    parked,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.6, envMapIntensity: 1.2 }),
    true,
  )

  return out
}

export function Chunk({ chunk, detail }: { chunk: ChunkData; detail: ChunkDetail }) {
  const meshes = useMemo(() => buildChunkMeshes(chunk, detail), [chunk, detail])
  useEffect(() => {
    return () => meshes.forEach((mesh) => mesh.geometry.dispose())
  }, [meshes])
  return (
    <group>
      {meshes.map((mesh) => (
        <mesh key={mesh.key} geometry={mesh.geometry} material={mesh.material} receiveShadow frustumCulled />
      ))}
    </group>
  )
}
