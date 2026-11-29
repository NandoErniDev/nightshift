import * as THREE from 'three'
import type { RapierRigidBody } from '@react-three/rapier'
import { wheelAnchorY, type VehicleDef } from '../config'

type AnyRapier = any
type AnyWorld = any

export interface WheelInfo {
  local: THREE.Vector3
  front: boolean
  driven: boolean
  spin: number
  steer: number
  suspLength: number
  contact: boolean
  slip: number
  compression: number
}

export interface DriveInput {
  throttle: number
  brake: number
  steer: number
  handbrake: boolean
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * Raycast-suspension vehicle built on a Rapier rigid body.
 * Four suspension rays, a per-wheel friction circle and a simple drivetrain give
 * real weight transfer, oversteer and handbrake slides — no teleporting the car.
 */
export class VehicleSim {
  def: VehicleDef
  body: RapierRigidBody
  world: AnyWorld
  rapier: AnyRapier
  wheels: WheelInfo[]
  steer = 0
  gear = 1
  rpm = 900
  speed = 0
  forwardSpeed = 0
  slipAngle = 0
  airborne = false
  lastImpact = 0
  crashImpulse = 0
  flipTimer = 0
  needsRecovery = false

  private pos = new THREE.Vector3()
  private q = new THREE.Quaternion()
  private vel = new THREE.Vector3()
  private angVel = new THREE.Vector3()
  private down = new THREE.Vector3()
  private fwd = new THREE.Vector3()
  private up = new THREE.Vector3()
  private tmp = new THREE.Vector3()
  private tmp2 = new THREE.Vector3()
  private anchor = new THREE.Vector3()
  private normal = new THREE.Vector3()
  private contact = new THREE.Vector3()
  private wf = new THREE.Vector3()
  private lat = new THREE.Vector3()
  private vPoint = new THREE.Vector3()
  private r = new THREE.Vector3()
  private prevSpeed = 0

  constructor(def: VehicleDef, body: RapierRigidBody, world: AnyWorld, rapier: AnyRapier) {
    this.def = def
    this.body = body
    this.world = world
    this.rapier = rapier
    const halfTrack = (def.wheelTrack / 2) * 0.94
    const halfBase = def.wheelBase / 2
    const anchorY = wheelAnchorY(def)
    const wheels: WheelInfo[] = []
    for (const z of [-halfBase, halfBase]) {
      for (const x of [-halfTrack, halfTrack]) {
        const front = z < 0
        wheels.push({
          local: new THREE.Vector3(x, anchorY, z),
          front,
          driven: def.drive === 'awd' || (!front && def.drive === 'rwd'),
          spin: 0,
          steer: 0,
          suspLength: def.suspensionRest + def.wheelRadius,
          contact: false,
          slip: 0,
          compression: 0,
        })
      }
    }
    this.wheels = wheels
  }

  private raycastDown(maxLen: number) {
    const ray = new this.rapier.Ray(this.anchor, this.down)
    const exclude = (c: AnyRapier) => {
      const parent = c.parent && c.parent()
      return !parent || parent.handle !== this.body.handle
    }
    const hit = this.world.castRayAndGetNormal(
      ray,
      maxLen,
      true,
      undefined,
      undefined,
      undefined,
      this.body,
      exclude,
    )
    if (!hit) return null
    const dist = hit.timeOfImpact ?? hit.toi ?? null
    if (dist === null || dist === undefined) return null
    const n = hit.normal
    return { dist: dist as number, normal: new THREE.Vector3(n.x, n.y, n.z) }
  }

  update(dt: number, input: DriveInput) {
    const def = this.def
    const body = this.body
    const t = body.translation()
    const rot = body.rotation()
    this.pos.set(t.x, t.y, t.z)
    this.q.set(rot.x, rot.y, rot.z, rot.w)
    const lv = body.linvel()
    this.vel.set(lv.x, lv.y, lv.z)
    const av = body.angvel()
    this.angVel.set(av.x, av.y, av.z)

    this.down.set(0, -1, 0).applyQuaternion(this.q)
    this.fwd.set(0, 0, -1).applyQuaternion(this.q)
    this.up.set(0, 1, 0).applyQuaternion(this.q)

    const speed = this.vel.length()
    this.speed = speed
    this.forwardSpeed = this.vel.dot(this.fwd)
    const kph = speed * 3.6

    /* ---------------------------------------------------------- steering --- */
    const speedFactor = clamp(speed / (def.topSpeed * 0.85), 0, 1)
    const maxSteer = def.maxSteer * (1 - def.steerFalloff * speedFactor)
    const target = input.steer * maxSteer
    const steerBlend = 1 - Math.exp(-def.steerRate * dt)
    this.steer = lerp(this.steer, target, steerBlend)
    if (input.handbrake) this.steer += input.steer * 0.035

    /* ----------------------------------------------------------- drivetrain */
    const reverse = input.brake > 0.1 && this.forwardSpeed < 1.5
    const throttle = input.throttle
    const drivenCount = this.wheels.filter((w) => w.driven).length || 1
    const engineFactor = clamp(1 - Math.pow(clamp(kph / (def.topSpeed * 3.6), 0, 1), 1.9) * 0.88, 0.08, 1)
    const perWheelDrive = reverse
      ? (-def.reverseForce * input.brake) / drivenCount
      : (def.engineForce * throttle * engineFactor) / drivenCount
    const gripMod = input.handbrake ? 0.92 : 1

    let totalSlip = 0
    let contacts = 0
    let totalLoad = 0

    for (const wheel of this.wheels) {
      wheel.steer = wheel.front ? this.steer : 0
      this.anchor.copy(wheel.local).applyQuaternion(this.q).add(this.pos)
      const maxLen = def.suspensionRest + def.wheelRadius + 0.2
      const hit = this.raycastDown(maxLen)
      wheel.contact = !!hit
      if (!hit) {
        wheel.suspLength = def.suspensionRest + def.wheelRadius
        wheel.compression = 0
        wheel.slip *= 0.9
        continue
      }
      this.normal.copy(hit.normal).normalize()
      // Ignore inside-out hits (ray starting inside geometry) — those would pin the car.
      if (this.normal.y < 0.25) {
        wheel.contact = false
        wheel.suspLength = def.suspensionRest + def.wheelRadius
        wheel.compression = 0
        continue
      }
      contacts++
      const suspLen = Math.max(0.02, hit.dist - def.wheelRadius)
      wheel.suspLength = suspLen
      const maxHang = def.suspensionRest + def.wheelRadius
      const compression = clamp(maxHang - hit.dist, 0, maxHang * 0.96)
      wheel.compression = compression / (def.suspensionRest + def.wheelRadius)
      this.contact.copy(this.down).multiplyScalar(hit.dist).add(this.anchor)

      this.r.copy(this.contact).sub(this.pos)
      this.vPoint.copy(this.angVel).cross(this.r).add(this.vel)
      const vNormal = this.vPoint.dot(this.normal)

      let spring = def.suspensionStiffness * compression - def.suspensionDamping * vNormal
      spring = clamp(spring, 0, def.suspensionStiffness * 0.6)
      totalLoad += spring

      // Contact-plane wheel basis. Only the front wheels steer, and a right-hand turn
      // is a negative rotation about the car's up axis. Previously the steer angle was
      // applied to the body direction *and* again to the front wheels, leaving the rear
      // wheels steered the wrong way — which inverted the yaw response (D turned left).
      const wheelForward = this.tmp2.copy(this.fwd)
      if (wheel.front) wheelForward.applyAxisAngle(this.up, -wheel.steer)
      this.wf.copy(wheelForward)
      this.wf.addScaledVector(this.normal, -this.wf.dot(this.normal))
      if (this.wf.lengthSq() < 1e-5) this.wf.copy(this.fwd)
      this.wf.normalize()
      this.lat.crossVectors(this.normal, this.wf).normalize()

      const vLong = this.vPoint.dot(this.wf)
      const vLat = this.vPoint.dot(this.lat)

      let mu = (wheel.front ? def.gripFront : def.gripRear) * gripMod
      if (input.handbrake && !wheel.front) mu *= def.handbrakeGrip
      // keep long slides alive instead of snapping to a stop
      if (!wheel.front && Math.abs(vLat) > 2.4) mu *= 1.06

      const load = Math.max(spring, 220)
      let fLong = 0
      if (wheel.driven) fLong += perWheelDrive
      if (input.brake > 0.05 && !reverse) {
        const brakeForce = def.brakeForce * input.brake * (input.handbrake && !wheel.front ? 1.15 : 1)
        fLong -= Math.sign(vLong || 1) * brakeForce * 0.5
      }
      if (input.handbrake && !wheel.front && !reverse) {
        fLong -= Math.sign(vLong || 1) * def.brakeForce * 0.35
      }
      fLong -= vLong * def.rolling * 0.5
      fLong = clamp(fLong, -mu * load, mu * load)

      const maxLat = Math.sqrt(Math.max(0, mu * mu * load * load - fLong * fLong))
      // Front axle slightly softer than the rear so the car understeers at the limit
      // instead of swapping ends — it used to rotate ~100°/s at 30 km/h.
      let fLat = -vLat * load * (wheel.front ? 1.35 : 1.75)
      if (input.handbrake && !wheel.front) fLat *= 0.3
      fLat = clamp(fLat, -maxLat, maxLat)
      totalSlip += Math.abs(vLat)

      wheel.slip = Math.abs(vLat)
      wheel.spin += (vLong / def.wheelRadius) * dt

      // Vertical + longitudinal load acts at the contact patch; the lateral force is
      // applied higher up (wheel centre) so cornering does not lever the car over.
      const fx = this.normal.x * spring + this.wf.x * fLong
      const fy = this.normal.y * spring + this.wf.y * fLong
      const fz = this.normal.z * spring + this.wf.z * fLong
      body.applyImpulseAtPoint({ x: fx * dt, y: fy * dt, z: fz * dt }, { x: this.contact.x, y: this.contact.y, z: this.contact.z }, true)
      if (fLat !== 0) {
        const hy = this.contact.y + def.wheelRadius * 0.9
        body.applyImpulseAtPoint(
          { x: this.lat.x * fLat * dt, y: this.lat.y * fLat * dt, z: this.lat.z * fLat * dt },
          { x: this.contact.x, y: hy, z: this.contact.z },
          true,
        )
      }
    }

    this.airborne = contacts === 0
    this.slipAngle = this.wheels.length ? totalSlip / this.wheels.length : 0

    /* ------------------------------------------------------------- aero ---- */
    if (speed > 0.5) {
      const drag = def.drag * speed * speed
      body.applyImpulse(
        { x: (-this.vel.x / speed) * drag * dt, y: (-this.vel.y / speed) * drag * 0.35 * dt, z: (-this.vel.z / speed) * drag * dt },
        true,
      )
      if (!this.airborne) {
        const df = def.downforce * speed * speed * 0.5
        body.applyImpulse({ x: -this.up.x * df * dt, y: -this.up.y * df * dt, z: -this.up.z * df * dt }, true)
      }
    }

    /* ------------------------------------------------- anti-flip / stability */
    const upright = this.up.y
    if (!this.airborne) {
      // roll resistance: always resist rotation about the car's own forward axis
      const rollRate = this.angVel.dot(this.fwd)
      const rollDamp = -rollRate * def.mass * 0.7 * dt
      body.applyTorqueImpulse(
        { x: this.fwd.x * rollDamp, y: this.fwd.y * rollDamp, z: this.fwd.z * rollDamp },
        true,
      )
      if (upright < 0.94) {
        const axis = this.tmp.crossVectors(this.up, this.tmp2.set(0, 1, 0))
        const strength = (0.94 - upright) * 34 * def.mass * dt
        body.applyTorqueImpulse({ x: axis.x * strength, y: axis.y * strength, z: axis.z * strength }, true)
      }
    }
    // flipped on the roof: give the driver the car back after a moment
    if (this.up.y < 0.12) this.flipTimer += dt
    else this.flipTimer = 0
    this.needsRecovery = this.flipTimer > 1.1
    // gentle yaw damping at very low speed so the car settles instead of jittering
    if (speed < 1.2 && input.throttle < 0.05) {
      body.applyTorqueImpulse({ x: -this.angVel.x * 0.4 * dt, y: -this.angVel.y * 0.4 * dt, z: -this.angVel.z * 0.4 * dt }, true)
    }

    /* ------------------------------------------------------- gearbox / rpm -- */
    const kmh = Math.abs(this.forwardSpeed) * 3.6
    const tops = def.gearTopSpeed
    let gear = 1
    for (let i = 0; i < tops.length; i++) if (kmh < tops[i]) { gear = i + 1; break }
    else gear = tops.length
    this.gear = reverse ? -1 : gear
    const lo = gear === 1 ? 0 : tops[gear - 2]
    const hi = tops[gear - 1] ?? def.topSpeed * 3.6
    const inGear = clamp((kmh - lo) / Math.max(1, hi - lo), 0, 1)
    this.rpm = 900 + inGear * 6400 + (input.throttle > 0.1 ? 220 : 0)
    if (reverse) this.rpm = 900 + kmh * 60

    // impact detection for audio / camera shake
    const drop = this.prevSpeed - speed
    if (drop > 7 && this.lastImpact > 0.35) {
      this.crashImpulse = drop
      this.lastImpact = 0
    }
    this.lastImpact += dt
    this.prevSpeed = speed
    void totalLoad
  }

  reset(position: THREE.Vector3, heading: number) {
    const body = this.body
    body.setTranslation({ x: position.x, y: position.y, z: position.z }, true)
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, heading, 0))
    body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true)
    body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    this.steer = 0
    this.wheels.forEach((w) => {
      w.spin = 0
      w.slip = 0
    })
  }

  worldPosition() {
    const t = this.body.translation()
    return this.tmp.set(t.x, t.y, t.z).clone()
  }
}
