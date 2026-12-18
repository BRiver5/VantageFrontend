/** Поля карты мира: размытие и прочие операции над сетками чисел. */

/** Размытие по квадрату радиуса r в обе стороны; три прохода — почти гаусс */
export function blur(src: Float32Array, w: number, h: number, r: number, passes = 3): Float32Array {
  let a = Float32Array.from(src)
  let b = new Float32Array(src.length)
  const line = new Float32Array(Math.max(w, h))
  const run = (get: (j: number) => number, set: (j: number, v: number) => void, n: number) => {
    for (let j = 0; j < n; j++) line[j] = get(j)
    let acc = 0
    for (let j = -r; j <= r; j++) acc += line[Math.min(n - 1, Math.max(0, j))]
    for (let j = 0; j < n; j++) {
      set(j, acc / (2 * r + 1))
      acc += line[Math.min(n - 1, j + r + 1)] - line[Math.max(0, j - r)]
    }
  }
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++)
      run(
        (x) => a[y * w + x],
        (x, v) => (b[y * w + x] = v),
        w,
      )
    ;[a, b] = [b, a]
    for (let x = 0; x < w; x++)
      run(
        (y) => a[y * w + x],
        (y, v) => (b[y * w + x] = v),
        h,
      )
    ;[a, b] = [b, a]
  }
  return a
}

/** Билинейно растянуть поле sw×sh до dw×dh */
export function resample(src: Float32Array, sw: number, sh: number, dw: number, dh: number): Float32Array {
  if (sw === dw && sh === dh) return Float32Array.from(src)
  const out = new Float32Array(dw * dh)
  for (let y = 0; y < dh; y++) {
    const fy = Math.min(sh - 1, Math.max(0, ((y + 0.5) * sh) / dh - 0.5))
    const y0 = Math.floor(fy)
    const y1 = Math.min(sh - 1, y0 + 1)
    const ty = fy - y0
    for (let x = 0; x < dw; x++) {
      const fx = Math.min(sw - 1, Math.max(0, ((x + 0.5) * sw) / dw - 0.5))
      const x0 = Math.floor(fx)
      const x1 = Math.min(sw - 1, x0 + 1)
      const tx = fx - x0
      const a = src[y0 * sw + x0] + (src[y0 * sw + x1] - src[y0 * sw + x0]) * tx
      const b = src[y1 * sw + x0] + (src[y1 * sw + x1] - src[y1 * sw + x0]) * tx
      out[y * dw + x] = a + (b - a) * ty
    }
  }
  return out
}

/** RGBA-маску — тем же способом, по каналам RGB (альфа 255) */
export function resampleRGBA(src: Uint8ClampedArray, sw: number, sh: number, dw: number, dh: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(dw * dh * 4)
  const ch = new Float32Array(sw * sh)
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < ch.length; i++) ch[i] = src[i * 4 + c]
    const r = resample(ch, sw, sh, dw, dh)
    for (let i = 0; i < r.length; i++) out[i * 4 + c] = r[i]
  }
  for (let i = 3; i < out.length; i += 4) out[i] = 255
  return out
}
