import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { CuboidCollider, RigidBody, useBeforePhysicsStep, useRapier, type RapierRigidBody } from '@react-three/rapier'
import { START, WHEEL_STYLES, type QualityPreset, type VehicleDef } from '../config'
import type { Customization } from '../state'
import { controls, telemetry } from '../input'
import { player } from '../player'
import { CarMesh } from './CarMesh'
import { VehicleSim } from './physics'
import { getVehicleAudio } from '../audio/AudioEngine'
import { events } from '../events'
import { snapToRoad } from '../city/layout'

interface Props {
  def: VehicleDef
  paint: string
  customization: Customization
  quality: QualityPreset
  active: boolean
  paused: boolean
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)

export function PlayerVehicle({ def, paint, customization, quality, active, paused }: Props) {
  const bodyRef = useRef<RapierRigidBody>(null)
  const steerRefs = useRef<(THREE.Group | null)[]>([])
  const spinRefs = useRef<(THREE.Group | null)[]>([])
  const { world, rapier } = useRapier()
  const simRef = useRef<VehicleSim | null>(null)
  const stuckRef = useRef(0)
  const { camera, scene } = useThree()
  const wheelStyle = WHEEL_STYLES.find((w) => w.id === customization.wheelStyle) ?? WHEEL_STYLES[0]

  const targets = useMemo(() => [new THREE.Object3D(), new THREE.Object3D()], [])
  const gate = useRef({ active, paused })
  gate.current.active = active
  gate.current.paused = paused

  // Forces are applied once per *physics* step, not once per rendered frame, so the
  // car behaves identically at 20 fps and at 144 fps.
  useBeforePhysicsStep((w) => {
    const sim = simRef.current
    if (!sim) return
    const g = gate.current
    const live = g.active && !g.paused
    sim.update(w.timestep, {
      throttle: live ? controls.throttle : 0,
      brake: live ? controls.brake : 0,
      steer: live ? controls.steer : 0,
      handbrake: live && controls.handbrake,
    })
  })

  const volume = def.width * def.height * def.length * 0.62
  const density = def.mass / volume

  useEffect(() => {
    const body = bodyRef.current
    if (!body) return
    const sim = new VehicleSim(def, body, world, rapier)
    simRef.current = sim
    player.body = body
    player.sim = sim
    player.ready = true
    return () => {
      player.body = null
      player.sim = null
      player.ready = false
      simRef.current = null
    }
  }, [def, world, rapier])

  useEffect(() => {
    const body = bodyRef.current
    if (!body || !active) return
    body.setTranslation({ x: START.position[0], y: START.position[1], z: START.position[2] }, true)
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, START.heading, 0))
    body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true)
    body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    body.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }, [active])

  const reset = () => {
    const sim = simRef.current
    if (!sim) return
    const t = sim.body.translation()
    const snap = snapToRoad(t.x, t.z)
    sim.reset(new THREE.Vector3(snap.x, 1.35, snap.z), snap.heading)
    telemetry.message = 'VEHICLE RESET'
    telemetry.messageTimer = 1.4
    events.emit('reset')
  }

  useFrame((state, rawDt) => {
    const sim = simRef.current
    const body = bodyRef.current
    if (!sim || !body) return
    const dt = Math.min(0.05, rawDt)
    const input = {
      throttle: paused || !active ? 0 : controls.throttle,
      brake: paused || !active ? 0 : controls.brake,
      steer: paused || !active ? 0 : controls.steer,
      handbrake: !paused && active && controls.handbrake,
    }
    if (active && !paused) {
      if (controls.resetRequested) {
        controls.resetRequested = false
        reset()
      }
      if (controls.cameraToggle) {
        controls.cameraToggle = false
        events.emit('camera')
      }
      controls.handbrake = controls.handbrake && input.handbrake
    }

    void dt
    void input
    // A car pinned against a kerb or wall with the throttle down cannot free itself;
    // hand it back to the player instead of leaving the run dead.
    if (active && !paused && controls.throttle > 0.5 && sim.speed < 0.7) stuckRef.current += dt
    else stuckRef.current = 0

    if (sim.needsRecovery || stuckRef.current > 3.5) {
      stuckRef.current = 0
      const t = body.translation()
      const snap = snapToRoad(t.x, t.z)
      sim.reset(new THREE.Vector3(snap.x, 1.35, snap.z), snap.heading)
      telemetry.message = 'RECOVERED'
      telemetry.messageTimer = 1.4
    }

    // wheel visuals
    for (let i = 0; i < 4; i++) {
      const w = sim.wheels[i]
      const steerGroup = steerRefs.current[i]
      const spinGroup = spinRefs.current[i]
      if (steerGroup) {
        steerGroup.position.y = w.local.y - w.suspLength
        // positive sim steer is a right-hand turn = negative yaw rotation
        steerGroup.rotation.y = -w.steer
      }
      if (spinGroup) spinGroup.rotation.x = w.spin
    }

    // telemetry -------------------------------------------------------------
    const t = body.translation()
    const r = body.rotation()
    const q = new THREE.Quaternion(r.x, r.y, r.z, r.w)
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q)
    player.position.set(t.x, t.y, t.z)
    player.heading = Math.atan2(fwd.x, fwd.z)
    player.forward.copy(fwd)
    player.speed = sim.speed

    telemetry.speed = Math.abs(sim.forwardSpeed) * 3.6
    telemetry.speed01 = clamp(telemetry.speed / (def.topSpeed * 3.6), 0, 1)
    telemetry.rpm = sim.rpm
    telemetry.gear = sim.gear === -1 ? 'R' : sim.speed < 1.5 && input.throttle < 0.05 ? 'N' : String(sim.gear)
    telemetry.throttle = input.throttle
    telemetry.brake = input.brake
    telemetry.steer = sim.steer / def.maxSteer
    telemetry.slip = sim.slipAngle
    telemetry.x = t.x
    telemetry.y = t.y
    telemetry.z = t.z
    telemetry.heading = Math.atan2(fwd.x, fwd.z)
    telemetry.quality = quality.label.toLowerCase()
    telemetry.positions = []

    if (sim.crashImpulse > 0) {
      player.crashPower = Math.min(1, sim.crashImpulse / 18)
      player.crashedAt = state.clock.elapsedTime
      events.emit('crash', player.crashPower)
      sim.crashImpulse = 0
    }

    const audio = getVehicleAudio()
    audio.update({
      rpm: sim.rpm,
      throttle: input.throttle,
      speed: sim.speed,
      slip: sim.slipAngle,
      handbrake: input.handbrake,
      active: active && !paused,
    })
    void scene
    void camera
  })

  const paintColor = customization.paint || paint

  return (
    <RigidBody
      ref={bodyRef}
      colliders={false}
      mass={def.mass}
      ccd
      canSleep={false}
      linearDamping={0.02}
      angularDamping={0.45}
      position={START.position as unknown as [number, number, number]}
      rotation={[0, START.heading, 0]}
    >
      <CuboidCollider
        args={[def.width / 2 - 0.08, def.height * 0.3, def.length / 2 - 0.12]}
        density={density}
        friction={0.32}
        restitution={0.12}
        position={[0, -0.02, 0]}
      />
      <group>
        <CarMesh
          def={def}
          paint={paintColor}
          rimColor={customization.rimColor}
          spokes={wheelStyle.spokes}
          tint={customization.tint}
          spoiler={customization.spoiler}
          underglow={customization.underglow}
          underglowColor={customization.underglowColor}
          steerRefs={steerRefs}
          spinRefs={spinRefs}
          wheelRadius={def.wheelRadius}
        />

        {/* headlight beams */}
        {targets.map((target, i) => (
          <group key={i}>
            <primitive object={target} position={[i === 0 ? -0.66 : 0.66, 0.1, -26]} />
            <spotLight
              position={[i === 0 ? -0.66 : 0.66, 0.28, -def.length / 2 + 0.1]}
              target={target}
              angle={0.44}
              penumbra={0.55}
              intensity={220}
              distance={70}
              decay={1.4}
              color="#dfefff"
            />
          </group>
        ))}
        {/* hero light: keeps the car readable against the night city */}
        <pointLight position={[0.35, 4.2, 1.5]} color="#b9d4ff" intensity={7.5} distance={11} decay={2} />
        {customization.underglow && quality.shadows && (
          <pointLight position={[0, -0.35, 0]} color={customization.underglowColor} intensity={9} distance={7} decay={2} />
        )}
      </group>
    </RigidBody>
  )
}
