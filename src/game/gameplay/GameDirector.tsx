import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useStore } from '../state'
import { endSession, setFinishHandler, startSession, updateSession, session } from './session'
import { telemetry } from '../input'
import { player } from '../player'
import { districtAt } from '../city/layout'

export function GameDirector({ racing }: { racing: boolean }) {
  const mode = useStore((s) => s.mode)
  const finishRun = useStore((s) => s.finishRun)
  const zoneClock = useRef(0)

  useEffect(() => {
    setFinishHandler((r) => finishRun(r))
    return () => setFinishHandler(null)
  }, [finishRun])

  useEffect(() => {
    if (racing) startSession(mode)
    else endSession()
  }, [racing, mode])

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt)
    const screen = useStore.getState().screen
    if (racing && screen === 'playing') updateSession(dt, false)
    zoneClock.current += dt
    if (zoneClock.current > 0.4) {
      zoneClock.current = 0
      const zone = districtAt(player.position.x, player.position.z)
      telemetry.zone = zone
    }
    if (session.mode === 'free' && telemetry.timerRunning) {
      telemetry.timer += dt
    }
  })

  return null
}
