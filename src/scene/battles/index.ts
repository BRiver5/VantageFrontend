/** Боевые карты сцен официальных кампаний. Данные карты грузятся, когда её открыли. */
import type { BattlePlan } from './plan'

export const BATTLES: Record<string, () => Promise<{ default: BattlePlan }>> = {
  gralhund: () => import('./gralhund'),
  hideout: () => import('./hideout'),
  trollskull: () => import('./trollskull'),
  warehouse: () => import('./warehouse'),
}
