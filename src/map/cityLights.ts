import type { City } from '../data/cities'
import { altitudeSin, rad, type Sun } from '../lib/solar'
import { clamp, type Point } from './camera'
import { smooth } from './sky'

type Context = CanvasRenderingContext2D
function disc(ctx: Context, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

// Decorative lights, not population data. Each layer extends the same
// broken strands out from the city centre. Bake them once at high density.
function strand(inner: number, outer: number, color: string, night: number, day: number) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 144
  const ctx = tile.getContext('2d')!
  const glow = ctx.createRadialGradient(72, 72, 0, 72, 72, outer + 4)
  glow.addColorStop(0, '#ffb04d68')
  glow.addColorStop(.42, '#ff90252b')
  glow.addColorStop(1, '#ff762000')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 144, 144)
  for (let i = inner; i < outer; i++) {
    const r = i * (1 + .07 * Math.sin(i))
    const angle = i * Math.PI / 3 + .007 * i + .14 * Math.sin(7 * i)
    disc(ctx, 72 + r * Math.cos(angle), 72 + r * Math.sin(angle) * .7,
      1.1 + i % 4 * .45, i % 4 ? color : '#fff5ce')
  }
  return { tile, low: Math.sin(night * rad), high: Math.sin(day * rad) }
}

export function cityLights(ctx: Context) {
  // At dusk the core catches first. Run the same ramps backwards at dawn
  // so scrubbing in either direction gives the same lights at a given time.
  const core = strand(6, 21, '#ffdf91', -5, 1.5)
  const layers = [
    strand(40, 64, '#ff9c52ac', -12, -4),
    strand(21, 40, '#ffba62dd', -8, -1),
    core,
  ]
  return (city: City, { x, y }: Point, scale: number, sun: Sun, user: boolean) => {
    const altitude = altitudeSin(city.lat * rad, city.lon * rad, sun)
    if (!user && altitude < core.high) {
      const r = clamp(4 * scale, 16, 43)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(city.lon)
      for (const { tile, low, high } of layers) {
        if (altitude >= high) continue
        ctx.globalAlpha = 1 - smooth(low, high, altitude)
        ctx.drawImage(tile, -r, -r, r * 2, r * 2)
      }
      ctx.restore()
    }
    disc(ctx, x, y, 3.6, '#170f24dc')
    const t = smooth(-.11, .035, altitude)
    disc(ctx, x, y, 2.15, `rgb(${255 - 30 * t} ${227 + 18 * t} ${167 + 88 * t})`)
  }
}
