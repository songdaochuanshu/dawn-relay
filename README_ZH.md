# 日出接力 · Dawn Relay

[English](README.md)

此刻，哪里正在迎来清晨？在世界点阵地图上沿金色日出线追光，查看最接近日出的城市与下一站。蓝线标记日落，暗部表示夜半球。

Vue 3 + TypeScript + Vite 实现的中文静态应用。计算和绘图都在浏览器中完成，无后端、注册、追踪或运行时外部 API。

- **看接力**　从 115 座内置城市中，选出日出时刻与现在相差最小的一站，可能刚刚日出，也可能仍在等待。下一站是其他城市中最早即将日出的一座。倒计时和晨昏线每秒更新，夜间城市灯火是装饰性的示意。
- **查城市**　点地图上的城市、顶部站名或按 `/` 搜索城市、国家和时区。详情展示当地今天的日出、日落和昼长。可单指拖动、双指捏合、双击放大或使用滚轮。放大后再次双击可还原上次视角，其他缩放或平移会重置该记录。点眼睛收起信息与工具栏，点日出图标回到日出城市。
- **追日出**　镜头每 8 秒沿日出线巡航，轮播与现在相差不超过 30 分钟的日出，范围内没有城市时跟随最近一站。手动拖动或缩放会停止巡航。开启系统的减少动态效果偏好可关闭飞行、惯性和装饰动画。
- **预览**　底部时间轴覆盖当前 UTC 日。拖动期间预览该时刻的晨昏线、城市和倒计时，松手自动回到实时。
- **我的位置**　点击准星后才请求浏览器定位（需 HTTPS 或本地开发环境）。坐标仅保留在当前页面内存中，不上传。通过本地打包的 [tz-lookup](https://www.npmjs.com/package/@photostructure/tz-lookup) 按坐标匹配时区。边界附近可能有偏差，无法匹配或浏览器不支持时会标明使用设备时区。拒绝授权可继续搜索城市。
- **分享**　点击分享，用 Canvas 在本机生成当前接力首站和晨昏线地图的 PNG，可下载或长按保存。

## 本地运行

需要 Node.js 20.19+（20.x）或 22.12+ 和 npm。建议 Node.js 24。

```sh
npm ci
npm run dev
```

访问终端显示的本地地址。可选命令为 `npm run typecheck`（类型检查）、`npm run build`（输出到 `dist/`）和 `npm run preview`（本地预览构建结果）。

## 计算方法

1. `src/lib/solar.ts` 使用 [美国海军天文台的低精度太阳坐标公式](https://aa.usno.navy.mil/faq/sun_approx)。从 J2000.0 起的天数推算太阳平黄经、平近点角、黄经与黄赤交角，得到赤经、赤纬 δ，结合 UTC 和均时差换算直射点经度。
2. 在纬度 φ、相对直射点经差 H 处，太阳高度 h 满足 `sin h = sin φ sin δ + cos φ cos δ cos H`。日出和日落采用太阳中心高度 −0.833°，近似补偿大气折射和太阳视半径。`src/lib/map.ts` 把这条等高度圆分为晨、昏两弧，投影到等距经纬网，在经度接缝断开。
3. 每个 UTC 日计算前后各两天共五天的事件，以 10 分钟步长寻找阈值穿越，再二分至一秒以内。上穿为日出，下穿为日落。使用绝对时间比较事件，避免跨日混淆。
4. `src/lib/local.ts` 用浏览器 Intl 和城市 IANA 时区定位当地今天与明天的起点，累加两者之间所有日照区间，兼顾夏令时、跨午夜日照和一天只有一次穿越的情况。没有穿越时按日初高度区分极昼与极夜。

**限制**　仅代表内置城市的近似日出，城市稀疏时可能相差较久。结果依赖设备时钟和时区数据库，不考虑地形、海拔或实时气象。极区接近临界日期时，短于采样间隔的昼夜可能漏算。二分精度不代表实际观测精度。

**地图数据**　`src/data/land.json` 由 [Natural Earth](https://www.naturalearthdata.com/) 公共领域 1:50m 陆地数据（经 [world-atlas 2.0.2](https://github.com/topojson/world-atlas)，见 [许可](src/data/world-atlas.LICENSE)）离线栅格化。每行存储 300 × 150 网格上的陆地区间，左闭右开。小岛可能省略，城市坐标独立于点阵。

---

## English

Dawn Relay follows sunrise across a dotted world map. Gold marks sunrise, blue marks sunset, and the darker hemisphere is in night. This Chinese-language Vue 3, TypeScript and Vite app is entirely static. It needs no server-side logic, accounts, tracking or external API calls.

The current stop is the closest sunrise in absolute time among 115 cities, just past or still ahead. The next stop is the earliest future sunrise in a different city. The countdown and terminator update every second. Night lights are illustrative. Select a city or press `/` to search. Pan and zoom the map, or follow sunrises within 30 minutes of now on an eight-second rotation. If that window is empty, the map follows the nearest sunrise. Pan or zoom to stop cruising. Pinch, double-tap or use the wheel to zoom. Double-tap again to restore the previous view. The eye hides the headline and folds the toolbar. Reduced motion disables flights, inertia and decorative effects. Scrub the UTC day timeline to preview and release it to return to live time. Share creates a local PNG of the headline city and map.

The crosshair requests browser geolocation only on demand, over HTTPS or localhost. Coordinates stay in page memory. A bundled time zone index matches coordinates locally. Results near borders can vary. A labeled device time zone fallback is used when lookup or browser support is unavailable. City search works without location permission.

### Run locally

Use Node.js 20.19+ on the 20.x line or 22.12+ and npm. Node.js 24 is recommended.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Optional commands include `npm run typecheck`, `npm run build` (static output in `dist/`) and `npm run preview` (local preview of that output).

### Calculation

The [USNO approximate solar coordinates](https://aa.usno.navy.mil/faq/sun_approx) give right ascension and declination from days since J2000.0. UTC and the equation of time give the subsolar longitude. At latitude φ, with declination δ and local hour angle H, solar altitude h follows `sin h = sin φ sin δ + cos φ cos δ cos H`. Both the map and city events use −0.833° for the solar center to approximate refraction and the solar radius. The map projects the morning and evening halves of this circle onto a longitude/latitude grid.

A rolling five-day UTC schedule brackets crossings every ten minutes and bisects each bracket to under one second. Rising and falling crossings are compared as absolute timestamps. Browser Intl and IANA time zones determine local civil-day boundaries. Summing daylight intervals between those boundaries handles daylight saving changes and daylight across midnight. With no crossings, the initial altitude distinguishes polar day from polar night.

Results are estimates for the bundled cities. Coverage gaps, device clock and time-zone data affect results. Terrain, elevation and weather are excluded. Very short polar daylight or darkness can fall between samples. Numerical precision does not imply observational accuracy.

Land dots use a bundled 300 × 150 raster of public-domain Natural Earth 1:50m land via [world-atlas](src/data/world-atlas.LICENSE). Small islands can disappear at this resolution.

## 许可证

[MIT](LICENSE)
