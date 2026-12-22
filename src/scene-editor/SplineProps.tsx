/**
 * Свойства выбранной стены-сплайна или пути. Стена: текстура, ширина, оттенок, декор (зубцы, столбы — шаг и
 * сдвиг), что блокирует, проёмы (дверь, окно, дыра). Путь: текстура, ширина, прозрачность, мосты и лестницы.
 */
import { Trash2 } from 'lucide-react'
import type { MapLevel } from '../maps/types'
import type { BiomeSet } from '../scene/biome'
import type { DoorSlot, PathSegment, ScenePath, SceneWall, WallDecor } from '../scene/types'
import { uid } from './batch'
import { Check, Color, Range } from './fields'
import { LevelField } from './LevelField'
import { addSegment } from './sceneOps'
import { groundTexture, TexturePicker } from './TexturePicker'
import { Button, CloseButton, IconButton, Select } from '../ui/kit'

type Common = { biome: BiomeSet | null; levels: MapLevel[]; onRemove: () => void }

const DOOR_RU: Record<DoorSlot['kind'], string> = { door: 'Дверь', window: 'Окно', gap: 'Проём' }

function Spans<T extends { id: string; from_t: number; to_t: number }>({
  items,
  onChange,
  render,
}: {
  items: T[]
  onChange: (list: T[]) => void
  render: (x: T, set: (patch: Partial<T>) => void) => React.ReactNode
}) {
  return (
    <>
      {items.map((x) => {
        const set = (patch: Partial<T>) => onChange(items.map((y) => (y.id === x.id ? { ...y, ...patch } : y)))
        return (
          <div key={x.id} className="se-span">
            {render(x, set)}
            <Range label="От" value={Math.round(x.from_t * 100)} min={0} max={100} unit="%" onChange={(v) => set({ from_t: v / 100 } as Partial<T>)} />
            <Range label="До" value={Math.round(x.to_t * 100)} min={0} max={100} unit="%" onChange={(v) => set({ to_t: v / 100 } as Partial<T>)} />
            <CloseButton size="sm" className="se-x" onClick={() => onChange(items.filter((y) => y.id !== x.id))} label="Убрать" />
          </div>
        )
      })}
    </>
  )
}

export function WallArtProps({ wall, onChange, biome, levels, onRemove }: Common & { wall: SceneWall; onChange: (patch: Partial<SceneWall>) => void }) {
  const setDecor = (i: number, patch: Partial<WallDecor>) => onChange({ decor: wall.decor.map((d, k) => (k === i ? { ...d, ...patch } : d)) })
  return (
    <section className="se-props" aria-label="Стена">
      <header className="se-props-head">
        <h3>Стена · {{ free: 'от руки', line: 'линия', rect: 'прямоугольник', circle: 'круг' }[wall.shape]}</h3>
        <IconButton label="Удалить стену" title="Удалить (Delete)" danger onClick={onRemove}>
          <Trash2 aria-hidden="true" />
        </IconButton>
      </header>
      <TexturePicker use="wall" label="Текстура" value={wall.texture} biome={biome} onChange={(v) => onChange({ texture: v })} />
      <Range label="Толщина" value={wall.width} min={2} max={400} unit="px" onChange={(v) => onChange({ width: v })} />
      <Color label="Оттенок" value={wall.tint} onChange={(v) => onChange({ tint: v })} fallback="#8a8478" />
      <div className="se-row">
        <Check label="Замкнута" checked={wall.closed} onChange={(v) => onChange(v ? { closed: true } : { closed: false, room: false })} />
        {wall.closed && (
          <Check label="Помещение" checked={!!wall.room} onChange={(v) => onChange({ room: v })} title="Внутри можно положить пол: ПКМ по помещению" />
        )}
      </div>
      {wall.closed && wall.room && (
        <>
          <TexturePicker use="ground" label="Пол" value={wall.floor} biome={biome} onChange={(v) => onChange({ floor: v })} />
          {wall.floor && (
            <Range
              label="Плитка пола"
              value={wall.floor_tile_px ?? 256}
              min={32}
              max={1024}
              step={8}
              unit="px"
              onChange={(v) => onChange({ floor_tile_px: v })}
            />
          )}
          <p className="se-hint">Быстрее — ПКМ внутри помещения на карте.</p>
        </>
      )}

      <h4 className="se-h">Декор вдоль стены</h4>
      {wall.decor.map((d, i) => (
        <div key={i} className="se-span">
          <TexturePicker use="decor" label="Деталь" value={d.asset} biome={biome} allowNone={false} onChange={(v) => v && setDecor(i, { asset: v })} />
          <Range label="Шаг" value={d.spacing} min={8} max={1000} unit="px" onChange={(v) => setDecor(i, { spacing: v })} />
          <Range label="Сдвиг" value={d.height_offset} min={-200} max={200} unit="px" onChange={(v) => setDecor(i, { height_offset: v })} />
          <Range label="Размер" value={d.scale} min={0.1} max={5} step={0.05} onChange={(v) => setDecor(i, { scale: v })} />
          <CloseButton size="sm" className="se-x" onClick={() => onChange({ decor: wall.decor.filter((_, k) => k !== i) })} label="Убрать деталь" />
        </div>
      ))}
      {wall.decor.length < 8 && (
        <TexturePicker
          use="decor"
          label="Добавить деталь"
          value={null}
          biome={biome}
          allowNone={false}
          onChange={(v) => v && onChange({ decor: [...wall.decor, { asset: v, spacing: 128, height_offset: 0, scale: 1 }] })}
        />
      )}

      <h4 className="se-h">Правила</h4>
      <div className="se-row">
        <Check label="Ход" checked={wall.blocks.move} onChange={(v) => onChange({ blocks: { ...wall.blocks, move: v } })} />
        <Check label="Обзор" checked={wall.blocks.sight} onChange={(v) => onChange({ blocks: { ...wall.blocks, sight: v } })} />
        <Check label="Свет" checked={wall.blocks.light} onChange={(v) => onChange({ blocks: { ...wall.blocks, light: v } })} />
        <Check label="Звук" checked={wall.blocks.sound} onChange={(v) => onChange({ blocks: { ...wall.blocks, sound: v } })} />
      </div>
      <Range label="Высота" value={wall.height_ft} min={1} max={1000} unit="фт" onChange={(v) => onChange({ height_ft: v })} />
      <p className="se-hint">Игровые стены из этой стены собирает сервер при сохранении.</p>

      <h4 className="se-h">Проёмы</h4>
      <Spans
        items={wall.doors}
        onChange={(doors) => onChange({ doors })}
        render={(d, set) => (
          <Select<DoorSlot['kind']>
            size="sm"
            label="Вид проёма"
            value={d.kind}
            options={(Object.keys(DOOR_RU) as DoorSlot['kind'][]).map((k) => ({ value: k, label: DOOR_RU[k] }))}
            onChange={(kind) => set({ kind })}
          />
        )}
      />
      <div className="se-row">
        {(['door', 'window', 'gap'] as const).map((k) => (
          <Button key={k} variant="quiet" onClick={() => onChange({ doors: [...wall.doors, { id: uid('d'), from_t: 0.45, to_t: 0.55, kind: k }] })}>
            + {DOOR_RU[k]}
          </Button>
        ))}
      </div>
      <Range label="Слой" value={wall.z} min={-10} max={10} onChange={(v) => onChange({ z: v })} />
      <LevelField levels={levels} value={wall.level_id} onChange={(id) => onChange({ level_id: id })} />
    </section>
  )
}

export function PathProps({ path, onChange, biome, levels, onRemove }: Common & { path: ScenePath; onChange: (patch: Partial<ScenePath>) => void }) {
  return (
    <section className="se-props" aria-label="Путь">
      <header className="se-props-head">
        <h3>Путь</h3>
        <IconButton label="Удалить путь" title="Удалить (Delete)" danger onClick={onRemove}>
          <Trash2 aria-hidden="true" />
        </IconButton>
      </header>
      <TexturePicker use="path" label="Текстура" value={path.texture} biome={biome} onChange={(v) => onChange({ texture: v })} />
      <Range label="Ширина" value={path.width} min={4} max={1000} unit="px" onChange={(v) => onChange({ width: v })} />
      {(!path.texture || groundTexture(path.texture)) && (
        <Range label="Ширина края" value={Math.round(path.edge_soft * 100)} min={0} max={100} unit="%" onChange={(v) => onChange({ edge_soft: v / 100 })} />
      )}
      <Range label="Прозрачность" value={Math.round(path.opacity * 100)} min={0} max={100} unit="%" onChange={(v) => onChange({ opacity: v / 100 })} />
      <Check label="Замкнут" checked={path.closed} onChange={(v) => onChange({ closed: v })} />

      <h4 className="se-h">Мосты и лестницы</h4>
      <Spans
        items={path.segments}
        onChange={(segments) => onChange({ segments })}
        render={(s, set) => (
          <>
            <Select<PathSegment['kind']>
              size="sm"
              label="Вид участка"
              value={s.kind}
              options={[
                { value: 'bridge', label: 'Мост' },
                { value: 'stairs', label: 'Лестница' },
              ]}
              onChange={(kind) => set({ kind })}
            />
            <TexturePicker use="span" label="Стиль" value={s.style_key} biome={biome} onChange={(v) => set({ style_key: v })} />
          </>
        )}
      />
      <div className="se-row">
        <Button variant="quiet" onClick={() => onChange(addSegment(path, 'bridge'))}>
          + Мост
        </Button>
        <Button variant="quiet" onClick={() => onChange(addSegment(path, 'stairs'))}>
          + Лестница
        </Button>
      </div>
      <p className="se-hint">Без стиля мост и ступени рисуются сами. Через воду и обрывы они будут ставиться автоматически, когда появятся вода и рельеф.</p>
      <Range label="Слой" value={path.z} min={-10} max={10} onChange={(v) => onChange({ z: v })} />
      <LevelField levels={levels} value={path.level_id} onChange={(id) => onChange({ level_id: id })} />
    </section>
  )
}
