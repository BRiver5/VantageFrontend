/**
 * Недавнее: адрес, значок и раздел записи — по тем же разделам, что и избранное.
 */
import { Star } from 'lucide-react'
import { favoriteKind } from '../favorites/kinds'
import type { RecentEntry } from './store'

/** Адрес, значок и раздел записи; раздел, которого фронт не знает, — без ссылки */
export function recentMeta(r: RecentEntry) {
  const k = favoriteKind(r.kind)
  return { href: k ? k.href(r.ref_id) : null, icon: k?.icon ?? Star, label: k?.label ?? '' }
}
