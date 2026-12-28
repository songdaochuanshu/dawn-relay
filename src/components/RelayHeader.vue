<script setup lang="ts">
import type { SolarEvent } from '../lib/solar'
import type { City } from '../data/cities'
import { clock, countdown, proximity } from '../lib/local'

defineProps<{ now: number; current: SolarEvent; next: SolarEvent; preview: boolean }>()
defineEmits<{ select: [City] }>()
</script>

<template>
  <section class="story" aria-label="日出接力">
    <button class="headline" :key="current.city.name" @click="$emit('select', current.city)">
      <span class="eyebrow">{{ preview ? '预览日出' : '正在日出' }}
        <small>{{ proximity(current.time - now) }}</small>
      </span>
      <strong :style="{ '--letters': current.city.name.length }">{{ current.city.name }}</strong>
      <span class="local">{{ current.city.country }}
        <i/>当地 {{ clock(now, current.city.zone) }}
        <i/><span class="sun">{{ clock(current.time, current.city.zone) }} 日出</span>
      </span>
    </button>
    <button class="next" @click="$emit('select', next.city)">
      <svg viewBox="0 0 40 20" aria-hidden="true"><circle cx="3" cy="10" r="2"/><path d="M6 10h30m-7-6 7 6-7 6"/></svg>
      <span>下一站</span>
      <b :key="next.city.name">{{ next.city.name }}</b>
      <span class="counter" :aria-label="'距日出 ' + countdown(next.time - now)">
        <span v-for="(digit, i) of countdown(next.time - now)" :key="i">
          <Transition name="roll"><em :key="digit">{{ digit }}</em></Transition>
        </span>
      </span>
    </button>
  </section>
</template>

<style scoped>
.story { pointer-events: none; animation: enter .95s .12s both }
.story button { pointer-events: auto; text-align: left; text-shadow: 0 2px 18px #030e20 }
.headline {
  display: grid; gap: clamp(9px, 1.7vh, 24px); justify-items: start;
  animation: enter .75s both;
}
.eyebrow {
  font-size: 13px; font-weight: 600; display: flex; gap: 12px;
  align-items: center; color: var(--gold); letter-spacing: .18em;
}
.eyebrow::before { content: ''; width: 32px; height: 1px; background: currentColor }
small { letter-spacing: .04em; font-weight: 400; color: #bdcede; font-size: 12px }
strong {
  display: block; font-size: min(17vw, 9.5vh, calc(85vw / var(--letters)));
  letter-spacing: -.025em; font-weight: 750; line-height: 1.16; color: #fff5db;
}
.local { font-size: clamp(12px, 3.2vw, 16px); display: flex; align-items: center; gap: .8em; color: #dfebf6 }
.local i { width: 2px; height: 2px; border-radius: 50%; background: #afc1d4 }
.sun { color: var(--gold) }
.next { display: flex; gap: 9px; color: var(--muted); align-items: center; font-size: 13px; min-height: 42px }
.next svg { color: var(--gold); width: 30px; height: 20px }
b { color: #fff7ea; font-size: 16px; font-weight: 550; animation: enter .6s both }
.counter { display: flex; color: var(--gold); font: 15px/1.2 ui-monospace, monospace; letter-spacing: .01em }
.counter span { overflow: hidden; display: grid }
em { grid-area: 1 / 1; font-style: normal }
.roll-enter-active, .roll-leave-active { transition: transform .38s ease, opacity .38s }
.roll-enter-from { opacity: 0; transform: translateY(-95%) }
.roll-leave-to { opacity: 0; transform: translateY(95%) }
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
