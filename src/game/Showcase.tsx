import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { getVehicle, WHEEL_STYLES, type VehicleDef } from './config'
import type { Customization, Screen } from './state'
import { CarMesh } from './vehicle/CarMesh'

export function ShowcaseCar({ def, custom }: { def: VehicleDef; custom: Customization }) {
  const group = useRef<THREE.Group>(null)
  const wheelStyle = WHEEL_STYLES.find((w) => w.id === custom.wheelStyle) ?? WHEEL_STYLES[0]
  useFrame((state) => {
    if (group.current) group.current.rotation.y = state.clock.elapsedTime * 0.22
  })
  return (
    <group position={[0, 0.59, 60]}>
      <group ref={group}>
        <CarMesh
          def={def}
          paint={custom.paint}
          rimColor={custom.rimColor}
          spokes={wheelStyle.spokes}
          tint={custom.tint}
          spoiler={custom.spoiler}
          underglow={custom.underglow}
          underglowColor={custom.underglowColor}
          wheelRadius={def.wheelRadius}
        />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.55, 0]}>
        <circleGeometry args={[3.1, 48]} />
        <meshBasicMaterial color={custom.underglowColor} transparent opacity={0.1} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <pointLight position={[3.4, 2.4, 3.6]} color="#bfe4ff" intensity={26} distance={16} decay={2} />
      <pointLight position={[-3.8, 1.8, -2.6]} color={custom.underglowColor} intensity={22} distance={14} decay={2} />
      <pointLight position={[0, 4.2, 0]} color="#ffffff" intensity={9} distance={10} decay={2} />
    </group>
  )
}

export function ShowcaseCamera({ screen }: { screen: Screen }) {
  const { camera } = useThree()
  const look = useMemo(() => new THREE.Vector3(0, 1.1, 60), [])
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    if (screen === 'intro') {
      const z = 300 - ((t * 9) % 520)
      camera.position.set(Math.sin(t * 0.16) * 26, 9.4 + Math.sin(t * 0.34) * 1.4, z)
      look.set(Math.sin(t * 0.12) * 10, 8.5, z - 90)
      camera.lookAt(look)
    } else {
      const a = t * 0.24
      const r = 8.6
      const target = new THREE.Vector3(Math.sin(a) * r, 2.1 + Math.sin(t * 0.6) * 0.18, 60 + Math.cos(a) * r)
      camera.position.lerp(target, 1 - Math.exp(-dt * 4))
      camera.lookAt(0, 1.05, 60)
    }
  })
  return null
}

export function useVehicleFor(id: string) {
  return getVehicle(id)
}
