/**
 * Словари движка (состояния, типы урона) и подписи var.*, state.*, char.flags.* — их объявляют
 * способности этого героя. Набор способностей поменялся (уровень, выбор, предмет) — подписи
 * перечитываются. У копии в комнате подписи берутся по источнику: каталог знает его набор.
 */
import { useEffect, useState } from 'react'
import { getEngineCatalog, getEngineDictionaries, type EngineDictionaries } from '../../api'
import { useAsync } from '../../hooks/useAsync'
import type { Character, Sheet } from '../../types/character'

export function useEngineLabels(character: Character | null, sheet: Sheet | null, room: { sourceCharacterId?: string | null } | undefined) {
  const [dict, setDict] = useState<EngineDictionaries | null>(null)
  const [labels, setLabels] = useState<Record<string, string>>({})

  useEffect(() => {
    void getEngineDictionaries().then(setDict)
  }, [])

  const abilityKey = sheet?.abilities.map((a) => a.slug).join(',') ?? ''
  const characterId = character?.id
  const sourceId = room ? (character as { source_character_id?: string } | null)?.source_character_id : undefined
  useAsync(
    [characterId, abilityKey, room?.sourceCharacterId, sourceId],
    () => {
      if (!characterId || !abilityKey) return
      return getEngineCatalog(room?.sourceCharacterId ?? sourceId ?? characterId)
    },
    (c) => {
      setLabels(c.labels)
      if (c.dictionaries) setDict(c.dictionaries)
    },
    () => {},
  )

  return { dict, labels }
}
