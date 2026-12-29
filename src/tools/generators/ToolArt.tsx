/** Генераторы: картина раздела (ставит админ) — баннером над инструментом. */
import { useEffect, useState } from 'react'

import { getGeneratorArt, type GeneratorArt } from '../../api/namegen'
import { Img } from '../../media'

export function ToolArt({ id }: { id: string }) {
  const [all, setAll] = useState<Record<string, GeneratorArt> | null>(null)
  useEffect(() => {
    let alive = true
    getGeneratorArt().then(
      (art) => alive && setAll(art),
      () => alive && setAll({}),
    )
    return () => {
      alive = false
    }
  }, [])
  const art = all?.[id]
  if (!art) return null
  return (
    <Img
      key={art.image}
      className="gen-art"
      src={art.image}
      alt=""
      aria-hidden="true"
      draggable={false}
      sizeHint={960}
      style={{ objectPosition: art.position }}
    />
  )
}
