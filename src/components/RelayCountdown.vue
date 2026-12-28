<script setup lang="ts">
import { computed } from 'vue'
import { countdown } from '../lib/local'

const props = defineProps<{ remaining: number; preview: boolean }>()
const time = computed(() => countdown(props.remaining))
</script>

<template>
  <span class="counter" role="timer" :aria-label="'距下一站日出 ' + time">
    <span v-for="(digit, index) in time" :key="index" aria-hidden="true" :class="{ colon: digit === ':' }">
      <span :key="digit" :class="{ roll: !preview && digit !== ':' }">{{ digit }}</span>
    </span>
  </span>
</template>

<style scoped>
.counter {
  display: flex; flex: none; color: var(--gold);
  font: 500 clamp(23px, 6.8vw, 34px)/1.2 var(--mono);
}
.counter > span { width: 1ch; text-align: center; perspective: 3em }
.counter .colon { color: var(--ember) }
.counter span { display: block }
.roll { animation: tick .34s cubic-bezier(.2,.76,.28,1); transform-origin: center bottom }
@keyframes tick {
  from { transform: translateY(-.24em) rotateX(46deg); opacity: .45; color: white }
  65% { transform: translateY(.035em) rotateX(-4deg) }
}
@media (min-width: 780px), (min-aspect-ratio: 13/10) {
  .counter { font-size: clamp(18px, 2.6vw, 40px) }
}
@media (max-height: 500px) { .counter { font-size: 17px } }
</style>
