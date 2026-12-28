import type { City } from '../data/cities'

// Only called from a user gesture. Coordinates stay in memory for this page.
export function locate(): Promise<City> {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext || !navigator.geolocation) {
      reject(new Error('此环境无法定位。请使用 HTTPS，或搜索城市查看日照。'))
      return
    }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      resolve({
        name: '我的位置',
        country: '设备时区',
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        lat: coords.latitude,
        lon: coords.longitude,
      })
    }, error => {
      reject(new Error(error.code === 1
        ? '定位权限未开启，仍可搜索城市查看日照。'
        : '暂时无法获取位置，请稍后重试或搜索城市。'))
    }, { timeout: 10000, maximumAge: 60000, enableHighAccuracy: false })
  })
}
