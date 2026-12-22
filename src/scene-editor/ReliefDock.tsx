/**
 * Нижняя панель кисти высот: слева режим, в середине размер, высота и ширина уступа,
 * справа палитры камня (рисованные обрывы, вид сверху).
 */
import { ArrowDownToLine, ArrowUpToLine, Equal, Layers } from 'lucide-react'
import { useState } from 'react'
import { assetThumb, assetTitle, searchAssets, type Asset } from '../maps/assets'
import { DEFAULT_CLIFF, DEFAULT_FACE, INK, INK_CLIFFS, inkCliff, type InkCliff } from '../scene/relief'
import type { ReliefStroke } from '../scene/types'
import { DockMore, DockSlider, Modes, wheelSideways } from './dockParts'
import { DEFAULT_BRIDGE, DEFAULT_STAIRS } from '../scene/crossings'
import { useAsync } from '../hooks/useAsync'
import { Slider, TextField } from '../ui/kit'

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
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            className={`se-tile${wide ? ' is-wide' : ''}${o.value === value ? ' is-on' : ''}`}
            title={o.title}
            onClick={() => onChange(o.value)}
          >
            <img src={o.thumb} alt="" loading="lazy" />
          </button>
        ))}
      </div>
    </>
  )
}

/** превью палитры, как край сверху: площадка, тонкая кромка, уступ подушками, толстый контур, тень на траве */
const inkThumb = (c: InkCliff) =>
  [
    `radial-gradient(circle at 30% 62%, transparent 0 9px, ${INK}aa 9px 10px, transparent 10px)`,
    `radial-gradient(circle at 75% 62%, transparent 0 11px, ${INK}aa 11px 12px, transparent 12px)`,
    `linear-gradient(180deg, ${c.rim > 0 ? c.top : '#7c9a55'} 0 44%, ${INK} 44% 47%, ${c.rock} 47%, ${c.dark} 70%, ${INK} 70% 76%, #3f5f2b 76% 84%, #6f9447 84%)`,
  ].join(', ')

export function ReliefDock({ brush, setBrush, cliff, setCliff, face, setFace, bridge, setBridge, stairs, setStairs }: Props) {
  const [span, setSpan] = useState<{ bridges: Opt[]; stairs: Opt[] }>({ bridges: [], stairs: [] })
  useAsync([], () => spanAssets(), setSpan)
  // старые ключи (полосы из библиотеки) рисуются палитрой по умолчанию — её и подсветить
  const cur = inkCliff(cliff || DEFAULT_CLIFF).id
  return (
    <div className="se-bar" role="toolbar" aria-label="Рельеф">
      <span className="se-bar-title">Рельеф</span>
      <Modes
        label="Режим кисти"
        value={brush.mode}
        onChange={(mode) => setBrush({ ...brush, mode })}
        options={MODES.map(({ id, label, title, Icon }) => ({ value: id, label, title, icon: <Icon aria-hidden="true" /> }))}
      />
      <i className="se-bar-sep" />
      <div className="se-dsliders">
        <DockSlider
          label="Кисть"
          value={brush.radius}
          min={20}
          max={600}
          step={5}
          onChange={(v) => setBrush({ ...brush, radius: v })}
          title="[ ] — меньше и больше"
        />
        <div className="se-dslider se-dslider-num">
          <span>Высота, фт</span>
          <Slider label="Высота" min={-40} max={60} step={1} value={brush.height_ft} format={null} onChange={(v) => setBrush({ ...brush, height_ft: v })} />
          <TextField
            look="plain"
            size="sm"
            type="number"
            className="se-dnum"
            min={-200}
            max={500}
            step={1}
            value={brush.height_ft}
            aria-label="Высота числом"
            onChange={(e) => Number.isFinite(+e.target.value) && setBrush({ ...brush, height_ft: Math.max(-200, Math.min(500, +e.target.value)) })}
          />
        </div>
        <DockSlider
          label="Уступ"
          value={face ?? DEFAULT_FACE}
          min={0.2}
          max={1.2}
          step={0.05}
          show={(v) => `${Math.round(v * 100)}%`}
          onChange={setFace}
          title="Ширина каменного уступа у края (у южных краёв — шире)"
        />
      </div>
      <i className="se-bar-sep" />
      <div className="se-ribbon" onWheel={wheelSideways} role="radiogroup" aria-label="Камень обрывов">
        {INK_CLIFFS.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={c.id === cur}
            className={`se-tile is-wide${c.id === cur ? ' is-on' : ''}`}
            title={c.label}
            onClick={() => setCliff(c.id)}
          >
            <span className="se-tex-none" style={{ background: inkThumb(c), backgroundClip: 'border-box' }} />
          </button>
        ))}
      </div>
      <DockMore label="Мосты и лестницы">
        <SpanRibbon label="Мосты через низины" list={span.bridges} value={bridge || DEFAULT_BRIDGE} onChange={setBridge} />
        <SpanRibbon label="Лестницы на обрывах" list={span.stairs} value={stairs || DEFAULT_STAIRS} onChange={setStairs} wide />
        <p className="se-hint">
          Мост и лестница встают сами, где дорога пересекает рельеф: мост — над низиной между двумя возвышенностями, лестница — на обрыве.
        </p>
      </DockMore>
    </div>
  )
}
