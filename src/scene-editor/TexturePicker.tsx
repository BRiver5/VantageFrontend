/**
 * Выбор текстуры: полоса пути, стена, земля, декор стены, стиль моста. Варианты — из набора биома
 * (значение — ключ биома) и из библиотеки (значение — id ассета). Пусто — рисуется цветом.
 */
import { useMemo, useState } from 'react'
import { assetThumb, assetTitle, searchAssets, type Asset } from '../maps/assets'
import { isCliffStrip, type BiomeSet } from '../scene/biome'
import { useDelayedEffect } from '../hooks/useDelayedEffect'
import { Button, TextField } from '../ui/kit'
import { focusSearch } from '../input/touch'

/** path — земля тропы или полоса; span — полоса моста/лестницы */
export type TextureUse = 'path' | 'span' | 'wall' | 'ground' | 'decor'

const BIOME_PREFIX: Record<TextureUse, string[]> = {
  path: ['terrain/', 'patterns/', 'paths/'],
  span: ['paths/'],
  wall: ['walls/', 'paths/'],
  ground: ['terrain/', 'patterns/', 'materials/'],
  decor: ['objects/'],
}
const LIB_KINDS: Record<TextureUse, string[]> = {
  path: ['terrain', 'wall_texture'],
  span: ['wall_texture'],
  wall: ['wall_texture'],
  ground: ['terrain', 'material'],
  decor: ['decor'],
}

/** полоса стены, а не заглушка торца («…_end»): заметно длиннее, чем высота */
export const isStrip = (a: Pick<Asset, 'width_px' | 'height_px'>) => !a.width_px || !a.height_px || a.width_px / a.height_px >= 3.5

/** у пути выбрана текстура земли (не полоса): рисуется кистью в земле, есть «Ширина края» */
export const groundTexture = (key: string | null | undefined): boolean => !!key && /^(terrain|patterns|materials)\//.test(key)

export type TextureOption = { value: string; title: string; thumb: string }
type Option = TextureOption

/** Варианты текстур: из набора биома и из библиотеки (подгружается, пока active, с поиском q). */
export function useTextureOptions(use: TextureUse, biome: BiomeSet | null, active: boolean, q: string) {
  const [lib, setLib] = useState<Asset[]>([])
  const fromBiome = useMemo<Option[]>(
    () =>
      Object.entries(biome?.assets ?? {})
        .filter(([k]) => BIOME_PREFIX[use].some((p) => k.startsWith(p)))
        .filter(([k, a]) => use !== 'span' || a.data?.mode === 'path' || k.startsWith('paths/'))
        // края обрывов — не тропы: им место у террас
        .filter(([k]) => (use !== 'path' && use !== 'span') || !isCliffStrip(k))
        // полосы троп — первыми
        .sort(([a], [b]) => Number(!a.startsWith('paths/')) - Number(!b.startsWith('paths/')))
        .map(([k, a]) => ({ value: k, title: a.title.ru || a.title.en || k, thumb: a.urls.medium || a.urls.original })),
    [biome, use],
  )
  useDelayedEffect(250, [active, q, use], () => {
    if (!active) return
    let live = true
    const kinds = LIB_KINDS[use]
    // стены без поиска — из «Стены / …» (иначе первыми идут линии и заборы), и только полосы, без торцевых заглушек
    const reqs =
      use === 'wall' && !q ? [searchAssets({ kind: 'wall_texture', category: 'Стены', limit: 120 })] : kinds.map((kind) => searchAssets({ kind, q, limit: 60 }))
    void Promise.all(reqs).then((rs) => live && setLib(rs.flatMap((r) => r.items).filter((a) => use !== 'wall' || isStrip(a))))
    return () => {
      live = false
    }
  })
  const libOpts = useMemo<Option[]>(() => lib.map((a) => ({ value: a.id, title: assetTitle(a), thumb: assetThumb(a) })), [lib])
  return { fromBiome, libOpts }
}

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
  const { fromBiome, libOpts } = useTextureOptions(use, biome, open, q)

  const all = [...fromBiome, ...libOpts]
  const cur = all.find((o) => o.value === value)
  const match = (o: Option) => !q || o.title.toLowerCase().includes(q.toLowerCase()) || o.value.includes(q)

  return (
    <div className="se-tex">
      <span className="se-label">{label}</span>
      <Button variant="frame" className="se-tex-cur" on={open} aria-pressed={undefined} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {cur ? <img src={cur.thumb} alt="" /> : <span className="se-tex-none" />}
        <span>{cur?.title ?? (value ? 'выбрано' : 'цветом')}</span>
      </Button>
      {open && (
        <div className="se-tex-pop">
          <TextField
            look="plain"
            size="sm"
            type="search"
            placeholder="Поиск"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Поиск текстуры"
            autoFocus={focusSearch()}
          />
          <div className="se-tex-grid">
            {allowNone && (
              <button
                type="button"
                className={`se-tex-tile se-asset${!value ? ' is-on' : ''}`}
                title="Без текстуры"
                onClick={() => (onChange(null), setOpen(false))}
              >
                <span className="se-tex-none" />
              </button>
            )}
            {fromBiome.filter(match).map((o) => (
              <button
                key={o.value}
                type="button"
                className={`se-tex-tile se-asset${o.value === value ? ' is-on' : ''}`}
                title={`${o.title} (биом)`}
                onClick={() => (onChange(o.value), setOpen(false))}
              >
                <img src={o.thumb} alt="" loading="lazy" />
              </button>
            ))}
            {libOpts.map((o) => (
              <button
                key={o.value}
                type="button"
                className={`se-tex-tile se-asset${o.value === value ? ' is-on' : ''}`}
                title={o.title}
                onClick={() => (onChange(o.value), setOpen(false))}
              >
                <img src={o.thumb} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
