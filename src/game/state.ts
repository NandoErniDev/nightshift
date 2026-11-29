import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ModeId, QualityLevel, WheelStyleId } from './config'

export type Screen = 'intro' | 'garage' | 'modes' | 'settings' | 'playing' | 'paused' | 'results'

export interface Customization {
  paint: string
  wheelStyle: WheelStyleId
  rimColor: string
  spoiler: boolean
  underglow: boolean
  underglowColor: string
  tint: number
}

export interface Settings {
  quality: QualityLevel
  camera: 'chase' | 'hood' | 'far'
  volume: number
  music: boolean
  rain: boolean
  bloom: boolean
  showHudTips: boolean
  invertLook: boolean
  steeringSensitivity: number
}

export interface Progress {
  credits: number
  xp: number
  bestTimeTrial: number | null
  bestCheckpoint: number | null
  bestDrift: number
  bestSpeed: number
  runs: number
  ownedVehicles: string[]
  customization: Record<string, Customization>
}

export interface SessionResult {
  mode: ModeId
  title: string
  success: boolean
  primary: string
  primaryLabel: string
  secondary: string
  secondaryLabel: string
  creditsEarned: number
  xpEarned: number
  lines: { label: string; value: string }[]
}

export const defaultCustomization = (paint: string): Customization => ({
  paint,
  wheelStyle: 'sport',
  rimColor: '#d6dee8',
  spoiler: false,
  underglow: true,
  underglowColor: '#00e5ff',
  tint: 0.72,
})

export const defaultSettings: Settings = {
  quality: 'high',
  camera: 'chase',
  volume: 0.7,
  music: true,
  rain: true,
  bloom: true,
  showHudTips: true,
  invertLook: false,
  steeringSensitivity: 1,
}

interface Store {
  screen: Screen
  mode: ModeId
  vehicleId: string
  runId: number
  startRun: (mode?: ModeId) => void
  settings: Settings
  progress: Progress
  result: SessionResult | null
  showcaseVehicle: string | null
  setScreen: (s: Screen) => void
  setMode: (m: ModeId) => void
  setVehicle: (id: string) => void
  setSettings: (patch: Partial<Settings>) => void
  resetSettings: () => void
  customize: (vehicleId: string, patch: Partial<Customization>) => void
  finishRun: (r: SessionResult) => void
  resetProgress: () => void
}

const initialProgress: Progress = {
  credits: 2500,
  xp: 0,
  bestTimeTrial: null,
  bestCheckpoint: null,
  bestDrift: 0,
  bestSpeed: 0,
  runs: 0,
  ownedVehicles: ['vanta', 'kosei', 'bastion', 'meridian'],
  customization: {
    vanta: defaultCustomization('#18c8ff'),
    kosei: defaultCustomization('#ff2f6e'),
    bastion: defaultCustomization('#ff9d2e'),
    meridian: defaultCustomization('#c9f542'),
  },
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      screen: 'intro',
      mode: 'free',
      vehicleId: 'vanta',
      runId: 0,
      startRun: (mode) =>
        set((s) => ({ mode: mode ?? s.mode, runId: s.runId + 1, screen: 'playing', result: null })),
      settings: defaultSettings,
      progress: initialProgress,
      result: null,
      showcaseVehicle: null,
      setScreen: (screen) => set({ screen }),
      setMode: (mode) => set({ mode }),
      setVehicle: (vehicleId) => set({ vehicleId }),
      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      resetSettings: () => set({ settings: defaultSettings }),
      customize: (vehicleId, patch) =>
        set((s) => ({
          progress: {
            ...s.progress,
            customization: {
              ...s.progress.customization,
              [vehicleId]: {
                ...(s.progress.customization[vehicleId] ?? defaultCustomization('#18c8ff')),
                ...patch,
              },
            },
          },
        })),
      finishRun: (result) =>
        set((s) => {
          const p = s.progress
          const next: Progress = {
            ...p,
            credits: p.credits + result.creditsEarned,
            xp: p.xp + result.xpEarned,
            runs: p.runs + 1,
          }
          const n = result.lines.find((l) => l.label === '__time')
          if (result.mode === 'time') {
            const t = Number(n?.value ?? NaN)
            if (Number.isFinite(t) && result.success && (p.bestTimeTrial === null || t < p.bestTimeTrial))
              next.bestTimeTrial = t
          }
          if (result.mode === 'checkpoint') {
            const t = Number(n?.value ?? NaN)
            if (Number.isFinite(t) && result.success && (p.bestCheckpoint === null || t < p.bestCheckpoint))
              next.bestCheckpoint = t
          }
          if (result.mode === 'drift') {
            const sc = Number(result.primary.replace(/[^0-9]/g, ''))
            if (Number.isFinite(sc) && sc > p.bestDrift) next.bestDrift = sc
          }
          if (result.mode === 'speed') {
            const sp = Number(result.primary.replace(/[^0-9]/g, ''))
            if (Number.isFinite(sp) && sp > p.bestSpeed) next.bestSpeed = sp
          }
          return { progress: next, result, screen: 'results' }
        }),
      resetProgress: () => set({ progress: initialProgress }),
    }),
    {
      name: 'nightshift-save-v1',
      partialize: (s) => ({ settings: s.settings, progress: s.progress, vehicleId: s.vehicleId }),
    },
  ),
)

export const rankFromXp = (xp: number) => {
  const tiers = [0, 900, 2400, 4800, 8000, 13000, 20000, 30000]
  let rank = 1
  for (let i = 0; i < tiers.length; i++) if (xp >= tiers[i]) rank = i + 1
  const next = tiers[Math.min(rank, tiers.length - 1)] ?? tiers[tiers.length - 1]
  const prev = tiers[rank - 1] ?? 0
  return { rank, progress: Math.min(1, (xp - prev) / Math.max(1, next - prev)), next }
}

export const getCustomization = (id: string): Customization => {
  const p = useStore.getState().progress
  return p.customization[id] ?? defaultCustomization('#18c8ff')
}
