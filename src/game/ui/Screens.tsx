import { useEffect, useState } from 'react'
import { MODES, QUALITY, getVehicle, type ModeId, type QualityLevel } from '../config'
import { defaultSettings, getCustomization, rankFromXp, useStore } from '../state'
import { worldStatus } from '../worldStatus'
import { getVehicleAudio } from '../audio/AudioEngine'
import { session } from '../gameplay/session'
import { player } from '../player'
import { audio } from '../audio/AudioEngine'

/* ----------------------------------------------------------------- modes ---- */

const BEST_KEY: Record<string, string> = {
  time: 'bestTimeTrial',
  checkpoint: 'bestCheckpoint',
  drift: 'bestDrift',
  speed: 'bestSpeed',
}

function bestFor(mode: ModeId, p: ReturnType<typeof useStore.getState>['progress']) {
  if (mode === 'time') return p.bestTimeTrial ? fmtTime(p.bestTimeTrial) : '—'
  if (mode === 'checkpoint') return p.bestCheckpoint ? fmtTime(p.bestCheckpoint) : '—'
  if (mode === 'drift') return p.bestDrift ? `${p.bestDrift.toLocaleString()} PTS` : '—'
  if (mode === 'speed') return p.bestSpeed ? `${Math.round(p.bestSpeed)} KM/H` : '—'
  return 'OPEN'
}

const fmtTime = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`

export function Modes() {
  const setScreen = useStore((s) => s.setScreen)
  const startRun = useStore((s) => s.startRun)
  const progress = useStore((s) => s.progress)
  const vehicleId = useStore((s) => s.vehicleId)
  const def = getVehicle(vehicleId)
  const [hover, setHover] = useState<ModeId | null>(null)

  return (
    <div className="screen modes">
      <header className="modes-top">
        <div className="brand-mark small">
          NIGHT<span>SHIFT</span>
        </div>
        <div className="garage-crumbs">SELECT EVENT / {def.name}</div>
        <div className="garage-credits">
          <span>RANK</span> {rankFromXp(progress.xp).rank.toString().padStart(2, '0')}
        </div>
      </header>

      <main className="modes-main">
        <h2 className="modes-title">
          Tonight&apos;s <em>events</em>
        </h2>
        <div className="modes-grid">
          {MODES.map((m, i) => (
            <button
              key={m.id}
              className={`mode-card ${hover === m.id ? 'hover' : ''}`}
              onMouseEnter={() => {
                setHover(m.id)
                getVehicleAudio().playUi('hover')
              }}
              onMouseLeave={() => setHover(null)}
              onClick={() => {
                audio().init()
                audio().playUi('select')
                startRun(m.id)
              }}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="mode-index">{String(i + 1).padStart(2, '0')}</div>
              <div className="mode-tag">{m.tag}</div>
              <div className="mode-name">{m.name}</div>
              <p>{m.blurb}</p>
              <div className="mode-detail">{m.detail}</div>
              <div className="mode-best">
                <span>BEST</span>
                {bestFor(m.id, progress)}
              </div>
              <div className="mode-cta">START ↗</div>
            </button>
          ))}
        </div>
      </main>

      <footer className="modes-footer">
        <button className="btn ghost" onClick={() => setScreen('garage')}>
          ← Garage
        </button>
        <div className="modes-note">Every event saves your best run locally. Credits unlock nothing but pride.</div>
        <button className="btn ghost" onClick={() => setScreen('settings')}>
          Settings
        </button>
      </footer>
    </div>
  )
}

/* -------------------------------------------------------------- settings ---- */

export function SettingsScreen() {
  const settings = useStore((s) => s.settings)
  const setSettings = useStore((s) => s.setSettings)
  const resetSettings = useStore((s) => s.resetSettings)
  const resetProgress = useStore((s) => s.resetProgress)
  const setScreen = useStore((s) => s.setScreen)
  const [confirm, setConfirm] = useState(false)

  return (
    <div className="screen settings">
      <header className="modes-top">
        <div className="brand-mark small">
          NIGHT<span>SHIFT</span>
        </div>
        <div className="garage-crumbs">SYSTEM / SETTINGS</div>
        <div className="garage-credits" />
      </header>
      <main className="settings-main">
        <h2 className="modes-title">
          Tune the <em>machine</em>
        </h2>
        <div className="settings-grid">
          <section className="settings-panel">
            <div className="panel-title">GRAPHICS</div>
            <div className="set-row">
              <label>QUALITY PRESET</label>
              <div className="seg">
                {(['low', 'medium', 'high'] as QualityLevel[]).map((q) => (
                  <button
                    key={q}
                    className={settings.quality === q ? 'on' : ''}
                    onClick={() => setSettings({ quality: q })}
                  >
                    {QUALITY[q].label}
                  </button>
                ))}
              </div>
            </div>
            <p className="set-note">
              LOW disables shadows and bloom and thins out traffic. HIGH pushes 1.5× pixel ratio,
              2048² shadows and 48 AI cars.
            </p>
            <div className="set-row">
              <label>BLOOM</label>
              <button className={`toggle ${settings.bloom ? 'on' : ''}`} onClick={() => setSettings({ bloom: !settings.bloom })}>
                <i />
              </button>
            </div>
            <div className="set-row">
              <label>RAIN</label>
              <button className={`toggle ${settings.rain ? 'on' : ''}`} onClick={() => setSettings({ rain: !settings.rain })}>
                <i />
              </button>
            </div>
            <div className="set-row">
              <label>CAMERA</label>
              <div className="seg">
                {(['chase', 'far', 'hood'] as const).map((c) => (
                  <button key={c} className={settings.camera === c ? 'on' : ''} onClick={() => setSettings({ camera: c })}>
                    {c === 'chase' ? 'CHASE' : c === 'far' ? 'CINEMA' : 'COCKPIT'}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="settings-panel">
            <div className="panel-title">AUDIO & INPUT</div>
            <div className="set-row">
              <label>MASTER VOLUME — {Math.round(settings.volume * 100)}</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={settings.volume}
                onChange={(e) => {
                  setSettings({ volume: Number(e.target.value) })
                  audio().setVolume(Number(e.target.value))
                }}
              />
            </div>
            <div className="set-row">
              <label>AMBIENT MUSIC</label>
              <button className={`toggle ${settings.music ? 'on' : ''}`} onClick={() => setSettings({ music: !settings.music })}>
                <i />
              </button>
            </div>
            <div className="set-row">
              <label>STEERING SENSITIVITY — {settings.steeringSensitivity.toFixed(2)}</label>
              <input
                type="range"
                min={0.5}
                max={1.5}
                step={0.05}
                value={settings.steeringSensitivity}
                onChange={(e) => setSettings({ steeringSensitivity: Number(e.target.value) })}
              />
            </div>
            <div className="set-row">
              <label>CONTROLS</label>
              <div className="key-list">
                <span>
                  <kbd>W</kbd>
                  <kbd>A</kbd>
                  <kbd>S</kbd>
                  <kbd>D</kbd> drive
                </span>
                <span>
                  <kbd>SPACE</kbd> handbrake
                </span>
                <span>
                  <kbd>C</kbd> camera
                </span>
                <span>
                  <kbd>R</kbd> reset
                </span>
                <span>
                  <kbd>ESC</kbd> pause
                </span>
                <span>Gamepad supported</span>
              </div>
            </div>
          </section>

          <section className="settings-panel">
            <div className="panel-title">DATA</div>
            <p className="set-note">
              Progress, best times and every paint choice are stored in this browser. Clearing data
              resets credits and records.
            </p>
            <div className="settings-actions">
              <button className="btn ghost small" onClick={resetSettings}>
                Reset settings
              </button>
              <button
                className={`btn small ${confirm ? 'danger' : 'ghost'}`}
                onClick={() => {
                  if (!confirm) return setConfirm(true)
                  resetProgress()
                  setConfirm(false)
                }}
              >
                {confirm ? 'Tap again to erase' : 'Erase progress'}
              </button>
            </div>
            <div className="panel-title" style={{ marginTop: 22 }}>
              CREDITS
            </div>
            <p className="set-note">
              NIGHTSHIFT — built with Three.js, React Three Fiber and Rapier. Procedural city,
              procedural audio, no external assets.
            </p>
          </section>
        </div>
      </main>
      <footer className="modes-footer">
        <button className="btn ghost" onClick={() => setScreen('garage')}>
          ← Back
        </button>
        <div className="modes-note">Settings apply instantly.</div>
        <span />
      </footer>
    </div>
  )
}

/* ----------------------------------------------------------------- pause ---- */

export function Pause() {
  const setScreen = useStore((s) => s.setScreen)
  const startRun = useStore((s) => s.startRun)
  const mode = useStore((s) => s.mode)
  const modeName = MODES.find((m) => m.id === mode)?.name
  return (
    <div className="screen pause">
      <div className="pause-panel">
        <div className="panel-title">SESSION PAUSED</div>
        <h2>{modeName}</h2>
        <div className="pause-stats">
          <div>
            <span>TIME</span>
            <strong>
              {Math.floor(telemetryTime() / 60)}:{(telemetryTime() % 60).toFixed(1).padStart(4, '0')}
            </strong>
          </div>
          <div>
            <span>SPEED</span>
            <strong>{Math.round(Math.abs(player.speed) * 3.6)} KM/H</strong>
          </div>
          <div>
            <span>DRIFT</span>
            <strong>{Math.round(session.score).toLocaleString()}</strong>
          </div>
        </div>
        <div className="pause-actions">
          <button className="btn primary" onClick={() => setScreen('playing')}>
            <span>Resume</span>
            <b>▶</b>
          </button>
          <button className="btn" onClick={() => startRun()}>
            Restart run
          </button>
          <button className="btn ghost" onClick={() => setScreen('garage')}>
            Return to garage
          </button>
          <button className="btn ghost" onClick={() => setScreen('settings')}>
            Settings
          </button>
          <button className="btn ghost small" onClick={() => setScreen('intro')}>
            Quit to title
          </button>
        </div>
      </div>
    </div>
  )
}

function telemetryTime() {
  return session.timer
}

/* --------------------------------------------------------------- results ---- */

export function Results() {
  const result = useStore((s) => s.result)
  const setScreen = useStore((s) => s.setScreen)
  const startRun = useStore((s) => s.startRun)
  const progress = useStore((s) => s.progress)
  if (!result) return null
  const { rank } = rankFromXp(progress.xp)
  return (
    <div className="screen results">
      <div className="results-panel">
        <div className={`results-badge ${result.success ? 'ok' : ''}`}>{result.success ? 'EVENT COMPLETE' : 'EVENT ENDED'}</div>
        <h2>{result.title}</h2>
        <div className="results-primary">
          <span>{result.primaryLabel}</span>
          <strong>{result.primary}</strong>
        </div>
        {result.secondary && (
          <div className="results-secondary">
            <span>{result.secondaryLabel}</span>
            <strong>{result.secondary}</strong>
          </div>
        )}
        {result.lines.filter((l) => !l.label.startsWith('__')).length > 0 && (
          <div className="results-lines">
            {result.lines.map((l) =>
              l.label.startsWith('__') ? null : (
                <div key={l.label}>
                  <span>{l.label}</span>
                  <b>{l.value}</b>
                </div>
              ),
            )}
          </div>
        )}
        <div className="results-rewards">
          <div>
            <span>CREDITS</span>
            <strong>+{result.creditsEarned.toLocaleString()}</strong>
          </div>
          <div>
            <span>XP</span>
            <strong>+{result.xpEarned.toLocaleString()}</strong>
          </div>
          <div>
            <span>RANK</span>
            <strong>{String(rank).padStart(2, '0')}</strong>
          </div>
        </div>
        <div className="results-actions">
          <button className="btn primary" onClick={() => startRun(result.mode)}>
            <span>Run it again</span>
            <b>↻</b>
          </button>
          <button className="btn" onClick={() => setScreen('modes')}>
            Other events
          </button>
          <button className="btn ghost" onClick={() => setScreen('garage')}>
            Garage
          </button>
        </div>
      </div>
    </div>
  )
}

/* --------------------------------------------------------------- loading ---- */

export function Loading() {
  const [pct, setPct] = useState(0)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    const id = window.setInterval(() => {
      const p = worldStatus.needed ? Math.min(1, worldStatus.loaded / worldStatus.needed) : 1
      setPct(p)
      if (p >= 1) {
        setGone(true)
        window.clearInterval(id)
      }
    }, 220)
    return () => window.clearInterval(id)
  }, [])
  if (gone) return null
  return (
    <div className={`boot-overlay ${pct >= 1 ? 'done' : ''}`}>
      <div className="boot-mark">
        NIGHT<span>SHIFT</span>
      </div>
      <div className="boot-bar">
        <i style={{ width: `${Math.max(6, pct * 100)}%` }} />
      </div>
      <div className="boot-note">streaming city chunks — {Math.round(pct * 100)}%</div>
    </div>
  )
}
