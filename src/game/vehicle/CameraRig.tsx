import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { player } from '../player'
import { events } from '../events'
import { telemetry } from '../input'

export type CameraMode = 'chase' | 'far' | 'hood'

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)

export function CameraRig({ mode, paused }: { mode: CameraMode; paused: boolean }) {
  const { world, rapier } = useRapier()
  const { camera } = useThree()
  const look = useRef(new THREE.Vector3(0, 1.2, 60))
  const shake = useRef(0)
  const tmp = useMemo(() => ({
    pos: new THREE.Vector3(),
    desired: new THREE.Vector3(),
    target: new THREE.Vector3(),
    fwd: new THREE.Vector3(),
    up: new THREE.Vector3(),
    right: new THREE.Vector3(),
    dir: new THREE.Vector3(),
  }), [])

  useEffect(() => {
    const off = events.on('crash', (p) => {
      shake.current = Math.min(1.2, 0.35 + (p ?? 0.5))
    })
    return off
  }, [])

  useFrame((state, rawDt) => {
    const body = player.body
    if (!body) return
    const dt = Math.min(0.05, rawDt)
    const t = body.translation()
    const r = body.rotation()
    const q = new THREE.Quaternion(r.x, r.y, r.z, r.w)
    tmp.fwd.set(0, 0, -1).applyQuaternion(q)
    tmp.up.set(0, 1, 0).applyQuaternion(q)
    tmp.right.set(1, 0, 0).applyQuaternion(q)
    const speed = player.speed
    const s01 = clamp(speed / 75, 0, 1)
    player.position.set(t.x, t.y, t.z)

    telemetry.camera = mode
    if (mode === 'hood') {
      tmp.desired
        .set(0, 0.36, -0.45)
        .applyQuaternion(q)
        .add(player.position)
      tmp.target.copy(player.position).addScaledVector(tmp.fwd, 40).add(new THREE.Vector3(0, 0.35, 0))
      camera.position.lerp(tmp.desired, 1 - Math.exp(-dt * 22))
      look.current.lerp(tmp.target, 1 - Math.exp(-dt * 22))
    } else {
      const dist = (mode === 'far' ? 11.4 : 6.9) + s01 * (mode === 'far' ? 3.6 : 2.6)
      const height = (mode === 'far' ? 4.2 : 2.45) + s01 * 0.55
      tmp.desired
        .set(0, height, dist)
        .applyQuaternion(q)
        .add(player.position)
      tmp.desired.y = Math.max(0.55, tmp.desired.y)
      tmp.target.copy(player.position).addScaledVector(tmp.fwd, 6.5 + s01 * 5)
      tmp.target.y += 1.05

      // camera collision: pull in if a building is between the car and the camera.
      // A failed physics query must never take the frame down with it.
      tmp.dir.copy(tmp.desired).sub(tmp.target)
      const distToCam = tmp.dir.length()
      tmp.dir.normalize()
      try {
        const hit = world.castRay(
          new rapier.Ray(tmp.target, tmp.dir),
          distToCam,
          true,
          undefined,
          undefined,
          undefined,
          body,
        )
        const toi = hit ? ((hit as any).timeOfImpact ?? (hit as any).toi) : null
        if (typeof toi === 'number' && toi < distToCam) {
          tmp.desired.copy(tmp.target).addScaledVector(tmp.dir, Math.max(1.6, toi - 0.45))
        }
      } catch {
        /* camera stays at its desired spot */
      }

      const lag = mode === 'far' ? 3.6 : 6.4
      camera.position.lerp(tmp.desired, 1 - Math.exp(-dt * lag))
      look.current.lerp(tmp.target, 1 - Math.exp(-dt * 7))
    }

    // shake / rumble
    if (shake.current > 0.001) {
      const s = shake.current
      camera.position.x += (Math.random() - 0.5) * s * 0.5
      camera.position.y += (Math.random() - 0.5) * s * 0.35
      shake.current *= Math.exp(-dt * 5.5)
    }
    if (speed > 24 && mode !== 'hood') {
      const rumble = Math.min(0.035, (speed - 24) * 0.0009)
      camera.position.y += Math.sin(state.clock.elapsedTime * 42) * rumble
      camera.position.x += Math.cos(state.clock.elapsedTime * 37) * rumble * 0.6
    }

    camera.lookAt(look.current)
    if (mode !== 'hood') camera.rotateZ(-telemetry.steer * 0.035 * clamp(speed / 40, 0, 1))

    const targetFov = (mode === 'hood' ? 70 : mode === 'far' ? 60 : 63) + s01 * 11
    const cam = camera as THREE.PerspectiveCamera
    if (Math.abs(cam.fov - targetFov) > 0.05) {
      cam.fov += (targetFov - cam.fov) * (1 - Math.exp(-dt * 3))
      cam.updateProjectionMatrix()
    }
    void paused
  })

  return null
}
