/** Редактор карты мира: настройки инструмента в правой панели — сетка инструментов группы, под ней только нужное этому. */
import { Eye, EyeOff, Eraser, Shuffle, Trash2 } from 'lucide-react'

import type { HomebrewMapPin, MapPinIcon } from '../../../api'
import { Button, Segmented } from '../../../ui/kit'
import { IconRow, PinGlyph, Slider } from './PanelParts'
import { measureText, SKETCH_INK, type Measure } from './overlays'
import { TOOL, canErase, groupOf, isBrush, isLine, patchBrush, type BrushSet, type BrushTool, type LineTool, type SketchColor, type Tool } from './painterTools'
import { fmtKm } from './relief'
import { SCULPT_MODES, type SculptLimit, type SculptMode } from './sculpt'

const LIMITS: { id: SculptLimit['kind']; label: string; hint: string }[] = [
  { id: 'all', label: 'Везде', hint: 'Кисть меняет любую высоту' },
  { id: 'above', label: 'Выше', hint: 'Только то, что выше порога: срезать вершины, не задев долин' },
  { id: 'below', label: 'Ниже', hint: 'Только то, что ниже порога: поднять низины, не задев гор' },
]

/** Размер кисти в пикселях или, если задан масштаб, в км поперёк */
const sizeShow = (px: number, kmPerPx: number | null) => (kmPerPx ? fmtKm(px * kmPerPx) : `${px}`)

/** «Рисовать | Стереть» — одинаково у всех кистей */
export function EraseSwitch({ erase, onErase }: { erase: boolean; onErase: (v: boolean) => void }) {
  return (
    <Segmented
      className="wm-seg-even"
      label="Что делает кисть"
      inline={false}
      value={erase ? 'erase' : 'draw'}
      onChange={(v) => onErase(v === 'erase')}
      options={[
        { value: 'draw', label: 'Рисовать', title: 'E — переключить' },
        { value: 'erase', label: 'Стереть', title: 'E — переключить. Правая кнопка мыши тоже стирает' },
      ]}
    />
  )
}

export function ToolPanel({
  tool,
  onTool,
  brushes,
  setBrushes,
  erase,
  onErase,
  roughness,
  onRoughness,
  onReseed,
  lineWidth,
  onLineWidth,
  pinIcon,
  onPinIcon,
  sculptMode,
  onSculptMode,
  sculptLimit,
  onSculptLimit,
  sketch,
  measure,
  onClearMeasure,
  kmPerPx,
  places,
}: {
  tool: Tool
  onTool: (t: Tool) => void
  brushes: Record<BrushTool, BrushSet>
  setBrushes: (fn: (b: Record<BrushTool, BrushSet>) => Record<BrushTool, BrushSet>) => void
  /** кисть стирает; у «Суши» это вода */
  erase: boolean
  onErase: (v: boolean) => void
  roughness: number
  onRoughness: (v: number) => void
  /** тот же рисунок суши, другой узор берегов */
  onReseed: () => void
  lineWidth: Record<LineTool, number>
  onLineWidth: (t: LineTool, v: number) => void
  pinIcon: MapPinIcon
  onPinIcon: (i: MapPinIcon) => void
  sculptMode: SculptMode
  onSculptMode: (m: SculptMode) => void
  sculptLimit: SculptLimit
  onSculptLimit: (l: SculptLimit) => void
  sketch: { color: SketchColor; setColor: (c: SketchColor) => void; shown: boolean; setShown: (v: boolean) => void; count: number; clear: () => void }
  measure: Measure
  onClearMeasure: () => void
  kmPerPx: number | null
  /** места карты: список у «Выбора» */
  places: { pins: HomebrewMapPin[]; titleOf: (p: HomebrewMapPin) => string; onOpen: (p: HomebrewMapPin) => void }
}) {
  const group = groupOf(tool)
  const shown = tool === 'sea' ? 'land' : tool
  const b = isBrush(tool) ? brushes[tool] : null
  const setB = (p: Partial<BrushSet>) => isBrush(tool) && setBrushes((all) => patchBrush(all, tool, p))
  const land = shown === 'land'
  return (
    <>
      {group && group.tools.length > 1 && (
        <div className="wm-pick" role="group" aria-label="Инструменты группы">
          {group.tools.map((id) => {
            const t = TOOL[id]
            return (
              <Button key={id} variant="flat" size="sm" on={shown === id} aria-pressed={shown === id} title={`${t.hint} (${t.key})`} onClick={() => onTool(id)}>
                <t.icon aria-hidden="true" /> {t.label}
              </Button>
            )
          })}
        </div>
      )}

      {tool === 'relief' && (
        <div className="wm-pick is-sub" role="group" aria-label="Что делает кисть">
          {SCULPT_MODES.map((m) => (
            <Button
              key={m.id}
              variant="flat"
              size="sm"
              on={sculptMode === m.id}
              aria-pressed={sculptMode === m.id}
              title={m.hint}
              onClick={() => onSculptMode(m.id)}
            >
              {m.label}
            </Button>
          ))}
        </div>
      )}
      {canErase(tool) && <EraseSwitch erase={erase} onErase={onErase} />}
      {b && (
        <>
          <Slider label="Размер" min={8} max={400} step={1} value={b.size} show={sizeShow(b.size, kmPerPx)} onChange={(size) => setB({ size })} />
          <Slider
            label="Нажим"
            min={0.05}
            max={1}
            step={0.01}
            value={b.strength}
            show={`${Math.round(b.strength * 100)}%`}
            onChange={(strength) => setB({ strength })}
          />
        </>
      )}
      {b && tool !== 'smooth' && (
        <details className="wm-fine">
          <summary>Тонкая настройка</summary>
          {tool === 'relief' ? (
            <>
              <Segmented
                className="wm-seg-even"
                label="Где работает кисть"
                inline={false}
                value={sculptLimit.kind}
                onChange={(kind) => onSculptLimit({ ...sculptLimit, kind })}
                options={LIMITS.map((x) => ({ value: x.id, label: x.label, title: x.hint }))}
              />
              {sculptLimit.kind !== 'all' && (
                <Slider
                  label="Порог"
                  min={-1000}
                  max={5000}
                  step={50}
                  value={sculptLimit.height}
                  show={`${sculptLimit.height} м`}
                  onChange={(height) => onSculptLimit({ ...sculptLimit, height })}
                />
              )}
            </>
          ) : (
            <Slider
              label="Рваный край"
              min={0}
              max={1}
              step={0.01}
              value={b.noise}
              show={`${Math.round(b.noise * 100)}%`}
              onChange={(noise) => setB({ noise })}
            />
          )}
          {land && (
            <>
              <Slider
                label="Изрезанность всех берегов"
                min={0}
                max={1}
                step={0.01}
                value={roughness}
                show={`${Math.round(roughness * 100)}%`}
                onChange={onRoughness}
              />
              <Button variant="flat" size="sm" title="Тот же рисунок суши, другой узор берегов и рельефа" onClick={onReseed}>
                <Shuffle aria-hidden="true" /> Другой узор берегов
              </Button>
            </>
          )}
        </details>
      )}
      {isLine(tool) && (
        <Slider
          label="Толщина"
          min={0.3}
          max={4}
          step={0.05}
          value={lineWidth[tool]}
          show={lineWidth[tool].toFixed(1)}
          onChange={(v) => onLineWidth(tool, v)}
        />
      )}
      {tool === 'pin' && <IconRow value={pinIcon} onPick={onPinIcon} />}
      {(tool === 'spring' || tool === 'lake' || tool === 'label') && <p className="wm-empty">{TOOL[tool].hint}</p>}

      {tool === 'measure' && <MeasureInfo measure={measure} kmPerPx={kmPerPx} onClear={onClearMeasure} />}
      {tool === 'sketch' && (
        <>
          <Segmented
            className="wm-seg-even"
            label="Цвет карандаша"
            inline={false}
            value={sketch.color}
            onChange={sketch.setColor}
            options={(Object.keys(SKETCH_INK) as SketchColor[]).map((c) => ({
              value: c,
              label: SKETCH_INK[c].label,
              icon: <i className="wm-ink" style={{ background: SKETCH_INK[c].color }} aria-hidden="true" />,
            }))}
          />
          <div className="wm-acts">
            <Button variant="flat" size="sm" aria-pressed={!sketch.shown} onClick={() => sketch.setShown(!sketch.shown)}>
              {sketch.shown ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />} {sketch.shown ? 'Скрыть' : 'Показать'}
            </Button>
            {sketch.count > 0 && (
              <Button variant="quiet" danger onClick={sketch.clear}>
                <Trash2 aria-hidden="true" /> Стереть всё
              </Button>
            )}
          </div>
        </>
      )}
      {tool === 'select' && <PlaceList {...places} />}
    </>
  )
}

function MeasureInfo({ measure, kmPerPx, onClear }: { measure: Measure; kmPerPx: number | null; onClear: () => void }) {
  if (measure.pts.length < 2) return <p className="wm-empty">{TOOL.measure.hint}</p>
  const t = measureText(measure, kmPerPx)
  return (
    <>
      <dl className="wm-facts">
        <dt>{measure.closed ? 'Периметр' : 'Путь'}</dt>
        <dd>{t.length}</dd>
        {t.area && (
          <>
            <dt>Площадь</dt>
            <dd>{t.area}</dd>
          </>
        )}
      </dl>
      {!kmPerPx && <p className="wm-empty">Размер мира не задан, длина в пикселях.</p>}
      <Button variant="flat" size="sm" onClick={onClear}>
        <Eraser aria-hidden="true" /> Заново
      </Button>
    </>
  )
}

/** Места карты: щелчок наводит камеру и открывает место */
function PlaceList({ pins, titleOf, onOpen }: { pins: HomebrewMapPin[]; titleOf: (p: HomebrewMapPin) => string; onOpen: (p: HomebrewMapPin) => void }) {
  if (!pins.length) return <p className="wm-empty">Мест пока нет</p>
  const list = pins
    .map((p) => ({ p, title: titleOf(p) || 'Без названия' }))
    .sort((a, b) => Number(b.p.icon === 'capital') - Number(a.p.icon === 'capital') || a.title.localeCompare(b.title, 'ru'))
  return (
    <ul className="wm-place-list">
      {list.map(({ p, title }) => (
        <li key={p.id}>
          <Button variant="flat" size="sm" onClick={() => onOpen(p)}>
            <PinGlyph icon={p.icon} /> <span>{title}</span>
          </Button>
        </li>
      ))}
    </ul>
  )
}
