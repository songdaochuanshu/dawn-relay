<script setup lang="ts">
import type { SolarEvent } from '../lib/solar'
import type { City } from '../data/cities'
import { clock, countdown, proximity } from '../lib/local'

defineProps<{ now: number; current: SolarEvent; next: SolarEvent }>()
defineEmits<{ select: [City] }>()
</script>

<template>
  <section class="relay" aria-label="日出接力">
    <button class="stop current" @click="$emit('select', current.city)">
      <span class="label"><i/>正在日出</span>
      <strong>{{ current.city.name }}</strong>
      <span class="local">{{ current.city.country }} · 当地 {{ clock(now, current.city.zone) }}</span>
      <span class="extra">{{ clock(current.time, current.city.zone) }} 日出 · {{ proximity(current.time - now) }}</span>
    </button>
    <svg class="route" viewBox="0 0 240 90" aria-hidden="true">
      <defs>
        <radialGradient id="rays">
          <stop stop-color="#ffad3e" stop-opacity=".48"/>
          <stop offset="1" stop-color="#ffae33" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stop-color="#fff3b3"/><stop offset="1" stop-color="#ff9d32"/>
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="49" rx="76" ry="41" fill="url(#rays)"/>
      <path d="M6 66Q120 -33 234 66" stroke-dasharray="3 6" opacity=".64"/>
      <circle cx="6" cy="66" r="3" fill="currentColor"/>
      <path d="M223 65l12 2-4-11M70 57h100M92 64h56M107 71h26"/>
      <path d="M96 56a24 24 0 0 1 48 0" fill="url(#sun)" stroke="none"/>
      <path d="M120 23v-7M103 28l-4-6m-8 18-7-4m53-8 4-6m8 18 7-4"/>
    </svg>
    <button class="stop" @click="$emit('select', next.city)">
      <span class="label">下一站 <span aria-hidden="true">→</span></span>
      <strong>{{ next.city.name }}</strong>
      <span class="local">{{ next.city.country }} · 当地 {{ clock(now, next.city.zone) }}</span>
      <span class="extra">距日出 <b>{{ countdown(next.time - now) }}</b></span>
    </button>
  </section>
</template>

<style scoped>
.relay {
  display: grid; grid-template-columns: minmax(0,1fr) 15% minmax(0,1fr);
  align-items: center; margin: auto; width: min(100%, 940px); padding: 22px 4px 24px;
}
.stop { display: grid; justify-items: center; align-content: center; gap: 5px; min-width: 0 }
.label { font-size: 12px; letter-spacing: .14em; color: #b4cbe1 }
.current .label, .current strong, b { color: var(--gold) }
i {
  display: inline-block; width: 6px; height: 6px; border-radius: 50%; margin: 0 8px 2px 0;
  background: currentColor; box-shadow: 0 0 10px #ffad32;
}
strong { font-size: clamp(24px, 5.8vw, 48px); line-height: 1.25; font-weight: 600; letter-spacing: .035em }
.local, .extra { font-size: clamp(11px, 2.8vw, 14px); color: var(--muted) }
.extra { color: #cfddee }
b { letter-spacing: .05em; font-weight: 500 }
.route { width: 100%; height: auto; color: var(--gold); stroke-width: 1.6; margin-top: -16px }
@media(min-width: 680px) {
  .relay { grid-template-columns: 1fr 27% 1fr; padding: clamp(16px, 3vh, 42px) 0 }
  .stop { gap: 8px }
  .label { font-size: 14px }
}
</style>
