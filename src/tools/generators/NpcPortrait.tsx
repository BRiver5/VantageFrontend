/** Генератор НИП: портрет по тегам внешности, готовой картинкой с сервера. */
import { Loader2 } from 'lucide-react'

import { usePortrait, type Look } from '../../npc/portrait'

export function NpcPortrait({ look, face, theme, label }: { look: Look; face: number; theme: string | null; label: string }) {
  const src = usePortrait(look, face, theme, 'photo')
  if (src === null) return null
  return (
    <div className="gen-portrait" aria-busy={src === undefined}>
      {src ? <img src={src} alt={label} draggable={false} /> : <Loader2 className="gen-spin" role="status" aria-label="Портрет рисуется" />}
    </div>
  )
}
