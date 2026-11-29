import type { ModeId } from '../config'
import { telemetry, setMessage } from '../input'
import { player } from '../player'
import type { SessionResult } from '../state'
import { audio } from '../audio/AudioEngine'

export interface Gate {
  x: number
  z: number
  dir: number
  radius: number
  target?: number
}

const NORTH = 0
const EAST = -Math.PI / 2
const SOUTH = Math.PI
const WEST = Math.PI / 2

export const ROUTES: Record<ModeId, Gate[]> = {
  free: [],
  time: [
    { x: 0, z: -120, dir: NORTH, radius: 22 },
    { x: 0, z: -240, dir: NORTH, radius: 22 },
    { x: 120, z: -240, dir: EAST, radius: 20 },
    { x: 240, z: -240, dir: EAST, radius: 22 },
    { x: 240, z: -120, dir: SOUTH, radius: 22 },
    { x: 240, z: 0, dir: SOUTH, radius: 22 },
    { x: 120, z: 0, dir: WEST, radius: 20 },
    { x: 0, z: 0, dir: WEST, radius: 22 },
  ],
  checkpoint: [
    { x: 0, z: -120, dir: NORTH, radius: 22 },
    { x: 0, z: -360, dir: NORTH, radius: 22 },
    { x: 0, z: -480, dir: NORTH, radius: 22 },
    { x: -240, z: -480, dir: WEST, radius: 22 },
    { x: -480, z: -480, dir: WEST, radius: 22 },
    { x: -480, z: -240, dir: SOUTH, radius: 22 },
    { x: -480, z: 0, dir: SOUTH, radius: 22 },
    { x: -480, z: 240, dir: SOUTH, radius: 22 },
    { x: -240, z: 240, dir: EAST, radius: 22 },
    { x: 0, z: 240, dir: EAST, radius: 22 },
    { x: 240, z: 240, dir: EAST, radius: 22 },
    { x: 240, z: 120, dir: NORTH, radius: 24 },
  ],
  drift: [],
  speed: [
    // Traps sit on the long straights the city actually provides. The first one used to
    // stand 92 m from the start line demanding 140 km/h, which no car can reach from a
    // standing start — the run was unfinishable.
    { x: 0, z: -240, dir: NORTH, radius: 22, target: 110 },
    { x: 0, z: -360, dir: NORTH, radius: 22, target: 130 },
    { x: 0, z: -480, dir: NORTH, radius: 22, target: 145 },
  ],
}

export const RULES: Record<ModeId, { laps: number; limit: number; countdown: number; label: string }> = {
  free: { laps: 0, limit: 0, countdown: 1.6, label: 'FREE DRIVE' },
  time: { laps: 3, limit: 0, countdown: 3.4, label: 'TIME TRIAL' },
  checkpoint: { laps: 0, limit: 210, countdown: 3.4, label: 'CHECKPOINT RUN' },
  drift: { laps: 0, limit: 100, countdown: 3.4, label: 'DRIFT CHALLENGE' },
  speed: { laps: 0, limit: 0, countdown: 3.4, label: 'SPEED CHALLENGE' },
}

export type Phase = 'idle' | 'countdown' | 'running' | 'finished'

/** Drift Challenge clears at this score at the end of the 100 s run. */
export const DRIFT_GOAL = 5000

export const session = {
  mode: 'free' as ModeId,
  gates: [] as Gate[],
  phase: 'idle' as Phase,
  countdown: 0,
  timer: 0,
  lap: 1,
  laps: 0,
  gateIndex: 0,
  score: 0,
  combo: 1,
  driftTime: 0,
  bestLap: 0,
  lapStart: 0,
  lapTimes: [] as number[],
  speeds: [] as number[],
  success: false,
  startedAt: 0,
  finished: false,
  gateFlash: 0,
  wrongWay: 0,
  speedTarget: 0,
  driftBest: 0,
}

let finishHandler: ((r: SessionResult) => void) | null = null
export function setFinishHandler(fn: ((r: SessionResult) => void) | null) {
  finishHandler = fn
}

export function startSession(mode: ModeId) {
  const rules = RULES[mode]
  session.mode = mode
  session.gates = ROUTES[mode]
  session.phase = 'countdown'
  session.countdown = rules.countdown
  session.timer = 0
  session.lap = 1
  session.laps = rules.laps
  session.gateIndex = 0
  session.score = 0
  session.combo = 1
  session.driftTime = 0
  session.bestLap = 0
  session.lapStart = 0
  session.lapTimes = []
  session.speeds = []
  session.success = false
  session.finished = false
  session.gateFlash = 0
  session.speedTarget = session.gates[0]?.target ?? 0
  telemetry.mode = mode
  telemetry.timer = 0
  telemetry.timerRunning = false
  telemetry.lap = 1
  telemetry.laps = rules.laps
  telemetry.gate = 0
  telemetry.gates = session.gates.length
  telemetry.driftScore = 0
  telemetry.driftCombo = 1
  telemetry.mode = mode
  setMessage(rules.label, 2)
  audio().resume()
}

export function endSession() {
  session.phase = 'idle'
  session.gates = []
}

const dist2 = (ax: number, az: number, bx: number, bz: number) => {
  const dx = ax - bx
  const dz = az - bz
  return dx * dx + dz * dz
}

function finish(success: boolean) {
  session.phase = 'finished'
  session.success = success
  session.finished = true
  telemetry.timerRunning = false
  audio().playFinish()
  const result = buildResult()
  finishHandler?.(result)
}

function buildResult(): SessionResult {
  const mode = session.mode
  const kmh = Math.max(...session.speeds, 0)
  const minutes = Math.floor(session.timer / 60)
  const seconds = session.timer % 60
  const timeStr = `${minutes}:${seconds.toFixed(2).padStart(5, '0')}`
  const drift = Math.round(session.score)
  let credits = 250
  let xp = 180
  let title = 'RUN COMPLETE'
  let primary = timeStr
  let primaryLabel = 'TOTAL TIME'
  let secondary = ''
  let secondaryLabel = ''
  const lines: { label: string; value: string }[] = []

  if (mode === 'time') {
    title = session.success ? 'LAP RECORD SET' : 'TIME TRIAL'
    primary = timeStr
    primaryLabel = 'TOTAL'
    secondary = session.bestLap ? fmt(session.bestLap) : '—'
    secondaryLabel = 'BEST LAP'
    credits = Math.round(session.success ? 2400 : 600) + Math.max(0, Math.round(120000 / Math.max(40, session.timer)) - 400)
    xp = Math.round(credits * 0.6)
    lines.push({ label: 'LAP 1', value: fmt(session.lapTimes[0] ?? 0) })
    lines.push({ label: 'LAP 2', value: fmt(session.lapTimes[1] ?? 0) })
    lines.push({ label: 'LAP 3', value: fmt(session.lapTimes[2] ?? 0) })
    lines.push({ label: '__time', value: String(session.timer.toFixed(2)) })
  } else if (mode === 'checkpoint') {
    title = session.success ? 'ROUTE CLEARED' : 'TIME EXPIRED'
    primary = timeStr
    primaryLabel = 'ROUTE TIME'
    secondary = `${session.gateIndex} / ${session.gates.length}`
    secondaryLabel = 'GATES'
    credits = session.success ? 1800 + (session.gates.length - session.gateIndex) * 40 : 350
    xp = Math.round(credits * 0.6)
    lines.push({ label: '__time', value: String(session.timer.toFixed(2)) })
  } else if (mode === 'drift') {
    title = session.score > DRIFT_GOAL * 2 ? 'SLIDE KING' : 'DRIFT SETTLED'
    primary = `${drift.toLocaleString()}`
    primaryLabel = 'DRIFT POINTS'
    secondary = `${session.combo.toFixed(1)}×`
    secondaryLabel = 'LAST COMBO'
    credits = Math.round(drift / 6) + (drift > DRIFT_GOAL * 2 ? 900 : 200)
    xp = Math.round(credits * 0.65)
  } else if (mode === 'speed') {
    title = session.success ? 'SPEED RUN CLEAR' : 'SPEED CHALLENGE'
    // speeds[] is a rolling sample of the whole run, not the trap count
    primary = `${Math.min(session.gateIndex, session.gates.length)}/${session.gates.length}`
    primaryLabel = 'TRAPS CLEARED'
    secondary = `${Math.round(kmh)} KM/H`
    secondaryLabel = 'TOP SPEED'
    credits = session.success ? 1600 : 400
    xp = Math.round(credits * 0.6)
  } else {
    primary = `${Math.round(kmh)} KM/H`
    primaryLabel = 'TOP SPEED'
    secondary = `${(session.timer / 60).toFixed(1)} MIN`
    secondaryLabel = 'CITY TIME'
    credits = 200
    xp = 120
  }
  if (!session.success && (mode === 'time' || mode === 'checkpoint' || mode === 'speed')) credits = Math.round(credits * 0.5)

  return {
    mode,
    title,
    success: session.success,
    primary,
    primaryLabel,
    secondary,
    secondaryLabel,
    creditsEarned: credits,
    xpEarned: xp,
    lines,
  }
}

const fmt = (t: number) => {
  const m = Math.floor(t / 60)
  const s = t % 60
  return `${m}:${s.toFixed(2).padStart(5, '0')}`
}

export function updateSession(dt: number, paused: boolean) {
  if (session.phase === 'idle' || session.phase === 'finished') return
  session.gateFlash = Math.max(0, session.gateFlash - dt * 2)

  if (session.phase === 'countdown') {
    const prev = Math.ceil(session.countdown)
    session.countdown -= dt
    const now = Math.ceil(session.countdown)
    if (now !== prev && now > 0) audio().playCountdown(now)
    if (session.countdown <= 0) {
      session.phase = 'running'
      audio().playCountdown(0)
      setMessage('GO', 1.2)
      session.lapStart = 0
    }
    telemetry.timerRunning = false
    telemetry.timer = session.timer
    return
  }

  if (paused) return

  session.timer += dt
  const speed = Math.abs(player.speed) * 3.6
  session.speeds.push(speed)
  if (session.speeds.length > 600) session.speeds.shift()

  const rules = RULES[session.mode]

  if (rules.limit > 0 && session.mode !== 'drift') {
    const remaining = Math.max(0, rules.limit - session.timer)
    if (remaining <= 0) {
      finish(false)
      return
    }
  }

  /* ------------------------------------------------------------- gates ---- */
  if (session.gates.length) {
    const gate = session.gates[session.gateIndex]
    if (gate) {
      const d2 = dist2(player.position.x, player.position.z, gate.x, gate.z)
      const r = gate.radius
      if (d2 < r * r) {
        if (session.mode === 'speed') {
          if (speed >= (gate.target ?? 0)) {
            session.speeds.push(speed)
            session.gateIndex++
            session.gateFlash = 1
            audio().playGate()
            setMessage(`${Math.round(speed)} KM/H — TRAP CLEAR`, 1.8)
            if (session.gateIndex >= session.gates.length) {
              session.success = true
              finish(true)
              return
            }
            session.speedTarget = session.gates[session.gateIndex]?.target ?? 0
          } else if (session.gateFlash <= 0) {
            setMessage(`TOO SLOW — NEED ${gate.target} KM/H`, 1.6)
            session.gateFlash = 0.4
          }
        } else {
          session.gateIndex++
          session.gateFlash = 1
          audio().playGate()
          if (session.mode === 'time') {
            if (session.gateIndex >= session.gates.length) {
              session.gateIndex = 0
              const lapTime = session.timer - session.lapStart
              session.lapTimes.push(lapTime)
              if (!session.bestLap || lapTime < session.bestLap) session.bestLap = lapTime
              session.lapStart = session.timer
              if (session.lap >= session.laps) {
                session.success = true
                finish(true)
                return
              }
              session.lap++
              telemetry.lap = session.lap
              setMessage(`LAP ${session.lap} — ${fmt(lapTime)}`, 2.2)
            }
          } else if (session.mode === 'checkpoint') {
            if (session.gateIndex >= session.gates.length) {
              session.success = true
              finish(true)
              return
            }
            setMessage(`CHECKPOINT ${session.gateIndex}/${session.gates.length}`, 1.1)
          }
        }
      }
    }
    telemetry.gate = session.gateIndex
    telemetry.gates = session.gates.length
  }

  /* ------------------------------------------------------------- drift ---- */
  if (session.mode === 'drift') {
    const drifting = speed > 32 && player.sim ? player.sim.slipAngle > 1.7 && !player.sim.airborne : false
    if (drifting) {
      session.driftTime += dt
      session.combo = Math.min(8, 1 + Math.floor(session.driftTime * 0.8))
      session.score += (player.sim?.slipAngle ?? 0) * 34 * dt * session.combo
      if (session.score > session.driftBest) session.driftBest = session.score
      telemetry.drifting = true
    } else {
      session.driftTime = Math.max(0, session.driftTime - dt * 2.6)
      if (session.driftTime <= 0.3) session.combo = 1
      telemetry.drifting = false
    }
    telemetry.driftScore = session.score
    telemetry.driftCombo = session.combo
    if (rules.limit > 0 && session.timer >= rules.limit) {
      session.success = session.score >= DRIFT_GOAL
      finish(session.success)
      return
    }
  }

  /* ------------------------------------------------------------ hud text -- */
  telemetry.timer = session.mode === 'free' ? session.timer : rules.limit > 0 ? Math.max(0, rules.limit - session.timer) : session.timer
  telemetry.timerRunning = true
  telemetry.lap = session.lap
  telemetry.laps = session.laps

  if (session.mode === 'free') {
    telemetry.objective = 'FREE DRIVE'
    telemetry.subObjective = 'Explore the city — no limits'
  } else if (session.mode === 'time') {
    telemetry.objective = `LAP ${session.lap} / ${session.laps}`
    telemetry.subObjective = `GATE ${session.gateIndex + 1} / ${session.gates.length}`
  } else if (session.mode === 'checkpoint') {
    telemetry.objective = 'CHECKPOINT RUN'
    telemetry.subObjective = `NEXT GATE ${session.gateIndex + 1} / ${session.gates.length}`
  } else if (session.mode === 'drift') {
    telemetry.objective = 'DRIFT CHALLENGE'
    telemetry.subObjective = session.combo > 1 ? `${session.combo}× MULTIPLIER` : 'FIND A CORNER'
  } else if (session.mode === 'speed') {
    telemetry.objective = 'SPEED CHALLENGE'
    telemetry.subObjective = `TRAP ${Math.min(session.gateIndex + 1, session.gates.length)} / ${session.gates.length} · TARGET ${session.speedTarget} KM/H`
  }
  telemetry.targetSpeed = session.speedTarget
  telemetry.progress =
    session.mode === 'time' ? session.gateIndex / session.gates.length : session.gates.length ? session.gateIndex / session.gates.length : 0
  telemetry.banked = session.score
}

export function gateActive(index: number) {
  return index === session.gateIndex
}
export function gatePassed(index: number) {
  return index < session.gateIndex
}
