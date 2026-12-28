import type { Camera, Point } from './camera'

export function gestures(canvas: HTMLCanvasElement, camera: Camera, interrupt: () => void, pick: (p: Point) => void) {
  const active = new Map<number, Point>()
  const controller = new AbortController()
  const { signal } = controller
  let lastMove = 0
  let tap: Point | undefined
  let previous: Point | undefined
  let timeout: number | undefined
  const point = (e: MouseEvent) => {
    const rect = canvas.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
  function gesture() {
    const [a, b] = active.values()
    return b
      ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.max(10, distance(a, b)) }
      : { ...a, span: 1 }
  }

  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 || active.size >= 2) return
    canvas.setPointerCapture(e.pointerId)
    camera.stop()
    active.set(e.pointerId, point(e))
    tap = active.size === 1 ? point(e) : undefined
    if (!tap) {
      clearTimeout(timeout)
      previous = undefined
    }
    lastMove = e.timeStamp
  }, { signal })

  canvas.addEventListener('pointermove', e => {
    if (!active.has(e.pointerId)) return
    const p = point(e)
    if (tap && distance(tap, p) < 5) return
    tap = undefined
    if (previous) {
      clearTimeout(timeout)
      previous = undefined
    }
    interrupt()
    const before = gesture()
    active.set(e.pointerId, p)
    const after = gesture()
    camera.move(before, after.x - before.x, after.y - before.y, after.span / before.span, e.timeStamp - lastMove)
    lastMove = e.timeStamp
  }, { signal })

  function release(e: PointerEvent) {
    if (!active.delete(e.pointerId)) return
    if (e.type !== 'pointerup' || e.timeStamp - lastMove > 90) camera.stop()
    if (tap && e.type === 'pointerup') {
      const p = tap
      clearTimeout(timeout)
      if (previous && distance(previous, p) < 36) {
        previous = undefined
        interrupt()
        camera.zoom(2, p)
      } else {
        previous = p
        timeout = window.setTimeout(() => { previous = undefined; pick(p) }, 280)
      }
    }
    tap = undefined
  }
  canvas.addEventListener('pointerup', release, { signal })
  canvas.addEventListener('pointercancel', release, { signal })
  canvas.addEventListener('lostpointercapture', release, { signal })
  canvas.addEventListener('wheel', e => {
    e.preventDefault()
    interrupt()
    camera.zoom(Math.exp(-Math.sign(e.deltaY) * Math.min(.38, Math.abs(e.deltaY) * .004)), point(e))
  }, { passive: false, signal })

  return {
    held: () => active.size > 0,
    dispose() { controller.abort(); clearTimeout(timeout) },
  }
}
