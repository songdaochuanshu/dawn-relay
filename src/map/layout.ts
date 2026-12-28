import type { Point } from './camera'

type Box = Point & { w: number; h: number }

// Measure the final layout, ignoring entrance transforms on controls and sheets.
// The canvas and its overlays share the full-viewport origin.
function bounds(el: HTMLElement): Box {
  if (el.classList.contains('notice')) {
    const rect = el.getBoundingClientRect()
    return { x: rect.x, y: rect.y, w: rect.width, h: rect.height }
  }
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
    if (!el.offsetWidth || el.closest('.fade-leave-active')) continue
    const { x, y, w, h } = bounds(el)
    boxes.push({ x: x - 7, y: y - 7, w: w + 14, h: h + 14 })
  }
  return boxes
}

export function detailCenter(width: number, height: number): Point {
  const dialog = document.querySelector('dialog[open]')
  if (!(dialog instanceof HTMLElement)) return { x: width / 2, y: height / 2 }
  // Use the space actually left by the drawer. Keyboard dismissal can resize it.
  return dialog.offsetWidth < width * .8
    ? { x: (width - dialog.offsetWidth) / 2, y: height / 2 }
    : { x: width / 2, y: (height - dialog.offsetHeight) / 2 }
}
