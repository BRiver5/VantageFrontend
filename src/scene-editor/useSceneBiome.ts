/**
 * Набор биома сцены для редактора: грузится по id биома карты; для кистей россыпи к нему
 * добавляются валуны из библиотеки (грузятся, когда впервые открыли «Объекты»).
 */
import { useEffect, useMemo, useState } from 'react'
import { loadBiome, type BiomeSet } from '../scene/biome'
import { loadLibraryRocks, withLibraryRocks, type LibraryRocks } from './libraryRocks'
import type { Tool } from './types'

export function useSceneBiome(biomeId: string | null, tool: Tool) {
  const [biome, setBiome] = useState<BiomeSet | null>(null)
  useEffect(() => {
    if (!biomeId) return setBiome(null)
    let ok = true
    void loadBiome(biomeId).then((b) => ok && setBiome(b))
    return () => {
      ok = false
    }
  }, [biomeId])

  const [rocks, setRocks] = useState<LibraryRocks | null>(null)
  useEffect(() => {
    if (tool !== 'object' || rocks) return
    let ok = true
    void loadLibraryRocks().then((r) => ok && setRocks(r))
    return () => {
      ok = false
    }
  }, [tool, rocks])
  const scatterBiome = useMemo(() => withLibraryRocks(biome, rocks), [biome, rocks])
  return { biome, scatterBiome }
}
