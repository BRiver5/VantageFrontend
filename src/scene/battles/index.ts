/** Боевые карты сцен официальных кампаний. Данные карты грузятся, когда её открыли. */
import type { BattlePlan } from './plan'

export const BATTLES: Record<string, () => Promise<{ default: BattlePlan }>> = {
  gralhund: () => import('./gralhund'),
  hideout: () => import('./hideout'),
  mausoleum: () => import('./mausoleum'),
  'mausoleum-summer': () => import('./mausoleum/summer'),
  'mausoleum-winter': () => import('./mausoleum/winter'),
  mistshore: () => import('./mistshore'),
  'mistshore-autumn': () => import('./mistshore/autumn'),
  'mistshore-winter': () => import('./mistshore/winter'),
  trollskull: () => import('./trollskull'),
  warehouse: () => import('./warehouse'),
}
