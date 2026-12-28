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
  private flight?: { from: Pose; to: Pose; start: number; duration: number; dip: number }
  private drift = { x: 0, y: 0, zoom: 0, anchor: { x: 0, y: 0 } }

  get home() { return Math.max(this.width * 1.14, this.height * 2.15) / 360 }
  get min() { return this.width / 360 }
  get max() { return this.home * 7 }
  get wide() { return this.width >= 780 || this.width > this.height * 1.3 }

  resize(width: number, height: number) {
    const ratio = this.pose.scale / this.home
    this.stop()
    this.width = width
    this.height = height
    this.set({ ...this.pose, scale: this.home * ratio })
  }

  private set({ lat, lon, scale }: Pose) {
    scale = clamp(scale, this.min, this.max)
    // At world scale keep both poles visible. Allow polar targets to reach the stage.
    const limit = Math.max(0, 90 - this.height * .24 / scale)
    this.pose = { lat: clamp(lat, -limit, limit), lon: wrap(lon), scale }
    this.dirty = true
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
    this.drift.x = this.drift.y = this.drift.zoom = 0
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
    this.set(this.transform(anchor, dx, dy, factor))
    const v = this.drift
    const mix = (old: number, change: number) => .55 * old + .45 * change / Math.max(ms, 8)
    v.x = mix(v.x, dx)
    v.y = mix(v.y, dy)
    v.zoom = clamp(mix(v.zoom, Math.log(factor)), -.0016, .0016)
    v.anchor = { x: anchor.x + dx, y: anchor.y + dy }
  }

  zoom(factor: number, anchor = { x: this.width / 2, y: this.height / 2 }) {
    const pending = this.flight?.duration === 300 ? this.flight.to.scale : this.pose.scale
    this.fly(this.transform(anchor, 0, 0, factor * pending / this.pose.scale), 300)
  }

  frame(place: Place, scale: number, duration: number, detail = false) {
    // Leave space beside the desktop drawer or above the mobile bottom sheet.
    const x = detail ? (this.wide ? .39 : .5) : (this.wide ? .63 : .46)
    const y = detail ? (this.wide ? .48 : .24) : (this.wide ? .46 : .515)
    this.fly({
      lon: place.lon - (x - .5) * this.width / scale,
      lat: place.lat + (y - .5) * this.height / scale,
      scale,
    }, duration)
  }

  private fly(to: Pose, duration: number) {
    this.stop()
    if (this.reduced || !duration) return this.set(to)
    const from = this.pose
    const distance = Math.hypot(wrap(to.lon - from.lon), to.lat - from.lat)
    const dip = duration > 500 ? Math.min(.42, distance / 200) : 0
    this.flight = { from, to, start: performance.now(), duration, dip }
  }

  step(now: number, dt: number, held: boolean) {
    if (this.flight) {
      const { from, to, start, duration, dip } = this.flight
      const t = this.reduced ? 1 : clamp((now - start) / duration, 0, 1)
      const u = t * t * (3 - 2 * t)
      this.set({
        lat: from.lat + (to.lat - from.lat) * u,
        lon: from.lon + wrap(to.lon - from.lon) * u,
        scale: from.scale * (to.scale / from.scale) ** u * (1 - dip * Math.sin(Math.PI * u)),
      })
      if (t === 1) this.flight = undefined
    } else if (!held && !this.reduced) {
      const v = this.drift
      const decay = Math.exp(-dt / 145)
      v.x *= decay
      v.y *= decay
      v.zoom *= decay
      if (Math.hypot(v.x, v.y, v.zoom * 300) < .015) return
      this.set(this.transform(v.anchor, v.x * dt, v.y * dt, Math.exp(clamp(v.zoom * dt, -.1, .1))))
    }
  }
}
