<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { cities, type City } from '../data/cities'
import { drawMap, position } from '../lib/map'
import { clock } from '../lib/local'
import type { SolarEvent } from '../lib/solar'

const props = defineProps<{ time: number; focus: SolarEvent; next: City; following: boolean }>()
const emit = defineEmits<{ select: [City] }>()
const viewport = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const width = ref(0)
const height = ref(0)
const zoom = ref(1)
const hover = shallowRef<City>()
const canFit = ref(false)
const point = (city: City) => position(city, width.value, height.value)
const active = computed(() => point(props.focus.city))
const markerStyle = (city: City) => ({ left: point(city).x + 'px', top: point(city).y + 'px' })

function center(smooth = false) {
  const view = viewport.value!
  view.scrollTo({
    left: active.value.x - view.clientWidth / 2,
    top: active.value.y - view.clientHeight / 2,
    behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant',
  })
}

function paint() {
  if (!width.value || !height.value) return
  const el = canvas.value!
  const scale = Math.min(window.devicePixelRatio, 2, 6000 / width.value)
  el.width = Math.round(width.value * scale)
  el.height = Math.round(height.value * scale)
  const ctx = el.getContext('2d')!
  ctx.scale(scale, scale)
  drawMap(ctx, width.value, height.value, props.time)
}

function resize() {
  const view = viewport.value!
  const fullWidth = Math.max(view.clientWidth, view.clientHeight * 1.92)
  canFit.value = fullWidth > view.clientWidth + 1
  if (zoom.value < 1 && canFit.value) {
    width.value = view.clientWidth
    height.value = Math.round(width.value / 1.92)
    return
  }
  if (zoom.value < 1) zoom.value = 1
  width.value = Math.round(fullWidth * zoom.value)
  height.value = Math.round(view.clientHeight * zoom.value)
}

function nearest(e: MouseEvent) {
  let best: City | undefined
  let distance = 16
  for (const city of cities) {
    const { x, y } = point(city)
    const d = Math.hypot(x - e.offsetX, y - e.offsetY)
    if (d < distance) {
      best = city
      distance = d
    }
  }
  return best
}

// Let touchscreens use native scrolling, including momentum.
let drag: { x: number; y: number; left: number; top: number } | undefined
let moved = false
function startDrag(e: PointerEvent) {
  moved = false
  if (e.pointerType !== 'mouse' || e.button !== 0) return
  const view = viewport.value!
  drag = { x: e.clientX, y: e.clientY, left: view.scrollLeft, top: view.scrollTop }
  canvas.value!.setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (drag) {
    const dx = drag.x - e.clientX
    const dy = drag.y - e.clientY
    if (Math.hypot(dx, dy) > 4) moved = true
    if (moved) {
      hover.value = undefined
      viewport.value!.scrollTo(drag.left + dx, drag.top + dy)
    }
  } else if (e.pointerType === 'mouse') hover.value = nearest(e)
}

function pick(e: MouseEvent) {
  if (moved) return
  const city = nearest(e)
  if (city) emit('select', city)
  hover.value = undefined
}

const observer = new ResizeObserver(resize)
onMounted(() => observer.observe(viewport.value!))
onBeforeUnmount(() => observer.disconnect())
watch(zoom, resize)
watch([width, height], () => { paint(); center() }, { flush: 'post' })
watch(() => props.time, paint)
watch([() => props.focus.city, () => props.following], () => center(true))
</script>

<template>
  <section class="world" aria-label="实时世界晨昏线地图">
    <div class="viewport" ref="viewport">
      <div class="plane" :style="{ width: width + 'px', height: height + 'px' }">
        <canvas ref="canvas" :style="{ cursor: hover ? 'pointer' : (zoom > 1 || canFit) ? 'grab' : 'default' }"
          @click="pick" @pointerdown="startDrag" @pointermove="move"
          @lostpointercapture="drag = undefined" @pointerleave="hover = undefined">
          选择城市查看日照详情，也可以使用顶部搜索。
        </canvas>
        <span v-if="next !== focus.city" class="destination" :style="markerStyle(next)" />
        <div class="beacon" :style="markerStyle(focus.city)">
          <button class="tag" :class="{ below: active.y < 78 }"
            :style="{ '--shift': Math.max(86 - active.x, Math.min(0, width - active.x - 86)) + 'px' }"
            @click="emit('select', focus.city)">
            {{ focus.city.name }} <span>{{ clock(focus.time, focus.city.zone) }} 日出</span>
          </button>
        </div>
        <span v-if="hover && hover !== focus.city" class="tip"
          :style="{ left: Math.min(point(hover).x, width - 140) + 'px', top: point(hover).y + 'px' }">
          {{ hover.name }}
        </span>
      </div>
    </div>
    <div class="zoom">
      <button aria-label="放大" :disabled="zoom >= 2.5" @click="zoom += .5">+</button>
      <button aria-label="缩小" :disabled="zoom <= (canFit ? .5 : 1)" @click="zoom -= .5">−</button>
      <button aria-label="回到日出城市" @click="zoom = 1; center(true)">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/></svg>
      </button>
    </div>
  </section>
</template>

<style scoped>
.world { position: relative; min-height: 0 }
.viewport { height: 100%; display: flex; overflow: auto; scrollbar-width: thin; scrollbar-color: #6784a655 transparent }
.plane { position: relative; flex: none; margin: auto; user-select: none }
canvas { width: 100%; height: 100%; display: block }
.beacon, .destination, .tip { position: absolute; pointer-events: none }
.beacon, .destination {
  transform: translate(-50%, -50%); border-radius: 50%;
  width: 13px; height: 13px; background: #ffaf37; border: 2px solid #fff2b9;
  box-shadow: 0 0 10px #ffba48, 0 0 26px #ffa832, 0 0 0 8px #ffc45935;
}
.beacon::before {
  content: ''; position: absolute; inset: -16px; border: 1px solid #ffcd7d;
  border-radius: 50%; animation: pulse 3s ease-out infinite;
}
@keyframes pulse { from { transform: scale(.45) } to { transform: scale(1.4); opacity: 0 } }
.destination { background: #112137; border-color: var(--gold); box-shadow: none; width: 10px; height: 10px }
.tag, .tip {
  color: white; background: #09192af5; border: 1px solid #ffc77699; padding: 8px 12px;
  border-radius: 9px; font-size: 14px; white-space: nowrap;
}
.tag {
  position: absolute; bottom: 29px; left: 50%; transform: translateX(calc(-50% + var(--shift)));
  pointer-events: auto; font-weight: 600; max-width: 170px; overflow: hidden; text-overflow: ellipsis;
}
.tag.below { bottom: auto; top: 29px }
.tag span { color: var(--gold); margin-left: 5px; font-size: 12px; font-weight: 400 }
.tip { transform: translate(9px, -50%); font-size: 12px; border-color: #36516c }
.zoom {
  position: absolute; bottom: 15px; right: 14px; background: #09192aee; border: 1px solid var(--line);
  display: grid; border-radius: 20px; overflow: hidden;
}
.zoom button { width: 38px; height: 38px; font-size: 20px; display: grid; place-items: center }
.zoom button + button { border-top: 1px solid var(--line) }
.zoom button:disabled { opacity: .35 }
</style>
