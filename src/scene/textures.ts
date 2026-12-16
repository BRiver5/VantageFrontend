/** Текстуры Pixi из холстов, которые сцена рисует сама (поля воды и высот, круги, искажение) */
import { Texture } from 'pixi.js'

/** Холст → текстура; scaleMode — как растягивать между пикселями ('nearest' — без сглаживания, для полей данных) */
export function canvasTexture(canvas: HTMLCanvasElement, scaleMode: 'linear' | 'nearest' = 'linear'): Texture {
  const tex = Texture.from(canvas)
  tex.source.scaleMode = scaleMode
  return tex
}
