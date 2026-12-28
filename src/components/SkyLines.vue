<script setup lang="ts">
defineProps<{ dawn: string; dusk: string; projection: string; preview: boolean }>()
</script>

<template>
  <svg aria-hidden="true" :class="{ preview }">
    <defs>
      <path id="dawn" :d="dawn" vector-effect="non-scaling-stroke" />
      <path id="dusk" :d="dusk" vector-effect="non-scaling-stroke" />
      <g id="halo">
        <use href="#dawn" stroke="#ff5942" stroke-width="42" opacity=".11"/>
        <use href="#dawn" stroke="#ff783d" stroke-width="19" opacity=".25"/>
        <use href="#dawn" stroke="#ffad57" stroke-width="8" opacity=".49"/>
        <use href="#dusk" stroke="#6475ff" stroke-width="26" opacity=".15"/>
        <use href="#dusk" stroke="#87caff" stroke-width="8" opacity=".3"/>
      </g>
      <g id="horizon">
        <use href="#dawn" stroke="#ffaf5b" stroke-width="3.6"/>
        <use href="#dawn" stroke="#fffbe0" stroke-width="1.6"/>
        <use href="#dusk" stroke="var(--dusk)" stroke-width="1.6"/>
      </g>
    </defs>
    <g :transform="projection">
      <g class="glow">
        <use v-for="x in [-360, 0, 360]" :key="x" href="#halo" :x="x" />
      </g>
      <use v-for="x in [-360, 0, 360]" :key="x" href="#horizon" :x="x" />
    </g>
  </svg>
</template>

<style scoped>
svg { position: absolute; inset: 0; width: 100%; height: 100%; fill: none }
.glow { opacity: .72 }
svg:not(.preview) .glow { animation: breathe 6.4s ease-in-out infinite }
@keyframes breathe { 0%, 100% { opacity: .4 } 42% { opacity: 1 } }
</style>
