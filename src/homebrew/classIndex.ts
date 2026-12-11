/** Классы справочника для своих подклассов: картинка родительского класса и заклинатель ли он. */
import { useEffect, useState } from 'react'
import { fetchAll, type GameClass, type HomebrewSubclassData } from '../api'

export interface ClassInfo {
  name: string
  image: string | null
  caster: boolean
}
interface ClassIndex {
  of: (d: Pick<HomebrewSubclassData, 'parent_class_id' | 'parent_class_name'>) => ClassInfo | null
}

type Loaded = { byId: Map<string, ClassInfo>; byName: Map<string, ClassInfo> }

/* классы обеих редакций — один раз на всё приложение */
let loading: Promise<Loaded> | null = null
function loadClasses(): Promise<Loaded> {
  loading ??= Promise.all([fetchAll<GameClass>('classes', { edition: '2024' }), fetchAll<GameClass>('classes', { edition: '2014' })])
    .catch(() => [[], []] as GameClass[][])
    .then(([a, b]) => {
      const byId = new Map<string, ClassInfo>()
      const byName = new Map<string, ClassInfo>()
      for (const c of [...b, ...a]) {
        const info = { name: c.class_name, image: c.image_gallery?.[0] ?? null, caster: c.is_caster }
        byId.set(c.id, info)
        const key = c.class_name.trim().toLowerCase()
        if (!byName.get(key)?.image) byName.set(key, info)
      }
      return { byId, byName }
    })
  return loading
}

const EMPTY: ClassIndex = { of: () => null }

/** Классы справочника для подписи и арта подклассов (загружаются, только когда нужны) */
export function useClassIndex(enabled = true): ClassIndex {
  const [index, setIndex] = useState<ClassIndex>(EMPTY)
  useEffect(() => {
    if (!enabled) return
    let alive = true
    void loadClasses().then((all) => {
      if (!alive) return
      setIndex({
        of: (d) => {
          const byId = d.parent_class_id ? all.byId.get(d.parent_class_id) : undefined
          const byName = all.byName.get((d.parent_class_name || '').trim().toLowerCase())
          // у класса 2024 может не быть картинки — берём её у одноимённого класса 2014
          if (byId && !byId.image && byName?.image) return { ...byId, image: byName.image }
          return byId ?? byName ?? null
        },
      })
    })
    return () => {
      alive = false
    }
  }, [enabled])
  return index
}
