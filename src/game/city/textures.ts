import * as THREE from 'three'
import type { FacadeVariant } from './layout'

/** Canvas-based texture factory — no external assets, everything generated at boot. */

const cache = new Map<string, THREE.Texture>()

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function toTexture(c: HTMLCanvasElement, repeat = true, colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = colorSpace
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

/* --------------------------------------------------------------- facades ---- */

interface FacadeStyle {
  wall: string
  wallAlt: string
  window: string
  mullion: string
  cols: number
  rows: number
  lit: number
  warm: number
  bandEvery: number
}

const STYLES: Record<FacadeVariant, FacadeStyle> = {
  office: {
    wall: '#141a24',
    wallAlt: '#0d131c',
    window: '#1d2b3c',
    mullion: '#2b3546',
    cols: 4,
    rows: 4,
    lit: 0.26,
    warm: 0.22,
    bandEvery: 4,
  },
  residential: {
    wall: '#1a1512',
    wallAlt: '#120f0d',
    window: '#2a1f16',
    mullion: '#3a2f26',
    cols: 3,
    rows: 4,
    lit: 0.42,
    warm: 0.82,
    bandEvery: 2,
  },
  industrial: {
    wall: '#15181c',
    wallAlt: '#0e1114',
    window: '#202a2e',
    mullion: '#252b31',
    cols: 2,
    rows: 2,
    lit: 0.12,
    warm: 0.5,
    bandEvery: 2,
  },
}

export function facadeTextures(variant: FacadeVariant) {
  const key = `facade-${variant}`
  if (cache.has(key)) return cache.get(key) as THREE.Texture

  const s = STYLES[variant]
  const W = 256
  const H = 512
  const albedo = canvas(W, H)
  const a = albedo.getContext('2d')!
  const glow = canvas(W, H)
  const g = glow.getContext('2d')!

  a.fillStyle = s.wall
  a.fillRect(0, 0, W, H)
  g.fillStyle = '#000000'
  g.fillRect(0, 0, W, H)

  const cellW = W / s.cols
  const cellH = H / s.rows
  for (let y = 0; y < s.rows; y++) {
    for (let x = 0; x < s.cols; x++) {
      const px = x * cellW
      const py = y * cellH
      const pad = cellW * 0.14
      const padY = cellH * 0.16
      // window recess
      a.fillStyle = s.window
      a.fillRect(px + pad, py + padY, cellW - pad * 2, cellH - padY * 2)
      // frame highlight
      a.strokeStyle = s.mullion
      a.lineWidth = 1.5
      a.strokeRect(px + pad, py + padY, cellW - pad * 2, cellH - padY * 2)

      const lit = Math.random() < s.lit
      if (lit) {
        const warm = Math.random() < s.warm
        const col = warm ? (Math.random() < 0.5 ? '#ffcf8f' : '#ffb367') : Math.random() < 0.5 ? '#a9d6ff' : '#7fb6ff'
        const alpha = 0.55 + Math.random() * 0.45
        g.globalAlpha = alpha
        g.fillStyle = col
        g.fillRect(px + pad, py + padY, cellW - pad * 2, cellH - padY * 2)
        g.globalAlpha = 1
        // interior hint: darker lower band
        g.fillStyle = 'rgba(0,0,0,0.35)'
        g.fillRect(px + pad, py + cellH - padY - cellH * 0.09, cellW - pad * 2, cellH * 0.09)
      }
    }
    // slab band
    if (y % s.bandEvery === 0) {
      a.fillStyle = s.wallAlt
      a.fillRect(0, y * cellH, W, cellH * 0.08)
    }
  }

  // grime
  for (let i = 0; i < 900; i++) {
    a.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`
    a.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1 + Math.random() * 3)
  }
  for (let i = 0; i < 30; i++) {
    a.fillStyle = `rgba(255,255,255,${Math.random() * 0.02})`
    a.fillRect(Math.random() * W, Math.random() * H, Math.random() * 30, 1)
  }

  const tex = toTexture(albedo)
  tex.userData.emissive = toTexture(glow)
  cache.set(key, tex)
  return tex
}

export function facadeEmissive(variant: FacadeVariant) {
  const t = facadeTextures(variant)
  return t.userData.emissive as THREE.Texture
}

/* -------------------------------------------------------------- surfaces ---- */

export function asphaltTexture() {
  const key = 'asphalt'
  if (cache.has(key)) return cache.get(key)!
  const c = canvas(512, 512)
  const x = c.getContext('2d')!
  x.fillStyle = '#0b0f16'
  x.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 24000; i++) {
    const v = Math.random()
    x.fillStyle = v > 0.5 ? `rgba(120,135,160,${Math.random() * 0.09})` : `rgba(0,0,0,${Math.random() * 0.35})`
    const s = 1 + Math.random() * 2.4
    x.fillRect(Math.random() * 512, Math.random() * 512, s, s)
  }
  // subtle cracks
  for (let i = 0; i < 9; i++) {
    x.strokeStyle = `rgba(0,0,0,${0.25 + Math.random() * 0.3})`
    x.lineWidth = 1
    x.beginPath()
    let px = Math.random() * 512
    let py = Math.random() * 512
    x.moveTo(px, py)
    for (let j = 0; j < 8; j++) {
      px += (Math.random() - 0.5) * 60
      py += (Math.random() - 0.5) * 60
      x.lineTo(px, py)
    }
    x.stroke()
  }
  const t = toTexture(c)
  t.repeat.set(24, 24)
  cache.set(key, t)
  return t
}

export function asphaltRoughness() {
  const key = 'asphalt-rough'
  if (cache.has(key)) return cache.get(key)!
  const c = canvas(256, 256)
  const x = c.getContext('2d')!
  x.fillStyle = '#787878'
  x.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 60; i++) {
    const r = 12 + Math.random() * 46
    const g = x.createRadialGradient(Math.random() * 256, Math.random() * 256, 0, 0, 0, r)
    g.addColorStop(0, 'rgba(20,20,20,0.9)')
    g.addColorStop(1, 'rgba(120,120,120,0)')
    x.fillStyle = g
    x.beginPath()
    x.arc(Math.random() * 256, Math.random() * 256, r, 0, Math.PI * 2)
    x.fill()
  }
  const t = toTexture(c, true, THREE.NoColorSpace)
  t.repeat.set(6, 6)
  cache.set(key, t)
  return t
}

export function concreteTexture() {
  const key = 'concrete'
  if (cache.has(key)) return cache.get(key)!
  const c = canvas(256, 256)
  const x = c.getContext('2d')!
  x.fillStyle = '#20242c'
  x.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 6000; i++) {
    x.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)'
    x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2)
  }
  for (let i = 0; i < 6; i++) {
    x.fillStyle = 'rgba(0,0,0,0.16)'
    x.fillRect(0, i * 42, 256, 1)
    x.fillRect(i * 42, 0, 1, 256)
  }
  const t = toTexture(c)
  t.repeat.set(4, 4)
  cache.set(key, t)
  return t
}

/* ----------------------------------------------------------------- neon ---- */

export function neonTexture(text: string, hue: number, vertical: boolean) {
  const key = `neon-${text}-${hue}-${vertical}`
  if (cache.has(key)) return cache.get(key)!
  const W = vertical ? 128 : 512
  const H = vertical ? 512 : 128
  const c = canvas(W, H)
  const x = c.getContext('2d')!
  x.clearRect(0, 0, W, H)
  const color = `hsl(${hue} 100% 66%)`
  const glow = `hsl(${hue} 100% 58%)`
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  if (vertical) {
    const chars = text.replace(/\s/g, '').slice(0, 7).split('')
    const size = Math.min(86, (H / chars.length) * 0.82)
    x.font = `800 ${size}px "Helvetica Neue", Arial, sans-serif`
    chars.forEach((ch, i) => {
      const y = (H / chars.length) * (i + 0.5)
      x.shadowColor = glow
      x.shadowBlur = 26
      x.fillStyle = color
      x.fillText(ch, W / 2, y)
      x.shadowBlur = 8
      x.fillStyle = '#ffffff'
      x.globalAlpha = 0.72
      x.fillText(ch, W / 2, y)
      x.globalAlpha = 1
    })
  } else {
    const size = Math.min(84, (W / Math.max(4, text.length)) * 1.42)
    x.font = `800 ${size}px "Helvetica Neue", Arial, sans-serif`
    x.shadowColor = glow
    x.shadowBlur = 30
    x.fillStyle = color
    x.fillText(text, W / 2, H / 2 + 2)
    x.shadowBlur = 10
    x.globalAlpha = 0.78
    x.fillStyle = '#ffffff'
    x.fillText(text, W / 2, H / 2 + 2)
  }
  const t = toTexture(c, false)
  cache.set(key, t)
  return t
}

export function billboardTexture(art: number) {
  const key = `billboard-${art}`
  if (cache.has(key)) return cache.get(key)!
  const W = 512
  const H = 256
  const c = canvas(W, H)
  const x = c.getContext('2d')!
  const arts = [
    { a: '#08202c', b: '#0a3c4a', accent: '#00e5ff', text: 'NIGHTSHIFT' },
    { a: '#28061f', b: '#4a0a38', accent: '#ff2bd6', text: 'AFTER HOURS' },
    { a: '#26150a', b: '#4a2a08', accent: '#ffb347', text: 'RADIO 88.4' },
  ][art % 3]
  const grad = x.createLinearGradient(0, 0, W, H)
  grad.addColorStop(0, arts.a)
  grad.addColorStop(1, arts.b)
  x.fillStyle = grad
  x.fillRect(0, 0, W, H)
  // scanlines
  for (let y = 0; y < H; y += 3) {
    x.fillStyle = 'rgba(0,0,0,0.16)'
    x.fillRect(0, y, W, 1)
  }
  // circles
  x.strokeStyle = arts.accent
  x.globalAlpha = 0.5
  x.lineWidth = 2
  for (let i = 0; i < 5; i++) {
    x.beginPath()
    x.arc(W * 0.78, H * 0.5, 16 + i * 22, 0, Math.PI * 2)
    x.stroke()
  }
  x.globalAlpha = 1
  x.font = '800 58px "Helvetica Neue", Arial, sans-serif'
  x.fillStyle = '#ffffff'
  x.shadowColor = arts.accent
  x.shadowBlur = 24
  x.fillText(arts.text, 28, H * 0.56)
  x.shadowBlur = 0
  x.font = '600 20px "Helvetica Neue", Arial, sans-serif'
  x.fillStyle = arts.accent
  x.fillText('OPEN ALL NIGHT · SECTOR 07', 30, H * 0.74)
  const t = toTexture(c, false)
  cache.set(key, t)
  return t
}

/* ---------------------------------------------------------------- sprites --- */

export function glowTexture() {
  const key = 'glow'
  if (cache.has(key)) return cache.get(key)!
  const c = canvas(128, 128)
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)')
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  const t = toTexture(c, false)
  cache.set(key, t)
  return t
}

export function lightPoolTexture() {
  const key = 'pool'
  if (cache.has(key)) return cache.get(key)!
  const c = canvas(256, 256)
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(128, 128, 4, 128, 128, 126)
  g.addColorStop(0, 'rgba(255,238,205,0.55)')
  g.addColorStop(0.4, 'rgba(255,225,180,0.2)')
  g.addColorStop(1, 'rgba(255,220,170,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 256, 256)
  const t = toTexture(c, false)
  cache.set(key, t)
  return t
}

export function waterTexture() {
  const key = 'water'
  if (cache.has(key)) return cache.get(key)!
  const c = canvas(512, 512)
  const x = c.getContext('2d')!
  x.fillStyle = '#060b14'
  x.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 240; i++) {
    x.strokeStyle = `rgba(90,150,200,${Math.random() * 0.09})`
    x.lineWidth = 1 + Math.random() * 2
    const y = Math.random() * 512
    x.beginPath()
    x.moveTo(0, y)
    for (let px = 0; px < 512; px += 32) x.lineTo(px, y + Math.sin(px * 0.05 + i) * 4)
    x.stroke()
  }
  const t = toTexture(c)
  t.repeat.set(8, 8)
  cache.set(key, t)
  return t
}

export function skyTexture() {
  const key = 'sky'
  if (cache.has(key)) return cache.get(key)!
  const c = canvas(512, 512)
  const x = c.getContext('2d')!
  const g = x.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#02030a')
  g.addColorStop(0.45, '#070c18')
  g.addColorStop(0.72, '#101a2e')
  g.addColorStop(0.88, '#22283c')
  g.addColorStop(1, '#3a3040')
  x.fillStyle = g
  x.fillRect(0, 0, 512, 512)
  const t = toTexture(c, false)
  cache.set(key, t)
  return t
}

/** Six-face gradient cubemap used for reflections on car paint and wet roads. */
export function environmentCubemap() {
  const key = 'envcube'
  if (cache.has(key)) return cache.get(key)!
  const faces: HTMLCanvasElement[] = []
  for (let i = 0; i < 6; i++) {
    const c = canvas(128, 128)
    const x = c.getContext('2d')!
    const isTop = i === 2
    const isBottom = i === 3
    if (isTop) {
      x.fillStyle = '#05070f'
      x.fillRect(0, 0, 128, 128)
    } else if (isBottom) {
      x.fillStyle = '#0a0e15'
      x.fillRect(0, 0, 128, 128)
      for (let k = 0; k < 8; k++) {
        x.fillStyle = k % 2 ? 'rgba(255,190,120,0.12)' : 'rgba(80,200,255,0.1)'
        x.fillRect(0, 72 + k * 6, 128, 3)
      }
    } else {
      const g = x.createLinearGradient(0, 0, 0, 128)
      g.addColorStop(0, '#04060e')
      g.addColorStop(0.55, '#101a2c')
      g.addColorStop(0.78, '#2a2338')
      g.addColorStop(1, '#0c1018')
      x.fillStyle = g
      x.fillRect(0, 0, 128, 128)
      const neon = ['#00e5ff', '#ff2bd6', '#ffb347', '#7a5cff']
      for (let k = 0; k < 14; k++) {
        x.fillStyle = neon[k % neon.length]
        x.globalAlpha = 0.22 + Math.random() * 0.25
        x.fillRect(Math.random() * 128, 76 + Math.random() * 30, 3 + Math.random() * 12, 1 + Math.random() * 3)
      }
      x.globalAlpha = 1
    }
    faces.push(c)
  }
  const cube = new THREE.CubeTexture(faces as unknown as HTMLImageElement[])
  cube.needsUpdate = true
  cube.colorSpace = THREE.SRGBColorSpace
  cache.set(key, cube)
  return cube
}
