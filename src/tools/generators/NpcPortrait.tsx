/** Генератор НИП: портрет по тегам внешности, одной картинкой. */
import { Loader2 } from 'lucide-react'

import type { GeneratedSet } from '../../api/namegen'
import { usePortrait, type Look } from '../../npc/portrait'

interface NpcPortraitProps {
  look: Look
  face: number
  theme: string | null
  hint: GeneratedSet['portrait']
  label: string
}

export function NpcPortrait({ look, face, theme, hint, label }: NpcPortraitProps) {
  const src = usePortrait(look, face, theme, 'photo', hint)
  if (src === null) return null
  return (
    <div className="gen-portrait" aria-busy={src === undefined}>
      {src ? <img src={src} alt={label} draggable={false} /> : <Loader2 className="gen-spin" role="status" aria-label="Портрет рисуется" />}
    </div>
  )
}
