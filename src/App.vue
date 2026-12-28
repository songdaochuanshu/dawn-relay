<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import CityPanel from './components/CityPanel.vue'
import SharePanel from './components/SharePanel.vue'
import RelayHeader from './components/RelayHeader.vue'
import WorldMap from './components/WorldMap.vue'
import TimeRail from './components/TimeRail.vue'
import { cities, type City } from './data/cities'
import { day, minute, relay, schedule } from './lib/solar'
import { locate } from './lib/location'

const real = ref(Date.now())
const preview = ref<number>()
const now = computed(() => preview.value ?? real.value)
const utcDay = computed(() => Math.floor(now.value / day) * day)
const events = computed(() => schedule(cities, utcDay.value))
const stops = computed(() => relay(events.value, now.value))
const cruising = ref(false)
const turn = ref(0)
const focus = computed(() => {
  const { current, nearby } = stops.value
  return cruising.value ? nearby[turn.value % nearby.length] : current
})

const map = ref<InstanceType<typeof WorldMap>>()
const collapsed = ref(false)
const modal = ref<HTMLDialogElement>()
const panel = ref<'city' | 'poster'>()
const selected = shallowRef<City>()
const user = shallowRef<City>()
const locating = ref(false)
const notice = ref('')
const details = computed(() => user.value
  ? events.value.concat(schedule([user.value], utcDay.value))
  : events.value)

function seek(time?: number) {
  cancelLocation()
  cruising.value = false
  preview.value = time
  if (time === undefined) tick()
}

async function fly(city: City) {
  cruising.value = false
  selected.value = city
  await nextTick()
  if (modal.value?.open && selected.value === city) map.value?.fly(city)
}

async function openCity(city?: City) {
  if (panel.value) return
  cancelLocation()
  selected.value = city
  panel.value = 'city'
  await nextTick()
  modal.value!.showModal()
  if (city) await fly(city)
}

let request = 0
function cancelLocation() {
  if (locating.value) request++
  locating.value = false
  notice.value = ''
}
function manual() {
  cancelLocation()
  cruising.value = false
}

async function myLocation() {
  if (locating.value) return
  const id = ++request
  cruising.value = false
  locating.value = true
  notice.value = ''
  try {
    const city = await locate()
    if (id !== request) return
    user.value = city
    preview.value = undefined
    tick()
    await openCity(city)
  } catch (error) {
    if (id !== request) return
    notice.value = error instanceof Error && !(error instanceof DOMException) ? error.message : '无法定位，请检查权限或使用城市搜索。'
  } finally {
    if (id === request) locating.value = false
  }
}

async function share() {
  cancelLocation()
  if (preview.value === undefined) tick()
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

watch([panel, collapsed, notice, locating], () => map.value?.refresh(), { flush: 'post' })

watch(cruising, (enabled, _, cleanup) => {
  turn.value = 0
  if (enabled) {
    cancelLocation()
    preview.value = undefined
    tick()
    const timer = window.setInterval(() => { if (!panel.value) turn.value++ }, 8000)
    cleanup(() => clearInterval(timer))
  }
})

// Wake at the next displayed countdown change, even for a fractional-second sunrise.
let timer: number
function tick() {
  clearTimeout(timer)
  real.value = Date.now()
  if (document.hidden || preview.value !== undefined) return
  const until = stops.value.next.time - real.value
  const delay = Math.min(until % 1000 || 1000, minute - real.value % minute)
  timer = window.setTimeout(tick, Math.max(1, real.value + delay - Date.now()))
}
onMounted(() => {
  tick()
  window.addEventListener('pageshow', tick)
  window.addEventListener('keydown', shortcut)
  document.addEventListener('visibilitychange', tick)
})
onBeforeUnmount(() => {
  cancelLocation()
  clearTimeout(timer)
  window.removeEventListener('pageshow', tick)
  window.removeEventListener('keydown', shortcut)
  document.removeEventListener('visibilitychange', tick)
})
</script>

<template>
  <main>
    <WorldMap ref="map" :time="now" :current="stops.current.city" :next="stops.next.city"
      :focus="focus.city" :cruising="cruising" :turn="turn" :user="user" :preview="preview !== undefined"
      @select="openCity" @manual="manual" />
    <div class="shade" :class="{ subtle: collapsed || panel }"/>
    <header v-show="!panel" data-map-obstacle>
      <h1>
        <svg class="logo" viewBox="0 0 44 38" aria-hidden="true">
          <path d="M2 26h40M8 31h28m-22 5h16M22 2v5M7 8l4 4m26-4-4 4M2 18l4 1m36-1-4 1"/>
          <path d="M11 25a11 11 0 0 1 22 0" fill="currentColor" stroke="none"/>
        </svg>
        日出接力 <small>DAWN RELAY</small>
      </h1>
      <button class="action" aria-label="搜索城市" title="搜索城市 (/)" @click="openCity()">
        <svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <span>搜索城市</span>
      </button>
      <button class="action" aria-label="分享" title="分享" @click="share">
        <svg viewBox="0 0 24 24"><path d="M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2"/></svg>
        <span>分享</span>
      </button>
      <button class="primary" :aria-pressed="cruising" @click="cruising = !cruising">
        <svg viewBox="0 0 24 24" class="play">
          <path v-if="cruising" d="M6 4h4v16H6zm8 0h4v16h-4z"/>
          <path v-else d="M6 4l13 8-13 8z"/>
        </svg>
        {{ cruising ? '停止巡航' : '追日出' }}
      </button>
    </header>
    <Transition name="fade">
      <RelayHeader v-if="!collapsed && !panel" :now="now" :current="stops.current" :next="stops.next"
        :preview="preview !== undefined" @select="openCity" />
    </Transition>
    <nav v-show="!panel" aria-label="地图控制" data-map-obstacle :class="{ folded: collapsed }">
      <button :aria-label="collapsed ? '展开信息' : '收起信息'" :title="collapsed ? '展开信息' : '收起信息'"
        :aria-expanded="!collapsed" @click="collapsed = !collapsed">
        <svg viewBox="0 0 24 24">
          <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>
          <path v-if="collapsed" d="M3 3l18 18"/>
        </svg>
      </button>
      <button title="我的位置" aria-label="我的位置" :aria-busy="locating" @click="myLocation">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/></svg>
      </button>
      <button title="回到日出城市" aria-label="回到日出城市" @click="manual(); map?.reset()">
        <svg viewBox="0 0 24 24"><path d="M2 17h20M6 21h12M12 3v3M3 8l2 2m16-2-2 2M6 17a6 6 0 0 1 12 0"/></svg>
      </button>
      <button title="放大" aria-label="放大" @click="map?.zoom(1.6)">
        <svg viewBox="0 0 24 24"><path d="M4 12h16M12 4v16"/></svg>
      </button>
      <button title="缩小" aria-label="缩小" @click="map?.zoom(1 / 1.6)">
        <svg viewBox="0 0 24 24"><path d="M4 12h16"/></svg>
      </button>
    </nav>
    <div v-if="locating || notice" class="notice" data-map-obstacle role="status">
      {{ locating ? '正在获取你的位置…' : notice }}
      <button v-if="locating" @click="cancelLocation">取消</button>
      <button v-if="notice" @click="openCity()">搜索</button>
      <button v-if="notice" aria-label="关闭提示" @click="notice = ''">×</button>
    </div>
    <TimeRail v-show="!panel" :now="now" :preview="preview !== undefined" @seek="seek" />
  </main>
  <dialog data-map-obstacle ref="modal" :class="{ north: selected && selected.lat < -65 }"
    :aria-label="panel === 'city' ? '城市日照' : '分享日出'"
    @close="panel = undefined; selected = undefined; map?.release()" @click.self="modal?.close()">
    <article>
      <button class="close" aria-label="关闭" @click="modal?.close()">×</button>
      <CityPanel v-if="panel === 'city'" :initial="selected" :now="now" :events="details"
        :preview="preview !== undefined" @select="fly" />
      <SharePanel v-else-if="panel === 'poster'" :now="now" :current="stops.current" :next="stops.next"
        :preview="preview !== undefined" />
    </article>
  </dialog>
</template>
