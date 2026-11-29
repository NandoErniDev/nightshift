/** Tiny mutable status object shared between the 3D scene and the loading UI. */
export const worldStatus = {
  needed: 1,
  loaded: 0,
  ready: false,
  camX: 0,
  camZ: 0,
  inRange: 0,
  ticks: 0,
}

export function worldReady() {
  worldStatus.ready = true
}
