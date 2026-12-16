/** Холсты вне экрана: создать, сохранить в файл или адрес, плотность экрана */

/**
 * Новый холст w×h и его 2D-контекст. У свежего холста контекст есть всегда,
 * поэтому проверять его на null не нужно.
 */
export function canvas2d(w: number, h = w, options?: CanvasRenderingContext2DSettings): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return [canvas, canvas.getContext('2d', options)!]
}

/** Холст → файл (по умолчанию PNG). Не вышло — ошибка с текстом error */
export function canvasBlob(canvas: HTMLCanvasElement, type = 'image/png', quality?: number, error = 'Не удалось сохранить картинку'): Promise<Blob> {
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error(error))), type, quality))
}

/** Холст → blob-адрес PNG (для текстур). Освободить: URL.revokeObjectURL */
export async function canvasUrl(canvas: HTMLCanvasElement): Promise<string> {
  return URL.createObjectURL(await canvasBlob(canvas))
}

/** Плотность экрана, не больше max: выше 2 разница не видна, а холст растёт вчетверо */
export const screenDpr = (max = 2): number => Math.min(max, (typeof window === 'undefined' ? 1 : window.devicePixelRatio) || 1)
