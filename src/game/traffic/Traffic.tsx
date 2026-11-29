import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useRapier, type RapierRigidBody } from '@react-three/rapier'
import { layout } from '../city/layout'
import { signalColor, updateSignals } from '../city/signals'
import { mulberry32 } from '../rng'
import { telemetry } from '../input'

interface Car {
  edge: number
  from: number
  to: number
  progress: number
  speed: number
  cruise: number
  lane: number
  color: THREE.Color
  pos: THREE.Vector3
  yaw: number
  braking: boolean
  holdTimer: number
  nextEdge: number | null
}

const SPAWNABLE = layout.trafficEdges.length
const COLORS = ['#2b3546', '#141922', '#4a2230', '#1d3a4a', '#3d3a32', '#243038', '#5a5f68', '#2a1f28', '#1b2a22']

export function Traffic({ count, paused }: { count: number; paused: boolean }) {
  const { world, rapier } = useRapier()
  const bodies = useRef<RapierRigidBody[]>([])
  const bodyMesh = useRef<THREE.InstancedMesh>(null)
  const cabinMesh = useRef<THREE.InstancedMesh>(null)
  const tailMesh = useRef<THREE.InstancedMesh>(null)
  const headMesh = useRef<THREE.InstancedMesh>(null)
  const carsRef = useRef<Car[]>([])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const lastHud = useRef(0)

  const cars = useMemo(() => {
    const rng = mulberry32(0x51ed0f)
    const list: Car[] = []
    for (let i = 0; i < 64; i++) {
      const edgeId = Math.floor(rng() * SPAWNABLE)
      const edge = layout.trafficEdges[edgeId]
      const forward = rng() > 0.5
      const from = forward ? edge.a : edge.b
      const to = forward ? edge.b : edge.a
      list.push({
        edge: edgeId,
        from,
        to,
        progress: rng(),
        speed: 0,
        cruise: 10 + rng() * 7,
        lane: edge.width * 0.26,
        color: new THREE.Color(COLORS[Math.floor(rng() * COLORS.length)]),
        pos: new THREE.Vector3(),
        yaw: 0,
        braking: false,
        holdTimer: 0,
        nextEdge: null,
      })
    }
    return list
  }, [])

  useEffect(() => {
    carsRef.current = cars
    const created: RapierRigidBody[] = []
    for (let i = 0; i < count; i++) {
      const body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased())
      world.createCollider(
        rapier.ColliderDesc.cuboid(0.95, 0.65, 2.2).setTranslation(0, 0.65, 0).setFriction(0.4).setRestitution(0.1),
        body,
      )
      created.push(body)
    }
    bodies.current = created
    return () => {
      created.forEach((b) => world.removeRigidBody(b))
      bodies.current = []
    }
  }, [cars, count, world, rapier])

  useEffect(() => {
    const mesh = bodyMesh.current
    if (!mesh) return
    for (let i = 0; i < count; i++) mesh.setColorAt(i, cars[i].color)
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [cars, count])

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt)
    if (!paused) updateSignals(dt)
    const active = carsRef.current.slice(0, count)

    for (let i = 0; i < active.length; i++) {
      const car = active[i]
      const edge = layout.trafficEdges[car.edge]
      const fromNode = layout.trafficNodes[car.from]
      const toNode = layout.trafficNodes[car.to]
      const dirX = toNode.x - fromNode.x
      const dirZ = toNode.z - fromNode.z
      const len = Math.max(1, Math.hypot(dirX, dirZ))
      const ux = dirX / len
      const uz = dirZ / len
      const axis = edge.axis
      const distToNode = (1 - car.progress) * len

      let target = car.cruise
      // signals
      const light = signalColor(axis)
      if (distToNode < 16 && light !== 'green') {
        if (light === 'amber' && distToNode < 7) target = car.cruise
        else target = Math.max(0, (distToNode - 3.5) * 1.4)
      }
      // car ahead on the same edge
      for (let j = 0; j < active.length; j++) {
        if (i === j) continue
        const other = active[j]
        if (other.edge !== car.edge || other.from !== car.from) continue
        const gap = (other.progress - car.progress) * len
        if (gap > 0 && gap < 12) target = Math.min(target, Math.max(0, (gap - 5) * 2.2))
      }
      // player proximity — yield rather than drive through
      const px = car.pos.x - telemetry.x
      const pz = car.pos.z - telemetry.z
      if (px * px + pz * pz < 64) target = Math.min(target, 4)

      const accel = target > car.speed ? 5.5 : 12
      car.speed += Math.max(-accel * dt, Math.min(accel * dt, target - car.speed))
      car.braking = target < car.speed - 0.4
      car.progress += (car.speed * dt) / len

      if (car.progress >= 1) {
        car.from = car.to
        // choose next edge
        const adj = layout.trafficAdjacency[car.to]
        const options = adj.filter((e) => e !== car.edge)
        const pool = options.length ? options : adj
        let chosen = pool[Math.floor(Math.random() * pool.length)]
        if (Math.random() < 0.68) {
          const straight = pool.find((e) => layout.trafficEdges[e].axis === axis)
          if (straight !== undefined) chosen = straight
        }
        if (chosen === undefined) {
          car.progress = 1
          car.speed = 0
          continue
        }
        const next = layout.trafficEdges[chosen]
        const nFrom = car.to
        const nTo = next.a === nFrom ? next.b : next.a
        car.edge = chosen
        car.from = nFrom
        car.to = nTo
        car.progress -= 1
        car.lane = next.width * 0.26
      }

      const e2 = layout.trafficEdges[car.edge]
      const n2a = layout.trafficNodes[car.from]
      const n2b = layout.trafficNodes[car.to]
      const dx = n2b.x - n2a.x
      const dz = n2b.z - n2a.z
      const l2 = Math.max(1, Math.hypot(dx, dz))
      const fx = dx / l2
      const fz = dz / l2
      // right-hand side of travel
      const rx = -fz
      const rz = fx
      const targetX = n2a.x + dx * car.progress + rx * car.lane
      const targetZ = n2a.z + dz * car.progress + rz * car.lane
      if (car.pos.lengthSq() === 0) car.pos.set(targetX, 0.05, targetZ)
      car.pos.x += (targetX - car.pos.x) * Math.min(1, dt * 7.5)
      car.pos.z += (targetZ - car.pos.z) * Math.min(1, dt * 7.5)
      const targetYaw = Math.atan2(-fx, -fz)
      let diff = targetYaw - car.yaw
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      car.yaw += diff * Math.min(1, dt * 6)
      void e2

      const body = bodies.current[i]
      if (body) {
        body.setNextKinematicTranslation({ x: car.pos.x, y: 0.05, z: car.pos.z })
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, car.yaw, 0))
        body.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
      }

      dummy.position.set(car.pos.x, 0, car.pos.z)
      dummy.rotation.set(0, car.yaw, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      bodyMesh.current?.setMatrixAt(i, dummy.matrix)
      const yawQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, car.yaw, 0))
      const offset = new THREE.Vector3(0, 0.95, 0.15).applyQuaternion(yawQ)
      dummy.position.set(car.pos.x + offset.x, 0.95, car.pos.z + offset.z)
      dummy.rotation.set(0, car.yaw, 0)
      dummy.updateMatrix()
      cabinMesh.current?.setMatrixAt(i, dummy.matrix)
      const tmpp = new THREE.Vector3(0, 0.62, 2.16).applyQuaternion(yawQ)
      dummy.position.set(car.pos.x + tmpp.x, 0.62, car.pos.z + tmpp.z)
      dummy.updateMatrix()
      tailMesh.current?.setMatrixAt(i, dummy.matrix)
      const hp = new THREE.Vector3(0, 0.58, -2.16).applyQuaternion(yawQ)
      dummy.position.set(car.pos.x + hp.x, 0.58, car.pos.z + hp.z)
      dummy.updateMatrix()
      headMesh.current?.setMatrixAt(i, dummy.matrix)
    }

    ;[bodyMesh, cabinMesh, tailMesh, headMesh].forEach((m) => {
      if (m.current) m.current.instanceMatrix.needsUpdate = true
    })

    if (performance.now() - lastHud.current > 240) {
      lastHud.current = performance.now()
      telemetry.traffic = active.map((c) => ({ x: c.pos.x, z: c.pos.z }))
    }
  })

  const m = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        vertexColors: true,
        roughness: 0.35,
        metalness: 0.55,
        envMapIntensity: 1.1,
      }),
    [],
  )

  return (
    <group>
      <instancedMesh ref={bodyMesh} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry args={[1.9, 0.72, 4.3]} />
        <primitive object={m} attach="material" />
      </instancedMesh>
      <instancedMesh ref={cabinMesh} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry args={[1.6, 0.55, 2.2]} />
        <meshStandardMaterial color="#080c12" roughness={0.12} metalness={0.7} envMapIntensity={1.6} />
      </instancedMesh>
      <instancedMesh ref={tailMesh} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry args={[1.7, 0.14, 0.08]} />
        <meshBasicMaterial color="#ff2a22" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={headMesh} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry args={[1.6, 0.14, 0.08]} />
        <meshBasicMaterial color="#eaf4ff" toneMapped={false} />
      </instancedMesh>
    </group>
  )
}

/* ------------------------------------------------------------- pedestrians ---- */

export function Pedestrians({ count }: { count: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const walkers = useMemo(() => {
    const rng = mulberry32(0x7ea5)
    const blocks = layout.blocks.filter((b) => b.kind !== 'water')
    return Array.from({ length: count }, () => {
      const b = blocks[Math.floor(rng() * blocks.length)]
      return {
        block: b,
        t: rng(),
        speed: 1.1 + rng() * 1.1,
        dir: rng() > 0.5 ? 1 : -1,
        scale: 0.9 + rng() * 0.18,
        phase: rng() * Math.PI * 2,
      }
    })
  }, [count])

  useFrame((state, rawDt) => {
    const dt = Math.min(0.05, rawDt)
    const m = mesh.current
    if (!m) return
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i]
      const b = w.block
      const inset = 3.4
      const x0 = b.x0 + inset
      const x1 = b.x1 - inset
      const z0 = b.z0 + inset
      const z1 = b.z1 - inset
      const perimeter = 2 * (x1 - x0) + 2 * (z1 - z0)
      w.t += (w.dir * w.speed * dt) / perimeter
      if (w.t > 1) w.t -= 1
      if (w.t < 0) w.t += 1
      let d = w.t * perimeter
      let x = x0
      let z = z0
      let yaw = 0
      const wSeg = x1 - x0
      const hSeg = z1 - z0
      if (d < wSeg) {
        x = x0 + d
        z = z0
        yaw = Math.PI / 2
      } else if ((d -= wSeg) < hSeg) {
        x = x1
        z = z0 + d
        yaw = 0
      } else if ((d -= hSeg) < wSeg) {
        x = x1 - d
        z = z1
        yaw = -Math.PI / 2
      } else {
        d -= wSeg
        x = x0
        z = z1 - d
        yaw = Math.PI
      }
      const bob = Math.abs(Math.sin(state.clock.elapsedTime * 3 + w.phase)) * 0.06
      dummy.position.set(x, 0.86 + bob, z)
      dummy.rotation.set(0, yaw * w.dir, 0)
      dummy.scale.setScalar(w.scale)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
      <capsuleGeometry args={[0.22, 0.95, 4, 8]} />
      <meshStandardMaterial color="#0c1018" roughness={0.85} metalness={0.15} />
    </instancedMesh>
  )
}

export function trafficCountForQuality(q: string) {
  return q === 'low' ? 18 : q === 'medium' ? 34 : 48
}
