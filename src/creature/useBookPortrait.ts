/** Портрет именного НИП из книги, если в бестиарии картинки нет. Виден вошедшим, как и сама книга. */
import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'

/** creature – id существа без своей картинки; null – искать не нужно */
export function useBookPortrait(creature: string | null): string | null {
  const { user } = useAuth()
  const [found, setFound] = useState<{ creature: string; url: string } | null>(null)
  const wanted = user ? creature : null
  useEffect(() => {
    if (!wanted) return
    let gone = false
    const load = async () => {
      const p = (await import('./bookPortraits')).bookPortrait(wanted)
      if (!p || gone) return
      const { bookArtUrl } = await import('../tools/quests/bookArt')
      const url = await bookArtUrl(p.book, p.art, true)
      if (!gone) setFound({ creature: wanted, url })
    }
    // книга не открылась — остаётся обычная заглушка
    load().catch(() => {})
    return () => {
      gone = true
    }
  }, [wanted])
  return found && found.creature === wanted ? found.url : null
}
