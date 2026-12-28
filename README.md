<p align="center"><img src="public/icon-512.png" width="120" alt="logo" /></p>

# Dawn Relay · 日出接力

[中文](README_ZH.md)

Where is morning arriving right now? Chase the golden sunrise line across a dot-matrix world map, see the city closest to sunrise and the next stop. The blue line marks sunset; the dark side is night.

Live: https://dawn-relay.pages.dev

## Features

- **The relay**: from 115 built-in cities, the one whose sunrise is closest to now, plus the next city to see sunrise, with a live countdown and terminator line updated every second
- **City lookup**: tap a city or press `/` to search; details show today's sunrise, sunset and day length
- **Full-screen map**: pinch zoom, drag, double-tap, inertia, night-side city lights, glowing terminator
- **My location**: fly-to animation to your position with local sunrise/sunset
- **24-hour timeline**: scrub through the day and watch the terminator sweep
- **Chase sunrise**: an auto-cruising camera that follows the sunrise line
- **Share image**: generate a poster of the current relay

All computation happens in the browser — no backend, no account, no tracking, no runtime external APIs. The interface is in Chinese.

## Tech

Vue 3 + TypeScript + Vite. Solar position is computed locally with a low-precision apparent-sun model (verified against known sunrise times).

## Development

```bash
npm ci
npm run dev
npm run build   # output in dist/
```

## License

[MIT](LICENSE)
