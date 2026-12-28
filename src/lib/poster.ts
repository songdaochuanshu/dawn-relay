import { drawMap, position } from './map'
import { dateAt, clock, proximity } from './local'
import type { SolarEvent } from './solar'
import { relayCurve } from '../map/relay'

export function poster(current: SolarEvent, next: SolarEvent, now: number, preview: boolean) {
  const { city, time } = current
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 1200
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#110f21'
  ctx.fillRect(0, 0, 1200, 1200)
  const gold = '#ffd18c'
  const paper = '#fff4dc'
  const muted = '#cdc5d6'
  function text(label: string, y: number, size: number, color: string, right = false) {
    ctx.font = `${size}px system-ui, sans-serif`
    ctx.textAlign = right ? 'right' : 'left'
    ctx.fillStyle = color
    ctx.fillText(label, right ? 1140 : 60, y, 1080)
  }
  text(preview ? '日 出 接 力    /    时 间 预 览' : '日 出 接 力    /    D A W N   R E L A Y', 70, 26, gold)
  text(`${dateAt(now, 'UTC')}   ${clock(now, 'UTC')} UTC`, 70, 26, muted, true)
  ctx.fillStyle = '#fbe0cd44'
  ctx.fillRect(60, 100, 1080, 2)
  ctx.font = '700 118px "Dawn SC", "Songti SC", serif'
  ctx.textAlign = 'left'
  ctx.fillStyle = paper
  ctx.fillText(city.name, 54, 237, 1080)
  text(`${city.country}   /   ${dateAt(time, city.zone)}  ${clock(time, city.zone)} 日出`, 295, 32, gold)
  text(proximity(time - now), 295, 30, muted, true)

  // Center the short route, keeping both cities clear of the map seam.
  const map = document.createElement('canvas')
  map.width = 1200
  map.height = 600
  drawMap(map.getContext('2d')!, map.width, map.height, now)
  const point = (event: SolarEvent) => position(event.city, map.width, map.height)
  const { from, control, to } = relayCurve(point(current), point(next), map.width)
  const offset = Math.round((map.width - from.x - to.x) / 2)
  ctx.save()
  ctx.translate(offset, 340)
  ctx.beginPath()
  ctx.rect(-offset, 0, map.width, map.height)
  ctx.clip()
  ctx.drawImage(map, 0, 0)
  if (offset) ctx.drawImage(map, -Math.sign(offset) * map.width, 0)
  ctx.strokeStyle = gold
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.quadraticCurveTo(control.x, control.y, to.x, to.y)
  ctx.stroke()
  ctx.fillStyle = '#110f21'
  ctx.beginPath()
  ctx.arc(to.x, to.y, 9, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = paper
  ctx.shadowColor = '#ff8241'
  ctx.shadowBlur = 18
  for (const r of [9, 21, 31]) {
    ctx.beginPath()
    ctx.arc(from.x, from.y, r, 0, Math.PI * 2)
    if (r === 9) ctx.fill()
    else ctx.stroke()
  }
  ctx.restore()

  const zone = next.city.zone
  text('下一站  →  ' + next.city.name, 1045, 42, paper)
  text(`${dateAt(next.time, zone)}  ${clock(next.time, zone)} 日出`, 1045, 32, gold, true)
  ctx.fillStyle = '#fbe0cd44'
  ctx.fillRect(60, 1090, 1080, 2)
  text('金色为日出线   ·   蓝色为日落线   ·   预计日出时刻按城市当地时间显示', 1150, 24, muted)
  const url = canvas.toDataURL('image/png')
  if (url === 'data:,') throw new Error('PNG 编码失败')
  return url
}
