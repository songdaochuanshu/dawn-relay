<script setup lang="ts">
import { computed } from 'vue'
import { minute, type SolarEvent } from '../lib/solar'
import type { City } from '../data/cities'
import { clock, countdown, dateAt, proximity } from '../lib/local'

const props = defineProps<{ now: number; current: SolarEvent; next: SolarEvent; preview: boolean }>()
defineEmits<{ select: [City] }>()

const status = computed(() => {
  const delta = props.current.time - props.now
  if (Math.abs(delta) < minute / 2) return '正在日出'
  if (delta > 0) return delta <= 10 * minute ? '即将日出' : '日出将至'
  return delta >= -10 * minute ? '刚刚日出' : '已日出'
})
const remaining = computed(() => countdown(props.next.time - props.now))
const riseDate = computed(() => {
  const { city, time } = props.current
  const date = dateAt(time, city.zone)
  return date === dateAt(props.now, city.zone) ? '' : date.slice(5).replace('-', '/') + ' '
})
</script>

<template>
  <section class="story" aria-label="日出接力" :class="{ preview }">
    <button class="headline" data-map-obstacle :key="current.city.name" @click="$emit('select', current.city)">
      <span class="eyebrow">{{ preview ? '预览 · ' : '' }}{{ status }}
        <small v-if="status !== '正在日出'">{{ proximity(current.time - now) }}</small>
      </span>
      <strong :style="{ '--letters': current.city.name.length }">{{ current.city.name }}</strong>
      <span class="local">{{ current.city.country }}
        <i/>当地 {{ clock(now, current.city.zone) }}
        <i/><span class="sun">{{ riseDate }}{{ clock(current.time, current.city.zone) }} 日出</span>
      </span>
    </button>
    <button class="next" data-map-obstacle @click="$emit('select', next.city)">
      <svg viewBox="0 0 40 20" aria-hidden="true"><circle cx="3" cy="10" r="2"/><path d="M6 10h30m-7-6 7 6-7 6"/></svg>
      <span>下一站</span>
      <b :key="next.city.name">{{ next.city.name }}</b>
      <span class="counter" :aria-label="'距日出 ' + remaining">
        <span v-for="(digit, i) of remaining" :key="i" aria-hidden="true">
          <span :key="digit" :class="{ roll: !preview && digit !== ':' }">{{ digit }}</span>
        </span>
      </span>
    </button>
  </section>
</template>

<style scoped>
.story { pointer-events: none }
.story.preview .headline, .story.preview b { animation: none }
.story button { pointer-events: auto; text-align: left; text-shadow: 0 2px 18px #030e20 }
.headline {
  display: grid; gap: clamp(9px, 1.7vh, 24px); justify-items: start;
  animation: enter .24s both; max-width: 100%;
}
.eyebrow {
  font-size: 13px; font-weight: 600; display: flex; gap: 12px;
  align-items: center; color: var(--gold); letter-spacing: .18em;
}
.eyebrow::before { content: ''; width: 32px; height: 1px; background: currentColor }
small { letter-spacing: .04em; font-weight: 400; color: #bdcede; font-size: 12px }
strong {
  display: block; font-size: min(15vw, 8dvh, calc(82vw / var(--letters)));
  letter-spacing: -.025em; font-weight: 750; line-height: 1.16; color: #fff5db;
}
.local { font-size: clamp(12px, 3.2vw, 16px); display: flex; flex-wrap: wrap; align-items: center; gap: .8em; color: #dfebf6 }
.local i { width: 2px; height: 2px; border-radius: 50%; background: #afc1d4 }
.sun { color: var(--gold) }
.next { display: flex; max-width: 100%; gap: 9px; color: var(--muted); align-items: center; font-size: 13px; min-height: 42px }
.next > span { flex-shrink: 0 }
.next svg { color: var(--gold); width: 30px; height: 20px }
b { color: #fff7ea; font-size: 16px; font-weight: 550; animation: enter .22s both }
.counter {
  flex: none; display: flex; color: var(--gold); font: 15px/1.35 ui-monospace, monospace;
  font-variant-numeric: lining-nums tabular-nums; font-variant-position: normal;
}
/* One complete glyph per slot. Never clip or stack the outgoing digit. */
.counter > span { width: 1ch; text-align: center }
.counter span { display: block }
.roll { animation: settle .18s ease-out }
@keyframes settle { from { transform: translateY(2px); opacity: .8 } }
@media (max-width: 779px) and (max-aspect-ratio: 13/10) {
  .headline { gap: clamp(4px, 1.1dvh, 10px) }
  .next { max-width: 100%; font-size: 12px; gap: 6px }
  .next span { flex-shrink: 0 }
  .next b { font-size: 15px; line-height: 1.25 }
  .local { font-size: clamp(11px, 3vw, 15px); gap: .6em }
}
@media (max-width: 370px) {
  .next svg { display: none }
  .eyebrow { gap: 7px; letter-spacing: .06em }
}
@media (min-width: 780px), (min-aspect-ratio: 13/10) {
  strong { font-size: min(8vw, 14vh, calc(44vw / var(--letters))) }
  .next { margin-top: clamp(18px, 4.8vh, 65px); gap: 13px; font-size: 15px }
  b { font-size: 21px }
  .counter { font-size: 18px }
}
@media (max-height: 500px) {
  .headline { gap: 5px }
  .local, .eyebrow, small, .next { font-size: 11px }
  .next { margin-top: 5px; gap: 6px }
  .next svg { display: none }
  b, .counter { font-size: 13px }
}
</style>
