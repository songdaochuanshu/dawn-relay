import { horizon, rad, type Sun } from '../lib/solar'
import { clamp } from './camera'

export function smooth(low: number, high: number, value: number) {
  const t = clamp((value - low) / (high - low), 0, 1)
  return t * t * (3 - 2 * t)
}

// Index both palettes by sin(altitude). Keep the warmest strip on the
// apparent horizon, with violet and indigo shoulders at twilight.
const stops = [
  // altitude          morning   evening
  [Math.sin(-18 * rad), 0x100e22, 0x100e22],
  [Math.sin(-12 * rad), 0x211e47, 0x191e42],
  [Math.sin(-6 * rad),  0x634373, 0x443869],
  [horizon,             0xd77450, 0x7365a3],
  [Math.sin(5 * rad),   0x865568, 0x405c88],
  [Math.sin(14 * rad),  0x314464, 0x284462],
  [Math.sin(40 * rad),  0x1e3549, 0x1e3549],
  [1,                   0x244457, 0x244457],
]

const resolution = 2048
function palette(side: 1 | 2) {
  const colors = new Uint8ClampedArray((resolution + 1) * 3)
  let index = 1
  for (let i = 0; i <= resolution; i++) {
    const altitude = 2 * i / resolution - 1
    while (altitude > stops[index][0]) index++
    const a = stops[index - 1]
    const b = stops[index]
    const t = smooth(a[0], b[0], altitude)
    for (let channel = 0; channel < 3; channel++) {
      const shift = 16 - 8 * channel
      const from = (a[side] >> shift) & 255
      const to = (b[side] >> shift) & 255
      colors[3 * i + channel] = from + (to - from) * t
    }
  }
  return colors
}

const morning = palette(1)
const evening = palette(2)

// Reuse the same field as the sun moves in longitude. Only declination
// changes its shape. Factor the altitude calculation across rows and columns.
export function paintSky(ctx: CanvasRenderingContext2D, sun: Sun) {
  const { width, height } = ctx.canvas
  const pixels = ctx.createImageData(width, height)
  const columns = Array.from({ length: width }, (_, x) => {
    const angle = Math.PI * (2 * (x + .5) / width - 1) - sun.longitude
    return { cos: Math.cos(angle), dawn: .5 - .5 * Math.sin(angle) }
  })
  const sd = Math.sin(sun.declination)
  const cd = Math.cos(sun.declination)
  let offset = 0
  for (let y = 0; y < height; y++) {
    const lat = Math.PI * (.5 - (y + .5) / height)
    const a = Math.sin(lat) * sd
    const b = Math.cos(lat) * cd
    for (const { cos, dawn } of columns) {
      const i = 3 * Math.round((1 + a + b * cos) * resolution / 2)
      for (let c = i; c < i + 3; c++) {
        pixels.data[offset++] = evening[c] + (morning[c] - evening[c]) * dawn
      }
      pixels.data[offset++] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
}
