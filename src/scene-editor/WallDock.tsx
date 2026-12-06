/**
 * Нижняя панель «Стены»: форма (линия, прямоугольник, круг, от руки, игровая), лента текстур, толщина;
 * оттенок, декор и что стена перекрывает — за шестерёнкой.
 */
import { Circle, Ghost, PenLine, Slash, Square } from 'lucide-react'
import type { BiomeSet } from '../scene/biome'
import { Check, Color, Range } from './fields'
import { DockMore, DockSlider, ModeBtn, TexRibbon } from './dockParts'
import type { WallDefaults } from './sceneOps'
import { TexturePicker } from './TexturePicker'
import type { WallMode } from './types'

const SHAPES: { id: WallMode; label: string; icon: typeof Slash; title: string }[] = [
  { id: 'line', label: 'Линия', icon: Slash, title: 'Клик — точка, двойной клик или Enter — закончить' },
  { id: 'rect', label: 'Прямоуг.', icon: Square, title: 'Тяните от угла до угла' },
  { id: 'circle', label: 'Круг', icon: Circle, title: 'Тяните от центра' },
  { id: 'free', label: 'От руки', icon: PenLine, title: 'Ведите мышью' },
  { id: 'game', label: 'Игровая', icon: Ghost, title: 'Невидимая игровая стена по углам клеток: только правила, без картинки' },
]

type Props = {
  mode: WallMode
  setMode: (m: WallMode) => void
  wall: WallDefaults
  setWall: (d: WallDefaults) => void
  biome: BiomeSet | null
}

export function WallDock({ mode, setMode, wall, setWall, biome }: Props) {
  const d = wall.decor[0]
  return (
    <div className="se-bar" role="toolbar" aria-label="Стены">
      <span className="se-bar-title">Стены</span>
      <div className="se-modes" role="radiogroup" aria-label="Форма стены">
        {SHAPES.map((s) => (
          <ModeBtn key={s.id} on={mode === s.id} onClick={() => setMode(s.id)} icon={s.icon} label={s.label} title={s.title} />
        ))}
      </div>
      {mode !== 'game' && (
        <>
          <i className="se-bar-sep" />
          <TexRibbon use="wall" label="Текстура стены" value={wall.texture} onChange={(v) => setWall({ ...wall, texture: v })} biome={biome} noneTitle="Без текстуры — цветом" />
          <i className="se-bar-sep" />
          <div className="se-dsliders">
            <DockSlider label="Толщина" value={wall.width} min={2} max={200} onChange={(v) => setWall({ ...wall, width: v })} />
          </div>
          <DockMore label="Ещё: оттенок, декор, перекрытие">
            <Color label="Оттенок" value={wall.tint} onChange={(v) => setWall({ ...wall, tint: v })} fallback="#8a8478" />
            <Range label="Толщина точно" value={wall.width} min={2} max={400} unit="px" onChange={(v) => setWall({ ...wall, width: v })} />
            <TexturePicker
              use="decor"
              label="Декор"
              value={d?.asset ?? null}
              biome={biome}
              onChange={(v) => setWall({ ...wall, decor: v ? [{ asset: v, spacing: d?.spacing ?? 128, height_offset: d?.height_offset ?? 0, scale: 1 }] : [] })}
            />
            {d && (
              <>
                <Range label="Шаг декора" value={d.spacing} min={8} max={1000} unit="px" onChange={(v) => setWall({ ...wall, decor: [{ ...d, spacing: v }] })} />
                <Range label="Сдвиг декора" value={d.height_offset} min={-200} max={200} unit="px" onChange={(v) => setWall({ ...wall, decor: [{ ...d, height_offset: v }] })} />
              </>
            )}
            <div className="se-row">
              <Check label="Держит ход" checked={wall.blocks.move} onChange={(v) => setWall({ ...wall, blocks: { ...wall.blocks, move: v } })} />
              <Check label="Закрывает обзор" checked={wall.blocks.sight} onChange={(v) => setWall({ ...wall, blocks: { ...wall.blocks, sight: v, light: v } })} />
            </div>
            <p className="se-hint">Без хода и обзора — просто картинка: забор, бордюр.</p>
            <Check label="Помещение (у замкнутых)" checked={!!wall.room} onChange={(v) => setWall({ ...wall, room: v })} />
            <p className="se-hint">Прямоугольник и круг — замкнутые. Внутри помещения ПКМ — выбрать пол.</p>
          </DockMore>
        </>
      )}
    </div>
  )
}
