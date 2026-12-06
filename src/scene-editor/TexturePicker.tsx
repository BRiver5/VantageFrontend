/**
 * Выбор текстуры: полоса пути, стена, земля, декор стены, стиль моста. Варианты — из набора биома
 * (значение — ключ биома) и из библиотеки (значение — id ассета). Пусто — рисуется цветом.
 */
import { useEffect, useMemo, useState } from 'react'
import { assetThumb, assetTitle, searchAssets, type Asset } from '../maps/assets'
import type { BiomeSet } from '../scene/biome'

export type TextureUse = 'path' | 'wall' | 'ground' | 'decor'

const BIOME_PREFIX: Record<TextureUse, string[]> = {
  path: ['paths/'],
  wall: ['walls/', 'paths/'],
  ground: ['terrain/', 'patterns/', 'materials/'],
  decor: ['objects/'],
}
const LIB_KIND: Record<TextureUse, string> = { path: 'wall_texture', wall: 'wall_texture', ground: 'terrain', decor: 'decor' }

type Option = { value: string; title: string; thumb: string }

type Props = {
  use: TextureUse
  value: string | null | undefined
  biome: BiomeSet | null
  onChange: (v: string | null) => void
  label: string
  allowNone?: boolean
}

export function TexturePicker({ use, value, biome, onChange, label, allowNone = true }: Props) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [lib, setLib] = useState<Asset[]>([])

  const fromBiome = useMemo<Option[]>(
    () =>
      Object.entries(biome?.assets ?? {})
        .filter(([k]) => BIOME_PREFIX[use].some((p) => k.startsWith(p)))
        .filter(([k, a]) => use !== 'path' || a.data?.mode === 'path' || k.startsWith('paths/'))
        .map(([k, a]) => ({ value: k, title: a.title.ru || a.title.en || k, thumb: a.urls.medium || a.urls.original })),
    [biome, use],
  )

  useEffect(() => {
    if (!open) return
    let live = true
    const t = setTimeout(() => {
      const kinds = use === 'ground' ? ['terrain', 'material'] : [LIB_KIND[use]]
      void Promise.all(kinds.map((kind) => searchAssets({ kind, q, limit: 60 }))).then((rs) => live && setLib(rs.flatMap((r) => r.items)))
    }, 250)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [open, q, use])

  const libOpts: Option[] = lib.map((a) => ({ value: a.id, title: assetTitle(a), thumb: assetThumb(a) }))
  const all = [...fromBiome, ...libOpts]
  const cur = all.find((o) => o.value === value)
  const match = (o: Option) => !q || o.title.toLowerCase().includes(q.toLowerCase()) || o.value.includes(q)

  return (
    <div className="se-tex">
      <span className="se-label">{label}</span>
      <button type="button" className="se-tex-cur" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {cur ? <img src={cur.thumb} alt="" /> : <span className="se-tex-none" />}
        <span>{cur?.title ?? (value ? 'выбрано' : 'цветом')}</span>
      </button>
      {open && (
        <div className="se-tex-pop">
          <input className="se-search" type="search" placeholder="Поиск" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск текстуры" autoFocus />
          <div className="se-tex-grid">
            {allowNone && (
              <button type="button" className={`se-asset${!value ? ' is-on' : ''}`} title="Без текстуры" onClick={() => (onChange(null), setOpen(false))}>
                <span className="se-tex-none" />
              </button>
            )}
            {fromBiome.filter(match).map((o) => (
              <button key={o.value} type="button" className={`se-asset${o.value === value ? ' is-on' : ''}`} title={`${o.title} (биом)`} onClick={() => (onChange(o.value), setOpen(false))}>
                <img src={o.thumb} alt="" loading="lazy" />
              </button>
            ))}
            {libOpts.map((o) => (
              <button key={o.value} type="button" className={`se-asset${o.value === value ? ' is-on' : ''}`} title={o.title} onClick={() => (onChange(o.value), setOpen(false))}>
                <img src={o.thumb} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
