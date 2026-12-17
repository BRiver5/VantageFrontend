/**
 * База знаний: значок страницы по её типу.
 */
import { FileText, ScrollText, Store, UserRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { PageType } from '../../types/rooms'

/** Значок страницы по её типу: линейный, как остальные значки сайта */
export const PAGE_ICON: Record<PageType, LucideIcon> = { page: FileText, quest: ScrollText, npc: UserRound, shop: Store }

export function PageIcon({ type }: { type?: PageType | null }) {
  const Icon = PAGE_ICON[type ?? 'page'] ?? FileText
  return <Icon aria-hidden="true" />
}
