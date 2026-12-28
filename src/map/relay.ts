import type { Point } from './camera'

// Use the nearest world copy. Keep the bend perpendicular even on polar routes.
export function relayCurve(from: Point, next: Point, world: number) {
  const dx = next.x - from.x - Math.round((next.x - from.x) / world) * world
  const dy = next.y - from.y
  const to = { x: from.x + dx, y: next.y }
  const length = Math.max(1, Math.hypot(dx, dy))
  const bend = Math.min(190, 36 + length * .33) / length
  const side = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy)
  const control = {
    x: from.x + dx / 2 + side * dy * bend,
    y: from.y + dy / 2 - side * dx * bend,
  }
  return { from, control, to, world }
}

export type RelayCurve = ReturnType<typeof relayCurve>

// Sample in screen space so labels leave the moving light a clear path.
export function routeObstacles(curve: RelayCurve, width: number, height: number) {
  const { from, control, to, world } = curve
  // Both control legs have equal length, so this also bounds the step near either end.
  const steps = Math.ceil(Math.hypot(control.x - from.x, control.y - from.y) / 7)
  const boxes = []
  for (let i = 1; i < steps; i++) {
    const t = i / steps
    const u = 1 - t
    const y = u * u * from.y + 2 * u * t * control.y + t * t * to.y
    if (y < 0 || y > height) continue
    const raw = u * u * from.x + 2 * u * t * control.x + t * t * to.x
    const x = raw - Math.round((raw - width / 2) / world) * world
    if (x >= 0 && x <= width) boxes.push({ x: x - 8, y: y - 8, w: 16, h: 16 })
  }
  return boxes
}
