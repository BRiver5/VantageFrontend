/**
 * Фон страницы генераторов — картинка раздела, которую поставил админ (/namegen/art).
 * Ключи по порядку: сам генератор или набор, его категория, главная («hub»); первый, у которого есть фон.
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

export function GenBackdrop({ keys }: { keys: (string | null | undefined)[] }) {
  const art = useArt()
  const found = keys.map((k) => (k ? art[k] : undefined)).find(Boolean)
  if (!found) return null
  return (
    <div className="gen-backdrop" aria-hidden="true" style={{ '--gen-dim': 1 - found.strength / 100 } as CSSProperties}>
      <Img key={found.image} src={found.image} alt="" draggable={false} style={{ objectPosition: found.position }} />
    </div>
  )
}
