/**
 * Ассеты в правой панели под настройками «Объектов»: «Биом» — объекты текущего набора биома (с ключом: при смене биома подменяются),
 * «Библиотека» — поиск по всем ассетам. Клик — выбрать для постановки, Ctrl+клик — добавить в россыпь,
 * перетаскивание — сразу на карту.
 */
import { useEffect, useMemo, useState } from 'react'
import { assetThumb, assetTitle, searchAssets, type Asset } from '../maps/assets'
import type { BiomeSet } from '../scene/biome'
import { pickId, SCENE_ASSET_MIME, type Pick } from './pick'

/** группа по имени файла: «objects/rock_stone_03» → «rock stone» */
const groupOf = (key: string) =>
  (key.split('/').pop() ?? key)
    .replace(/[_-]?\d+[a-z]?$/i, '')
    .replace(/_/g, ' ')
    .trim() || 'прочее'

const GROUP_RU: Record<string, string> = {
  bush: 'Кусты',
  trees: 'Деревья',
  tree: 'Деревья',
  'dead tree': 'Сухие деревья',
  'tree shadow': 'Тени деревьев',
  fern: 'Папоротники',
  grass: 'Трава',
  plant: 'Растения',
  'rock stone': 'Камни',
  rock: 'Камни',
  'crop carrots': 'Грядки',
  flower: 'Цветы',
  flowers: 'Цветы',
  mushroom: 'Грибы',
  log: 'Брёвна',
  stump: 'Пни',
}

type Props = {
  biome: BiomeSet | null
  picked: Pick | null
  onPick: (p: Pick | null) => void
  scatterSet: Pick[]
  onScatter: (list: Pick[]) => void
}

export function AssetBrowser({ biome, picked, onPick, scatterSet, onScatter }: Props) {
  const [tab, setTab] = useState<'biome' | 'library'>('biome')
  const [group, setGroup] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [lib, setLib] = useState<Asset[]>([])
  const [busy, setBusy] = useState(false)

  const objects = useMemo(
    () =>
      Object.entries(biome?.assets ?? {})
        .filter(([k, a]) => a.kind === 'decor' && k.startsWith('objects/'))
        .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })),
    [biome],
  )
  const groups = useMemo(() => {
    const m = new Map<string, number>()
    for (const [k] of objects) m.set(groupOf(k), (m.get(groupOf(k)) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [objects])
  const shown = objects.filter(([k, a]) => (!group || groupOf(k) === group) && (!q || `${k} ${a.title.ru ?? ''} ${a.title.en ?? ''}`.toLowerCase().includes(q.toLowerCase())))

  useEffect(() => {
    if (tab !== 'library') return
    let live = true
    setBusy(true)
    const t = setTimeout(() => {
      void searchAssets({ kind: 'decor', q, limit: 80 }).then(
        (r) => live && (setLib(r.items), setBusy(false)),
        () => live && setBusy(false),
      )
    }, 250)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [tab, q])

  const scatterIds = new Set(scatterSet.map(pickId))
  const choose = (p: Pick, e: React.MouseEvent) => {
    if (e.ctrlKey || e.metaKey) {
      const id = pickId(p)
      onScatter(scatterIds.has(id) ? scatterSet.filter((x) => pickId(x) !== id) : [...scatterSet, p])
      return
    }
    onPick(picked && pickId(picked) === pickId(p) ? null : p)
  }
  const tile = (p: Pick, title: string, thumb: string) => {
    const id = pickId(p)
    const on = picked && pickId(picked) === id
    return (
      <button
        key={id}
        type="button"
        className={`se-asset${on ? ' is-on' : ''}${scatterIds.has(id) ? ' is-scatter' : ''}`}
        title={`${title}\nCtrl+клик — в россыпь`}
        draggable
        onDragStart={(e) => e.dataTransfer.setData(SCENE_ASSET_MIME, JSON.stringify(p))}
        onClick={(e) => choose(p, e)}
      >
        <img src={thumb} alt="" loading="lazy" />
      </button>
    )
  }

  return (
    <section className="se-assets" aria-label="Ассеты" data-tour="map-editor-assets">
      <header className="se-assets-head">
        <nav className="se-tabs">
          <button type="button" className={tab === 'biome' ? 'is-on' : ''} onClick={() => setTab('biome')}>
            Биом{biome ? `: ${biome.label}` : ''}
          </button>
          <button type="button" className={tab === 'library' ? 'is-on' : ''} onClick={() => setTab('library')}>
            Библиотека
          </button>
        </nav>
        <input className="se-search" type="search" placeholder="Поиск" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск ассетов" />
        {scatterSet.length > 0 && (
          <button type="button" className="se-chip is-on" onClick={() => onScatter([])} title="Очистить набор россыпи">
            Россыпь: {scatterSet.length} ×
          </button>
        )}
      </header>
      {tab === 'biome' && (
        <>
          <div className="se-chips">
            <button type="button" className={`se-chip${group === null ? ' is-on' : ''}`} onClick={() => setGroup(null)}>
              Все
            </button>
            {groups.map(([g, n]) => (
              <button key={g} type="button" className={`se-chip${group === g ? ' is-on' : ''}`} onClick={() => setGroup(group === g ? null : g)}>
                {GROUP_RU[g] ?? g} <small>{n}</small>
              </button>
            ))}
          </div>
          <div className="se-asset-grid">
            {!biome && <p className="se-hint">Набор биома загружается или недоступен</p>}
            {shown.map(([k, a]) => tile({ from: 'biome', key: k, asset: a }, a.title.ru || a.title.en || k, a.urls.medium || a.urls.original))}
          </div>
        </>
      )}
      {tab === 'library' && (
        <div className="se-asset-grid">
          {busy && !lib.length && <p className="se-hint">Ищем…</p>}
          {lib.map((a) => tile({ from: 'library', asset: a }, assetTitle(a), assetThumb(a)))}
        </div>
      )}
    </section>
  )
}
