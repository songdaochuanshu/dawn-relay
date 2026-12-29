<script setup lang="ts">
import { computed } from 'vue'
import type { Point } from '../map/camera'
import { smooth } from '../map/sky'

const props = defineProps<{ point: Point; progress: number }>()
const approach = computed(() => smooth(.38, .94, props.progress))
</script>

<template>
  <svg aria-hidden="true" viewBox="-64 -64 128 128"
    :style="{ transform: `translate3d(${point.x}px,${point.y}px,0)` }"
    :class="{ landed: progress >= 1 }">
    <g :opacity="approach">
      <!-- The two halves of the horizon close on the pin as the sun rises. -->
      <path v-for="side in [-1, 1]" :key="side" d="M15 0h18m-15 4h10"
        :transform="`scale(${side} 1) translate(${11 * (1 - approach)} 0)`" />
      <path d="M-14 0a14 14 0 0 1 28 0Z" fill="var(--ember)" stroke="none"
        :transform="`translate(0 -18) scale(1 ${smooth(.62, 1, progress)})`" />
      <path d="M-21 -18h42" />
    </g>
  </svg>
</template>

<style scoped>
svg {
  position: absolute; left: -64px; top: -64px; width: 128px; height: 128px;
  stroke: var(--gold); stroke-width: 1.5; stroke-linecap: round; fill: none;
}
.landed { animation: settle .86s ease-in both }
@keyframes settle { 0%, 24% { opacity: 1 } 100% { opacity: 0 } }
@media (prefers-reduced-motion: reduce) { svg { display: none } }
</style>
