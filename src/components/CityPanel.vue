<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { cities, type City } from '../data/cities'
import { clock, dateAt, localDay } from '../lib/local'
import type { SolarEvent } from '../lib/solar'

const props = defineProps<{ initial?: City; preview: boolean; now: number; events: SolarEvent[] }>()
const city = shallowRef(props.initial)
const emit = defineEmits<{ select: [City] }>()
function choose(item: City) {
  city.value = item
  emit('select', item)
}
const search = ref('')
const results = computed(() => {
  const key = search.value.trim().toLowerCase().replaceAll(' ', '_')
  return cities.filter(c => [c.name, c.country, c.zone.toLowerCase()].some(s => s.includes(key)))
})
const date = computed(() => city.value ? dateAt(props.now, city.value.zone) : '')
const info = computed(() => city.value && localDay(city.value, date.value, props.events))
</script>

<template>
  <template v-if="city && info">
    <p>{{ city.country }} · {{ city.zone }}</p>
    <h2 class="city">{{ city.name }}</h2>
    <p>{{ preview ? '预览 · ' : '' }}{{ date }}　当地时间 {{ clock(now, city.zone) }}</p>
    <div class="daylight" aria-hidden="true" :key="city.name">
      <div :style="{ width: info.daylight * 100 + '%' }" />
    </div>
    <dl>
      <div><dt>日出</dt><dd>{{ info.rise }}</dd></div>
      <div><dt>日落</dt><dd>{{ info.set }}</dd></div>
      <div><dt>昼长</dt><dd>{{ info.duration }}</dd></div>
    </dl>
    <p v-if="info.polar" class="polar" :class="{ night: !info.daylight }">{{ info.polar }} · {{ info.daylight ? '今天太阳不落' : '今天太阳不升起' }}</p>
    <p v-else-if="info.rise === '—'">当地今天只有日落，没有日出。</p>
    <p v-else-if="info.set === '—'">当地今天只有日出，没有日落。</p>
    <p v-else>按当地自然日估算，— 表示当天无此事件。</p>
    <p v-if="city.name === '我的位置'">按上方时区计算。位置仅在本页用于计算和标记。</p>
    <button class="outline wide" @click="city = undefined">查看其他城市</button>
  </template>
  <template v-else>
    <h2>查找城市</h2>
    <input autofocus type="search" v-model="search" placeholder="输入城市、国家或时区" aria-label="搜索城市"
      @keydown.enter.prevent="!$event.isComposing && results.length && choose(results[0])" />
    <div class="cities">
      <button v-for="item in results" :key="item.name" @click="choose(item)">
        {{ item.name }} <small>{{ item.country }}</small>
        <span>{{ clock(now, item.zone) }}　›</span>
      </button>
      <p v-if="!results.length">未找到城市，请试试其他关键词。</p>
    </div>
  </template>
</template>

<style scoped>
.city { font: 700 34px/1.25 var(--display) }
.daylight { margin-top: 20px; height: 3px; background: #637cb2 }
.daylight div {
  height: 100%; background: var(--ember);
  box-shadow: 0 0 10px #ffb96166; animation: daybreak .65s ease-out; transform-origin: left;
}
@keyframes daybreak { from { transform: scaleX(0) } }
.polar { color: var(--gold) }
.polar.night { color: #93d5ff }
dl { margin: 6px 0 18px }
dl div, .cities button {
  display: flex; align-items: center; width: 100%; padding: 15px 0;
  border-bottom: 1px solid var(--line); font-size: 15px;
}
dl div:nth-child(2) dd { color: var(--dusk) }
dd { color: var(--gold); margin-left: auto; font-size: 20px }
input {
  margin: 10px 0; width: 100%; border: 1px solid var(--line); padding: 14px;
  border-radius: 0; background: #211d33; font: inherit; color: white;
}
.cities { max-height: 52dvh; overflow-y: auto; overscroll-behavior: contain }
small { margin-left: 10px; color: var(--muted) }
.cities span { margin-left: auto; color: var(--muted); padding-right: 8px }
</style>
