import { drawMap, position } from './map'
import { dateAt, clock, proximity } from './local'
import type { SolarEvent } from './solar'

export function poster(current: SolarEvent, now: number) {
  const { city, time } = current
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 1120
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#071322'
  ctx.fillRect(0, 0, 1200, 1120)
  const gold = '#ffd28a'
  function text(label: string, y: number, size: number, color: string) {
    ctx.font = `${size}px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.fillStyle = color
    ctx.fillText(label, 600, y, 1100)
  }
  text('日 出 接 力    /    D A W N   R E L A Y', 76, 26, gold)
  text(city.name, 202, 90, '#fff6e7')
  text(`${city.country}  ·  ${dateAt(time, city.zone)}  ${clock(time, city.zone)} 日出  ·  ${proximity(time - now)}`, 274, 32, gold)
  ctx.save()
  ctx.translate(0, 342)
  drawMap(ctx, 1200, 600, now)
  const { x, y } = position(city, 1200, 600)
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
  text(`${dateAt(now, 'UTC')}   ${clock(now, 'UTC')} UTC`, 1024, 28, '#ccdeef')
  text('金色为日出线   ·   蓝色为日落线   ·   日出时间为当地估算值', 1075, 22, '#9bb3cc')
  return canvas.toDataURL('image/png')
}
