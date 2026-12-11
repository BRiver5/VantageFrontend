/**
 * Лента стен в нижней панели: материал (камень, кирпич, дерево, металл, прочие, заборы, свой биом),
 * поиск и полосы стен из библиотеки. Торцевые заглушки (короткие картинки «…_end») не показываем —
 * только полосы, которые тянутся вдоль стены. Плитки — сами полосы, в два ряда.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { assetThumb, assetTitle, searchAssets, type Asset } from '../maps/assets'
import type { BiomeSet } from '../scene/biome'
import { wheelSideways } from './dockParts'
import { isStrip } from './TexturePicker'

type Material = { id: string; label: string; cats: string[] }

/** Материалы — префиксы категорий библиотеки (сервер ищет по началу категории) */
export const MATERIALS: Material[] = [
  { id: 'stone', label: 'Камень', cats: ['Стены / Гранит', 'Стены / Известняк', 'Стены / Базальт', 'Стены / Песчаник', 'Стены / Бурый песчаник', 'Стены / Мрамор'] },
  { id: 'brick', label: 'Кирпич', cats: ['Стены / Терракота'] },
  { id: 'wood', label: 'Дерево', cats: ['Стены / Дерево'] },
  { id: 'metal', label: 'Металл', cats: ['Стены / Металл'] },
  { id: 'other', label: 'Прочие', cats: ['Стены / Прочие'] },
  { id: 'fence', label: 'Заборы', cats: ['Линии / Дерево'] },
]


const cache = new Map<string, Promise<Asset[]>>()
function load(key: string, cats: string[], q: string): Promise<Asset[]> {
  let p = cache.get(key)
  if (!p) {
    p = Promise.all(cats.map((category) => searchAssets({ kind: 'wall_texture', category, q, limit: q ? 60 : 120 }))).then(
      (rs) => rs.flatMap((r) => r.items).filter(isStrip),
      () => (cache.delete(key), []),
    )
    cache.set(key, p)
  }
  return p
}

type Props = {
  value: string | null | undefined
  onChange: (v: string | null) => void
  biome: BiomeSet | null
}

export function WallLibrary({ value, onChange, biome }: Props) {
  const [mat, setMat] = useState('stone')
  const [q, setQ] = useState('')
  const [list, setList] = useState<Asset[]>([])
  const [busy, setBusy] = useState(false)
  const fromBiome = useMemo(
    () =>
      Object.entries(biome?.assets ?? {})
        .filter(([k]) => k.startsWith('walls/'))
        .map(([k, a]) => ({ value: k, title: a.title.ru || a.title.en || k, thumb: a.urls.medium || a.urls.original })),
    [biome],
  )
  useEffect(() => {
    if (mat === 'biome') return
    const m = MATERIALS.find((x) => x.id === mat) ?? MATERIALS[0]
    let live = true
    setBusy(true)
    const t = setTimeout(() => {
      void load(`${m.id}|${q}`, m.cats, q).then((items) => {
        if (!live) return
        setList(items)
        setBusy(false)
      })
    }, q ? 250 : 0)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [mat, q])
  // стена без текстуры — серая полоса: при первом открытии сразу предлагаем каменную
  const picked = useRef(false)
  useEffect(() => {
    if (picked.current || value || mat !== 'stone' || !list.length) return
    picked.current = true
    onChange(list[0].id)
  }, [list, value, mat, onChange])

  const opts = mat === 'biome' ? fromBiome : list.map((a) => ({ value: a.id, title: assetTitle(a), thumb: assetThumb(a) }))
  return (
    <div className="se-bar-col se-walllib">
      <div className="se-chips" role="radiogroup" aria-label="Материал стены">
        {MATERIALS.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={mat === m.id} className={`se-chip${mat === m.id ? ' is-on' : ''}`} onClick={() => setMat(m.id)}>
            {m.label}
          </button>
        ))}
        {fromBiome.length > 0 && (
          <button type="button" role="radio" aria-checked={mat === 'biome'} className={`se-chip${mat === 'biome' ? ' is-on' : ''}`} onClick={() => setMat('biome')}>
            Биом
          </button>
        )}
        <input className="se-search is-mini" type="search" placeholder="Поиск" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск стены" />
      </div>
      <div className="se-strips" onWheel={wheelSideways} role="radiogroup" aria-label="Текстура стены">
        <button
          type="button"
          role="radio"
          aria-checked={!value}
          className={`se-strip${!value ? ' is-on' : ''}`}
          title="Без текстуры — цветом"
          onClick={() => {
            picked.current = true
            onChange(null)
          }}
        >
          <span className="se-tex-none" />
        </button>
        {busy && !opts.length && <p className="se-hint">Загружаем…</p>}
        {!busy && !opts.length && <p className="se-hint">Ничего не нашлось</p>}
        {opts.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            className={`se-strip${o.value === value ? ' is-on' : ''}`}
            title={o.title}
            onClick={() => {
              picked.current = true
              onChange(o.value)
            }}
          >
            <img src={o.thumb} alt="" loading="lazy" />
          </button>
        ))}
      </div>
    </div>
  )
}
