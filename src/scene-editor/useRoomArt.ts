/**
 * Картинки жетонов и ссылки на существ комнаты для редактора сцены: портрет героя, арт существа
 * или своя картинка жетона; существа из справочника — для появлений в сценарии.
 */
import { useCallback, useMemo } from 'react'
import { parsePortrait } from '../characters/portrait'
import type { MapToken } from '../maps/types'
import type { RoomContextValue } from '../rooms/RoomProvider'
import { creatureArt, creatureName } from '../rooms/table/parts'

export function useRoomArt(data: RoomContextValue['data']) {
  const artOf = useCallback(
    (t: MapToken): string | null => {
      if (t.image_url) return t.image_url
      if (t.character_id) {
        const c = data?.characters.find((x) => x.id === t.character_id)
        return c?.avatar_url ? parsePortrait(c.avatar_url).src : null
      }
      const cr = t.creature_id ? data?.creatures.find((x) => x.id === t.creature_id) : null
      return cr ? creatureArt(cr) : null
    },
    [data?.characters, data?.creatures],
  )
  const creatureRefs = useMemo(
    () =>
      (data?.creatures ?? [])
        .map((c) => ({ ref: ('catalog_ref' in c ? (c.catalog_ref as string | null) : null) ?? '', name: creatureName(c) }))
        .filter((c) => c.ref),
    [data?.creatures],
  )
  return { artOf, creatureRefs }
}
