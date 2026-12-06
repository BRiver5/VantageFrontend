/**
 * Нижняя панель кисти высот: слева режим, в середине размер, высота и длина стенки,
 * справа лента стенок утёса (полосы из набора биома и библиотеки «утёс»).
 */
import { ArrowDownToLine, ArrowUpToLine, Equal, Layers } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { assetThumb, assetTitle, searchAssets, type Asset } from '../maps/assets'
import { isCliffStrip, type BiomeSet } from '../scene/biome'
import { DEFAULT_CLIFF, DEFAULT_FACE } from '../scene/relief'
import type { ReliefStroke } from '../scene/types'
import { DockMore, DockSlider, ModeBtn, wheelSideways } from './dockParts'
import { DEFAULT_BRIDGE, DEFAULT_STAIRS } from '../scene/crossings'

export type ReliefBrush = { radius: number; height_ft: number; mode: ReliefStroke['mode'] }
export const RELIEF_BRUSH: ReliefBrush = { radius: 120, height_ft: 10, mode: 'add' }

const MODES: { id: ReliefStroke['mode']; label: string; title: string; Icon: typeof Equal }[] = [
  { id: 'add', label: 'Ярус выше', title: 'Плюс эта высота к тому, что под кистью: новый ярус поверх старого (минус — ниже)', Icon: Layers },
  { id: 'set', label: 'Ровно', title: 'Пол под кистью становится этой высоты', Icon: Equal },
  { id: 'raise', label: 'Поднять', title: 'Поднять до этой высоты, выше — не трогать', Icon: ArrowUpToLine },
  { id: 'lower', label: 'Опустить', title: 'Опустить до этой высоты, ниже — не трогать', Icon: ArrowDownToLine },
]

type Props = {
  brush: ReliefBrush
  setBrush: (b: ReliefBrush) => void
  cliff: string | null | undefined
  setCliff: (v: string) => void
  face: number | undefined
  setFace: (v: number) => void
  biome: BiomeSet | null
  /** стиль мостов и лестниц через рельеф (id ассета) */
  bridge: string | null | undefined
  setBridge: (v: string) => void
  stairs: string | null | undefined
  setStairs: (v: string) => void
}

type Opt = { value: string; title: string; thumb: string }
const opt = (a: Asset): Opt => ({ value: a.id, title: assetTitle(a), thumb: assetThumb(a) })
let spans: Promise<{ bridges: Opt[]; stairs: Opt[] }> | null = null
/** мосты — полосы и цельные картинки с «мост» в названии; лестницы — полосы ступеней */
const spanAssets = () =>
  (spans ??= Promise.all([searchAssets({ q: 'мост', limit: 100 }), searchAssets({ kind: 'wall_texture', q: 'лестница', limit: 100 })]).then(
    ([b, s]) => ({ bridges: b.items.filter((a) => /мост/i.test(assetTitle(a))).map(opt), stairs: s.items.map(opt) }),
    () => ((spans = null), { bridges: [], stairs: [] }),
  ))

function SpanRibbon({ label, list, value, onChange, wide }: { label: string; list: Opt[]; value: string; onChange: (v: string) => void; wide?: boolean }) {
  return (
    <>
      <h4 className="se-h">{label}</h4>
      <div className="se-ribbon is-pop" onWheel={wheelSideways} role="radiogroup" aria-label={label}>
        {!list.length && <p className="se-hint">Загружаем…</p>}
        {list.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className={`se-tile${wide ? ' is-wide' : ''}${o.value === value ? ' is-on' : ''}`} title={o.title} onClick={() => onChange(o.value)}>
            <img src={o.thumb} alt="" loading="lazy" />
          </button>
        ))}
      </div>
    </>
  )
}

let cache: Promise<Asset[]> | null = null
const cliffAssets = () => (cache ??= searchAssets({ kind: 'wall_texture', q: 'утёс', limit: 60 }).then((r) => r.items, () => ((cache = null), [])))

export function ReliefDock({ brush, setBrush, cliff, setCliff, face, setFace, biome, bridge, setBridge, stairs, setStairs }: Props) {
  const [lib, setLib] = useState<Asset[]>([])
  const [span, setSpan] = useState<{ bridges: Opt[]; stairs: Opt[] }>({ bridges: [], stairs: [] })
  useEffect(() => {
    let live = true
    void spanAssets().then((x) => live && setSpan(x))
    return () => {
      live = false
    }
  }, [])
  useEffect(() => {
    let live = true
    void cliffAssets().then((a) => live && setLib(a))
    return () => {
      live = false
    }
  }, [])
  const opts = useMemo(() => {
    const own = Object.entries(biome?.assets ?? {})
      .filter(([k]) => isCliffStrip(k))
      .map(([k, a]) => ({ value: k, title: a.title.ru || a.title.en || k, thumb: a.urls.medium || a.urls.original }))
    return [...own, ...lib.map((a) => ({ value: a.id, title: assetTitle(a), thumb: assetThumb(a) }))]
  }, [biome, lib])
  const cur = cliff ?? DEFAULT_CLIFF
  return (
    <div className="se-bar" role="toolbar" aria-label="Рельеф">
      <span className="se-bar-title">Рельеф</span>
      <div className="se-modes" role="radiogroup" aria-label="Режим кисти">
        {MODES.map(({ id, label, title, Icon }) => (
          <ModeBtn key={id} on={brush.mode === id} onClick={() => setBrush({ ...brush, mode: id })} icon={Icon} label={label} title={title} />
        ))}
      </div>
      <i className="se-bar-sep" />
      <div className="se-dsliders">
        <DockSlider label="Кисть" value={brush.radius} min={20} max={600} step={5} onChange={(v) => setBrush({ ...brush, radius: v })} title="[ ] — меньше и больше" />
        <label className="se-dslider">
          <span>Высота, фт</span>
          <input type="range" min={-40} max={60} step={1} value={brush.height_ft} aria-label="Высота" onChange={(e) => setBrush({ ...brush, height_ft: +e.target.value })} />
          <input
            type="number"
            className="se-dnum"
            min={-200}
            max={500}
            step={1}
            value={brush.height_ft}
            aria-label="Высота числом"
            onChange={(e) => Number.isFinite(+e.target.value) && setBrush({ ...brush, height_ft: Math.max(-200, Math.min(500, +e.target.value)) })}
          />
        </label>
        <DockSlider label="Стенка" value={face ?? DEFAULT_FACE} min={0.2} max={1.2} step={0.05} show={(v) => `${Math.round(v * 100)}%`} onChange={setFace} title="Длина стенки утёса к югу" />
      </div>
      <i className="se-bar-sep" />
      <div className="se-ribbon" onWheel={wheelSideways} role="radiogroup" aria-label="Стенка утёса">
        {opts.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={o.value === cur} className={`se-tile is-wide${o.value === cur ? ' is-on' : ''}`} title={o.title} onClick={() => setCliff(o.value)}>
            <img src={o.thumb} alt="" loading="lazy" />
          </button>
        ))}
      </div>
      <DockMore label="Мосты и лестницы">
        <SpanRibbon label="Мосты через низины" list={span.bridges} value={bridge || DEFAULT_BRIDGE} onChange={setBridge} />
        <SpanRibbon label="Лестницы на обрывах" list={span.stairs} value={stairs || DEFAULT_STAIRS} onChange={setStairs} wide />
        <p className="se-hint">Мост и лестница встают сами, где дорога пересекает рельеф: мост — над низиной между двумя возвышенностями, лестница — на обрыве.</p>
      </DockMore>
    </div>
  )
}
