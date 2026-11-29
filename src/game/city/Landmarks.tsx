import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeSafe } from './geo'
import { cityMaterials } from './materials'

const CONE_BEAM = '#bfe9ff'

/** NIGHTSHIFT TOWER crown: rotating searchlights + beacon. */
export function TowerCrown() {
  const group = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const m = cityMaterials()
  useFrame((state, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.32
    if (ring.current) {
      const t = state.clock.elapsedTime
      ring.current.scale.setScalar(1 + Math.sin(t * 2.1) * 0.02)
    }
  })
  return (
    <group position={[63.5, 196, 63.5]}>
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[18, 0.55, 8, 64]} />
        <meshBasicMaterial color="#6ff2ff" toneMapped={false} />
      </mesh>
      <mesh ref={ring} position={[0, 4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[11, 0.32, 6, 48]} />
        <meshBasicMaterial color="#ff5ce5" toneMapped={false} />
      </mesh>
      <mesh position={[0, 14, 0]}>
        <cylinderGeometry args={[0.4, 1.4, 26, 6]} />
        <meshStandardMaterial color="#1a2230" metalness={0.8} roughness={0.4} />
      </mesh>
      <mesh position={[0, 28, 0]}>
        <sphereGeometry args={[1.1, 10, 10]} />
        <meshBasicMaterial color="#ff3b30" toneMapped={false} />
      </mesh>
      <group ref={group}>
        {[0, Math.PI].map((a, i) => (
          <mesh key={i} rotation={[0, a, -0.62]} position={[0, 10, 0]}>
            <coneGeometry args={[9, 150, 20, 1, true]} />
            <meshBasicMaterial
              color={CONE_BEAM}
              transparent
              opacity={0.06}
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        ))}
        <mesh position={[0, 6, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[24, 26, 48]} />
          <meshBasicMaterial color="#3fd8ff" transparent opacity={0.28} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      </group>
      <pointLight position={[0, 4, 0]} color="#7fe9ff" intensity={900} distance={260} decay={2} />
    </group>
  )
}

/** Giant neon arch over the central avenue. */
export function NeonArch() {
  const m = cityMaterials()
  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (const sx of [-1, 1]) {
      const leg = new THREE.BoxGeometry(3.2, 11.4, 3.2)
      leg.translate(sx * 17, 5.7, 132)
      parts.push(leg)
    }
    const arch = new THREE.TorusGeometry(17, 0.72, 10, 48, Math.PI)
    arch.translate(0, 11.4, 132)
    parts.push(arch)
    const inner = new THREE.TorusGeometry(13.5, 0.22, 8, 40, Math.PI)
    inner.translate(0, 11.4, 132)
    parts.push(inner)
    return mergeSafe(parts)
  }, [])
  useEffect(() => () => geo?.dispose(), [geo])
  return (
    <group>
      {geo && <mesh geometry={geo} material={m.metal} />}
      <mesh position={[0, 11.4, 132]}>
        <torusGeometry args={[17.05, 0.24, 8, 48, Math.PI]} />
        <meshBasicMaterial color="#00e5ff" toneMapped={false} />
      </mesh>
      <mesh position={[0, 11.4, 132]}>
        <torusGeometry args={[13.5, 0.18, 8, 40, Math.PI]} />
        <meshBasicMaterial color="#ff2bd6" toneMapped={false} />
      </mesh>
      <pointLight position={[0, 24, 132]} color="#4fe7ff" intensity={220} distance={90} decay={2} />
    </group>
  )
}

export function Stadium() {
  const m = cityMaterials()
  const rim = useRef<THREE.Mesh>(null)
  useFrame((state) => {
    if (rim.current) {
      const mat = rim.current.material as THREE.MeshBasicMaterial
      mat.color.setHSL((state.clock.elapsedTime * 0.06) % 1, 0.9, 0.62)
    }
  })
  return (
    <group position={[176.5, 0, -176.5]}>
      <mesh position={[0, 8, 0]}>
        <cylinderGeometry args={[34, 36, 16, 32, 1, true]} />
        <meshStandardMaterial color="#161b24" roughness={0.8} metalness={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 16, 0]} scale={[1, 0.52, 1]}>
        <sphereGeometry args={[34, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#20262f" roughness={0.45} metalness={0.7} />
      </mesh>
      <mesh ref={rim} position={[0, 16.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[34.4, 0.55, 8, 64]} />
        <meshBasicMaterial color="#00e5ff" toneMapped={false} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4
        const x = Math.cos(a) * 40
        const z = Math.sin(a) * 40
        return (
          <group key={i} position={[x, 0, z]}>
            <mesh position={[0, 14, 0]}>
              <cylinderGeometry args={[0.5, 0.8, 28, 6]} />
              <meshStandardMaterial color="#242b36" metalness={0.8} roughness={0.4} />
            </mesh>
            <mesh position={[0, 28, 0]}>
              <boxGeometry args={[5, 1.6, 1]} />
              <meshBasicMaterial color="#fff4dc" toneMapped={false} />
            </mesh>
          </group>
        )
      })}
      <pointLight position={[0, 12, 0]} color="#9fd8ff" intensity={160} distance={120} decay={2} />
    </group>
  )
}

/** Elevated monorail with a moving train — the city keeps living without you. */
export function Monorail() {
  const m = cityMaterials()
  const train = useRef<THREE.Group>(null)
  const z = -240
  const y = 12.5
  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    parts.push(
      (() => {
        const g = new THREE.BoxGeometry(1120, 1.1, 3.6)
        g.translate(0, y, z)
        return g
      })(),
    )
    for (let x = -540; x <= 540; x += 46) {
      const p = new THREE.BoxGeometry(2.4, y - 1.6, 2.4)
      p.translate(x, (y - 1.6) / 2, z)
      parts.push(p)
      const cap = new THREE.BoxGeometry(5.5, 0.8, 4.2)
      cap.translate(x, y - 0.7, z)
      parts.push(cap)
    }
    return mergeSafe(parts)
  }, [])
  const lightGeo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (let x = -540; x <= 540; x += 24) {
      const g = new THREE.BoxGeometry(1.4, 0.14, 0.3)
      g.translate(x, y - 0.62, z + 1.9)
      parts.push(g)
    }
    return mergeSafe(parts)
  }, [])
  useEffect(() => () => {
    geo?.dispose()
    lightGeo?.dispose()
  }, [geo, lightGeo])
  useFrame((state) => {
    if (!train.current) return
    const t = (state.clock.elapsedTime * 24) % 1320
    train.current.position.x = -660 + t
  })
  return (
    <group>
      {geo && <mesh geometry={geo} material={m.concrete} />}
      {lightGeo && <mesh geometry={lightGeo} material={m.bulb} />}
      <group ref={train} position={[0, y + 1.9, z]}>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} position={[i * 15.5, 0, 0]}>
            <mesh>
              <boxGeometry args={[14.4, 3.2, 3.5]} />
              <meshStandardMaterial color="#d8e2ee" metalness={0.6} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.25, 1.82]}>
              <boxGeometry args={[12.6, 1.1, 0.08]} />
              <meshBasicMaterial color="#ffe7b0" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.25, -1.82]}>
              <boxGeometry args={[12.6, 1.1, 0.08]} />
              <meshBasicMaterial color="#ffe7b0" toneMapped={false} />
            </mesh>
          </group>
        ))}
        <pointLight position={[0, 1, 0]} color="#cfe8ff" intensity={50} distance={60} decay={2} />
      </group>
    </group>
  )
}

export function RadioMast() {
  const light = useRef<THREE.Mesh>(null)
  useFrame((state) => {
    if (light.current) {
      const on = Math.sin(state.clock.elapsedTime * 2.4) > 0
      ;(light.current.material as THREE.MeshBasicMaterial).color.set(on ? '#ff3b30' : '#3a0d0a')
    }
  })
  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (let i = 0; i < 6; i++) {
      const g = new THREE.CylinderGeometry(2.4 - i * 0.32, 2.9 - i * 0.32, 19, 4)
      g.translate(-420, 9.5 + i * 19, 330)
      parts.push(g)
    }
    for (let i = 0; i < 4; i++) {
      const g = new THREE.BoxGeometry(9 - i, 0.4, 0.4)
      g.translate(-420, 30 + i * 26, 330)
      parts.push(g)
    }
    return mergeSafe(parts)
  }, [])
  useEffect(() => () => geo?.dispose(), [geo])
  return (
    <group>
      {geo && <mesh geometry={geo} material={m_metal()} />}
      <mesh ref={light} position={[-420, 118, 330]}>
        <sphereGeometry args={[1.4, 8, 8]} />
        <meshBasicMaterial color="#ff3b30" toneMapped={false} />
      </mesh>
    </group>
  )
}

function m_metal() {
  return cityMaterials().metal
}

/** Waterfront landmark: a slowly turning observation wheel. */
export function FerrisWheel() {
  const wheel = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (wheel.current) wheel.current.rotation.z += dt * 0.06
  })
  const x = -240
  const z = 600
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 26, 0]} rotation={[0, 0, 0]}>
        <torusGeometry args={[26, 0.5, 8, 64]} />
        <meshStandardMaterial color="#2a3340" metalness={0.85} roughness={0.35} emissive="#134" emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[0, 26, 0]} rotation={[0, 0.12, 0]}>
        <torusGeometry args={[26, 0.5, 8, 64]} />
        <meshStandardMaterial color="#2a3340" metalness={0.85} roughness={0.35} />
      </mesh>
      <group ref={wheel} position={[0, 26, 0]}>
        {Array.from({ length: 16 }).map((_, i) => {
          const a = (i / 16) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 26, Math.sin(a) * 26, 0]}>
              <boxGeometry args={[1.1, 1.1, 3.4]} />
              <meshBasicMaterial color={i % 2 ? '#ff2bd6' : '#00e5ff'} toneMapped={false} />
            </mesh>
          )
        })}
        {Array.from({ length: 8 }).map((_, i) => {
          const a = (i / 8) * Math.PI * 2
          return (
            <mesh key={`s${i}`} position={[Math.cos(a) * 13, Math.sin(a) * 13, 0]} rotation={[0, 0, a]}>
              <boxGeometry args={[26, 0.18, 0.18]} />
              <meshStandardMaterial color="#3b4552" metalness={0.8} roughness={0.4} />
            </mesh>
          )
        })}
      </group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 9, 16, 0]} rotation={[0, 0, s * 0.32]}>
          <boxGeometry args={[1.1, 34, 1.1]} />
          <meshStandardMaterial color="#333c49" metalness={0.8} roughness={0.4} />
        </mesh>
      ))}
      <pointLight position={[0, 26, 0]} color="#ff5ce5" intensity={300} distance={140} decay={2} />
    </group>
  )
}
