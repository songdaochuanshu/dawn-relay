<script setup lang="ts">
import type { Point } from '../map/camera'

defineProps<{ pins: Record<string, Point>; sunrises: Record<string, Point>; preview: boolean }>()
const translate = (p: Point) => ({ transform: `translate3d(${p.x}px,${p.y}px,0)` })
</script>

<template>
  <div aria-hidden="true" :class="{ preview }">
    <i v-for="(p, event) in sunrises" :key="event" class="sunrise" :style="translate(p)" />
    <i v-for="(p, kind) in pins" :key="kind" class="pin" :class="kind" :style="translate(p)" />
  </div>
</template>

<style scoped>
i { position: absolute; border-radius: 50% }
.pin {
  inset: -6px auto auto -6px; width: 12px; height: 12px;
  color: var(--gold); background: var(--ink); border: 2px solid currentColor;
}
.current {
  inset: -8px auto auto -8px; width: 16px; height: 16px;
  background: #fff8ce; border-color: var(--ember);
  box-shadow: 0 0 11px 3px #ff9e45, 0 0 32px 8px #ff602588;
}
.current::after, .focus::after, .user::after, .selected::after {
  content: ''; position: absolute; inset: -8px; border: 1px solid currentColor; border-radius: 50%;
}
.focus { background: var(--gold) }
.user, .selected { color: #94f1ff; background: currentColor; box-shadow: 0 0 12px #409cff }
.sunrise {
  inset: -49px auto auto -49px; width: 98px; height: 98px;
  background: radial-gradient(#fffbd4, #ffb239a8 21%, #ff623230 48%, transparent 70%);
}
.sunrise::after {
  content: ''; position: absolute; inset: 12%; border-radius: 50%; border: 1px solid var(--gold);
  opacity: .4;
}
/* A minute can pass in a single scrub frame. Keep the event legible
   without a full-strength flash on each crossing. */
.preview > .sunrise { opacity: .32 }
:not(.preview) > .sunrise::after { animation: first-light 3.2s ease-out infinite }
@keyframes first-light {
  from { transform: scale(.28); opacity: 1 }
  to { transform: scale(1.3); opacity: 0 }
}
</style>
