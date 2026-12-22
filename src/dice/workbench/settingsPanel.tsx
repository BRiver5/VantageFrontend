/**
 * Правая колонка редактора кубиков (на телефоне — шторка настроек): настройки выбранного инструмента
 * или панели рельса (слой, кисть, ластик, свой знак, фигуры, узоры, числа, корпус) и под ними — слои.
 */
import { paintColor, type FaceLayout } from '../design/render'
import { bodyOf, type DiceDesign, type DieKind, type Layer, type PatternLayer } from '../design/types'
import type { Tool, ToolOpts } from './FaceCanvas'
import { BodyPanel, BrushOptions, LayerPlaceRow, LayerProps, LayersPanel, NumbersPanel, PatternsPanel, ShapeOptions } from './panels'
import type { Panel } from './setup'
import { findLayer, moveLayer, relocateLayer, removeLayer, updateLayer, type LayerRef, type Place } from './state'
import { Button } from '../../ui/kit'

interface SettingsProps {
  design: DiceDesign
  set: (d: DiceDesign, commit?: boolean) => void
  die: DieKind
  /** открытая грань (не картинка внутри): её число для своего знака и панели чисел */
  face: FaceLayout
  place: Place
  panel: Panel
  tool: Tool
  opts: ToolOpts
  setOptsPart: (p: Partial<ToolOpts>) => void
  selected: LayerRef | null
  setSelected: (ref: LayerRef | null) => void
  /** выбрать слой в списке: инструмент «выбор» и его панель */
  pickLayer: (ref: LayerRef) => void
  addPattern: (layer: PatternLayer) => void
  admin: boolean
  editCore: () => void
}

export function SettingsPanel(props: SettingsProps) {
  const { design, set, die, face, place, panel, tool, opts, setOptsPart, selected, setSelected, pickLayer, addPattern, admin, editCore } = props
  const inCore = place.scope === 'core'
  const selLayer = findLayer(design, selected)
  return (
    <>
      {panel === 'tool' && tool === 'select' && selLayer && selected && (
        <section>
          <h3>Слой</h3>
          {selected.place.scope !== 'core' && (
            <LayerPlaceRow
              place={place}
              scope={selected.place.scope}
              onChange={(s) => {
                const moved = relocateLayer(design, selected, { ...place, scope: s })
                set(moved.design)
                setSelected(moved.ref)
              }}
            />
          )}
          <LayerProps
            layer={selLayer}
            onChange={(l: Layer, commit) =>
              set(
                updateLayer(design, selected, () => l),
                commit,
              )
            }
          />
        </section>
      )}
      {panel === 'tool' && (tool === 'brush' || tool === 'eraser' || tool === 'glyph') && (
        <section>
          <h3>{tool === 'brush' ? 'Кисть' : tool === 'eraser' ? 'Ластик' : `Свой знак для «${face.labels[0]?.text}»`}</h3>
          <BrushOptions opts={opts} set={setOptsPart} kind={tool} ground={paintColor(bodyOf(design, die))} />
          {tool === 'glyph' && (
            <Button
              variant="link"
              onClick={() => {
                const own = design.dice[die].numbers
                const style = own ?? design.numbers
                const custom = { ...style.custom }
                delete custom[face.labels[0]?.text ?? '']
                const numbers = { ...style, custom }
                set(own ? { ...design, dice: { ...design.dice, [die]: { ...design.dice[die], numbers } } } : { ...design, numbers })
              }}
            >
              Стереть знак
            </Button>
          )}
        </section>
      )}
      {panel === 'tool' && tool === 'shape' && (
        <section>
          <h3>Фигуры</h3>
          <ShapeOptions opts={opts} set={setOptsPart} />
        </section>
      )}
      {panel === 'patterns' && (
        <section>
          <h3>Узоры</h3>
          {/* узоры «через грани» живут на гранях — внутри у картинки граней нет */}
          <PatternsPanel onAdd={addPattern} only={inCore ? (id) => !id.startsWith('wrap-') : undefined} />
          {selLayer?.t === 'pattern' && selected && (
            <LayerProps
              layer={selLayer}
              onChange={(l: Layer, commit) =>
                set(
                  updateLayer(design, selected, () => l),
                  commit,
                )
              }
            />
          )}
        </section>
      )}
      {panel === 'numbers' && (
        <section>
          <h3>Числа</h3>
          <NumbersPanel design={design} die={die} face={inCore ? undefined : face.value} onChange={set} />
        </section>
      )}
      {panel === 'body' && (
        <section>
          <h3>Корпус</h3>
          <BodyPanel design={design} die={die} admin={admin} onChange={set} onEditCore={editCore} />
        </section>
      )}
      <section>
        <h3>Слои</h3>
        <LayersPanel
          design={design}
          place={place}
          selected={selected}
          onSelect={pickLayer}
          onToggle={(r) => set(updateLayer(design, r, (l) => ({ ...l, hidden: !l.hidden })))}
          onMove={(r, d) => set(moveLayer(design, r, d))}
          onDelete={(r) => (set(removeLayer(design, r)), setSelected(null))}
        />
      </section>
    </>
  )
}
