/** Настройки инструмента снизу слева: режим и свойства новых стен и путей, россыпь объектов, кисть правил, мир. */
import type { BiomeSet } from '../scene/biome'
import type { MapScene } from '../scene/types'
import { Check, Color, Range, Tabs } from './fields'
import type { PathDefaults, WallDefaults } from './sceneOps'
import { TexturePicker } from './TexturePicker'
import type { Brush, Tool, WallMode } from './types'
import { WorldPanel } from './WorldPanel'

export type ObjectSettings = { snap: boolean; scatter: boolean; radius: number; count: number }

const BRUSHES: [Brush, string][] = [
  ['up', 'Выше +5'],
  ['down', 'Ниже −5'],
  ['difficult', 'Сложная'],
  ['water', 'Вода'],
  ['climbable', 'Лазание'],
]

const TITLES: Partial<Record<Tool, string>> = {
  select: 'Выбор',
  object: 'Объекты',
  wall: 'Стены',
  path: 'Пути',
  world: 'Мир',
  rules: 'Правила местности',
  door: 'Дверь',
  window: 'Окно',
  light: 'Свет',
  token: 'Жетоны',
  zone: 'Зона',
  item: 'Находка',
  note: 'Метка',
  sound: 'Звук',
}

const HINTS: Partial<Record<Tool, string>> = {
  select: 'Клик — выбрать, Shift — рамкой или добавить. Тяните — сдвинуть всё выбранное. Q/E — поворот, +/− — размер, Ctrl+G — группа, Ctrl+D — копия. У сплайна: тяните точки и касательные, Alt+клик — точка, Ctrl+клик по точке — убрать.',
  door: 'Игровая дверь отрезком. В стене-сплайне дверь — проём в её свойствах.',
  window: 'Игровое окно отрезком.',
  light: 'Клик — источник света, свойства справа.',
  zone: 'Клики — углы, Enter — замкнуть.',
  item: 'Клик — находка; в сундук — кликом по нему.',
  note: 'Клик — метка; страницу можно перетащить из базы знаний.',
  sound: 'Клик — место звука, источник — справа.',
}

type Props = {
  tool: Tool
  biome: BiomeSet | null
  scene: MapScene
  wallMode: WallMode
  setWallMode: (m: WallMode) => void
  wall: WallDefaults
  setWall: (d: WallDefaults) => void
  path: PathDefaults
  setPath: (d: PathDefaults) => void
  obj: ObjectSettings
  setObj: (o: ObjectSettings) => void
  brush: Brush
  setBrush: (b: Brush) => void
  onScene: (fn: (s: MapScene) => MapScene) => void
  onBiome: (set: BiomeSet, keepWorld: boolean) => void
  flash: (t: string) => void
  /** панель «Жетоны» — из комнаты */
  stampPanel: React.ReactNode
}

export function ToolPanel(p: Props) {
  const { tool, biome } = p
  return (
    <section className="se-panel" aria-label="Настройки инструмента">
      <h3 className="se-panel-title">{TITLES[tool] ?? tool}</h3>
      {tool === 'wall' && (
        <div className="se-panel-body">
          <Tabs
            label="Режим стены"
            value={p.wallMode}
            onChange={p.setWallMode}
            options={[
              ['free', 'От руки'],
              ['line', 'Линия'],
              ['rect', 'Прямоуг.'],
              ['circle', 'Круг'],
              ['game', 'Игровая'],
            ]}
          />
          {p.wallMode === 'game' ? (
            <p className="se-hint">Невидимая игровая стена отрезками по углам клеток — без картинки, только правила.</p>
          ) : (
            <>
              <TexturePicker use="wall" label="Текстура" value={p.wall.texture} biome={biome} onChange={(v) => p.setWall({ ...p.wall, texture: v })} />
              <Range label="Толщина" value={p.wall.width} min={2} max={400} unit="px" onChange={(v) => p.setWall({ ...p.wall, width: v })} />
              <Color label="Оттенок" value={p.wall.tint} onChange={(v) => p.setWall({ ...p.wall, tint: v })} fallback="#8a8478" />
              <TexturePicker
                use="decor"
                label="Декор (зубцы, столбы)"
                value={p.wall.decor[0]?.asset ?? null}
                biome={biome}
                onChange={(v) => p.setWall({ ...p.wall, decor: v ? [{ asset: v, spacing: p.wall.decor[0]?.spacing ?? 128, height_offset: p.wall.decor[0]?.height_offset ?? 0, scale: 1 }] : [] })}
              />
              {p.wall.decor[0] && (
                <>
                  <Range label="Шаг" value={p.wall.decor[0].spacing} min={8} max={1000} unit="px" onChange={(v) => p.setWall({ ...p.wall, decor: [{ ...p.wall.decor[0], spacing: v }] })} />
                  <Range label="Сдвиг" value={p.wall.decor[0].height_offset} min={-200} max={200} unit="px" onChange={(v) => p.setWall({ ...p.wall, decor: [{ ...p.wall.decor[0], height_offset: v }] })} />
                </>
              )}
              <div className="se-row">
                <Check label="Ход" checked={p.wall.blocks.move} onChange={(v) => p.setWall({ ...p.wall, blocks: { ...p.wall.blocks, move: v } })} />
                <Check label="Обзор" checked={p.wall.blocks.sight} onChange={(v) => p.setWall({ ...p.wall, blocks: { ...p.wall.blocks, sight: v, light: v } })} />
              </div>
              <p className="se-hint">Без «Ход» и «Обзор» — просто картинка (забор, бордюр).</p>
            </>
          )}
        </div>
      )}
      {tool === 'path' && (
        <div className="se-panel-body">
          <TexturePicker use="path" label="Текстура" value={p.path.texture} biome={biome} onChange={(v) => p.setPath({ ...p.path, texture: v })} />
          <Range label="Ширина" value={p.path.width} min={4} max={1000} unit="px" onChange={(v) => p.setPath({ ...p.path, width: v })} />
          <Range label="Прозрачность" value={Math.round(p.path.opacity * 100)} min={0} max={100} unit="%" onChange={(v) => p.setPath({ ...p.path, opacity: v / 100 })} />
          <p className="se-hint">Мост или лестница — в свойствах готового пути справа.</p>
        </div>
      )}
      {tool === 'object' && (
        <div className="se-panel-body">
          <Check label="По сетке" checked={p.obj.snap} onChange={(v) => p.setObj({ ...p.obj, snap: v })} title="Иначе — свободно; Shift меняет на время" />
          <Check label="Кисть россыпи" checked={p.obj.scatter} onChange={(v) => p.setObj({ ...p.obj, scatter: v })} title="Ctrl+клик по ассетам снизу — набор россыпи" />
          {p.obj.scatter && (
            <>
              <Range label="Радиус" value={p.obj.radius} min={20} max={2000} unit="px" onChange={(v) => p.setObj({ ...p.obj, radius: v })} />
              <Range label="Сколько" value={p.obj.count} min={1} max={40} onChange={(v) => p.setObj({ ...p.obj, count: v })} />
              <p className="se-hint">Россыпь берёт набор (Ctrl+клик по ассетам), без него — выбранный ассет.</p>
            </>
          )}
        </div>
      )}
      {tool === 'rules' && (
        <div className="se-panel-body">
          <Tabs label="Кисть" value={p.brush} onChange={p.setBrush} options={BRUSHES} />
          <p className="se-hint">Правила для хода и высот: сервер считает по ним путь и цену движения.</p>
        </div>
      )}
      {tool === 'world' && <WorldPanel scene={p.scene} biome={biome} onScene={p.onScene} onBiome={p.onBiome} flash={p.flash} />}
      {tool === 'token' && <div className="se-panel-body">{p.stampPanel}</div>}
      {HINTS[tool] && <p className="se-hint">{HINTS[tool]}</p>}
    </section>
  )
}
