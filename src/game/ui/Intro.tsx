import { useEffect, useState } from 'react'
import { getVehicle, VEHICLES } from '../config'
import { rankFromXp, useStore } from '../state'
import { worldStatus } from '../worldStatus'
import { getVehicleAudio } from '../audio/AudioEngine'
import { clockString } from '../world/weather'

export function Intro() {
  const setScreen = useStore((s) => s.setScreen)
  const progress = useStore((s) => s.progress)
  const vehicleId = useStore((s) => s.vehicleId)
  const setVehicle = useStore((s) => s.setVehicle)
  const startRun = useStore((s) => s.startRun)
  const def = getVehicle(vehicleId)
  const { rank, progress: rp } = rankFromXp(progress.xp)
  const [loaded, setLoaded] = useState(0)
  const [time, setTime] = useState(clockString())

  useEffect(() => {
    const id = window.setInterval(() => {
      setLoaded(Math.min(1, worldStatus.loaded / Math.max(1, worldStatus.needed)))
      setTime(clockString())
    }, 260)
    return () => window.clearInterval(id)
  }, [])

  const enter = () => {
    getVehicleAudio().init()
    getVehicleAudio().playUi('select')
    setScreen('garage')
  }

  return (
    <div className="screen intro">
      <div className="intro-vignette" />
      <div className="intro-grain" />
      <header className="intro-top">
        <div className="brand-mark">
          NIGHT<span>SHIFT</span>
        </div>
        <div className="intro-top-meta">
          <span className="live-dot" /> LIVE · SECTOR 07 · {time}
        </div>
      </header>

      <div className="intro-side">
        <span>OPEN CITY</span>
        <span>NIGHT DRIVE</span>
        <span>VOL. 01</span>
      </div>

      <main className="intro-main">
        <div className="intro-kicker">ARCADE DRIVING · AFTER DARK</div>
        <h1>
          The city never
          <br />
          <em>sleeps.</em>
        </h1>
        <p className="intro-lede">
          Wet asphalt, neon haze and forty kilometres of road. Four cars, five disciplines and an
          entire metropolis to lose yourself in.
        </p>

        <div className="intro-actions">
          <button className="btn primary" onClick={enter}>
            <span>Enter Garage</span>
            <b>↗</b>
          </button>
          <button
            className="btn ghost"
            onClick={() => {
              getVehicleAudio().init()
              startRun('free')
            }}
          >
            <span>Free Drive</span>
          </button>
        </div>

        <div className="intro-load">
          <div className="intro-load-label">
            <span>CITY STREAMING</span>
            <b>{Math.round(loaded * 100)}%</b>
          </div>
          <div className="intro-load-bar">
            <i style={{ width: `${Math.max(4, loaded * 100)}%` }} />
          </div>
        </div>
      </main>

      <footer className="intro-footer">
        <div className="intro-stat">
          <span>DRIVER RANK</span>
          <strong>{String(rank).padStart(2, '0')}</strong>
          <div className="rank-bar">
            <i style={{ width: `${rp * 100}%` }} />
          </div>
        </div>
        <div className="intro-stat">
          <span>CREDITS</span>
          <strong>{progress.credits.toLocaleString()}</strong>
        </div>
        <div className="intro-stat">
          <span>FEATURED</span>
          <strong className="small">{def.name}</strong>
          <div className="intro-switch">
            {VEHICLES.map((v) => (
              <button
                key={v.id}
                className={v.id === vehicleId ? 'on' : ''}
                onClick={() => setVehicle(v.id)}
                aria-label={v.name}
              >
                <i style={{ background: v.paint }} />
              </button>
            ))}
          </div>
        </div>
        <div className="intro-keys">
          WASD drive · SPACE handbrake · C camera · R reset · ESC pause
        </div>
      </footer>
    </div>
  )
}
