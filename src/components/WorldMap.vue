<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import LandingMark from './LandingMark.vue'
import SkyLines from './SkyLines.vue'
import RelayArc from './RelayArc.vue'
import CityLights from './CityLights.vue'
import type { City } from '../data/cities'
import { rad, sunAt, type SolarEvent, type Sun } from '../lib/solar'
import { eachArcPoint } from '../lib/map'
import { Camera, clamp, wrap, type Point } from '../map/camera'
import { relayCurve, type RelayCurve } from '../map/relay'
import { detailCenter } from '../map/layout'
import { gestures } from '../map/gestures'
import { arc, createScene } from '../map/scene'

const props = defineProps<{
  time: number; sunrises: SolarEvent[]; focus: City; current: City; next: City; user?: City
  cruising: boolean; preview: boolean; turn: number
}>()
const emit = defineEmits<{ select: [City]; manual: [] }>()
const canvas = ref<HTMLCanvasElement>()
const cam = new Camera()
const dawn = ref('')
const dusk = ref('')
const transform = ref('')
const lit = shallowRef<Record<string, Point>>({})
const pins = shallowRef<Record<string, Point>>({})
let previousDeclination = Infinity
const curve = shallowRef<RelayCurve>()
const landing = shallowRef<{ point: Point; progress: number }>()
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
  const points: Record<string, Point> = { current: cam.project(props.current), next: cam.project(props.next) }
  if (props.user) points.user = cam.project(props.user)
  if (props.focus !== props.current && props.focus !== selected) points.focus = cam.project(props.focus)
  if (selected && selected !== props.user && selected !== props.current) points.selected = cam.project(selected)
  pins.value = points
  landing.value = selected && !cam.reduced
    ? { point: cam.project(selected), progress: cam.flightProgress }
    : undefined

  curve.value = relayCurve(points.current, points.next, 360 * cam.pose.scale)
  lit.value = Object.fromEntries(props.sunrises.map(e => [e.city.name, cam.project(e.city)]))
  return curve.value
}

function manualControl() {
  emit('manual')
  if (!manual) {
    manual = true
    selected = undefined
    refresh()
  }
}

function fly(city: City) {
  manual = false
  selected = city
  refresh()
  cam.frame(city, Math.max(cam.home * 1.65, cam.pose.scale), 900, detailCenter(cam.width, cam.height))
}

// Bias the two stops toward the open part of the map. On a long leg keep
// the current city clear of the headline and rail even if the next is offscreen.
function frameRelay(duration: number, scale = cam.home) {
  const { current, next } = props
  const dx = wrap(next.lon - current.lon) * scale
  const dy = (current.lat - next.lat) * scale
  const { width, height, wide } = cam
  const x = wide ? clamp(.67 - dx / (2 * width), .57, .76) : clamp(.44 - dx / (2 * width), .26, .62)
  const y = wide ? clamp(.47 - dy / (2 * height), .32, .62) : clamp(.52 - dy / (2 * height), .43, .60)
  cam.frame(current, scale, duration, { x: width * x, y: height * y })
}

function reset() {
  manual = false
  selected = undefined
  frameRelay(1100)
}
function zoom(factor: number) {
  manualControl()
  cam.zoom(factor)
}
function release() {
  // Move out of the drawer's framing as the headline and timeline return.
  if (selected) cam.frame(selected, Math.max(cam.home * 1.65, cam.pose.scale), 480)
  selected = undefined
  refresh()
}
function refresh() {
  cam.dirty = true
  cam.wake()
}
defineExpose({ fly, reset, zoom, release, refresh })

function track() {
  selected = undefined
  manual = false
  if (!props.cruising) {
    frameRelay(950)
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

watch([() => props.current, () => props.next, () => props.user, () => props.focus,
  () => props.sunrises.map(e => e.city.name).join(',')], refresh)
watch([() => props.preview, () => props.focus, () => props.turn, () => props.cruising], ([preview], [wasPreview]) => {
  // Hold the viewport while time moves across it. Do not undo a manual
  // zoom or follow every new relay pair during the same drag.
  if (preview) {
    if (!wasPreview && !selected) cam.stop()
    return
  }
  if (selected || (manual && !props.cruising)) return
  track()
})

let dispose: () => void
onMounted(() => {
  const el = canvas.value!
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const preference = () => {
    cam.reduced = motion.matches
    if (cam.reduced) cam.stopDrift()
    refresh()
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
      frameRelay(0, cam.home * 1.06)
      frameRelay(420)
    } else if (!manual) {
      if (selected) fly(selected)
      else if (!props.preview) track()
    }
    ready = true
  }

  let lastTime = 0
  let lastFrame = 0
  let lastPaint = 0
  let frame = 0
  let interval = 15
  function draw() {
    if (cam.dirty || lastTime !== props.time) {
      const sun = sunAt(props.time)
      project(sun)
      if (cam.dirty || Math.abs(props.time - lastPaint) >= 10000 || props.preview) {
        const start = performance.now()
        scene.paint(sun, { ...props, selected }, placeMarkers())
        // Limit redraws on slower devices without changing the clock or flight time.
        if (performance.now() - start > 13) interval = 30
        lastPaint = props.time
        cam.dirty = false
      }
      lastTime = props.time
    }
  }
  // The clock and camera wake the canvas. SVG handles the relay while the view is still.
  cam.wake = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(render)
  }
  function render(now: number) {
    frame = 0
    if (!ready) return
    if (now - lastFrame < interval) return cam.wake()
    cam.step(now, Math.min(40, now - lastFrame), controls.held())
    lastFrame = now
    draw()
  }

  resize()
  if (ready) draw()
  const observer = new ResizeObserver(() => {
    resize()
    if (ready && cam.dirty) draw()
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
    if (!ready) return
    if (!preview && !wasPreview) return cam.wake()
    cam.dirty = true
    draw()
  }, { flush: 'post' })

  document.addEventListener('visibilitychange', refresh)
  dispose = () => {
    document.removeEventListener('visibilitychange', refresh)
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
    <SkyLines :dawn="dawn" :dusk="dusk" :projection="transform" :preview="preview" />
    <RelayArc v-if="curve" :key="current.name + '/' + next.name" :curve="curve" :preview="preview" />
    <LandingMark v-if="landing" v-bind="landing" />
    <CityLights :pins="pins" :sunrises="lit" :preview="preview" />
  </section>
</template>

<style scoped>
.world, canvas { position: absolute; inset: 0; width: 100%; height: 100%; overflow: hidden }
.world { pointer-events: none }
canvas { touch-action: none; cursor: grab; pointer-events: auto }
canvas:active { cursor: grabbing }
</style>
