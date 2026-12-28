<script setup lang="ts">
import { ref } from 'vue'
import { poster } from '../lib/poster'
import type { SolarEvent } from '../lib/solar'

const props = defineProps<{ now: number; current: SolarEvent; next: SolarEvent; preview: boolean }>()
// Freeze the image, caption and any retry at the same instant.
const snapshot = { ...props }
const image = ref('')
function generate() {
  try {
    image.value = poster(snapshot.current, snapshot.next, snapshot.now, snapshot.preview)
  } catch {
    image.value = ''
  }
}
generate()
</script>

<template>
  <h2>{{ snapshot.preview ? '分享预览日出' : '分享此刻的日出' }}</h2>
  <template v-if="image">
    <img :src="image" :alt="snapshot.current.city.name + ' 日出，下一站 ' + snapshot.next.city.name + '，世界晨昏线地图'"
      @error="image = ''" />
    <p>也可以长按图片保存</p>
    <a :href="image" class="primary wide" download="dawn-relay.png">保存分享图</a>
  </template>
  <template v-else>
    <p role="alert">分享图生成失败，请重试。</p>
    <button class="outline wide" @click="generate">重新生成</button>
  </template>
</template>

<style scoped>
img { animation: enter .35s ease-out both }
</style>
