<script setup lang="ts">
import { computed } from 'vue'
import RelayCountdown from './RelayCountdown.vue'
import { minute, type SolarEvent } from '../lib/solar'
import type { City } from '../data/cities'
import { clock, dateAt, proximity } from '../lib/local'

const props = defineProps<{ now: number; current: SolarEvent; next: SolarEvent; preview: boolean }>()
defineEmits<{ select: [City] }>()

const status = computed(() => {
  const delta = props.current.time - props.now
  if (Math.abs(delta) < minute / 2) return '正在日出'
  if (delta > 0) return delta <= 10 * minute ? '即将日出' : '日出将至'
  return delta >= -10 * minute ? '刚刚日出' : '已日出'
})

const riseDate = computed(() => {
  const { city, time } = props.current
  const date = dateAt(time, city.zone)
  return date === dateAt(props.now, city.zone) ? '' : date.slice(5).replace('-', '/') + ' '
})
</script>

<template>
  <section class="story" aria-label="日出接力" :class="{ preview }">
    <button class="headline" data-map-obstacle @click="$emit('select', current.city)">
      <span class="eyebrow">
        <svg viewBox="0 0 48 24" aria-hidden="true">
          <path d="M10 18a14 14 0 0 1 28 0" fill="currentColor" stroke="none" />
          <path d="M1 18h46M10 22h28" />
        </svg>
        {{ preview ? '预览 · ' : '' }}{{ status }}
        <small v-if="status !== '正在日出'">{{ proximity(current.time - now) }}</small>
      </span>
      <strong :key="current.city.name" :style="{ '--letters': current.city.name.length }">{{ current.city.name }}</strong>
      <span class="place">
        {{ current.city.country }}
        <span>{{ Math.abs(current.city.lat).toFixed(2) }}°{{ current.city.lat < 0 ? 'S' : 'N' }}
          {{ Math.abs(current.city.lon).toFixed(2) }}°{{ current.city.lon < 0 ? 'W' : 'E' }}</span>
      </span>
      <span class="local">
        当地 <time>{{ clock(now, current.city.zone) }}</time>
        <span>日出 <time>{{ riseDate }}{{ clock(current.time, current.city.zone) }}</time></span>
      </span>
    </button>
    <button class="next" data-map-obstacle @click="$emit('select', next.city)">
      <span class="destination">
        <span>下一站
          <svg viewBox="0 0 48 16" aria-hidden="true">
            <circle cx="3" cy="12" r="2"/><path d="M6 10Q24 -6 45 12m-1-7 1 7-7 1"/>
          </svg>
        </span>
        <b :key="next.city.name">{{ next.city.name }}</b>
      </span>
      <RelayCountdown :remaining="next.time - now" />
    </button>
  </section>
</template>

<style scoped>
.story {
  position: absolute; inset: max(calc(env(safe-area-inset-top) + 74px), 11.8%) var(--side) var(--rail);
  display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start;
  pointer-events: none;
}
.story button {
  pointer-events: auto; text-align: left; text-shadow: 0 2px 14px #100b1f; max-width: 100%;
}
.headline { display: grid; gap: clamp(5px, 1.1dvh, 14px); justify-items: start }
.eyebrow, .place, .local, .destination > span { display: flex; align-items: center }
.eyebrow { gap: 10px; font-size: 13px; font-weight: 600; color: var(--gold); letter-spacing: .14em }
.eyebrow svg { width: 38px; color: var(--ember) }
small { letter-spacing: .04em; font-weight: 400; color: var(--muted); font-size: 12px }
strong, b { font-family: var(--display); font-weight: 700; color: var(--paper); line-height: 1.18 }
strong {
  font-size: min(19vw, 9.5dvh, calc((100vw - 2 * var(--side)) / var(--letters)));
  letter-spacing: -.04em; margin-left: -.035em; white-space: nowrap;
}
.story:not(.preview) :is(strong, b) { animation: reveal .56s cubic-bezier(.18,.75,.2,1) }
@keyframes reveal {
  from { opacity: .3; transform: translateY(.14em); color: var(--ember) }
}
.place { color: var(--paper); gap: 13px; font-size: 14px; letter-spacing: .13em }
.place span { font: 12px var(--mono); color: var(--muted); letter-spacing: .02em; white-space: nowrap }
.local { flex-wrap: wrap; color: var(--muted); font-size: 12px; gap: .65em }
.local span { display: flex; align-items: center; gap: inherit; border-left: 1px solid var(--line); padding-left: 1.2em; margin-left: .55em }
time { color: var(--paper); font: 18px var(--mono) }
.local span time { color: var(--gold) }
.next {
  display: flex; width: 100%; justify-content: space-between; align-items: end; gap: 12px;
  padding: 12px 0; border-top: 1px solid var(--line);
}
.destination { display: grid; gap: 5px }
.destination > span { font-size: 12px; letter-spacing: .14em; gap: 10px; color: var(--muted) }
.destination svg { color: var(--ember); width: 44px; height: 16px }
b { font-size: clamp(17px, 5.4vw, 25px) }
@media (hover: hover) {
  button:hover :is(strong, b) { color: var(--gold) }
}
@media (min-width: 780px), (min-aspect-ratio: 13/10) {
  .story { right: 53%; top: 14%; justify-content: center; gap: clamp(25px, 6dvh, 76px) }
  .headline { gap: clamp(8px, 1.65dvh, 22px) }
  strong { font-size: min(10.4vw, 15.5dvh, calc((47vw - var(--side)) / var(--letters))) }
  .eyebrow { font-size: 15px }
  .eyebrow svg { width: 48px; height: 24px }
  .local { margin-top: 6px; font-size: 14px }
  time { font-size: clamp(19px, 2vw, 29px) }
  .place { font-size: 16px }
  .place span { font-size: 13px }
  .next { width: min(100%, 430px); padding: 18px 0 0 }
  b { font-size: clamp(18px, 1.9vw, 30px) }
}
@media (max-height: 680px) {
  .story { top: max(66px, calc(env(safe-area-inset-top) + 54px)); gap: 12px }
  .headline { gap: 4px }
  .next { padding: 7px 0 }
  .local { margin: 0 }
}
@media (max-width: 779px) and (min-height: 501px) and (max-height: 680px) and (max-aspect-ratio: 13/10) {
  .story .headline { max-width: calc(100% - 46px) }
  strong { font-size: min(19vw, 9.5dvh, calc((100vw - 2 * var(--side) - 46px) / var(--letters))) }
}
@media (max-height: 500px), (max-width: 620px) and (min-aspect-ratio: 13/10) {
  .story { top: max(54px, calc(env(safe-area-inset-top) + 44px)); gap: 6px }
  .place, .eyebrow, small, .local, .destination > span { font-size: 11px }
  .eyebrow svg { width: 26px; height: 14px }
  .place span { display: none }
  .headline { gap: 2px }
  .local { gap: 4px }
  .local span { margin: 0; padding-left: 6px }
  time, b { font-size: 14px }
  strong { font-size: min(12dvh, calc((47vw - var(--side)) / var(--letters))) }
  .next { gap: 4px; padding: 4px 0 }
  .destination { gap: 1px }
  .destination svg { width: 26px }
}
@media (max-width: 779px) and (max-height: 500px) and (max-aspect-ratio: 13/10) {
  strong { font-size: min(10dvh, calc((100vw - 2 * var(--side)) / var(--letters))) }
  .story { right: max(var(--side), 90px) }
  .story .next { width: calc(100vw - 2 * var(--side)); max-width: none }
}
</style>
