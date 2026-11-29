import { useState } from 'react'
import { PAINTS, QUALITY, VEHICLES, WHEEL_STYLES, getVehicle } from '../config'
import { defaultCustomization, useStore } from '../state'
import { getVehicleAudio } from '../audio/AudioEngine'

const STAT_LABEL: Record<string, string> = {
  speed: 'TOP SPEED',
  accel: 'ACCELERATION',
  handling: 'HANDLING',
  weight: 'WEIGHT',
}

export function Garage() {
  const vehicleId = useStore((s) => s.vehicleId)
  const setVehicle = useStore((s) => s.setVehicle)
  const customize = useStore((s) => s.customize)
  const setScreen = useStore((s) => s.setScreen)
  const startRun = useStore((s) => s.startRun)
  const progress = useStore((s) => s.progress)
  const quality = useStore((s) => s.settings.quality)
  const def = getVehicle(vehicleId)
  const custom = progress.customization[vehicleId] ?? defaultCustomization(def.paint)
  const [tab, setTab] = useState<'paint' | 'wheels' | 'body'>('paint')
  const q = QUALITY[quality]

  return (
    <div className="screen garage">
      <header className="garage-top">
        <div className="brand-mark small">
          NIGHT<span>SHIFT</span>
        </div>
        <div className="garage-crumbs">GARAGE / {def.maker}</div>
        <div className="garage-credits">
          <span>CREDITS</span> {progress.credits.toLocaleString()}
        </div>
      </header>

      <aside className="garage-list">
        <div className="panel-title">YOUR CARS</div>
        {VEHICLES.map((v) => {
          const c = progress.customization[v.id] ?? defaultCustomization(v.paint)
          return (
            <button
              key={v.id}
              className={`car-row ${v.id === vehicleId ? 'active' : ''}`}
              onClick={() => {
                setVehicle(v.id)
                getVehicleAudio().playUi('hover')
              }}
            >
              <i style={{ background: c.paint }} />
              <div>
                <strong>{v.name}</strong>
                <span>{v.klass}</span>
              </div>
              <em>{Math.round(v.topSpeed * 3.6)}</em>
            </button>
          )
        })}
        <div className="garage-tip">
          <span>ENGINE</span> {def.drive === 'awd' ? 'ALL-WHEEL DRIVE' : 'REAR-WHEEL DRIVE'}
          <br />
          <span>MASS</span> {def.mass} KG
          <br />
          <span>GEARS</span> {def.gearTopSpeed.length}-SPEED
          <br />
          <span>GRAPHICS</span> {q.label}
        </div>
      </aside>

      <main className="garage-main">
        <div className="garage-hero">
          <div className="garage-hero-name">{def.name}</div>
          <div className="garage-hero-sub">
            {def.maker} · {def.klass}
          </div>
          <p className="garage-blurb">{def.blurb}</p>
        </div>
        <div className="garage-stats">
          {(['speed', 'accel', 'handling', 'weight'] as const).map((k) => (
            <div key={k} className="stat-row">
              <label>{STAT_LABEL[k]}</label>
              <div className="stat-track">
                <i style={{ width: `${(def.stats[k] / 10) * 100}%` }} />
                <b>{def.stats[k].toFixed(1)}</b>
              </div>
            </div>
          ))}
          <div className="garage-spec">
            <div>
              <span>TOP SPEED</span>
              <strong>{Math.round(def.topSpeed * 3.6)} KM/H</strong>
            </div>
            <div>
              <span>0 — 100</span>
              <strong>{def.zeroToHundred.toFixed(1)} S</strong>
            </div>
            <div>
              <span>POWER</span>
              <strong>{def.power} HP</strong>
            </div>
          </div>
        </div>
      </main>

      <aside className="garage-custom">
        <div className="panel-title">CUSTOMISE</div>
        <div className="tab-row">
          {(['paint', 'wheels', 'body'] as const).map((t) => (
            <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>

        {tab === 'paint' && (
          <div className="custom-block">
            <label>PAINT</label>
            <div className="swatches">
              {PAINTS.map((p) => (
                <button
                  key={p}
                  className={custom.paint === p ? 'on' : ''}
                  style={{ background: p }}
                  onClick={() => customize(vehicleId, { paint: p })}
                  aria-label={`paint ${p}`}
                />
              ))}
            </div>
            <label>UNDERGLOW COLOUR</label>
            <div className="swatches small">
              {['#00e5ff', '#ff2bd6', '#b6ff3c', '#ffb347', '#ffffff', '#7a5cff'].map((p) => (
                <button
                  key={p}
                  className={custom.underglowColor === p ? 'on' : ''}
                  style={{ background: p }}
                  onClick={() => customize(vehicleId, { underglowColor: p })}
                />
              ))}
            </div>
            <label>GLASS TINT — {Math.round(custom.tint * 100)}%</label>
            <input
              type="range"
              min={0.3}
              max={0.95}
              step={0.01}
              value={custom.tint}
              onChange={(e) => customize(vehicleId, { tint: Number(e.target.value) })}
            />
          </div>
        )}

        {tab === 'wheels' && (
          <div className="custom-block">
            <label>WHEEL STYLE</label>
            {WHEEL_STYLES.map((w) => (
              <button
                key={w.id}
                className={`option-row ${custom.wheelStyle === w.id ? 'on' : ''}`}
                onClick={() => customize(vehicleId, { wheelStyle: w.id })}
              >
                <span>{w.name}</span>
                <em>{w.spokes} SPOKE</em>
              </button>
            ))}
            <label>RIM FINISH</label>
            <div className="swatches small">
              {['#d6dee8', '#8d97a4', '#3a4350', '#c9a24a', '#1a1e26'].map((p) => (
                <button
                  key={p}
                  className={custom.rimColor === p ? 'on' : ''}
                  style={{ background: p }}
                  onClick={() => customize(vehicleId, { rimColor: p })}
                />
              ))}
            </div>
          </div>
        )}

        {tab === 'body' && (
          <div className="custom-block">
            <button
              className={`option-row ${custom.spoiler ? 'on' : ''}`}
              onClick={() => customize(vehicleId, { spoiler: !custom.spoiler })}
            >
              <span>REAR WING</span>
              <em>{custom.spoiler ? 'FITTED' : 'STOCK'}</em>
            </button>
            <button
              className={`option-row ${custom.underglow ? 'on' : ''}`}
              onClick={() => customize(vehicleId, { underglow: !custom.underglow })}
            >
              <span>UNDERGLOW</span>
              <em>{custom.underglow ? 'ON' : 'OFF'}</em>
            </button>
            <p className="custom-note">
              Cosmetic changes are stored locally for this car and applied the next time you take it
              out into the city.
            </p>
          </div>
        )}

        <div className="garage-actions">
          <button className="btn primary" onClick={() => setScreen('modes')}>
            <span>Choose Mode</span>
            <b>↗</b>
          </button>
          <button className="btn ghost" onClick={() => startRun('free')}>
            Free Drive
          </button>
          <button className="btn ghost small" onClick={() => setScreen('intro')}>
            Back
          </button>
        </div>
      </aside>
    </div>
  )
}
