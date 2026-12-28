<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { City } from '../data/cities'
import { rad, sunAt, type Sun } from '../lib/solar'
import { eachArcPoint } from '../lib/map'
import { Camera, wrap, type Point } from '../map/camera'
import { detailCenter } from '../map/layout'
import { gestures } from '../map/gestures'
import { arc, createScene } from '../map/scene'

const props = defineProps<{
  time: number; focus: City; current: City; next: City; user?: City
  cruising: boolean; preview: boolean; turn: number
}>()
const emit = defineEmits<{ select: [City]; manual: [] }>()
const canvas = ref<HTMLCanvasElement>()
const spark = ref<HTMLElement>()
const cam = new Camera()
const dawn = ref('')
const dusk = ref('')
const transform = ref('')
const route = ref('')
const pins = shallowRef<Record<string, Point>>({})
let curve: [Point, Point, Point] | undefined
let previousDeclination = Infinity
const worldWidth = ref(0)
let relayStart = 0
let selected: City | undefined
let manual = false

function project(sun: Sun) {
  if (Math.abs(previousDeclination - sun.declination) > .000005) {
    dawn.value = arc(sun, true)
    dusk.value = arc(sun, false)
    previousDeclination = sun.declination
  }
  const { scale, lat, lon } = cam.pose
  const x = cam.width / 2 + wrap(sun.longitude / rad - lon) * scale
  transform.value = `translate(${x} ${cam.height / 2 + lat * scale}) scale(${scale})`
}

function placeMarkers() {
  const a = cam.project(props.current)
  const b = cam.project(props.next)
  const points: Record<string, Point> = { current: a, next: b }
  if (props.user) points.user = cam.project(props.user)
  if (props.focus !== props.current && props.focus !== selected) points.focus = cam.project(props.focus)
  if (selected && selected !== props.user && selected !== props.current) points.selected = cam.project(selected)
  pins.value = points

  // Take the short route across the antimeridian and bow out for north-south relays.
  const end = { x: a.x + wrap(props.next.lon - props.current.lon) * cam.pose.scale, y: b.y }
  worldWidth.value = 360 * cam.pose.scale
  const dx = end.x - a.x
  const dy = end.y - a.y
  const bend = Math.min(110, 22 + Math.hypot(dx, dy) * .22)
  const c = {
    x: (a.x + end.x) / 2 + (Math.abs(dy) > Math.abs(dx) ? bend : 0),
    y: (a.y + end.y) / 2 - bend,
  }
  curve = [a, c, end]
  route.value = `M${a.x} ${a.y} Q${c.x} ${c.y} ${end.x} ${end.y}`
}

function animateRelay(now: number) {
  if (!curve || !spark.value || cam.reduced || props.preview) return
  const [a, c, b] = curve
  const t = Math.max(0, now - relayStart) % 4200 / 4200
  const u = 1 - t
  const x = u * u * a.x + 2 * u * t * c.x + t * t * b.x
  const y = u * u * a.y + 2 * u * t * c.y + t * t * b.y
  const screenX = x - Math.round((x - cam.width / 2) / worldWidth.value) * worldWidth.value
  spark.value.style.opacity = String(Math.min(1, t * 10, u * 10))
  spark.value.style.transform = `translate3d(${screenX}px,${y}px,0)`
}

function manualControl() {
  emit('manual')
  if (!manual) {
    manual = true
    selected = undefined
    cam.dirty = true
  }
}

function fly(city: City) {
  manual = false
  selected = city
  cam.dirty = true
  cam.frame(city, Math.max(cam.home * 1.65, cam.pose.scale), 900, detailCenter(cam.width, cam.height))
}
function reset() {
  manual = false
  selected = undefined
  cam.frame(props.current, cam.home, 1100)
}
function zoom(factor: number) {
  manualControl()
  cam.zoom(factor)
}
function release() {
  // Move out of the drawer's framing as the headline and timeline return.
  if (selected) cam.frame(selected, Math.max(cam.home * 1.65, cam.pose.scale), 480)
  selected = undefined
  cam.dirty = true
}
function refresh() { cam.dirty = true }
defineExpose({ fly, reset, zoom, release, refresh })

function track() {
  selected = undefined
  manual = false
  if (!props.cruising) {
    cam.frame(props.focus, cam.home, props.preview ? 0 : 950)
    return
  }
  // Cruise along the actual dawn arc, even when only one city is nearby.
  const target = { lon: props.focus.lon, lat: props.focus.lat }
  const latitude = target.lat + (props.turn % 2 ? 5 : -5)
  let best = Infinity
  eachArcPoint(sunAt(props.time), true, (lon, lat) => {
    const distance = Math.abs(lat / rad - latitude)
    if (distance < best) {
      best = distance
      target.lat = lat / rad
      target.lon = lon / rad
    }
  })
  cam.frame(target, cam.home * (props.turn % 2 ? 1.42 : 1.18), 7200)
}

watch([() => props.current, () => props.next, () => props.preview], () => {
  relayStart = performance.now()
  refresh()
})
watch(() => props.user, refresh)
watch([() => props.focus, () => props.turn, () => props.cruising, () => props.preview], () => {
  if (selected || (manual && !props.cruising && !props.preview)) return
  track()
})

let dispose: () => void
onMounted(() => {
  const el = canvas.value!
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const preference = () => {
    cam.reduced = motion.matches
    if (cam.reduced) cam.stopDrift()
    cam.dirty = true
  }
  preference()
  motion.addEventListener('change', preference)
  const scene = createScene(el.getContext('2d')!, cam)
  const controls = gestures(el, cam, manualControl, p => {
    const city = scene.pick(p)
    if (city) emit('select', city)
  })

  let ready = false
  const resize = () => {
    const w = el.clientWidth
    const h = el.clientHeight
    if (!w || !h || (ready && w === cam.width && h === cam.height)) return
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(4200000 / (w * h)))
    el.width = Math.round(w * ratio)
    el.height = Math.round(h * ratio)
    el.getContext('2d')!.setTransform(ratio, 0, 0, ratio, 0, 0)
    cam.resize(w, h)
    if (!ready) {
      cam.frame(props.focus, cam.home * 1.06, 0)
      cam.frame(props.focus, cam.home, 420)
    } else if (!manual) {
      if (selected) fly(selected)
      else track()
    }
    ready = true
  }

  let lastTime = 0
  let lastFrame = 0
  let lastPaint = 0
  let frame = 0
  let interval = 15
  function draw(now: number) {
    if (cam.dirty || lastTime !== props.time) {
      const sun = sunAt(props.time)
      project(sun)
      if (cam.dirty || Math.abs(props.time - lastPaint) >= 10000 || props.preview) {
        const start = performance.now()
        scene.paint(sun, { ...props, selected })
        // Limit redraws on slower devices without changing the clock or flight time.
        if (performance.now() - start > 13) interval = 30
        placeMarkers()
        lastPaint = props.time
        cam.dirty = false
      }
      lastTime = props.time
    }
    animateRelay(now)
  }
  function render(now: number) {
    frame = requestAnimationFrame(render)
    if (!ready || now - lastFrame < interval) return
    cam.step(now, Math.min(40, now - lastFrame), controls.held())
    lastFrame = now
    draw(now)
  }

  resize()
  if (ready) draw(performance.now())
  const observer = new ResizeObserver(() => {
    resize()
    if (ready && cam.dirty) draw(performance.now())
  })
  observer.observe(el)
  const sheet = document.querySelector('dialog')
  const sheetObserver = new ResizeObserver(() => {
    if (selected && sheet?.open) fly(selected)
    else refresh()
  })
  if (sheet) sheetObserver.observe(sheet)

  // Publish the canvas and the HUD in the same Vue update while scrubbing.
  watch([() => props.time, () => props.preview], ([, preview], [, wasPreview]) => {
    if (!ready || (!preview && !wasPreview)) return
    if (preview && (manual || selected)) track()
    cam.dirty = true
    draw(performance.now())
  }, { flush: 'post' })

  frame = requestAnimationFrame(render)
  dispose = () => {
    cancelAnimationFrame(frame)
    controls.dispose()
    observer.disconnect()
    sheetObserver.disconnect()
    motion.removeEventListener('change', preference)
  }
})
onBeforeUnmount(() => dispose?.())
</script>

<template>
  <section class="world" aria-label="世界晨昏线地图">
    <canvas ref="canvas" aria-label="拖动平移，双击放大或还原，双指捏合缩放，点击城市查看日照" />
    <svg class="light" aria-hidden="true">
      <defs>
        <path id="dawn" :d="dawn" vector-effect="non-scaling-stroke" />
        <path id="dusk" :d="dusk" vector-effect="non-scaling-stroke" />
        <g id="arcs">
          <g class="glow">
            <use href="#dawn" stroke="#ff931f" stroke-width="35" opacity=".08"/>
            <use href="#dawn" stroke="#ff9118" stroke-width="17" opacity=".16"/>
            <use href="#dawn" stroke="#ffa933" stroke-width="7" opacity=".45"/>
            <use href="#dusk" stroke="#69bfff" stroke-width="10" opacity=".17"/>
          </g>
          <use href="#dawn" stroke="#ffbb53" stroke-width="3.4"/>
          <use href="#dawn" stroke="#fff7d0" stroke-width="1.5"/>
          <use href="#dusk" stroke="#86cfff" stroke-width="1.5"/>
        </g>
      </defs>
      <g :transform="transform">
        <use href="#arcs" x="-360"/><use href="#arcs"/><use href="#arcs" x="360"/>
      </g>
      <g stroke="#ffce80" stroke-width="1.4" stroke-dasharray="4 5" opacity=".9">
        <path :d="route"/>
        <path v-for="side in [-1, 1]" :key="side" :d="route" :transform="'translate(' + side * worldWidth + ' 0)'"/>
      </g>
    </svg>
    <i v-show="!preview" ref="spark" class="spark"/>
    <i v-for="(p, kind) of pins" :key="kind" class="pin" :class="kind"
      :style="{ transform: 'translate3d(' + p.x + 'px,' + p.y + 'px,0)' }" />
  </section>
</template>

<style scoped>
.world, canvas, .light { position: absolute; inset: 0; width: 100%; height: 100%; overflow: hidden }
.world { pointer-events: none }
canvas { touch-action: none; cursor: grab; pointer-events: auto }
canvas:active { cursor: grabbing }
.light { fill: none }
.pin, .spark {
  position: absolute; left: -6px; top: -6px; width: 12px; height: 12px; border-radius: 50%;
  color: #ffb342; background: currentColor; border: 2px solid #fff7da;
  box-shadow: 0 0 12px 4px currentColor, 0 0 34px 9px #ffae3277;
}
.pin::before, .pin::after {
  content: ''; position: absolute; inset: -13px; border-radius: 50%;
  border: 1px solid currentColor; animation: ripple 3s ease-out infinite;
}
.pin::after { animation-delay: -1.5s }
.next { background: #0d223a; box-shadow: none; border-color: currentColor }
.next::before, .next::after { display: none }
.user, .selected { color: #59e2ff; box-shadow: 0 0 18px 4px #00adff }
.spark { left: -3px; top: -3px; width: 6px; height: 6px; background: white; will-change: transform }
.glow { animation: breathe 4.6s ease-in-out infinite alternate }
@keyframes ripple { from { transform: scale(.42); opacity: .98 } to { transform: scale(1.9); opacity: 0 } }
@keyframes breathe { from { opacity: .46 } to { opacity: 1 } }
@media (prefers-reduced-motion: reduce) { .spark { display: none } }
</style>
