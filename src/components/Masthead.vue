<script setup lang="ts">
defineProps<{ cruising: boolean }>()
defineEmits<{ search: []; share: []; cruise: [] }>()
</script>

<template>
  <header data-map-obstacle>
    <h1>
      <svg class="logo" viewBox="0 0 48 40" aria-hidden="true">
        <path d="M6 21a18 18 0 1 1 36 0ZM2 24h44v3H2zm5 6h34v2H7zm7 5h20v1.5H14z" />
      </svg>
      <span>日出接力 <small>DAWN RELAY</small></span>
    </h1>
    <button class="action" aria-label="搜索城市" title="搜索城市 (/)" @click="$emit('search')">
      <svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <span>搜索城市</span>
    </button>
    <button class="action" aria-label="分享" title="分享" @click="$emit('share')">
      <svg viewBox="0 0 24 24"><path d="M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2"/></svg>
      <span>分享</span>
    </button>
    <button class="primary" :aria-pressed="cruising" @click="$emit('cruise')">
      <svg viewBox="0 0 24 24" class="play">
        <path v-if="cruising" d="M6 4h4v16H6zm8 0h4v16h-4z"/>
        <path v-else d="M6 4l13 8-13 8z"/>
      </svg>
      {{ cruising ? '停止巡航' : '追日出' }}
    </button>
  </header>
</template>

<style scoped>
header, h1, .action { display: flex; align-items: center }
header {
  position: absolute; top: max(env(safe-area-inset-top), 12px); left: var(--side); right: var(--side);
  gap: 2px; padding-bottom: 10px; border-bottom: 1px solid var(--line);
}
h1 {
  margin-right: auto; gap: 9px; font: 700 clamp(16px, 4.7vw, 23px)/1.2 var(--display);
  letter-spacing: .09em; white-space: nowrap;
}
.logo { color: var(--ember); width: 36px; height: auto; fill: currentColor; stroke: none }
h1 small { display: block; margin-top: 4px; font: 10px/1 var(--mono); letter-spacing: .16em; color: var(--gold) }
.action { justify-content: center; gap: 9px; min-width: 40px; height: 42px; font-size: 14px }
.action span { display: none }
.primary { margin-left: 7px }
.primary[aria-pressed=true] { background: var(--ink); color: var(--gold); box-shadow: inset 0 0 0 1px var(--gold) }
.play { fill: currentColor; width: 16px; height: 16px }
@media (min-width: 720px) {
  header { top: max(3.2dvh, env(safe-area-inset-top)); gap: 26px; padding-bottom: 16px }
  .action span { display: inline }
  .logo { width: 54px }
  h1 { gap: 14px }
  h1 small { letter-spacing: .39em }
  .primary { padding-inline: 21px; height: 43px; font-size: 15px }
}
@media (max-width: 355px) {
  header { gap: 0 }
  .primary { margin-left: 0; padding-inline: 9px; gap: 4px }
  h1 { gap: 5px }
  .logo { width: 27px }
}
@media (max-height: 680px) {
  header { top: max(7px, env(safe-area-inset-top)); padding-bottom: 5px }
  .logo { width: 33px }
}
@media (max-height: 500px) {
  header { gap: 6px; border: 0 }
  .primary { height: 34px; font-size: 13px }
  h1 small, .action span { display: none }
}
</style>
