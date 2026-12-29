import type { Point } from './camera'

type Box = Point & { w: number; h: number }

// Measure the final layout, ignoring entrance transforms on controls and sheets.
// The canvas and its overlays share the full-viewport origin.
function bounds(el: HTMLElement): Box {
  let x = 0
  let y = 0
  for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft
    y += node.offsetTop
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight }
}

export function obstacles() {
  const boxes: Box[] = []
  for (const el of document.querySelectorAll<HTMLElement>('[data-map-obstacle]')) {
    if (!el.offsetWidth) continue
    const { x, y, w, h } = bounds(el)
    // Reserve the painted and resting bounds, including fractional pixels
    // during zoom, button presses and drawer transitions.
    const rect = el.getBoundingClientRect()
    const left = Math.floor(Math.min(x, rect.left)) - 10
    const top = Math.floor(Math.min(y, rect.top)) - 10
    boxes.push({
      x: left, y: top,
      w: Math.ceil(Math.max(x + w, rect.right)) + 10 - left,
      h: Math.ceil(Math.max(y + h, rect.bottom)) + 10 - top,
    })
  }
  return boxes
}

export function detailCenter(width: number, height: number): Point {
  const dialog = document.querySelector('dialog[open]')
  if (!(dialog instanceof HTMLElement)) return { x: width / 2, y: height / 2 }
  // Use the space actually left by the drawer. Keyboard dismissal can resize it.
  const { x, y, w, h } = bounds(dialog)
  if (w < width * .8) return { x: x / 2, y: height / 2 }
  return { x: width / 2, y: y > 0 ? y / 2 : (height + h) / 2 }
}
