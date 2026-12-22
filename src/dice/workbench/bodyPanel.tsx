/**
 * Корпус набора: отделка, краска, скос, прозрачность; картинка внутри хрусталя; форма кубика.
 */
import { useState } from 'react'
import {
  BEVEL_DEFAULT,
  BEVEL_MAX,
  CLARITY_DEFAULT,
  LOCKED_FINISHES,
  isGlassy,
  shapeAllowed,
  solid,
  uid,
  type DiceCore,
  type DiceDesign,
  type DieKind,
  type DieShape,
  type Finish,
  type Layer,
  type ShapeKind,
  type ShapeLayer,
} from '../design/types'
import { Row, Slider, Choice, PaintPicker } from './controls'
import { Button, Checkbox } from '../../ui/kit'
import { ShapeGrid } from './layerOptions'
import { PatternsPanel } from './layerProps'

/* ---------- корпус ---------- */

const FINISH_TITLES: [Finish, string][] = [
  ['matte', 'Матовый'],
  ['satin', 'Сатин'],
  ['gloss', 'Глянец'],
  ['metal', 'Металл'],
  ['chrome', 'Хром'],
  ['pearl', 'Перламутр'],
  ['glitter', 'Блёстки'],
  ['glass', 'Хрусталь'],
  ['frost', 'Матовое стекло'],
]

/**
 * Отделки и формы только для администратора (хром, полые кубики): пока это витрина-вариант,
 * а не инструмент для всех. Уже выбранное значение показывается и остальным — иначе
 * открытый чужой набор выглядел бы так, будто отделка не выбрана.
 */
const ADMIN_FINISHES = LOCKED_FINISHES
const ADMIN_SHAPES: readonly DieShape[] = ['hollow']

export function BodyPanel({
  design,
  die,
  onChange,
  admin,
  onEditCore,
}: {
  design: DiceDesign
  die: DieKind
  onChange: (d: DiceDesign) => void
  admin: boolean
  /** перейти к рисованию на картинке внутри */
  onEditCore: () => void
}) {
  const own = !!design.dice[die].body
  const body = design.dice[die].body ?? design.body
  const glass = isGlassy(design.finish)
  return (
    <>
      <Row label="Для кубиков">
        <Choice
          value={own ? 'die' : 'all'}
          options={[
            ['all', 'Всех'],
            ['die', `Только ${die}`],
          ]}
          onChange={(v) => {
            if (v === 'all' && own && !window.confirm(`У ${die} свой корпус — он заменится общим для набора. Продолжить?`)) return
            onChange({ ...design, dice: { ...design.dice, [die]: { ...design.dice[die], body: v === 'die' ? design.body : null } } })
          }}
        />
      </Row>
      <Row label={glass ? 'Цвет хрусталя' : 'Корпус'} wide>
        <PaintPicker
          value={body}
          onChange={(p) => onChange(own ? { ...design, dice: { ...design.dice, [die]: { ...design.dice[die], body: p } } } : { ...design, body: p })}
        />
      </Row>
      <Row label="Рёбра">
        <input type="color" value={design.edge} onChange={(e) => onChange({ ...design, edge: e.target.value })} aria-label="Цвет рёбер" />
      </Row>
      <Row label="Скругление рёбер">
        <Slider
          value={design.bevel ?? BEVEL_DEFAULT}
          min={0}
          max={BEVEL_MAX}
          step={0.05}
          onChange={(bevel) => onChange({ ...design, bevel })}
          format={(v) => (v < 0.03 ? 'острые' : `${Math.round(v * 100)}%`)}
        />
      </Row>
      <Row label="Отделка">
        <Choice
          value={design.finish}
          options={FINISH_TITLES.filter(([f]) => admin || !ADMIN_FINISHES.includes(f) || f === design.finish)}
          onChange={(finish) => onChange({ ...design, finish })}
        />
      </Row>
      {glass && (
        <>
          <Row label="Прозрачность">
            <Slider
              value={design.clarity ?? CLARITY_DEFAULT}
              min={0}
              max={1}
              onChange={(clarity) => onChange({ ...design, clarity })}
              format={(v) => `${Math.round(v * 100)}%`}
            />
          </Row>
          <CorePanel design={design} onChange={onChange} onEdit={onEditCore} />
        </>
      )}
    </>
  )
}

/* ---------- картинка внутри хрусталя ---------- */

function newCoreShape(shape: ShapeKind): ShapeLayer {
  return {
    id: uid(),
    t: 'shape',
    shape,
    x: 0,
    y: 0,
    w: 1.3,
    h: 1.3,
    rot: 0,
    param: shape === 'star' ? 5 : undefined,
    fill: solid('#ffd27a'),
    stroke: null,
    mode: 'paint',
    blend: 'source-over',
    opacity: 1,
  }
}

/**
 * Картинка внутри хрусталя: рисовать на ней (холст переходит к ней — все инструменты, слои в списке
 * «Картинка внутри»), добавить готовый узор или фигуру; её размер, свечение и куда она смотрит.
 */
function CorePanel({ design, onChange, onEdit }: { design: DiceDesign; onChange: (d: DiceDesign) => void; onEdit: () => void }) {
  const core: DiceCore = design.core ?? { layers: [], size: 0.8, glow: null }
  const [adding, setAdding] = useState<'pattern' | 'shape' | null>(null)
  const set = (p: Partial<DiceCore>) => onChange({ ...design, core: { ...core, ...p } })
  const add = (l: Layer) => {
    set({ layers: [...core.layers, l] })
    setAdding(null)
    onEdit()
  }
  return (
    <div className="dw-core">
      <h4>Картинка внутри</h4>
      <Row label="Рисунок">
        <Button variant="link" onClick={onEdit}>
          {core.layers.length ? `Рисовать на ней · слоёв: ${core.layers.length}` : 'Нарисовать'}
        </Button>
      </Row>
      <Row label="Добавить">
        <Choice
          value={adding ?? ('none' as const)}
          options={[
            ['pattern', 'Узор'],
            ['shape', 'Фигуру'],
          ]}
          onChange={(v) => setAdding(adding === v ? null : (v as 'pattern' | 'shape'))}
        />
      </Row>
      {adding === 'pattern' && <PatternsPanel onAdd={add} only={(id) => !id.startsWith('wrap-')} />}
      {adding === 'shape' && <ShapeGrid value={'none' as ShapeKind} onChange={(shape) => add(newCoreShape(shape))} />}
      <Row label="Смотрит">
        <Choice
          value={core.facing ?? 'top'}
          options={[
            ['top', 'Сквозь крит'],
            ['camera', 'Всегда на зрителя'],
          ]}
          onChange={(facing) => set({ facing })}
        />
      </Row>
      <Row label="Размер">
        <Slider value={core.size} min={0.2} max={1.2} onChange={(size) => set({ size })} format={(v) => `${Math.round(v * 100)}%`} />
      </Row>
      <Row label="Свечение">
        <span className="dw-inline">
          <Checkbox checked={!!core.glow} onChange={(on) => set({ glow: on ? '#ff9a3c' : null })} aria-label="Свечение" />
          {core.glow && <input type="color" value={core.glow} onChange={(e) => set({ glow: e.target.value })} aria-label="Цвет свечения" />}
        </span>
      </Row>
    </div>
  )
}

/* ---------- форма кубика ---------- */

const DIE_SHAPE_TITLES: [DieShape, string][] = [
  ['solid', 'Обычный'],
  ['crystal', 'Кристалл'],
  ['hollow', 'Полый'],
]

export function ShapeSwitch({ design, die, onChange, admin }: { design: DiceDesign; die: DieKind; onChange: (d: DiceDesign) => void; admin: boolean }) {
  const current = design.dice[die].shape
  const options = DIE_SHAPE_TITLES.filter(([s]) => shapeAllowed(die, s) && (admin || !ADMIN_SHAPES.includes(s) || s === current))
  if (options.length < 2) return null
  return (
    <Choice value={current} options={options} onChange={(shape) => onChange({ ...design, dice: { ...design.dice, [die]: { ...design.dice[die], shape } } })} />
  )
}
