/**
 * Keyboard + gamepad input, plus live telemetry read by the HUD without
 * triggering React re-renders.
 */

export const controls = {
  throttle: 0,
  brake: 0,
  steer: 0,
  handbrake: false,
  boost: false,
  cameraToggle: false,
  resetRequested: false,
  horn: false,
}

const keys = new Set<string>()

const updateKeys = () => {
  const up = keys.has('keyw') || keys.has('arrowup')
  const down = keys.has('keys') || keys.has('arrowdown')
  const left = keys.has('keya') || keys.has('arrowleft')
  const right = keys.has('keyd') || keys.has('arrowright')
  controls.throttle = up ? 1 : 0
  controls.brake = down ? 1 : 0
  controls.steer = (right ? 1 : 0) + (left ? -1 : 0)
  controls.handbrake = keys.has('space') || keys.has('shiftleft')
  controls.boost = keys.has('shiftleft') || keys.has('altleft')
}

let gamepadIndex: number | null = null

const pollGamepad = () => {
  const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []
  const pad = pads && (gamepadIndex !== null ? pads[gamepadIndex] : pads.find((p) => p && p.connected))
  if (!pad) return false
  gamepadIndex = pad.index
  const axis = pad.axes[0] ?? 0
  const dead = Math.abs(axis) < 0.12 ? 0 : axis
  const rt = pad.buttons[7]?.value ?? 0
  const lt = pad.buttons[6]?.value ?? 0
  if (dead !== 0) controls.steer = dead
  if (rt > 0.05 || pad.buttons[0]?.pressed) controls.throttle = Math.max(controls.throttle, rt || 1)
  if (lt > 0.05 || pad.buttons[2]?.pressed) controls.brake = Math.max(controls.brake, lt || 1)
  controls.handbrake = controls.handbrake || !!pad.buttons[1]?.pressed
  if (pad.buttons[3]?.pressed) controls.boost = true
  return true
}

export function attachInput() {
  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.code.toLowerCase()
    if (['space', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault()
    if (e.repeat) return
    keys.add(k)
    if (k === 'keyc') controls.cameraToggle = true
    if (k === 'keyr') controls.resetRequested = true
    if (k === 'keyh') controls.horn = true
    updateKeys()
  }
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code.toLowerCase())
    updateKeys()
  }
  const onBlur = () => {
    keys.clear()
    updateKeys()
  }
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  return () => {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('blur', onBlur)
  }
}

export function readGamepad() {
  if (pollGamepad()) {
    // pad values already merged above; keys still contribute throttle if held
    const up = keys.has('keyw')
    if (up) controls.throttle = 1
  }
}

export function resetTransientInput() {
  controls.cameraToggle = false
  controls.resetRequested = false
  controls.horn = false
}

/** Live driving telemetry — mutated at 60Hz, read imperatively by the HUD. */
export const telemetry = {
  speed: 0,
  speed01: 0,
  rpm: 900,
  gear: 'N',
  throttle: 0,
  brake: 0,
  steer: 0,
  driftScore: 0,
  driftCombo: 1,
  drifting: false,
  slip: 0,
  heading: 0,
  x: 0,
  z: 0,
  y: 0,
  velocityX: 0,
  velocityZ: 0,
  timer: 0,
  timerRunning: false,
  lap: 1,
  laps: 1,
  gate: 0,
  gates: 0,
  objective: '',
  subObjective: '',
  mode: 'free' as string,
  camera: 'chase' as string,
  fps: 60,
  rain: 0,
  quality: 'high' as string,
  zone: 'DOWNTOWN',
  best: null as number | null,
  message: '',
  messageTimer: 0,
  positions: [] as { x: number; z: number }[],
  gatesMarkers: [] as { x: number; z: number; active: boolean }[],
  traffic: [] as { x: number; z: number }[],
  targetSpeed: 0,
  banked: 0,
  comboTime: 0,
  progress: 0,
}

export function setMessage(msg: string, seconds = 2.2) {
  telemetry.message = msg
  telemetry.messageTimer = seconds
}
