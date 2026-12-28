import type { Camera, Point } from './camera'

export function gestures(canvas: HTMLCanvasElement, camera: Camera, interrupt: () => void, pick: (p: Point) => void) {
  const active = new Map<number, Point>()
  const controller = new AbortController()
  const { signal } = controller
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

  // Sample both pointers together. Individual pointer events arrive alternately,
  // so estimating velocity per event would turn a symmetric pinch into a fling.
  let base: ReturnType<typeof gesture>
  let lastMove = 0
  let pending = 0
  let pinchEnded = false
  function flush() {
    if (!pending) return
    cancelAnimationFrame(pending)
    pending = 0
    // Keep pinch inertia only if both fingers lift together. A continuing
    // one-finger drag should start with its own pan velocity.
    if (pinchEnded) {
      camera.stop()
      pinchEnded = false
    }
    const after = gesture()
    const now = performance.now()
    camera.move(base, after.x - base.x, after.y - base.y, after.span / base.span, now - lastMove)
    base = after
    lastMove = now
  }
  function cancelTap() {
    clearTimeout(timeout)
    previous = undefined
  }

  function cancel() {
    cancelTap()
    cancelAnimationFrame(pending)
    pending = 0
    tap = undefined
    camera.stopDrift()
    active.clear()
  }
  window.addEventListener('blur', cancel, { signal })
  document.addEventListener('visibilitychange', cancel, { signal })
  // A toolbar action takes precedence over a city tap waiting for a second tap.
  window.addEventListener('pointerdown', e => {
    if (e.target !== canvas) cancelTap()
  }, { signal, capture: true })

  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 || active.size >= 2) return
    clearTimeout(timeout)
    canvas.setPointerCapture(e.pointerId)
    flush()
    camera.stop()
    pinchEnded = false
    active.set(e.pointerId, point(e))
    tap = active.size === 1 ? point(e) : undefined
    if (!tap) {
      cancelTap()
      interrupt()
    }
    base = gesture()
    lastMove = performance.now()
  }, { signal })

  canvas.addEventListener('pointermove', e => {
    if (!active.has(e.pointerId)) return
    const p = point(e)
    if (distance(active.get(e.pointerId)!, p) < (pinchEnded ? 4 : .01)) return
    if (tap && distance(tap, p) < 5) return
    tap = undefined
    cancelTap()
    interrupt()
    active.set(e.pointerId, p)
    if (!pending) pending = requestAnimationFrame(flush)
  }, { signal })

  function release(e: PointerEvent) {
    if (!active.has(e.pointerId)) return
    if (e.type !== 'pointerup') return cancel()
    flush()
    active.delete(e.pointerId)
    if (!active.size) camera.wake()
    if (active.size) {
      base = gesture()
      pinchEnded = true
    }
    if (performance.now() - lastMove > 85) camera.stop()
    if (tap) {
      const p = tap
      clearTimeout(timeout)
      if (previous && distance(previous, p) < 36) {
        previous = undefined
        interrupt()
        camera.doubleTap(p)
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
    if (active.size || !e.deltaY) return
    cancelTap()
    interrupt()
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1
    camera.zoom(Math.exp(-Math.sign(e.deltaY) * Math.min(.38, Math.abs(e.deltaY * unit) * .004)), point(e))
  }, { passive: false, signal })

  return {
    held: () => active.size > 0,
    dispose() { controller.abort(); cancel() },
  }
}
