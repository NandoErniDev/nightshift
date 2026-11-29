import { useEffect, useRef } from 'react'
import { MODES, type QualityPreset } from '../config'
import { telemetry } from '../input'
import { session } from '../gameplay/session'
import { useStore } from '../state'
import { clockString } from '../world/weather'
import { Minimap } from './Minimap'

const ARC_LENGTH = 2 * Math.PI * 78 * (268 / 360)

export function Hud({ quality }: { quality: QualityPreset }) {
  const mode = useStore((s) => s.mode)
  const settings = useStore((s) => s.settings)
  const modeName = MODES.find((m) => m.id === mode)?.name ?? 'FREE DRIVE'

  const speed = useRef<HTMLSpanElement>(null)
  const gear = useRef<HTMLDivElement>(null)
  const arc = useRef<SVGCircleElement>(null)
  const rpm = useRef<HTMLDivElement>(null)
  const timer = useRef<HTMLSpanElement>(null)
  const objective = useRef<HTMLDivElement>(null)
  const subObjective = useRef<HTMLDivElement>(null)
  const lap = useRef<HTMLDivElement>(null)
  const drift = useRef<HTMLDivElement>(null)
  const driftScore = useRef<HTMLSpanElement>(null)
  const driftCombo = useRef<HTMLSpanElement>(null)
  const message = useRef<HTMLDivElement>(null)
  const countdown = useRef<HTMLDivElement>(null)
  const zone = useRef<HTMLSpanElement>(null)
  const clock = useRef<HTMLSpanElement>(null)
  const progress = useRef<HTMLDivElement>(null)
  const targetBox = useRef<HTMLDivElement>(null)
  const targetSpeed = useRef<HTMLSpanElement>(null)
  const fps = useRef<HTMLSpanElement>(null)
  const hints = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let raf = 0
    let frames = 0
    let last = performance.now()
    let start = performance.now()
    const tick = () => {
      raf = requestAnimationFrame(tick)
      frames++
      const now = performance.now()
      if (now - last > 500) {
        if (fps.current) fps.current.textContent = `${Math.round((frames * 1000) / (now - last))}`
        frames = 0
        last = now
      }
      if (speed.current) speed.current.textContent = String(Math.round(telemetry.speed)).padStart(3, '0')
      if (gear.current) {
        gear.current.textContent = telemetry.gear
        gear.current.dataset.gear = telemetry.gear
      }
      if (arc.current) {
        const len = ARC_LENGTH * Math.min(1, telemetry.speed / 340)
        arc.current.style.strokeDasharray = `${len} ${ARC_LENGTH * 2}`
        arc.current.style.stroke = telemetry.speed > 260 ? '#ff3c68' : telemetry.speed > 180 ? '#ffb347' : '#35e6ff'
      }
      if (rpm.current) rpm.current.style.width = `${Math.min(100, ((telemetry.rpm - 800) / 6600) * 100)}%`
      if (timer.current) {
        const t = telemetry.timer
        const m = Math.floor(t / 60)
        const s = t % 60
        timer.current.textContent = `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`
        timer.current.classList.toggle('danger', telemetry.timerRunning && t < 15 && t > 0)
      }
      if (objective.current) objective.current.textContent = telemetry.objective
      if (subObjective.current) subObjective.current.textContent = telemetry.subObjective
      if (lap.current) lap.current.textContent = telemetry.laps > 0 ? `LAP ${telemetry.lap}/${telemetry.laps}` : ''
      if (lap.current) lap.current.style.opacity = telemetry.laps > 0 ? '1' : '0'
      if (drift.current) drift.current.classList.toggle('show', session.mode === 'drift' || telemetry.drifting)
      if (driftScore.current) driftScore.current.textContent = Math.round(telemetry.driftScore).toLocaleString()
      if (driftCombo.current) driftCombo.current.textContent = `${telemetry.driftCombo.toFixed(1)}×`
      if (message.current) {
        message.current.textContent = telemetry.message
        message.current.style.opacity = telemetry.messageTimer > 0 ? '1' : '0'
        telemetry.messageTimer = Math.max(0, telemetry.messageTimer - 1 / 60)
      }
      if (countdown.current) {
        const c = session.phase === 'countdown' ? Math.ceil(session.countdown) : 0
        if (c > 0) {
          countdown.current.textContent = String(c)
          countdown.current.style.opacity = '1'
          countdown.current.style.transform = `scale(${1.25 - (session.countdown % 1) * 0.25})`
        } else {
          countdown.current.style.opacity = '0'
        }
      }
      if (zone.current) zone.current.textContent = telemetry.zone
      if (clock.current) clock.current.textContent = clockString()
      if (progress.current) progress.current.style.width = `${Math.min(100, telemetry.progress * 100)}%`
      if (targetBox.current) targetBox.current.classList.toggle('show', session.mode === 'speed')
      if (targetSpeed.current) targetSpeed.current.textContent = String(telemetry.targetSpeed)
      if (hints.current && now - start > 11000) hints.current.style.opacity = '0'
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="hud">
      <div className="hud-top-left">
        <div className="hud-mode">
          <span className="hud-dot" />
          {modeName}
          <span className="hud-quality">{quality.label}</span>
        </div>
        <div className="hud-objective" ref={objective}>
          FREE DRIVE
        </div>
        <div className="hud-sub" ref={subObjective} />
        <div className="hud-timer-row">
          <span className="hud-timer" ref={timer}>
            00:00.0
          </span>
          <div className="hud-lap" ref={lap} />
        </div>
        <div className="hud-progress">
          <div className="hud-progress-fill" ref={progress} />
        </div>
      </div>

      <div className="hud-top-right">
        <Minimap />
        <div className="hud-meta">
          <span ref={zone}>DOWNTOWN</span>
          <span className="hud-clock" ref={clock}>
            22:36
          </span>
          <span className="hud-fps">
            <span ref={fps}>60</span> FPS
          </span>
        </div>
      </div>

      <div className="hud-target" ref={targetBox}>
        <span>TARGET</span>
        <strong>
          <span ref={targetSpeed}>0</span>
          <em>KM/H</em>
        </strong>
      </div>

      <div className="hud-drift" ref={drift}>
        <div className="hud-drift-label">DRIFT SCORE</div>
        <div className="hud-drift-score">
          <span ref={driftScore}>0</span>
        </div>
        <div className="hud-drift-combo">
          COMBO <span ref={driftCombo}>1.0×</span>
        </div>
      </div>

      <div className="hud-speed">
        <svg viewBox="0 0 200 200" className="speedo">
          <g transform="rotate(136 100 100)">
            <circle cx="100" cy="100" r="78" className="speedo-track" strokeDasharray="365 999" />
            <circle ref={arc} cx="100" cy="100" r="78" className="speedo-arc" />
            {Array.from({ length: 28 }).map((_, i) => {
              const a = (i / 27) * 268
              const rad = (a * Math.PI) / 180
              const r1 = i % 7 === 0 ? 62 : 66
              const r2 = 72
              return (
                <line
                  key={i}
                  x1={100 + Math.cos(rad) * r1}
                  y1={100 + Math.sin(rad) * r1}
                  x2={100 + Math.cos(rad) * r2}
                  y2={100 + Math.sin(rad) * r2}
                  className={i % 7 === 0 ? 'tick major' : 'tick'}
                />
              )
            })}
          </g>
        </svg>
        <div className="speedo-readout">
          <div className="speedo-gear" ref={gear} data-gear="N">
            N
          </div>
          <div className="speedo-value">
            <span ref={speed}>000</span>
          </div>
          <div className="speedo-unit">KM/H</div>
          <div className="rpm-bar">
            <div className="rpm-fill" ref={rpm} />
          </div>
        </div>
      </div>

      <div className="hud-message" ref={message} />
      <div className="hud-countdown" ref={countdown} />
      <div className="hud-hints" ref={hints}>
        <kbd>W</kbd>
        <kbd>A</kbd>
        <kbd>S</kbd>
        <kbd>D</kbd> drive
        <i />
        <kbd>SPACE</kbd> handbrake
        <i />
        <kbd>C</kbd> camera
        <i />
        <kbd>R</kbd> reset
        <i />
        <kbd>ESC</kbd> pause
        <i />
        <span className="hud-cam">{settings.camera.toUpperCase()} CAM</span>
      </div>
    </div>
  )
}
