import { Suspense, useEffect, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Physics, useRapier } from '@react-three/rapier'
import { QUALITY, getVehicle } from './game/config'
import { defaultCustomization, useStore } from './game/state'
import { attachInput } from './game/input'
import { events } from './game/events'
import { weather } from './game/world/weather'
import { City } from './game/city/City'
import { Atmosphere, Post, Rain } from './game/world/World'
import { Pedestrians, Traffic } from './game/traffic/Traffic'
import { PlayerVehicle } from './game/vehicle/Vehicle'
import { CameraRig, type CameraMode } from './game/vehicle/CameraRig'
import { ShowcaseCamera, ShowcaseCar } from './game/Showcase'
import { Gates } from './game/gameplay/Gates'
import { GameDirector } from './game/gameplay/GameDirector'
import { Hud } from './game/ui/Hud'
import { Intro } from './game/ui/Intro'
import { Garage } from './game/ui/Garage'
import { Loading, Modes, Pause, Results, SettingsScreen } from './game/ui/Screens'
import { audio } from './game/audio/AudioEngine'
import { player } from './game/player'
import { session } from './game/gameplay/session'
import { telemetry } from './game/input'
import { worldStatus } from './game/worldStatus'

const CAM_ORDER: CameraMode[] = ['chase', 'far', 'hood']

function DebugBridge() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const rapierCtx = useRapier()
  useEffect(() => {
    const ns = (window as unknown as { __ns: Record<string, unknown> }).__ns ?? {}
    ns.gl = gl
    ns.scene = scene
    ns.camera = camera
    ns.useStore = useStore
    ns.world = rapierCtx.world
    ns.rapier = rapierCtx.rapier
    ns.player = player
    ns.session = session
    ns.telemetry = telemetry
    ns.worldStatus = worldStatus
    ;(window as unknown as { __ns: Record<string, unknown> }).__ns = ns
  }, [gl, scene, camera, rapierCtx])
  return null
}

export default function App() {
  const screen = useStore((s) => s.screen)
  const settings = useStore((s) => s.settings)
  const vehicleId = useStore((s) => s.vehicleId)
  const runId = useStore((s) => s.runId)
  const savedCustom = useStore((s) => s.progress.customization[vehicleId])
  const quality = QUALITY[settings.quality]
  const def = getVehicle(vehicleId)
  const custom = savedCustom ?? defaultCustomization(def.paint)
  const worldActive = screen === 'playing' || screen === 'paused' || screen === 'results'
  const racing = screen === 'playing' || screen === 'paused'
  const [dprScale, setDprScale] = useState(1)

  // Adaptive resolution: if the machine cannot hold a smooth frame rate, step the
  // pixel ratio down instead of dropping frames. Climbs back when there is headroom.
  useEffect(() => {
    let frames = 0
    let last = performance.now()
    let slow = 0
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      frames++
      const now = performance.now()
      if (now - last < 1800) return
      const fps = (frames * 1000) / (now - last)
      frames = 0
      last = now
      if (fps < 40) {
        slow++
        if (slow >= 2) {
          slow = 0
          setDprScale((s) => Math.max(0.55, Math.round((s - 0.08) * 100) / 100))
        }
      } else {
        slow = 0
        if (fps > 56) setDprScale((s) => Math.min(1, Math.round((s + 0.04) * 100) / 100))
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => attachInput(), [])



  useEffect(() => {
    const un = events.on('camera', () => {
      const s = useStore.getState()
      const i = CAM_ORDER.indexOf(s.settings.camera)
      s.setSettings({ camera: CAM_ORDER[(i + 1) % CAM_ORDER.length] })
    })
    return un
  }, [])

  useEffect(() => {
    const a = audio()
    a.setVolume(settings.volume)
    a.setMusic(settings.music)
  }, [settings.volume, settings.music])

  useEffect(() => {
    weather.targetRain = settings.rain ? 0.72 : 0
  }, [settings.rain])

  useEffect(() => {
    const first = () => {
      audio().init()
      window.removeEventListener('pointerdown', first)
    }
    window.addEventListener('pointerdown', first)
    return () => window.removeEventListener('pointerdown', first)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useStore.getState()
      if (e.code === 'Escape') {
        if (s.screen === 'playing') s.setScreen('paused')
        else if (s.screen === 'paused') s.setScreen('playing')
        else if (s.screen === 'results') s.setScreen('modes')
        else if (s.screen === 'settings') s.setScreen('garage')
        else if (s.screen === 'modes' || s.screen === 'garage') s.setScreen('intro')
      }
      if (e.code === 'Enter' && s.screen === 'intro') {
        audio().init()
        s.setScreen('garage')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={`app q-${settings.quality}`}>
      <Canvas
        shadows={quality.shadows}
        dpr={quality.pixelRatio * dprScale}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false, depth: true }}
        camera={{ fov: 62, near: 0.08, far: 2400, position: [0, 10, 240] }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.12
          gl.setClearColor('#04060b')
        }}
      >
        <Suspense fallback={null}>
          <Physics gravity={[0, -18.5, 0]} timeStep={1 / 60} paused={screen === 'paused'}>
            <DebugBridge />
            <Atmosphere quality={quality} />
            <City quality={quality} />
            <Traffic count={quality.trafficCars} paused={screen === 'paused'} />
            <Pedestrians count={quality.pedestrians} />
            <Rain quality={quality} />
            {worldActive && (
              <PlayerVehicle
                key={runId}
                def={def}
                paint={custom.paint}
                customization={custom}
                quality={quality}
                active={screen === 'playing'}
                paused={screen !== 'playing'}
              />
            )}
            {worldActive && <CameraRig mode={settings.camera} paused={screen === 'paused'} />}
            {!worldActive && <ShowcaseCamera screen={screen} />}
            {screen === 'garage' && <ShowcaseCar def={def} custom={custom} />}
            <Gates />
            <GameDirector racing={racing} />
          </Physics>
          <Post quality={quality} enabled={settings.bloom && screen !== 'intro'} />
        </Suspense>
      </Canvas>

      <div className="scanlines" />
      <div className="vignette" />

      {screen === 'playing' && <Hud quality={quality} />}
      {screen === 'intro' && <Intro />}
      {screen === 'garage' && <Garage />}
      {screen === 'modes' && <Modes />}
      {screen === 'settings' && <SettingsScreen />}
      {screen === 'paused' && <Pause />}
      {screen === 'results' && <Results />}
      <Loading />
    </div>
  )
}
