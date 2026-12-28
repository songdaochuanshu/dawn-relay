<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue'
import { dateAt, clock } from '../lib/local'
import { day, minute } from '../lib/solar'

const props = defineProps<{ now: number; preview: boolean }>()
const emit = defineEmits<{ seek: [time?: number] }>()
const value = computed(() => Math.floor(props.now % day / minute))
let frame = 0
function seek(event: Event) {
  const index = Number((event.target as HTMLInputElement).value)
  const utc = Math.floor(props.now / day) * day
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => emit('seek', utc + index * minute))
}
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <footer>
    <div class="meta">
      <button v-if="preview" class="live back" @click="emit('seek')">预览 · 回到实时 ↺</button>
      <span v-else class="live">实时</span>
      <time>{{ dateAt(now, 'UTC').slice(5).replace('-', '/') }}　{{ clock(now, 'UTC') }} UTC</time>
      <div class="legend"><span>日出</span><span>日落</span></div>
    </div>
    <div class="ruler" :style="{ '--progress': value / 1439 * 100 + '%' }">
      <div class="ticks" aria-hidden="true">
        <i v-for="n of 97" :key="n" :class="{ past: (n - 1) * 15 <= value }"/>
      </div>
      <div class="times" aria-hidden="true">
        <span v-for="n of 9" :key="n">{{ String((n - 1) * 3).padStart(2, '0') }}:00</span>
      </div>
      <div class="needle"/>
      <input type="range" min="0" max="1439" step="1" :value="value" @input="seek"
        aria-label="24 小时时间轴，协调世界时" :aria-valuetext="clock(now, 'UTC') + ' UTC'" />
    </div>
  </footer>
</template>

<style scoped>
footer {
  position: absolute; bottom: max(env(safe-area-inset-bottom), 18px); left: var(--side); right: var(--side);
  color: #aec1d4; font-size: 11px; animation: enter .8s .38s both;
}
.meta, .legend, .legend span, .live { display: flex; align-items: center; gap: 7px }
.meta { height: 30px; margin-bottom: 6px; gap: 12px }
.live { color: var(--gold); font-weight: 600; letter-spacing: .08em }
.live::before {
  content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; box-shadow: 0 0 9px;
}
.back { height: 34px; letter-spacing: 0 }
.legend { margin-left: auto; gap: 14px }
.legend span::before { content: ''; width: 15px; height: 2px; color: #ffbe57; background: currentColor; box-shadow: 0 0 6px }
.legend span + span::before { color: #7acaff }
.ruler { position: relative; padding-top: 7px }
.ticks, .times { display: flex; justify-content: space-between }
.ticks { height: 17px; align-items: end; border-bottom: 1px solid #7797b45c }
.ticks i { width: 1px; background: #7595ad; height: 4px }
.ticks i:nth-child(4n+1) { height: 9px }
.ticks i:nth-child(12n+1) { height: 16px }
.ticks .past { background: var(--gold) }
.ticks::before { content: ''; position: absolute; width: var(--progress); height: 1px; background: #ffcc75 }
.times { margin-top: 8px; font: 11px ui-monospace, monospace }
.times span:nth-child(even) { display: none }
.needle {
  position: absolute; top: 4px; height: 23px; width: 2px; left: var(--progress); transform: translateX(-50%);
  background: var(--gold); box-shadow: 0 0 10px #ffbb55;
}
.needle::before {
  content: ''; position: absolute; left: -4px; top: -2px; width: 10px; height: 10px;
  border-radius: 50%; background: #ffe8ab; box-shadow: 0 0 12px #ffbb55;
}
input { position: absolute; inset: 0 -8px; width: calc(100% + 16px); height: 100%; margin: 0; opacity: 0; cursor: ew-resize; touch-action: none }
.ruler:focus-within { outline: 1px solid #ffda8944; outline-offset: 6px }
@media (min-width: 680px) {
  .times span:nth-child(even) { display: inline }
  footer { font-size: 13px; bottom: 28px }
  .meta { margin-bottom: 12px }
}
@media (max-height: 500px) {
  footer { bottom: 8px }
  .meta { margin: 0; height: 22px }
  .times { margin-top: 3px }
}
@media (max-width: 360px) { .legend { gap: 6px } .legend span::before { width: 8px } }
</style>
