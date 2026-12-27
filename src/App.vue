<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import CityPanel from './components/CityPanel.vue'
import RelayHeader from './components/RelayHeader.vue'
import WorldMap from './components/WorldMap.vue'
import { cities, type City } from './data/cities'
import { day, minute, relay, schedule } from './lib/solar'
import { clock, dateAt } from './lib/local'
import { poster } from './lib/poster'

const now = ref(Date.now())
const mapTime = computed(() => Math.floor(now.value / minute) * minute)
const utcDay = computed(() => Math.floor(now.value / day) * day)
const events = computed(() => schedule(cities, utcDay.value))
const stops = computed(() => relay(events.value, now.value))
const following = ref(false)
const turn = ref(0)
const focus = computed(() => {
  const { current, nearby } = stops.value
  return following.value ? nearby[turn.value % nearby.length] : current
})

const modal = ref<HTMLDialogElement>()
const panel = ref<'city' | 'poster'>()
const selected = shallowRef<City>()
const image = ref('')

async function openCity(city?: City) {
  selected.value = city
  panel.value = 'city'
  await nextTick()
  modal.value!.showModal()
}

async function share() {
  image.value = poster(stops.value.current, now.value)
  panel.value = 'poster'
  await nextTick()
  modal.value!.showModal()
}

function shortcut(event: KeyboardEvent) {
  if (event.key === '/' && !panel.value && !event.ctrlKey && !event.metaKey) {
    event.preventDefault()
    openCity()
  }
}

watch(following, (enabled, _, cleanup) => {
  turn.value = 0
  if (enabled) {
    const timer = window.setInterval(() => { if (!panel.value) turn.value++ }, 8000)
    cleanup(() => clearInterval(timer))
  }
})

let timer: number
function tick() { now.value = Date.now() }
onMounted(() => {
  timer = window.setInterval(tick, 1000)
  window.addEventListener('keydown', shortcut)
  document.addEventListener('visibilitychange', tick)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  window.removeEventListener('keydown', shortcut)
  document.removeEventListener('visibilitychange', tick)
})
</script>

<template>
  <header>
    <h1>
      <svg class="logo" viewBox="0 0 44 38" aria-hidden="true">
        <path d="M2 26h40M8 31h28m-22 5h16M22 2v5M7 8l4 4m26-4-4 4M2 18l4 1m36-1-4 1"/>
        <path d="M11 25a11 11 0 0 1 22 0" fill="currentColor" stroke="none"/>
      </svg>
      日出接力 <small>DAWN RELAY</small>
    </h1>
    <button class="outline search" aria-label="搜索城市" @click="openCity()">
      <svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <span>搜索城市</span><kbd>/</kbd>
    </button>
    <button class="outline" @click="share">
      <svg viewBox="0 0 24 24"><path d="M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2"/></svg>
      分享
    </button>
  </header>
  <main>
    <RelayHeader :now="now" :current="stops.current" :next="stops.next" @select="openCity" />
    <WorldMap :time="mapTime" :focus="focus" :next="stops.next.city"
      :following="following" @select="openCity" />
    <footer>
      <div class="legend"><span>日出线</span><span>日落线</span></div>
      <button class="primary follow" :aria-pressed="following" @click="following = !following">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path v-if="following" d="M6 4h4v16H6zm8 0h4v16h-4z"/>
          <path v-else d="M6 4l13 8-13 8z"/>
        </svg>
        {{ following ? '停止追日' : '追日出模式' }}
      </button>
      <time>{{ dateAt(now, 'UTC') }}　{{ clock(now, 'UTC') }} UTC</time>
    </footer>
  </main>
  <dialog ref="modal" :aria-label="panel === 'city' ? '城市日照' : '分享日出'"
    @close="panel = undefined; image = ''" @click.self="modal?.close()">
    <article>
      <button class="close" aria-label="关闭" @click="modal?.close()">×</button>
      <CityPanel v-if="panel === 'city'" :initial="selected" :now="now" :events="events" />
      <template v-else-if="panel === 'poster'">
        <h2>分享此刻的日出</h2>
        <img :src="image" alt="日出城市和晨昏线分享图" />
        <p>也可以长按图片保存</p>
        <a :href="image" class="primary wide" download="dawn-relay.png">保存分享图</a>
      </template>
    </article>
  </dialog>
</template>
