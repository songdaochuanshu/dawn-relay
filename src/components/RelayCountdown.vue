<script setup lang="ts">
import { computed } from 'vue'
import { countdown } from '../lib/local'

const props = defineProps<{ remaining: number }>()
const time = computed(() => countdown(props.remaining))
</script>

<template>
  <span class="counter" role="timer" :aria-label="'距下一站日出 ' + time">
    <span v-for="(digit, index) in time" :key="index" aria-hidden="true" :class="{ colon: digit === ':' }">{{ digit }}</span>
  </span>
</template>

<style scoped>
.counter {
  display: flex; flex: none; color: var(--gold);
  font: 500 clamp(23px, 6.8vw, 34px)/1.2 var(--mono);
}
.counter > span { flex: 0 0 1ch; text-align: center }
.counter .colon { color: var(--ember) }
@media (min-width: 780px), (min-aspect-ratio: 13/10) {
  .counter { font-size: clamp(18px, 2.6vw, 40px) }
}
@media (max-height: 500px) { .counter { font-size: 17px } }
</style>
