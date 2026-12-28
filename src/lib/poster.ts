import { drawMap, position } from './map'
import { dateAt, clock, proximity } from './local'
import type { SolarEvent } from './solar'

export function poster(current: SolarEvent, next: SolarEvent, now: number, preview: boolean) {
  const { city, time } = current
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 1200
  const ctx = canvas.getContext('2d')!
  const sky = ctx.createRadialGradient(600, 410, 0, 600, 410, 780)
  sky.addColorStop(0, '#764024')
  sky.addColorStop(.58, '#122239')
  sky.addColorStop(1, '#071322')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 1200, 1200)
  const gold = '#ffd28a'
  function text(label: string, y: number, size: number, color: string) {
    ctx.font = `${size}px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.fillStyle = color
    ctx.fillText(label, 600, y, 1100)
  }
  text(preview ? '日 出 接 力    /    时 间 预 览' : '日 出 接 力    /    D A W N   R E L A Y', 76, 26, gold)
  text(city.name, 202, 90, '#fff6e7')
  text(`${city.country}  ·  ${dateAt(time, city.zone)}  ${clock(time, city.zone)} 日出  ·  ${proximity(time - now)}`, 274, 32, gold)
  // Move the map seam away from the halo without moving the city relative to land.
  const map = document.createElement('canvas')
  map.width = 1200
  map.height = 600
  drawMap(map.getContext('2d')!, map.width, map.height, now)
  const point = position(city, map.width, map.height)
  const offset = point.x < 80 ? 200 : point.x > 1120 ? -200 : 0
  const x = point.x + offset
  const y = point.y + 330
  ctx.drawImage(map, offset, 330)
  if (offset) ctx.drawImage(map, offset - Math.sign(offset) * map.width, 330)
  ctx.save()
  ctx.strokeStyle = gold
  ctx.lineWidth = 2
  ctx.fillStyle = '#fff8d7'
  ctx.shadowColor = '#ffb544'
  ctx.shadowBlur = 18
  for (const r of [9, 21, 31]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    if (r === 9) ctx.fill()
    else ctx.stroke()
  }
  ctx.restore()
  const zone = next.city.zone
  text(`下一站  →  ${next.city.name}    ${dateAt(next.time, zone)}  ${clock(next.time, zone)} 日出`, 1010, 34, gold)
  text(`地图时刻    ${dateAt(now, 'UTC')}   ${clock(now, 'UTC')} UTC`, 1080, 28, '#ccdeef')
  text('金色为日出线   ·   蓝色为日落线   ·   预计日出时刻按城市当地时间显示', 1140, 24, '#9bb3cc')
  const url = canvas.toDataURL('image/png')
  if (url === 'data:,') throw new Error('PNG 编码失败')
  return url
}
