/**
 * Отделки корпуса: свет материала. Общие для 3D (theme.ts) и для атласа (render.ts): у дизайнов
 * со слоями-металлом карта материала хранит блик и долю отражения корпуса по этим числам.
 */
import type { Finish } from './types'

export interface FinishLight {
  /** рассеянный свет (цвет корпуса) */
  diffuse: number
  /** сила блика */
  specular: number
  /** узость блика */
  power: number
  /** отражение окружения */
  reflection: number
}

export const FINISH: Record<Finish, FinishLight> = {
  matte: { diffuse: 1, specular: 0.05, power: 6, reflection: 0 },
  satin: { diffuse: 0.95, specular: 0.22, power: 24, reflection: 0.05 },
  gloss: { diffuse: 0.9, specular: 0.7, power: 110, reflection: 0.16 },
  metal: { diffuse: 0.34, specular: 1, power: 220, reflection: 0.95 },
  // рассеянный свет металла уже приглушён в атласе (render.ts), отражение — по маске
  chrome: { diffuse: 1, specular: 1, power: 420, reflection: 1 },
  // хрусталь: прозрачный корпус, острые блики; отражение студии — по Френелю (сильное у краёв)
  glass: { diffuse: 1, specular: 1, power: 380, reflection: 1 },
  // перламутр: мягкий блик, радужное окружение по Френелю — к краям граней
  pearl: { diffuse: 0.92, specular: 0.8, power: 70, reflection: 0.8 },
  // блёстки: очень узкий блик на мелких наклонённых «искрах» карты нормалей
  glitter: { diffuse: 0.86, specular: 1, power: 900, reflection: 0.18 },
  // матовое стекло: мягкий широкий блик, слабое отражение
  frost: { diffuse: 1, specular: 0.5, power: 36, reflection: 0.5 },
}
