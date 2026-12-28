import land from '../data/land.json'
import { cities, type City } from '../data/cities'
import { altitudeSin, horizon, rad, sunAt, type Sun } from './solar'

type Context = CanvasRenderingContext2D
export const position = (city: City, width: number, height: number) => ({
  x: (city.lon + 180) * width / 360,
  y: (90 - city.lat) * height / 180,
})

function circle(ctx: Context, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 2 * Math.PI)
  ctx.fill()
}

// Paint a low-resolution continuous light field behind the sharper vector layers.
export function atmosphere(ctx: Context, w: number, h: number, sun: Sun) {
  const layer = document.createElement('canvas')
  layer.width = 540
  layer.height = 270
  const buffer = layer.getContext('2d')!
  const pixels = buffer.createImageData(layer.width, layer.height)
  for (let y = 0; y < layer.height; y++) {
    const lat = Math.PI * (0.5 - (y + 0.5) / layer.height)
    for (let x = 0; x < layer.width; x++) {
      const lon = Math.PI * (2 * (x + 0.5) / layer.width - 1)
      const d = altitudeSin(lat, lon, sun) - horizon
      // Broad violet twilight, with a narrower apricot band at first light.
      const t = Math.min(1, Math.max(0, 0.5 + d * 2.5))
      const daylight = t * t * (3 - 2 * t)
      const sky = Math.exp(-Math.abs(d) * 6)
      const glow = sky * sky
      // Smooth dawn/dusk blend: a hard side flip seams vertically near the
      // poles, where the glow term stays large across many longitudes.
      const dawnMix = 0.5 * (1 - Math.sin(lon - sun.longitude))
      const i = (y * layer.width + x) * 4
      pixels.data[i] = 16 + daylight * 15 + sky * 40 + glow * dawnMix * 134
      pixels.data[i + 1] = 14 + daylight * 37 + sky * 35 + glow * 42
      pixels.data[i + 2] = 34 + daylight * 37 + sky * 92 - glow * dawnMix * 63
      pixels.data[i + 3] = 255
    }
  }
  buffer.putImageData(pixels, 0, 0)
  ctx.drawImage(layer, 0, 0, w, h)
}

// Parametrize the small circle at apparent sunrise altitude in the sun's local basis.
// Each half runs poleward from its southern extremum, breaking at the date line.
export function eachArcPoint(sun: Sun, dawn: boolean, visit: (lon: number, lat: number) => void) {
  const c = Math.cos(sun.declination)
  const s = Math.sin(sun.declination)
  const r = Math.sqrt(1 - horizon ** 2)
  for (let i = 0; i <= 1440; i++) {
    const a = Math.PI * (i / 1440 - 0.5)
    const z = horizon * s + r * c * Math.sin(a)
    const u = horizon * c - r * s * Math.sin(a)
    const v = r * Math.cos(a) * (dawn ? -1 : 1)
    const lon = sun.longitude + Math.atan2(v, u)
    visit(lon, Math.asin(Math.max(-1, Math.min(1, z))))
  }
}

function terminator(ctx: Context, w: number, h: number, sun: Sun, dawn: boolean) {
  ctx.save()
  ctx.beginPath()
  let last = NaN
  eachArcPoint(sun, dawn, (lon, lat) => {
    const x = w * (0.5 + Math.atan2(Math.sin(lon), Math.cos(lon)) / (2 * Math.PI))
    const y = h * (0.5 - lat / Math.PI)
    if (Number.isNaN(last) || Math.abs(last - x) > w / 2) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
    last = x
  })
  ctx.strokeStyle = dawn ? '#ffac59' : '#97caff'
  ctx.shadowColor = ctx.strokeStyle
  ctx.shadowBlur = dawn ? 12 : 7
  ctx.lineWidth = dawn ? 3 : 1.2
  ctx.stroke()
  if (dawn) {
    ctx.shadowBlur = 5
    ctx.lineWidth = 1.4
    ctx.strokeStyle = '#fff5c9'
    ctx.stroke()
  }
  ctx.restore()
}

export function drawMap(ctx: Context, w: number, h: number, time: number) {
  const sun = sunAt(time)
  atmosphere(ctx, w, h, sun)
  ctx.lineWidth = 0.7
  ctx.strokeStyle = '#b4dbff16'
  ctx.beginPath()
  for (let i = 1; i < 12; i++) {
    ctx.moveTo(w * i / 12, 0)
    ctx.lineTo(w * i / 12, h)
  }
  for (let i = 1; i < 6; i++) {
    ctx.moveTo(0, h * i / 6)
    ctx.lineTo(w, h * i / 6)
  }
  ctx.stroke()

  const radius = Math.min(w / 300, h / 150) * 0.345
  land.forEach((spans, row) => {
    const lat = 90 - (row + 0.5) * 1.2
    for (let i = 0; i < spans.length; i += 2) {
      for (let col = spans[i]; col < spans[i + 1]; col++) {
        const lon = (col + 0.5) * 1.2 - 180
        const d = altitudeSin(lat * rad, lon * rad, sun) - horizon
        const dawn = Math.sin(lon * rad - sun.longitude) < 0
        const color = dawn && Math.abs(d) < 0.12 ? '#ffbd80'
          : d > 0 ? '#94b4c6' : '#494566'
        circle(ctx, w * (col + 0.5) / 300, h * (row + 0.5) / 150, radius, color)
      }
    }
  })
  terminator(ctx, w, h, sun, false)
  terminator(ctx, w, h, sun, true)
  for (const city of cities) {
    const { x, y } = position(city, w, h)
    circle(ctx, x, y, 3.6, '#05132688')
    circle(ctx, x, y, 1.9, '#d4edff')
  }
}
