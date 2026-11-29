import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { layout } from './layout'
import { cityMaterials } from './materials'
import { mergeSafe } from './geo'
import { signal } from './signals'

/* ----------------------------------------------------------------- lamps ---- */

export function StreetLamps({ pools }: { pools: boolean }) {
  const m = cityMaterials()
  const lamps = useMemo(() => layout.chunks.flatMap((c) => c.lamps), [])

  const poleGeo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (const l of lamps) {
      const h = l.big ? 8.4 : 6.4
      const pole = new THREE.CylinderGeometry(0.13, 0.19, h, 6)
      pole.translate(l.x, h / 2, l.z)
      parts.push(pole)
      const arm = new THREE.BoxGeometry(0.22, 0.22, l.big ? 3.4 : 2.4)
      arm.rotateY(l.rot)
      arm.translate(l.x + Math.sin(l.rot + Math.PI / 2) * (l.big ? 1.5 : 1), h - 0.15, l.z + Math.cos(l.rot + Math.PI / 2) * (l.big ? 1.5 : 1))
      parts.push(arm)
    }
    return mergeSafe(parts)
  }, [lamps])

  const headGeo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (const l of lamps) {
      const h = l.big ? 8.4 : 6.4
      const reach = l.big ? 3 : 2.1
      const head = new THREE.BoxGeometry(0.62, 0.16, 1.15)
      head.rotateY(l.rot)
      head.translate(l.x + Math.sin(l.rot + Math.PI / 2) * reach, h - 0.26, l.z + Math.cos(l.rot + Math.PI / 2) * reach)
      parts.push(head)
    }
    return mergeSafe(parts)
  }, [lamps])

  useEffect(() => () => {
    poleGeo?.dispose()
    headGeo?.dispose()
  }, [poleGeo, headGeo])

  const poolMesh = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const mesh = poolMesh.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    lamps.forEach((l, i) => {
      const reach = l.big ? 3 : 2.1
      dummy.position.set(l.x + Math.sin(l.rot + Math.PI / 2) * reach, 0.055, l.z + Math.cos(l.rot + Math.PI / 2) * reach)
      dummy.rotation.set(-Math.PI / 2, 0, 0)
      const s = l.big ? 17 : 12
      dummy.scale.set(s, s, 1)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [lamps])

  return (
    <group>
      {poleGeo && <mesh geometry={poleGeo} material={m.metal} />}
      {headGeo && <mesh geometry={headGeo} material={m.warmBulb} />}
      {pools && (
        <instancedMesh ref={poolMesh} args={[undefined, undefined, lamps.length]} frustumCulled={false}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={m.pool.map as THREE.Texture}
            color="#ffcb85"
            transparent
            opacity={0.34}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </instancedMesh>
      )}
    </group>
  )
}

/* -------------------------------------------------------- traffic signals ---- */

const SIGNAL_INTERSECTIONS = layout.intersections.filter((i) => i.avenue || Math.abs(i.x) === 0 || Math.abs(i.z) === 0)

export function TrafficSignals() {
  const m = cityMaterials()
  const bulbs = useRef<THREE.InstancedMesh>(null)
  const headsRef = useRef<THREE.InstancedMesh>(null)
  const lastPhase = useRef('')

  const { headMatrices, bulbData } = useMemo(() => {
    const headMatrices: THREE.Matrix4[] = []
    const bulbData: { pos: THREE.Vector3; axis: 'x' | 'z'; index: number }[] = []
    const dummy = new THREE.Object3D()
    let index = 0
    for (const it of SIGNAL_INTERSECTIONS) {
      const ox = it.sizeX / 2 + 2.4
      const oz = it.sizeZ / 2 + 2.4
      const corners: { x: number; z: number; rot: number; axis: 'x' | 'z' }[] = [
        { x: it.x - ox, z: it.z - oz, rot: 0, axis: 'x' },
        { x: it.x + ox, z: it.z + oz, rot: Math.PI, axis: 'x' },
        { x: it.x + ox, z: it.z - oz, rot: Math.PI / 2, axis: 'z' },
        { x: it.x - ox, z: it.z + oz, rot: -Math.PI / 2, axis: 'z' },
      ]
      for (const c of corners) {
        dummy.position.set(c.x, 4.4, c.z)
        dummy.rotation.set(0, c.rot, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        headMatrices.push(dummy.matrix.clone())
        for (let b = 0; b < 3; b++) {
          bulbData.push({
            pos: new THREE.Vector3(c.x + Math.sin(c.rot) * 0.22, 5.0 - b * 0.42, c.z + Math.cos(c.rot) * 0.22),
            axis: c.axis,
            index: index++,
          })
        }
      }
    }
    return { headMatrices, bulbData }
  }, [])

  useEffect(() => {
    const heads = headsRef.current
    if (heads) {
      headMatrices.forEach((mat, i) => heads.setMatrixAt(i, mat))
      heads.instanceMatrix.needsUpdate = true
    }
  }, [headMatrices])

  const apply = () => {
    const mesh = bulbs.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const green = new THREE.Color('#35ff9a')
    const amber = new THREE.Color('#ffb52e')
    const red = new THREE.Color('#ff2b2b')
    const off = new THREE.Color('#0d1016')
    bulbData.forEach((b, i) => {
      dummy.position.copy(b.pos)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      const phase = b.axis === 'z' ? (signal.phase === 'ns' ? 'g' : signal.phase === 'nsAmber' ? 'a' : 'r') : signal.phase === 'ew' ? 'g' : signal.phase === 'ewAmber' ? 'a' : 'r'
      const lit = (phase === 'r' && b.index % 3 === 0) || (phase === 'a' && b.index % 3 === 1) || (phase === 'g' && b.index % 3 === 2)
      mesh.setColorAt(i, lit ? (phase === 'r' ? red : phase === 'a' ? amber : green) : off)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  useEffect(() => {
    apply()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useFrame(() => {
    if (lastPhase.current !== signal.phase) {
      lastPhase.current = signal.phase
      apply()
    }
  })

  return (
    <group>
      <instancedMesh ref={headsRef} args={[undefined, undefined, headMatrices.length]} frustumCulled>
        <boxGeometry args={[0.52, 1.42, 0.34]} />
        <meshStandardMaterial color="#0d1119" roughness={0.6} metalness={0.6} />
      </instancedMesh>
      <instancedMesh ref={bulbs} args={[undefined, undefined, bulbData.length]} frustumCulled>
        <sphereGeometry args={[0.15, 8, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {headMatrices.length > 0 && <SignalPoles count={SIGNAL_INTERSECTIONS.length} />}
    </group>
  )
}

function SignalPoles({ count }: { count: number }) {
  const m = cityMaterials()
  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (const it of SIGNAL_INTERSECTIONS) {
      const ox = it.sizeX / 2 + 2.4
      const oz = it.sizeZ / 2 + 2.4
      const pts = [
        [it.x - ox, it.z - oz],
        [it.x + ox, it.z + oz],
        [it.x + ox, it.z - oz],
        [it.x - ox, it.z + oz],
      ]
      for (const [x, z] of pts) {
        const pole = new THREE.CylinderGeometry(0.11, 0.14, 5.0, 5)
        pole.translate(x, 2.5, z)
        parts.push(pole)
      }
    }
    return mergeSafe(parts)
  }, [count])
  if (!geo) return null
  return <mesh geometry={geo} material={m.metal} />
}
