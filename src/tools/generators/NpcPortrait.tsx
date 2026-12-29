/** Генератор НИП: портрет по тегам внешности, одной картинкой. Пока рисуется и у народа без портрета — первая буква имени. */
import { Loader2 } from 'lucide-react'

import type { GeneratedSet } from '../../api/namegen'
import { usePortrait } from '../../npc/portrait'

export function NpcPortrait({ set, name, label }: { set: GeneratedSet; name: string; label: string }) {
  const src = usePortrait(set.look, set.face, set.theme, 'photo', set.portrait)
  return (
    <div className="gen-portrait" aria-busy={src === undefined}>
      {src ? (
        <img key={src} src={src} alt={label} draggable={false} />
      ) : (
        <>
          <span aria-hidden="true">{name.replace(/[«»"]/g, '').slice(0, 1)}</span>
          {src === undefined && <Loader2 className="gen-spin" role="status" aria-label="Портрет рисуется" />}
        </>
      )}
    </div>
  )
}
