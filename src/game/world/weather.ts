/** Living weather + clock. Rain intensity drifts, lightning flashes occasionally. */

export const weather = {
  rain: 0.68,
  targetRain: 0.68,
  wetness: 0.92,
  lightning: 0,
  nextLightning: 14,
  /** 21:00 -> 04:00 loop, expressed in hours */
  hour: 22.6,
  timeScale: 0.0032,
  fogDensity: 1,
  wind: 0.4,
}

let t = 0

export function updateWeather(dt: number) {
  t += dt
  weather.rain += (weather.targetRain - weather.rain) * Math.min(1, dt * 0.4)
  weather.wetness = 0.7 + weather.rain * 0.3
  weather.hour += dt * weather.timeScale
  if (weather.hour > 28) weather.hour -= 7
  weather.fogDensity = 0.85 + Math.sin(t * 0.06) * 0.18 + weather.rain * 0.2

  if (t > weather.nextLightning) {
    weather.nextLightning = t + 18 + Math.random() * 26
    weather.lightning = 1
  }
  weather.lightning = Math.max(0, weather.lightning - dt * 3.2)
}

export function clockString() {
  const h = Math.floor(weather.hour) % 24
  const m = Math.floor((weather.hour % 1) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** 0 at dusk, 1 at deep night — used to tint the sky and fog. */
export function nightAmount() {
  const h = weather.hour % 24
  if (h >= 22 || h < 2) return 1
  if (h >= 19 && h < 22) return (h - 19) / 3
  return Math.max(0, 1 - (h - 2) / 3)
}
