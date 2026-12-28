import type { City } from '../data/cities'
import { altitudeSin, day, horizon, minute, rad, sunAt, type SolarEvent } from './solar'

const formats = new Map<string, Intl.DateTimeFormat>()
function format(time: number, zone: string, date: boolean) {
  const key = zone + date
  if (!formats.has(key)) {
    formats.set(key, new Intl.DateTimeFormat('sv-SE', {
      timeZone: zone,
      ...(date ? { year: 'numeric', month: '2-digit', day: '2-digit' }
        : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
    }))
  }
  return formats.get(key)!.format(time)
}

export const clock = (time: number, zone: string) => format(time, zone, false)
export const dateAt = (time: number, zone: string) => format(time, zone, true)

export function countdown(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map(n => String(n).padStart(2, '0')).join(':')
}

export function proximity(delta: number) {
  const mins = Math.round(Math.abs(delta) / minute)
  return mins ? (delta > 0 ? `还有 ${mins} 分钟` : `${mins} 分钟前`) : '此刻日出'
}

// Locate the first instant of a civil date without assuming a fixed UTC offset.
function midnight(date: string, zone: string) {
  const utc = Date.parse(date + 'T00:00:00Z')
  let lo = utc - day
  let hi = utc + day
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    if (dateAt(mid, zone) < date) lo = mid
    else hi = mid
  }
  return hi
}

export function localDay(city: City, date: string, schedule: SolarEvent[]) {
  const start = midnight(date, city.zone)
  const tomorrow = new Date(Date.parse(date + 'T00:00:00Z') + day).toISOString().slice(0, 10)
  const end = midnight(tomorrow, city.zone)
  const events = schedule.filter(e => e.city.name === city.name && e.time >= start && e.time < end)
  let lit = altitudeSin(city.lat * rad, city.lon * rad, sunAt(start)) >= horizon
  let cursor = start
  let duration = 0
  for (const e of events) {
    if (lit) duration += e.time - cursor
    cursor = e.time
    lit = e.rise
  }
  if (lit) duration += end - cursor
  const minutes = Math.round(duration / minute)
  const times = (rise: boolean) => events.filter(e => e.rise === rise)
    .map(e => clock(e.time, city.zone)).join('、') || '—'
  return {
    rise: times(true), set: times(false),
    daylight: duration / (end - start),
    duration: `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分`,
    polar: events.length ? '' : lit ? '极昼' : '极夜',
  }
}
