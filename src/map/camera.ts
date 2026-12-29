import type { City } from '../data/cities'

export type Place = Pick<City, 'lat' | 'lon'>
export type Point = { x: number; y: number }
type Pose = Place & { scale: number }
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const wrap = (lon: number) => lon - 360 * Math.floor((lon + 180) / 360)

export class Camera {
  width = 1
  height = 1
  pose: Pose = { lat: 0, lon: 0, scale: 1 }
  reduced = false
  dirty = true
  flightProgress = 1
  wake: () => void = () => {}
  private restore?: Pose
  private flight?: { from: Pose; to: Pose; start: number; duration: number; lift: number }
  private drift = { x: 0, y: 0, zoom: 0, anchor: { x: 0, y: 0 } }

  get home() { return Math.max(this.width * 1.14, this.height * 2.15) / 360 }
  get min() { return Math.max(this.width / 360, this.height / 180) }
  get max() { return this.home * 7 }
  get wide() { return this.width >= 780 || this.width > this.height * 1.3 }

  resize(width: number, height: number) {
    const ratio = this.pose.scale / this.home
    this.stop()
    this.restore = undefined
    this.width = width
    this.height = height
    this.set({ ...this.pose, scale: this.home * ratio })
  }

  private set({ lat, lon, scale }: Pose) {
    scale = clamp(scale, this.min, this.max)
    // Longitude wraps. Latitude stops exactly at the projected poles.
    const limit = Math.max(0, 90 - this.height / (2 * scale))
    this.pose = { lat: clamp(lat, -limit, limit), lon: wrap(lon), scale }
    this.dirty = true
    this.wake()
  }

  project({ lat, lon }: Place): Point {
    const p = this.pose
    return {
      x: this.width / 2 + wrap(lon - p.lon) * p.scale,
      y: this.height / 2 + (p.lat - lat) * p.scale,
    }
  }

  stop() {
    this.flight = undefined
    this.flightProgress = 1
    this.stopDrift()
  }

  stopDrift() {
    this.drift.x = this.drift.y = this.drift.zoom = 0
  }

  // Discard only the blocked component. A pan can continue along a pole.
  private trimDrift(requested: Pose) {
    if (requested.lat !== this.pose.lat) this.drift.y = 0
    if (requested.scale <= this.min || requested.scale >= this.max) this.drift.zoom = 0
  }

  // The world coordinate under the finger follows the gesture centroid.
  transform(anchor: Point, dx: number, dy: number, factor: number): Pose {
    const { lat, lon, scale } = this.pose
    const next = clamp(scale * factor, this.min, this.max)
    const delta = 1 / scale - 1 / next
    return {
      lon: lon + (anchor.x - this.width / 2) * delta - dx / next,
      lat: lat - (anchor.y - this.height / 2) * delta + dy / next,
      scale: next,
    }
  }

  move(anchor: Point, dx: number, dy: number, factor: number, ms: number) {
    this.restore = undefined
    const start = this.pose
    const requested = this.transform(anchor, dx, dy, factor)
    this.set(requested)
    if (this.reduced) return
    if (ms > 85) this.stopDrift()
    const v = this.drift
    const mix = (old: number, change: number) => .55 * old + .45 * change / Math.max(ms, 8)
    v.x = clamp(mix(v.x, dx), -2.5, 2.5)
    v.y = clamp(mix(v.y, dy), -2.5, 2.5)
    v.zoom = clamp(mix(v.zoom, Math.log(this.pose.scale / start.scale)), -.0016, .0016)
    v.anchor = { x: anchor.x + dx, y: anchor.y + dy }
    this.trimDrift(requested)
  }

  zoom(factor: number, anchor = { x: this.width / 2, y: this.height / 2 }) {
    this.restore = undefined
    const pending = this.flight?.duration === 300 ? this.flight.to.scale : this.pose.scale
    this.fly(this.transform(anchor, 0, 0, factor * pending / this.pose.scale), 300)
  }

  doubleTap(anchor: Point) {
    if (this.restore) {
      const previous = this.restore
      this.restore = undefined
      this.fly(previous, 320)
    } else if (this.pose.scale >= this.max - .001) {
      this.fly(this.transform(anchor, 0, 0, this.home / this.pose.scale), 320)
    } else {
      this.restore = this.pose
      this.fly(this.transform(anchor, 0, 0, 2), 320)
    }
  }

  frame(place: Place, scale: number, duration: number, target?: Point) {
    this.restore = undefined
    const x = target?.x ?? this.width * (this.wide ? .66 : .44)
    const y = target?.y ?? this.height * (this.wide ? .47 : .52)
    // Zoom enough to place high-latitude targets outside the controls without overscroll.
    const poleDistance = place.lat >= 0 ? y : this.height - y
    scale = clamp(Math.max(scale, poleDistance / Math.max(.01, 90 - Math.abs(place.lat))), this.min, this.max)
    this.fly({
      lon: place.lon - (x - this.width / 2) / scale,
      lat: place.lat + (y - this.height / 2) / scale,
      scale,
    }, duration)
  }

  private fly(to: Pose, duration: number) {
    const pending = this.flight?.to
    if (duration && pending && pending.lat === to.lat && pending.lon === to.lon && pending.scale === to.scale) return
    this.stop()
    if (this.reduced || !duration) return this.set(to)
    const from = this.pose
    const distance = Math.hypot(wrap(to.lon - from.lon), to.lat - from.lat)
    // Releasing the time rail often restores the exact same framing.
    if (distance < 1e-8 && from.scale === to.scale) return
    // Measure travel in screen widths. Distant transfers pull back before landing,
    // while short pans, anchored zoom and the eight-second cruise keep their cadence.
    const travel = distance * Math.min(from.scale, to.scale) / this.width
    const lift = duration > 500 ? Math.min(1.4, travel * .8) : 0
    if (duration > 500 && duration < 2000) duration += Math.min(700, travel * 420)
    this.flightProgress = 0
    this.flight = { from, to, start: performance.now(), duration, lift }
    this.wake()
  }

  step(now: number, dt: number, held: boolean) {
    if (this.flight) {
      const { from, to, start, duration, lift } = this.flight
      const t = this.reduced ? 1 : clamp((now - start) / duration, 0, 1)
      this.flightProgress = t
      const u = t * t * (3 - 2 * t)
      const pan = duration <= 500 ? u : u * u * (3 - 2 * u)
      // Interpolate in visible span, keeping the pullback inside the pole limits.
      const span = (1 - u) / from.scale + u / to.scale
      const room = Math.max(0, 1 / this.min - span)
      const extra = Math.min(room, lift * span) * 4 * u * (1 - u)
      this.set({
        lat: from.lat + (to.lat - from.lat) * pan,
        lon: from.lon + wrap(to.lon - from.lon) * pan,
        scale: 1 / (span + extra),
      })
      if (t === 1) this.flight = undefined
    } else if (!held && !this.reduced) {
      const v = this.drift
      const decay = Math.exp(-dt / 145)
      const travel = 145 * (1 - decay)
      if (Math.hypot(v.x, v.y, v.zoom * 300) < .015) return
      const dx = v.x * travel
      const dy = v.y * travel
      const requested = this.transform(v.anchor, dx, dy, Math.exp(v.zoom * travel))
      this.set(requested)
      this.trimDrift(requested)
      v.anchor.x += dx
      v.anchor.y += dy
      v.x *= decay
      v.y *= decay
      v.zoom *= decay
    }
  }
}
