import { cities, type City } from '../data/cities'
import land from '../data/land.json'
import { eachArcPoint } from '../lib/map'
import { rad, type Sun } from '../lib/solar'
import { Camera, clamp, wrap, type Point } from './camera'
import { cityLights } from './cityLights'
import { paintSky, smooth } from './sky'
import { obstacles } from './layout'
import { routeObstacles, type RelayCurve } from './relay'

type Context = CanvasRenderingContext2D
export interface Markers {
  current: City
  next: City
  focus: City
  user?: City
  selected?: City
}

const dots = land.map((spans, row) => {
  const columns: number[] = []
  for (let i = 0; i < spans.length; i += 2) {
    for (let col = spans[i]; col < spans[i + 1]; col++) columns.push(col)
  }
  return { lat: 90 - (row + .5) * 1.2, columns }
})

// Store the two arcs relative to the subsolar meridian. Only their translation
// changes appreciably in a few seconds. SVG keeps the strokes sharp at any zoom.
export function arc(sun: Sun, dawn: boolean) {
  let path = ''
  eachArcPoint({ ...sun, longitude: 0 }, dawn, (lon, lat) => {
    path += (path ? 'L' : 'M') + (lon / rad).toFixed(4) + ' ' + (-lat / rad).toFixed(4)
  })
  return path
}

// Add light to the sky under each dot, so the land picks up the same
// moving sunrise and sunset hues. Batch similar intensities into one path.
const terrainLight = Array.from({ length: 32 }, (_, i) => {
  const t = i / 31
  return `rgb(${39 + 72 * t} ${36 + 87 * t} ${48 + 70 * t})`
})

function terrain(ctx: Context, camera: Camera, sun: Sun) {
  const { width, height, pose: { lat, lon, scale } } = camera
  const step = scale * 1.2
  const radius = clamp(step * .312, .53, 4.4)
  const layers = terrainLight.map(() => new Path2D())
  const sd = Math.sin(sun.declination)
  const cd = Math.cos(sun.declination)
  const cols = Array.from({ length: 300 }, (_, col) => {
    const lng = (col + .5) * 1.2 - 180
    return { x: width / 2 + wrap(lng - lon) * scale, cos: Math.cos(lng * rad - sun.longitude) }
  })
  for (const row of dots) {
    const y = height / 2 + (lat - row.lat) * scale
    if (y < -radius || y > height + radius) continue
    const a = Math.sin(row.lat * rad) * sd
    const b = Math.cos(row.lat * rad) * cd
    for (const col of row.columns) {
      const { x, cos } = cols[col]
      if (x < -radius || x > width + radius) continue
      const daylight = smooth(-.25, .18, a + b * cos)
      const path = layers[Math.round(daylight * (layers.length - 1))]
      path.moveTo(x + radius, y)
      path.arc(x, y, radius, 0, Math.PI * 2)
    }
  }
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  layers.forEach((path, i) => {
    ctx.fillStyle = terrainLight[i]
    ctx.fill(path)
  })
  ctx.restore()
}

type Box = { x: number; y: number; w: number; h: number }
function labels(ctx: Context, cam: Camera, markers: Markers, lightCity: ReturnType<typeof cityLights>, sun: Sun,
  previous: Map<City, number>, curve: RelayCurve) {
  const { focus, current, next, user, selected } = markers
  const { width, height, pose: { scale } } = cam
  const occupied = obstacles()
  const visible = new Map<City, Point>()
  const targets: (Box & { city: City })[] = []
  const slots = new Map<City, number>()
  const ranked = [selected, focus, user, current, next, ...cities]
  for (const city of ranked) {
    if (!city || visible.has(city)) continue
    const p = cam.project(city)
    const { x, y } = p
    if (x < -40 || x > width + 40 || y < -40 || y > height + 40) continue
    visible.set(city, p)
    lightCity(city, p, scale, sun, city === user)
    const special = city === selected || city === current || city === next || city === focus || city === user
    const radius = city === next ? 21 : special ? 15 : 4
    if (city === selected && !cam.reduced) {
      occupied.push({ x: x - 45, y: y - 35, w: 90, h: 44 })
    }
    occupied.push({ x: x - radius, y: y - radius, w: radius * 2, h: radius * 2 })
  }
  occupied.push(...routeObstacles(curve, width, height))
  let remaining = clamp(Math.round(width * height * scale / 530000), 1, 80)
  for (const [city, { x, y }] of visible) {
    if (x < 0 || x > width || y < 0 || y > height) continue
    const key = city === selected || city === focus || city === current || city === next || city === user
    if (!key && (scale < 3 || remaining < 1)) continue
    const size = key ? 15 : 12
    ctx.font = (key ? '600 ' : '400 ') + size + 'px system-ui, sans-serif'
    const w = Math.ceil(ctx.measureText(city.name).width) + 14
    const h = size + 12
    const gap = city === next ? 23 : 17
    const landing = city === selected && !cam.reduced
    const side = landing ? 47 : gap
    const above = landing ? 37 : gap
    const candidates = [
      { x: x + side, y: y - h / 2 }, { x: x - w - side, y: y - h / 2 },
      { x: x - w / 2, y: y - h - above }, { x: x - w / 2, y: y + gap },
      { x: x - w - 10, y: y - h - above }, { x: x + 10, y: y - h - above },
      { x: x - w - 10, y: y + gap }, { x: x + 10, y: y + gap },
    ]
    // Keep the previous side during a flight as long as it still clears all obstacles.
    const fits = (p: Point) => p.x > 4 && p.x + w < width - 5 && p.y > 5 && p.y + h < height - 5
      && !occupied.some(b => p.x < b.x + b.w && p.x + w > b.x && p.y < b.y + b.h && p.y + h > b.y)
    const prior = previous.get(city)
    const slot = prior !== undefined && fits(candidates[prior]) ? prior : candidates.findIndex(fits)
    if (slot === -1) continue
    slots.set(city, slot)
    const box = candidates[slot]
    occupied.push({ ...box, w, h })
    targets.push({ ...box, w, h, city })
    const left = box.x + 7
    const base = box.y + h / 2
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 4
    ctx.strokeStyle = '#140f23ed'
    ctx.strokeText(city.name, left, base)
    ctx.fillStyle = city === user || city === selected ? '#8feaff' : key ? '#fff2c4' : '#d8d9e7'
    ctx.fillText(city.name, left, base)
    if (!key) remaining--
  }
  return { visible, targets, slots }
}

export function createScene(ctx: Context, cam: Camera) {
  const light = document.createElement('canvas')
  light.width = 540
  light.height = 270
  const lightCity = cityLights(ctx)
  let declination = Infinity
  let hits: ReturnType<typeof labels> | undefined
  return {
    paint(sun: Sun, markers: Markers, curve: RelayCurve) {
      const { width, height, pose: { scale, lat, lon } } = cam
      if (Math.abs(sun.declination - declination) > .0001) {
        paintSky(light.getContext('2d')!, { ...sun, longitude: 0 })
        declination = sun.declination
      }
      const world = 360 * scale
      const top = height / 2 + (lat - 90) * scale
      const left = width / 2 + (wrap(sun.longitude / rad - lon) - 180) * scale
      ctx.fillStyle = '#110f21'
      ctx.fillRect(0, 0, width, height)
      for (let i = -1; i <= 1; i++) {
        ctx.drawImage(light, left + world * i, top, world + .5, world / 2)
      }
      ctx.beginPath()
      for (let i = -180; i < 180; i += 15) {
        const x = width / 2 + wrap(i - lon) * scale
        ctx.moveTo(x, top)
        ctx.lineTo(x, top + world / 2)
        if (Math.abs(i) < 90) {
          const y = height / 2 + (lat - i) * scale
          ctx.moveTo(0, y)
          ctx.lineTo(width, y)
        }
      }
      ctx.lineWidth = .75
      ctx.strokeStyle = '#dec6ff1a'
      ctx.stroke()
      terrain(ctx, cam, sun)
      hits = labels(ctx, cam, markers, lightCity, sun, hits?.slots ?? new Map(), curve)
    },
    pick(p: Point) {
      if (!hits) return
      const label = hits.targets.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h)
      if (label) return label.city
      let nearest: City | undefined
      let distance = 19
      for (const [city, { x, y }] of hits.visible) {
        const d = Math.hypot(x - p.x, y - p.y)
        if (d < distance) {
          distance = d
          nearest = city
        }
      }
      return nearest
    },
  }
}
