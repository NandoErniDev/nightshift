import * as THREE from 'three'
import type { RapierRigidBody } from '@react-three/rapier'
import type { VehicleSim } from './vehicle/physics'

/** Shared handle to the live player vehicle, read by camera, gameplay and HUD. */
export const player = {
  body: null as RapierRigidBody | null,
  sim: null as VehicleSim | null,
  position: new THREE.Vector3(0, 0.9, 92),
  heading: 0,
  forward: new THREE.Vector3(0, 0, -1),
  speed: 0,
  crashedAt: 0,
  crashPower: 0,
  ready: false,
}
