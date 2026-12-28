<script setup lang="ts">
import { computed } from 'vue'
import type { RelayCurve } from '../map/relay'

const props = defineProps<{ curve: RelayCurve; preview: boolean }>()
const path = computed(() => {
  const { from, control, to } = props.curve
  return `M${from.x} ${from.y} Q${control.x} ${control.y} ${to.x} ${to.y}`
})
</script>

<template>
  <svg aria-hidden="true">
    <g v-for="side in [-1, 0, 1]" :key="side" :transform="'translate(' + side * curve.world + ' 0)'">
      <path :d="path" stroke="#200e2a" stroke-width="3.5" opacity=".5"/>
      <path :d="path" stroke="var(--gold)" stroke-width="1.3" opacity=".93"/>
      <g v-if="!preview" class="flow">
        <path :d="path" pathLength="100" style="--tail: 24px" stroke="#ff8d4b" stroke-width="6" opacity=".38"/>
        <path :d="path" pathLength="100" style="--tail: 12px" stroke="#ffd675" stroke-width="3"/>
        <path :d="path" pathLength="100" style="--tail: 1px" stroke="#fffbea" stroke-width="5"/>
      </g>
      <circle v-if="!preview" class="arrival" :cx="curve.to.x" :cy="curve.to.y" r="8" stroke="var(--gold)"/>
    </g>
  </svg>
</template>

<style scoped>
svg { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke-linecap: round; --cycle: 4.6s }
/* All three dashes end at the same distance along the curve. */
.flow path { stroke-dasharray: var(--tail) 150px; animation: travel var(--cycle) linear infinite }
.arrival { transform-box: fill-box; transform-origin: center; animation: receive var(--cycle) ease-out infinite }
@keyframes travel {
  0% { stroke-dashoffset: var(--tail) }
  76% { stroke-dashoffset: calc(var(--tail) - 100px) }
  95%, 100% { stroke-dashoffset: calc(var(--tail) - 125px) }
}
@keyframes receive {
  0%, 74% { opacity: 0; transform: scale(.8) }
  76% { opacity: 1; transform: scale(1) }
  100% { opacity: 0; transform: scale(2.6) }
}
@media (prefers-reduced-motion: reduce) { .flow, .arrival { display: none } }
</style>
