/**
 * Картинка раздела генераторов, которую поставил админ (/namegen/art), — в баннере раздела или генератора.
 * Ключи по порядку: сам генератор или набор, его категория, главная («hub»); первый, у которого есть картинка.
 */
import { useEffect, useState, type CSSProperties } from 'react'
import { getGeneratorArt, type GeneratorArt } from '../../api/namegen'
import { Img } from '../../media'

let cache: Record<string, GeneratorArt> | null = null
let pending: Promise<Record<string, GeneratorArt>> | null = null

function useArt(): Record<string, GeneratorArt> {
  const [art, setArt] = useState(cache ?? {})
  useEffect(() => {
    if (cache) return
    pending ??= getGeneratorArt().catch(() => ({}))
    let alive = true
    void pending.then((a) => {
      cache = a
      if (alive) setArt(a)
    })
    return () => {
      alive = false
    }
  }, [])
  return art
}

/** Картинка для этих ключей (или null, если ни у одного её нет) */
export function useBannerArt(keys: (string | null | undefined)[]): GeneratorArt | null {
  const art = useArt()
  return keys.map((k) => (k ? art[k] : undefined)).find(Boolean) ?? null
}

/** Картинка под содержимым баннера; у самого баннера — класс gen-has-art (затемнение и обрезка по краям) */
export function BannerArt({ art }: { art: GeneratorArt | null }) {
  if (!art) return null
  return (
    <div className="gen-banner-art" aria-hidden="true" style={{ '--gen-dim': 1 - art.strength / 100 } as CSSProperties}>
      <Img key={art.image} src={art.image} alt="" draggable={false} style={{ objectPosition: art.position }} />
    </div>
  )
}
