import type { City } from '../data/cities'

async function locationZone(lat: number, lon: number) {
  try {
    // Load the bundled index only after consent. No coordinates leave the page.
    const { default: lookup } = await import('@photostructure/tz-lookup')
    const zone = lookup(lat, lon)
    // Older browsers may not yet know a newly introduced IANA identifier.
    new Intl.DateTimeFormat('zh-CN', { timeZone: zone })
    return { zone, country: '所在地时区' }
  } catch {
    return { zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', country: '设备时区（备用）' }
  }
}

export async function locate(): Promise<City> {
  if (!window.isSecureContext || !navigator.geolocation) {
    throw new Error('当前环境无法定位，请使用 HTTPS 或搜索城市。')
  }
  const { coords } = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, error => {
      const message = error.code === 1
        ? '定位被拒绝，请在浏览器的网站设置中允许定位，或搜索城市。'
        : error.code === 3 ? '定位超时，请稍后重试或搜索城市。'
          : '暂时无法获取位置，请稍后重试或搜索城市。'
      reject(new Error(message))
    }, { timeout: 10000, maximumAge: 60000, enableHighAccuracy: true })
  })
  const { latitude: lat, longitude: lon } = coords
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    throw new Error('未能获取有效坐标，请重试或搜索城市。')
  }
  return { name: '我的位置', lat, lon, ...await locationZone(lat, lon) }
}
