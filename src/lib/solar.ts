import type { City } from '../data/cities'

export const minute = 60_000
export const day = 1440 * minute
export const rad = Math.PI / 180
export const horizon = Math.sin(-0.833 * rad)

export interface Sun {
  declination: number
  longitude: number
}

// Low-precision apparent solar coordinates, radians. East longitude is positive.
export function sunAt(time: number): Sun {
  const n = time / day - 10957.5 // days since J2000.0
  const mean = ((280.46 + 0.9856474 * n) % 360) * rad
  const anomaly = ((357.528 + 0.9856003 * n) % 360) * rad
  const ecliptic = mean + rad * (1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly))
  const tilt = (23.439 - 0.0000004 * n) * rad
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(ecliptic), Math.cos(ecliptic))
  return {
    declination: Math.asin(Math.sin(tilt) * Math.sin(ecliptic)),
    longitude: Math.PI - (time % day) / day * 2 * Math.PI + ascension - mean,
  }
}

export function altitudeSin(lat: number, lon: number, sun: Sun) {
  return Math.sin(lat) * Math.sin(sun.declination)
    + Math.cos(lat) * Math.cos(sun.declination) * Math.cos(lon - sun.longitude)
}

export interface SolarEvent {
  city: City
  time: number
  rise: boolean
}

// Share ten-minute samples across cities. Bracket each crossing, then refine to one second.
export function schedule(cities: City[], utcDay: number) {
  const events: SolarEvent[] = []
  const start = utcDay - 2 * day
  const step = 10 * minute
  const samples = Array.from({ length: 5 * day / step + 1 }, (_, i) => sunAt(start + i * step))
  for (const city of cities) {
    const light = (sun: Sun) => altitudeSin(city.lat * rad, city.lon * rad, sun) >= horizon
    let previous = light(samples[0])
    for (let i = 1; i < samples.length; i++) {
      const current = light(samples[i])
      if (current === previous) continue
      let high = start + i * step
      let low = high - step
      while (high - low > 1000) {
        const mid = (low + high) / 2
        if (light(sunAt(mid)) === previous) low = mid
        else high = mid
      }
      events.push({ city, time: Math.round(high), rise: current })
      previous = current
    }
  }
  return events.sort((a, b) => a.time - b.time)
}

export function relay(events: SolarEvent[], now: number) {
  const rises = events.filter(e => e.rise && Math.abs(e.time - now) <= day)
  const byDistance = [...rises].sort((a, b) => Math.abs(a.time - now) - Math.abs(b.time - now))
  const current = byDistance[0]
  // The nearest sunrise can itself be in the future. Keep the two stops distinct.
  const next = rises.find(e => e.time > now && e.city !== current.city)!
  const nearby = byDistance.filter(e => Math.abs(e.time - now) <= 30 * minute)
  return { current, next, nearby: nearby.length ? nearby : [current] }
}
