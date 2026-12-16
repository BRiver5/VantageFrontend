/** Редактор карты мира: нижняя панель настроек. */
import type { Dispatch, ReactNode, SetStateAction } from 'react'
import { Eraser, Shuffle, Type, MapPin, FilePlus2 } from 'lucide-react'

import type { HomebrewMapLabel, HomebrewMapLine, HomebrewMapPin, HomebrewWikiPage, MapLabelStyle, MapPinIcon } from '../../../api'
import { CATEGORIES, categoryOf } from '../worldModel'
import { LINE_LOOK } from './vectors'
import { TOOL, isLine, type BrushSet, type BrushTool, type LineTool, type Tool, type ToolInfo } from './painterTools'
import { DeleteBtn, DockTitle, IconRow, Slider, StyleSelect } from './DockParts'

/** Нижняя панель: настройки выбранной метки, подписи или линии, иначе — текущего инструмента. */
export function mapDock({
  selPin,
  selLabel,
  selLine,
  brushTool,
  tool,
  info,
  brushes,
  setBrushes,
  erase,
  setErase,
  roughness,
  setRoughness,
  setSeed,
  markDirty,
  lineWidth,
  setLineWidth,
  labelStyle,
  setLabelStyle,
  pinIcon,
  setPinIcon,
  pages,
  pageTitle,
  dockInput,
  patchPin,
  patchLabel,
  patchLine,
  createArticle,
  deleteSelected,
}: {
  selPin: HomebrewMapPin | undefined
  selLabel: HomebrewMapLabel | undefined
  selLine: HomebrewMapLine | undefined
  brushTool: BrushTool | null
  tool: Tool
  info: ToolInfo
  brushes: Record<BrushTool, BrushSet>
  setBrushes: Dispatch<SetStateAction<Record<BrushTool, BrushSet>>>
  erase: boolean
  setErase: Dispatch<SetStateAction<boolean>>
  roughness: number
  setRoughness: Dispatch<SetStateAction<number>>
  setSeed: Dispatch<SetStateAction<number>>
  markDirty: () => void
  lineWidth: Record<LineTool, number>
  setLineWidth: Dispatch<SetStateAction<Record<LineTool, number>>>
  labelStyle: MapLabelStyle
  setLabelStyle: Dispatch<SetStateAction<MapLabelStyle>>
  pinIcon: MapPinIcon
  setPinIcon: Dispatch<SetStateAction<MapPinIcon>>
  pages: HomebrewWikiPage[]
  pageTitle: (pid?: string | null) => string
  dockInput: (el: HTMLInputElement | null) => void
  patchPin: (p: Partial<HomebrewMapPin>, key?: string) => unknown
  patchLabel: (p: Partial<HomebrewMapLabel>, key?: string) => unknown
  patchLine: (p: Partial<HomebrewMapLine>, key?: string) => unknown
  createArticle: () => void
  deleteSelected: () => void
}): ReactNode {
  let dock: ReactNode
  if (selPin) {
    dock = (
      <>
        <DockTitle icon={MapPin} title="Метка" />
        <label className="wm-field">
          <span>Название</span>
          <input
            ref={dockInput}
            value={selPin.label}
            placeholder={pageTitle(selPin.page_id) || 'Название на карте'}
            maxLength={200}
            onChange={(e) => patchPin({ label: e.target.value }, `pin-label-${selPin.id}`)}
          />
        </label>
        <IconRow value={selPin.icon} onPick={(icon) => patchPin({ icon })} />
        <label className="wm-field">
          <span>Статья</span>
          <select value={selPin.page_id ?? ''} onChange={(e) => patchPin({ page_id: e.target.value || null })}>
            <option value="">— не связана —</option>
            {CATEGORIES.map((c) => {
              const list = pages.filter((p) => categoryOf(p) === c.id)
              return list.length ? (
                <optgroup key={c.id} label={c.many}>
                  {list.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title || 'Без названия'}
                    </option>
                  ))}
                </optgroup>
              ) : null
            })}
          </select>
        </label>
        {!selPin.page_id && (
          <button type="button" className="wm-btn" onClick={createArticle} title="Новая статья в разделе «Места» с этим названием">
            <FilePlus2 aria-hidden="true" /> Создать статью
          </button>
        )}
        <DeleteBtn onClick={deleteSelected} />
      </>
    )
  } else if (selLabel) {
    dock = (
      <>
        <DockTitle icon={Type} title="Подпись" />
        <label className="wm-field wm-grow">
          <span>Текст</span>
          <input ref={dockInput} value={selLabel.text} maxLength={200} onChange={(e) => patchLabel({ text: e.target.value }, `label-text-${selLabel.id}`)} />
        </label>
        <StyleSelect value={selLabel.style} onChange={(s) => patchLabel({ style: s })} />
        <Slider
          label="Размер"
          min={0.4}
          max={4}
          step={0.05}
          value={selLabel.size}
          show={`${Math.round(selLabel.size * 100)}%`}
          onChange={(v) => patchLabel({ size: v }, `label-size-${selLabel.id}`)}
        />
        <Slider
          label="Наклон"
          min={-90}
          max={90}
          step={1}
          value={selLabel.angle}
          show={`${Math.round(selLabel.angle)}°`}
          onChange={(v) => patchLabel({ angle: v }, `label-angle-${selLabel.id}`)}
        />
        <Slider
          label="Изгиб"
          min={-1}
          max={1}
          step={0.02}
          value={selLabel.curve ?? 0}
          show={`${Math.round((selLabel.curve ?? 0) * 100)}`}
          onChange={(v) => patchLabel({ curve: Math.abs(v) < 0.03 ? 0 : v }, `label-curve-${selLabel.id}`)}
        />
        <DeleteBtn onClick={deleteSelected} />
      </>
    )
  } else if (selLine) {
    dock = (
      <>
        <DockTitle icon={TOOL[selLine.kind].icon} title={LINE_LOOK[selLine.kind].label} />
        <label className="wm-field">
          <span>Вид</span>
          <select value={selLine.kind} onChange={(e) => patchLine({ kind: e.target.value as LineTool })}>
            {(['river', 'road', 'border', 'canyon'] as const).map((k) => (
              <option key={k} value={k}>
                {LINE_LOOK[k].label}
              </option>
            ))}
          </select>
        </label>
        <Slider
          label="Толщина"
          min={0.3}
          max={4}
          step={0.05}
          value={selLine.width}
          show={selLine.width.toFixed(1)}
          onChange={(v) => patchLine({ width: v }, `line-w-${selLine.id}`)}
        />
        {selLine.kind === 'river' && (
          <button
            type="button"
            className="wm-btn"
            onClick={() => patchLine({ points: [...selLine.points].reverse() })}
            title="Река шире к устью — поменять местами исток и устье"
          >
            <Shuffle aria-hidden="true" /> Развернуть
          </button>
        )}
        <DeleteBtn onClick={deleteSelected} />
      </>
    )
  } else if (brushTool) {
    const b = brushes[brushTool]
    const setB = (p: Partial<BrushSet>) =>
      setBrushes((all) => ({
        ...all,
        [brushTool]: { ...all[brushTool], ...p },
      }))
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        <Slider label="Размер" min={8} max={400} step={1} value={b.size} show={`${b.size}`} onChange={(v) => setB({ size: v })} />
        <Slider
          label="Нажим"
          min={0.05}
          max={1}
          step={0.01}
          value={b.strength}
          show={`${Math.round(b.strength * 100)}%`}
          onChange={(v) => setB({ strength: v })}
        />
        {brushTool !== 'smooth' && (
          <Slider label="Рваный край" min={0} max={1} step={0.01} value={b.noise} show={`${Math.round(b.noise * 100)}%`} onChange={(v) => setB({ noise: v })} />
        )}
        {brushTool !== 'land' && brushTool !== 'sea' && brushTool !== 'smooth' && (
          <button type="button" className={`wm-btn${erase ? ' is-on' : ''}`} aria-pressed={erase} onClick={() => setErase((v) => !v)} title="Кисть стирает (E). Правая кнопка мыши тоже стирает">
            <Eraser aria-hidden="true" /> Стирать
          </button>
        )}
        {(brushTool === 'land' || brushTool === 'sea') && (
          <>
            <span className="wm-sep" />
            <Slider
              label="Изрезанность берегов"
              min={0}
              max={1}
              step={0.01}
              value={roughness}
              show={`${Math.round(roughness * 100)}%`}
              onChange={(v) => {
                setRoughness(v)
                markDirty()
              }}
            />
            <button
              type="button"
              className="wm-btn"
              title="Тот же рисунок суши, другой узор берегов и рельефа"
              onClick={() => {
                setSeed(Math.floor(Math.random() * 1e6) + 1)
                markDirty()
              }}
            >
              <Shuffle aria-hidden="true" /> Другой узор
            </button>
          </>
        )}
        <span className="wm-hint">{info.hint} · [ ] — размер</span>
      </>
    )
  } else if (isLine(tool)) {
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        <Slider
          label="Толщина"
          min={0.3}
          max={4}
          step={0.05}
          value={lineWidth[tool]}
          show={lineWidth[tool].toFixed(1)}
          onChange={(v) => setLineWidth((w) => ({ ...w, [tool]: v }))}
        />
        <span className="wm-hint">{info.hint}</span>
      </>
    )
  } else if (tool === 'label') {
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        <StyleSelect value={labelStyle} onChange={setLabelStyle} />
        <span className="wm-hint">{info.hint}</span>
      </>
    )
  } else if (tool === 'pin') {
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        <IconRow value={pinIcon} onPick={setPinIcon} />
        <span className="wm-hint">{info.hint}</span>
      </>
    )
  } else {
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        <span className="wm-hint">{info.hint} Пробел или колесо мыши — двигать и приближать.</span>
      </>
    )
  }
  return dock
}
