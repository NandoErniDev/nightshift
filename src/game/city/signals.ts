/** Global traffic-signal state machine shared by the lights, AI cars and the minimap. */

export type SignalPhase = 'ns' | 'nsAmber' | 'ew' | 'ewAmber'

export const signal = {
  phase: 'ns' as SignalPhase,
  timer: 0,
  nsGreen: 10,
  ewGreen: 9,
  amber: 2.4,
}

export function updateSignals(dt: number) {
  signal.timer += dt
  const phase = signal.phase
  const limit = phase === 'ns' ? signal.nsGreen : phase === 'ew' ? signal.ewGreen : signal.amber
  if (signal.timer >= limit) {
    signal.timer = 0
    signal.phase =
      phase === 'ns' ? 'nsAmber' : phase === 'nsAmber' ? 'ew' : phase === 'ew' ? 'ewAmber' : 'ns'
  }
}

export function greenFor(axis: 'x' | 'z') {
  return axis === 'z' ? signal.phase === 'ns' : signal.phase === 'ew'
}
export function amberFor(axis: 'x' | 'z') {
  return axis === 'z' ? signal.phase === 'nsAmber' : signal.phase === 'ewAmber'
}
export function signalColor(axis: 'x' | 'z'): 'red' | 'amber' | 'green' {
  if (greenFor(axis)) return 'green'
  if (amberFor(axis)) return 'amber'
  return 'red'
}
