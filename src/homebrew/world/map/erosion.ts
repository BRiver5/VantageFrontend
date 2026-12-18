/**
 * Капельная гидравлическая эрозия: тысячи капель стекают по склонам, размывают крутое и откладывают
 * наносы на пологом — появляются долины, ветвящиеся отроги и наносные равнины. Суша не опускается
 * ниже уровня моря (берега не меняются), море не поднимается выше. Высоты — в метрах, меняются на месте.
 */
import { rng } from './noise'

/** scaleW — ширина всей карты, если размывается её кусок (кисть): перепады считаются по ней */
export function erode(z: Float32Array, w: number, h: number, seed: number, amount = 1, scaleW = w) {
  const n = w * h
  // в «клетках»: перепад на клетку как у карты 512 пикселей — поведение капли не зависит от размера
  const k = scaleW / 512 / 1000
  const H = new Float32Array(n)
  const wasLand = new Uint8Array(n)
  let land = 0
  for (let i = 0; i < n; i++) {
    H[i] = z[i] * k
    if (z[i] > 0) {
      wasLand[i] = 1
      land++
    }
  }
  if (!land) return
  const r = rng(seed * 13 + 5)
  const drops = Math.floor(land * 0.35 * amount)
  const life = Math.round(24 + 30 * (scaleW / 512))
  const inertia = 0.06
  const capacity = 4
  const minSlope = 0.01
  const erodeK = 0.3
  const depositK = 0.3
  const evaporate = 0.015
  const gravity = 4

  // высота и наклон в точке (билинейно)
  const sample = (px: number, py: number, out: Float32Array) => {
    const x = Math.floor(px)
    const y = Math.floor(py)
    const fx = px - x
    const fy = py - y
    const i = y * w + x
    const a = H[i]
    const b = H[i + 1]
    const c = H[i + w]
    const d = H[i + w + 1]
    out[0] = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy
    out[1] = (b - a) * (1 - fy) + (d - c) * fy
    out[2] = (c - a) * (1 - fx) + (d - b) * fx
  }
  const g = new Float32Array(3)

  for (let dr = 0; dr < drops; dr++) {
    let px = 0
    let py = 0
    let found = false
    for (let t = 0; t < 8 && !found; t++) {
      px = 1 + r() * (w - 3)
      py = 1 + r() * (h - 3)
      found = H[Math.floor(py) * w + Math.floor(px)] > 0
    }
    if (!found) continue
    let dx = 0
    let dy = 0
    let speed = 1
    let water = 1
    let sediment = 0
    for (let step = 0; step < life; step++) {
      const x = Math.floor(px)
      const y = Math.floor(py)
      const fx = px - x
      const fy = py - y
      const i = y * w + x
      sample(px, py, g)
      const h0 = g[0]
      dx = dx * inertia - g[1] * (1 - inertia)
      dy = dy * inertia - g[2] * (1 - inertia)
      const len = Math.hypot(dx, dy)
      if (len < 1e-9) break
      dx /= len
      dy /= len
      px += dx
      py += dy
      if (px < 1 || py < 1 || px >= w - 2 || py >= h - 2) break
      sample(px, py, g)
      const dh = g[0] - h0
      // в море — всё, что несла, оседает у устья
      if (g[0] <= 0) {
        deposit(H, i, w, fx, fy, sediment)
        break
      }
      const cap = Math.max(-dh, minSlope) * speed * water * capacity
      if (sediment > cap || dh > 0) {
        const amt = dh > 0 ? Math.min(dh, sediment) : (sediment - cap) * depositK
        sediment -= amt
        deposit(H, i, w, fx, fy, amt)
      } else {
        const amt = Math.min((cap - sediment) * erodeK, -dh)
        sediment += take(H, i, w, fx, fy, amt)
      }
      speed = Math.sqrt(Math.max(0, speed * speed - dh * gravity))
      water *= 1 - evaporate
    }
  }
  for (let i = 0; i < n; i++) {
    const v = H[i] / k
    z[i] = wasLand[i] ? Math.max(1, v) : Math.min(-1, v)
  }
}

function deposit(H: Float32Array, i: number, w: number, fx: number, fy: number, amt: number) {
  H[i] += amt * (1 - fx) * (1 - fy)
  H[i + 1] += amt * fx * (1 - fy)
  H[i + w] += amt * (1 - fx) * fy
  H[i + w + 1] += amt * fx * fy
}

/** Снять до amt из четырёх клеток вокруг точки; возвращает, сколько сняли */
function take(H: Float32Array, i: number, w: number, fx: number, fy: number, amt: number): number {
  let got = 0
  const one = (j: number, wt: number) => {
    const a = Math.min(amt * wt, Math.max(0, H[j]))
    H[j] -= a
    got += a
  }
  one(i, (1 - fx) * (1 - fy))
  one(i + 1, fx * (1 - fy))
  one(i + w, (1 - fx) * fy)
  one(i + w + 1, fx * fy)
  return got
}
