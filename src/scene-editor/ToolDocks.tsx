/** Нижние панели простых инструментов: пути, правила местности, жетоны. */
import { ArrowDown, ArrowUp, Footprints, Mountain, Waves } from 'lucide-react'
import type { ReactNode } from 'react'
import type { BiomeSet } from '../scene/biome'
import { DockMore, DockSlider, Modes, TexRibbon } from './dockParts'
import { Range } from './fields'
import type { PathDefaults } from './sceneOps'
import { groundTexture } from './TexturePicker'
import type { Brush } from './types'

export function PathDock({ path, setPath, biome }: { path: PathDefaults; setPath: (d: PathDefaults) => void; biome: BiomeSet | null }) {
  return (
    <div className="se-bar" role="toolbar" aria-label="Пути">
      <span className="se-bar-title">Пути</span>
      <TexRibbon
        use="path"
        label="Текстура пути"
        value={path.texture}
        onChange={(v) => setPath({ ...path, texture: v })}
        biome={biome}
        noneTitle="Грунт биома: край рвётся по травинкам"
      />
      <i className="se-bar-sep" />
      <div className="se-dsliders">
        <DockSlider label="Ширина" value={path.width} min={4} max={600} step={2} onChange={(v) => setPath({ ...path, width: v })} />
        {(!path.texture || groundTexture(path.texture)) && (
          <DockSlider
            label="Край"
            value={Math.round(path.edge_soft * 100)}
            min={0}
            max={100}
            show={(v) => `${v}%`}
            onChange={(v) => setPath({ ...path, edge_soft: v / 100 })}
          />
        )}
      </div>
      <DockMore label="Ещё: прозрачность, ширина точно">
        <Range label="Ширина" value={path.width} min={4} max={1000} unit="px" onChange={(v) => setPath({ ...path, width: v })} />
        <Range
          label="Прозрачность"
          value={Math.round(path.opacity * 100)}
          min={0}
          max={100}
          unit="%"
          onChange={(v) => setPath({ ...path, opacity: v / 100 })}
        />
        <p className="se-hint">Мосты и лестницы через рельеф ставятся сами; стиль — в свойствах готового пути.</p>
      </DockMore>
    </div>
  )
}

const BRUSHES: { id: Brush; label: string; icon: typeof Mountain; title: string }[] = [
  { id: 'up', label: 'Выше +5', icon: ArrowUp, title: 'Пол клетки на 5 фт выше' },
  { id: 'down', label: 'Ниже −5', icon: ArrowDown, title: 'Пол клетки на 5 фт ниже' },
  { id: 'difficult', label: 'Сложная', icon: Footprints, title: 'Сложная местность: ход вдвое дороже' },
  { id: 'water', label: 'Вода', icon: Waves, title: 'Вода: плыть' },
  { id: 'climbable', label: 'Лазание', icon: Mountain, title: 'Можно лезть' },
]

export function RulesDock({ brush, setBrush }: { brush: Brush; setBrush: (b: Brush) => void }) {
  return (
    <div className="se-bar" role="toolbar" aria-label="Правила местности">
      <span className="se-bar-title">Местность</span>
      <Modes
        label="Кисть"
        value={brush}
        onChange={setBrush}
        options={BRUSHES.map((b) => ({ value: b.id, label: b.label, title: b.title, icon: <b.icon aria-hidden="true" /> }))}
      />
    </div>
  )
}

/** «Жетон»: кого ставить — панель из комнаты целиком */
export function TokenDock({ children }: { children: ReactNode }) {
  return (
    <div className="se-bar se-bar-stamp" role="toolbar" aria-label="Жетоны">
      <span className="se-bar-title">Жетоны</span>
      <div className="me-props se-stamp">{children}</div>
    </div>
  )
}
