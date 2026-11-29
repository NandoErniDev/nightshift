import { useEffect, useRef } from 'react'
import { CITY } from '../config'
import { layout } from '../city/layout'
import { telemetry } from '../input'
import { ROUTES, session } from '../gameplay/session'
import { useStore } from '../state'

let baseCanvas: HTMLCanvasElement | null = null

function buildBase() {
  if (baseCanvas) return baseCanvas
  const size = 512
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')!
  const scale = size / (CITY.extent * 2)
  const toPx = (v: number) => (v + CITY.extent) * scale
  ctx.fillStyle = '#070b12'
  ctx.fillRect(0, 0, size, size)

  // water
  ctx.fillStyle = '#061320'
  ctx.fillRect(0, toPx(560), size, toPx(760) - toPx(560))

  // blocks
  ctx.fillStyle = '#101722'
  for (const b of layout.blocks) {
    if (b.kind === 'water') continue
    ctx.fillRect(toPx(b.x0), toPx(b.z0), (b.x1 - b.x0) * scale, (b.z1 - b.z0) * scale)
  }

  // roads
  ctx.strokeStyle = '#2f4152'
  for (const r of layout.roads) {
    ctx.lineWidth = Math.max(1.4, r.width * scale * 0.75)
    ctx.beginPath()
    if (r.axis === 'z') {
      ctx.moveTo(toPx(r.pos), toPx(r.from))
      ctx.lineTo(toPx(r.pos), toPx(r.to))
    } else {
      ctx.moveTo(toPx(r.from), toPx(r.pos))
      ctx.lineTo(toPx(r.to), toPx(r.pos))
    }
    ctx.stroke()
  }

  // landmarks
  ctx.fillStyle = '#1d4a63'
  for (const g of layout.garages) ctx.fillRect(toPx(g.x - g.w / 2), toPx(g.z - g.d / 2), g.w * scale, g.d * scale)
  ctx.strokeStyle = '#1b3a4a'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(toPx(0), toPx(560))
  ctx.lineTo(toPx(0), toPx(800))
  ctx.stroke()
  baseCanvas = c
  return c
}

export function Minimap() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const mode = useStore((s) => s.mode)

  useEffect(() => {
    const base = buildBase()
    let raf = 0
    let last = 0
    const draw = (time: number) => {
      raf = requestAnimationFrame(draw)
      if (time - last < 45) return
      last = time
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')!
      const W = canvas.width
      const H = canvas.height
      const cx = W / 2
      const cy = H / 2
      const radius = W / 2 - 6
      const px = telemetry.x
      const pz = telemetry.z
      const scale = base.width / (CITY.extent * 2)
      const zoom = 2.35
      const mapX = (px + CITY.extent) * scale
      const mapY = (pz + CITY.extent) * scale

      ctx.clearRect(0, 0, W, H)
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, radius, 0, Math.PI * 2)
      ctx.clip()
      ctx.fillStyle = '#060a11'
      ctx.fillRect(0, 0, W, H)
      ctx.translate(cx, cy)
      ctx.scale(zoom, zoom)
      ctx.translate(-mapX, -mapY)
      ctx.drawImage(base, 0, 0)
      ctx.restore()

      // gates
      const gates = ROUTES[mode] ?? []
      const gs = zoom * 0.55
      void gs
      gates.forEach((g, i) => {
        const dx = (g.x - px) * scale * zoom
        const dz = (g.z - pz) * scale * zoom
        const active = i === session.gateIndex
        ctx.beginPath()
        ctx.arc(cx + dx, cy + dz, active ? 4 : 2.4, 0, Math.PI * 2)
        ctx.fillStyle = active ? '#00e5ff' : i < session.gateIndex ? '#28ff9e' : '#39556b'
        ctx.fill()
        if (active) {
          ctx.strokeStyle = 'rgba(0,229,255,0.5)'
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.arc(cx + dx, cy + dz, 7, 0, Math.PI * 2)
          ctx.stroke()
        }
      })

      // traffic
      ctx.fillStyle = 'rgba(120,200,255,0.5)'
      for (const t of telemetry.traffic) {
        const dx = (t.x - px) * scale * zoom
        const dz = (t.z - pz) * scale * zoom
        if (dx * dx + dz * dz > radius * radius) continue
        ctx.fillRect(cx + dx - 1, cy + dz - 1, 2, 2)
      }

      // player
      const heading = telemetry.heading
      const angle = Math.atan2(Math.sin(heading), -Math.cos(heading))
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(-angle)
      ctx.beginPath()
      ctx.moveTo(0, -7)
      ctx.lineTo(5, 6)
      ctx.lineTo(0, 3)
      ctx.lineTo(-5, 6)
      ctx.closePath()
      ctx.fillStyle = '#ffffff'
      ctx.shadowColor = '#00e5ff'
      ctx.shadowBlur = 10
      ctx.fill()
      ctx.restore()

      // ring + compass
      ctx.strokeStyle = 'rgba(120,180,220,0.25)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(cx, cy, radius, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = 'rgba(200,230,255,0.65)'
      ctx.font = '600 9px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('N', cx, 12)
      ctx.fillStyle = 'rgba(120,180,220,0.4)'
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2
        ctx.fillRect(cx + Math.sin(a) * (radius - 3) - 0.5, cy - Math.cos(a) * (radius - 3) - 0.5, 1.5, 1.5)
      }
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [mode])

  return (
    <div className="minimap">
      <canvas ref={canvasRef} width={180} height={180} />
      <div className="minimap-corner tl" />
      <div className="minimap-corner tr" />
      <div className="minimap-corner bl" />
      <div className="minimap-corner br" />
    </div>
  )
}
