/** Боевые карты сцен официальных кампаний. Данные карты грузятся, когда её открыли. */
import type { BattlePlan } from './plan'

export const BATTLES: Record<string, () => Promise<{ default: BattlePlan }>> = {
  cellar: () => import('./cellar'),
  'cellar-summer': () => import('./cellar/summer'),
  'cellar-autumn': () => import('./cellar/autumn'),
  gralhund: () => import('./gralhund'),
  hideout: () => import('./hideout'),
  mausoleum: () => import('./mausoleum'),
  'mausoleum-summer': () => import('./mausoleum/summer'),
  'mausoleum-winter': () => import('./mausoleum/winter'),
  mill: () => import('./mill'),
  'mill-summer': () => import('./mill/summer'),
  'mill-autumn': () => import('./mill/autumn'),
  'mill-winter': () => import('./mill/winter'),
  mistshore: () => import('./mistshore'),
  'mistshore-autumn': () => import('./mistshore/autumn'),
  'mistshore-winter': () => import('./mistshore/winter'),
  tower: () => import('./tower'),
  'tower-summer': () => import('./tower/summer'),
  'tower-autumn': () => import('./tower/autumn'),
  'tower-winter': () => import('./tower/winter'),
  trollskull: () => import('./trollskull'),
  warehouse: () => import('./warehouse'),
}
