import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { ROUTES, session } from './session'
import { useStore } from '../state'

export function Gates() {
  const mode = useStore((s) => s.mode)
  const screen = useStore((s) => s.screen)
  const gates = ROUTES[mode] ?? []
  const visible = screen === 'playing' || screen === 'paused'
  const activeMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#00e5ff', toneMapped: false }), [])
  const pendingMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#2b4a5a', toneMapped: false }), [])
  const passedMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#28ff9e', toneMapped: false }), [])
  const refs = useRef<(THREE.Group | null)[]>([])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    refs.current.forEach((g, i) => {
      if (!g) return
      const s = 1 + Math.sin(t * 2.4 + i) * 0.03
      g.scale.setScalar(s)
      g.rotation.z = Math.sin(t * 0.6 + i) * 0.06
      const ring = g.children[0] as THREE.Mesh
      if (ring) {
        ring.material =
          session.mode === 'speed'
            ? i === session.gateIndex
              ? activeMat
              : session.speeds.length > i
                ? passedMat
                : pendingMat
            : i === session.gateIndex
              ? activeMat
              : i < session.gateIndex
                ? passedMat
                : pendingMat
      }
    })
  })

  if (!visible || gates.length === 0) return null

  return (
    <group>
      {gates.map((gate, i) => (
        <group
          key={i}
          ref={(node) => {
            refs.current[i] = node
          }}
          position={[gate.x, 0, gate.z]}
          rotation={[0, gate.dir, 0]}
        >
          <mesh position={[0, 8.2, 0]}>
            <torusGeometry args={[8.4, 0.3, 8, 40]} />
            <primitive object={pendingMat} attach="material" />
          </mesh>
          <mesh position={[0, 8.2, 0]} rotation={[0, 0, 0]}>
            <ringGeometry args={[8.7, 9.1, 40, 1, 0, Math.PI]} />
            <meshBasicMaterial color="#00e5ff" transparent opacity={0.12} side={THREE.DoubleSide} toneMapped={false} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[8.4, 10.4, 40]} />
            <meshBasicMaterial color="#00e5ff" transparent opacity={0.16} side={THREE.DoubleSide} toneMapped={false} depthWrite={false} />
          </mesh>
          {gate.target && (
            <mesh position={[0, 16.4, 0]}>
              <planeGeometry args={[14, 3.6]} />
              <meshBasicMaterial color="#08131c" transparent opacity={0.55} toneMapped={false} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  )
}

export function GateLabels() {
  return null
}
