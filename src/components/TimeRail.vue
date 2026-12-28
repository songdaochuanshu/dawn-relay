<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { dateAt, clock } from '../lib/local'
import { day, minute } from '../lib/solar'

const props = defineProps<{ now: number; preview: boolean }>()
const emit = defineEmits<{ seek: [time?: number] }>()
const value = computed(() => Math.floor(props.now % day / minute))
const slider = ref<HTMLInputElement>()
const dragging = ref(false)
const returned = ref(false)
let feedback: number | undefined
let frame = 0
let pointer: number | undefined
let utc: number | undefined
let timeout: number | undefined

function start(e: PointerEvent) {
  if (pointer !== undefined || e.button !== 0) return
  slider.value!.setPointerCapture(e.pointerId)
  pointer = e.pointerId
  dragging.value = true
  utc = Math.floor(props.now / day) * day
  clearTimeout(timeout)
}
function seek(event: Event) {
  const index = Number((event.target as HTMLInputElement).value)
  utc ??= Math.floor(props.now / day) * day
  const target = utc + index * minute
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => emit('seek', target))
  // Give keyboard and assistive input time to read the preview between steps.
  if (pointer === undefined) {
    clearTimeout(timeout)
    timeout = window.setTimeout(finish, 1500)
  }
}
function finish() {
  if (utc === undefined) return
  cancelAnimationFrame(frame)
  clearTimeout(timeout)
  pointer = undefined
  dragging.value = false
  utc = undefined
  // A short tap can end before the scheduled frame reaches Vue.
  if (slider.value) slider.value.value = String(value.value)
  if (props.preview) {
    emit('seek')
    returned.value = true
    clearTimeout(feedback)
    feedback = window.setTimeout(() => { returned.value = false }, 1800)
  }
}
function release(e: PointerEvent) {
  if (e.pointerId === pointer) finish()
}
onMounted(() => {
  window.addEventListener('pointerup', release, true)
  window.addEventListener('pointercancel', release, true)
  window.addEventListener('blur', finish)
  document.addEventListener('visibilitychange', finish)
})
onBeforeUnmount(() => {
  clearTimeout(feedback)
  cancelAnimationFrame(frame)
  clearTimeout(timeout)
  window.removeEventListener('pointerup', release, true)
  window.removeEventListener('pointercancel', release, true)
  window.removeEventListener('blur', finish)
  document.removeEventListener('visibilitychange', finish)
})
</script>

<template>
  <footer data-map-obstacle>
    <div class="meta">
      <span class="live" :class="{ preview }" role="status">{{ preview ? (dragging ? '松手回实时' : '预览中') : returned ? '已回到实时' : '实时' }}</span>
      <time>{{ dateAt(now, 'UTC').slice(5).replace('-', '/') }}　{{ clock(now, 'UTC') }} UTC</time>
      <div class="legend"><span>日出</span><span>日落</span></div>
    </div>
    <div class="ruler" :style="{ '--progress': value / 1439 * 100 + '%' }">
      <div class="ticks" aria-hidden="true">
        <i v-for="n of 97" :key="n" :class="{ past: Math.min(1439, (n - 1) * 15) <= value }"/>
      </div>
      <div class="times" aria-hidden="true">
        <span v-for="n of 9" :key="n">{{ n === 9 ? '23:59' : String((n - 1) * 3).padStart(2, '0') + ':00' }}</span>
      </div>
      <div class="needle" :class="{ preview }"/>
      <input ref="slider" type="range" min="0" max="1439" step="1" :value="value" @pointerdown="start" @input="seek"
        @lostpointercapture="release" @keydown.esc.prevent="finish" @blur="finish"
        aria-label="24 小时时间轴，协调世界时" :aria-valuetext="clock(now, 'UTC') + ' UTC'" />
    </div>
  </footer>
</template>

<style scoped>
footer {
  position: absolute; bottom: max(env(safe-area-inset-bottom), 18px); left: var(--side); right: var(--side);
  color: var(--muted); font-size: 11px; animation: enter .22s both;
}
.meta, .legend, .legend span, .live { display: flex; align-items: center; gap: 7px }
.meta { height: 30px; margin-bottom: 6px; gap: 12px }
.live { color: var(--gold); font-weight: 600; letter-spacing: .08em }
.live::before {
  content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; box-shadow: 0 0 9px;
}
time { font-family: var(--mono) }
.live, time { white-space: nowrap }
@media (max-width: 380px) { .meta { gap: 6px } .live { letter-spacing: 0 } }
.legend { margin-left: auto; gap: 14px }
.legend span::before { content: ''; width: 15px; height: 2px; color: var(--ember); background: currentColor; box-shadow: 0 0 6px }
.legend span + span::before { color: var(--dusk) }
.ruler { position: relative; padding-top: 7px }
.ticks, .times { display: flex; justify-content: space-between }
.ticks { height: 17px; align-items: end; border-bottom: 1px solid var(--line) }
.ticks i { width: 1px; background: #9d92ae; height: 4px }
.ticks i:nth-child(4n+1) { height: 9px }
.ticks i:nth-child(12n+1) { height: 16px }
.ticks .past { background: var(--gold) }
.ticks::before { content: ''; position: absolute; width: var(--progress); height: 1px; background: var(--ember) }
.times { margin-top: 8px; font: 11px var(--mono) }
.times span { width: 0; display: flex; justify-content: center }
.times span:first-child { justify-content: flex-start }
.times span:last-child { justify-content: flex-end }
.times span:nth-child(even) { display: none }
.needle {
  position: absolute; top: 4px; height: 23px; width: 2px; left: var(--progress); transform: translateX(-50%);
  background: var(--gold); box-shadow: 0 0 10px #ffbb55;
}
.needle::before {
  content: ''; position: absolute; left: -7px; top: -3px; width: 16px; height: 8px;
  border-radius: 9px 9px 0 0; background: var(--gold); box-shadow: 0 0 12px #ff824a;
  transition: transform .2s ease, background .2s;
}
.live.preview { color: #87deff }
.needle.preview { background: var(--dusk) }
.needle.preview::before { background: #87deff; transform: translateY(-3px) scale(1.35); box-shadow: 0 0 14px #71bfff }
input { position: absolute; inset: 0 -8px; width: calc(100% + 16px); height: 100%; margin: 0; opacity: 0; cursor: ew-resize; touch-action: none }
.ruler:focus-within { outline: 1px solid #ffda8944; outline-offset: 6px }
@media (min-width: 680px) {
  .times span:nth-child(even) { display: flex }
  footer { font-size: 13px; bottom: max(28px, env(safe-area-inset-bottom)) }
  .meta { margin-bottom: 12px }
}
@media (max-height: 500px) {
  footer { bottom: max(8px, env(safe-area-inset-bottom)) }
  .meta { margin: 0; height: 22px }
  .times { margin-top: 3px }
}
@media (max-width: 360px) { .legend { gap: 6px } .legend span::before { width: 8px } }
@media (max-width: 330px) { .legend { display: none } }
</style>
