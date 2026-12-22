/** Редактор карты мира: нижняя панель настроек. */
import type { Dispatch, ReactNode, SetStateAction } from 'react'
import { REALM_KIND_LABEL } from './cultures'
import { Castle, Dices, Eraser, Loader2, PenLine, Shuffle, Type, MapPin, FilePlus2, Trash2, Eye, EyeOff, Waves, Building2 } from 'lucide-react'

import type { HomebrewMapLabel, HomebrewMapLine, HomebrewMapPin, HomebrewMapRealm, HomebrewWikiPage, MapLabelStyle, MapPinIcon } from '../../../api'
import { CATEGORIES, categoryOf } from '../worldModel'
import { LINE_LOOK } from './vectors'
import { TOOL, isLine, type BrushSet, type BrushTool, type LineTool, type SketchColor, type Tool, type ToolInfo } from './painterTools'
import { SCULPT_MODES, type SculptLimit, type SculptMode } from './sculpt'
import { SKETCH_INK, measureText, pathLength, type Measure } from './overlays'
import { fmtKm } from './relief'
import { DeleteBtn, DockTitle, IconRow, Slider, StyleSelect } from './DockParts'
import { LABEL_KINDS } from './labelKinds'
import { Button, IconButton, Segmented, Select, TextField } from '../../../ui/kit'

/** у каких меток бывает карта города */
const CITY_ICONS = new Set<MapPinIcon>(['capital', 'city', 'town', 'port', 'castle'])

const LIMITS: { id: SculptLimit['kind']; label: string; hint: string }[] = [
  { id: 'all', label: 'Везде', hint: 'Кисть меняет любую высоту' },
  { id: 'above', label: 'Только выше', hint: 'Кисть трогает только то, что выше порога: срезать вершины, не задев долин' },
  { id: 'below', label: 'Только ниже', hint: 'Кисть трогает только то, что ниже порога: поднять низины, не задев гор' },
]

/** Нижняя панель: настройки выбранной метки, подписи или линии, иначе — текущего инструмента. */
export function mapDock({
  selPin,
  selLabel,
  selLine,
  selBridge,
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
  pinIcon,
  setPinIcon,
  pages,
  pageTitle,
  dockInput,
  patchPin,
  patchLabel,
  patchLine,
  createArticle,
  openCity,
  realms,
  deleteSelected,
  kmPerPx,
  W,
  H,
  sculptMode,
  setSculptMode,
  sculptLimit,
  setSculptLimit,
  sketchColor,
  setSketchColor,
  showSketch,
  setShowSketch,
  sketchCount,
  clearSketch,
  measure,
  clearMeasure,
  naming,
  suggestPin,
  suggestLabel,
  editLabel,
  area,
}: {
  selPin: HomebrewMapPin | undefined
  selLabel: HomebrewMapLabel | undefined
  selLine: HomebrewMapLine | undefined
  /** выбрано пересечение дороги и реки: ford — там брод вместо моста */
  selBridge: { ford: boolean } | null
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
  pinIcon: MapPinIcon
  setPinIcon: Dispatch<SetStateAction<MapPinIcon>>
  pages: HomebrewWikiPage[]
  pageTitle: (pid?: string | null) => string
  dockInput: (el: HTMLInputElement | null) => void
  patchPin: (p: Partial<HomebrewMapPin>, key?: string) => unknown
  patchLabel: (p: Partial<HomebrewMapLabel>, key?: string) => unknown
  patchLine: (p: Partial<HomebrewMapLine>, key?: string) => unknown
  createArticle: () => void
  /** открыть или создать карту города метки */
  openCity: () => void
  realms: HomebrewMapRealm[]
  deleteSelected: () => void
  /** масштаб карты: км на пиксель (null — не задан) */
  kmPerPx: number | null
  W: number
  H: number
  sculptMode: SculptMode
  setSculptMode: (m: SculptMode) => void
  sculptLimit: SculptLimit
  setSculptLimit: (l: SculptLimit) => void
  sketchColor: SketchColor
  setSketchColor: (c: SketchColor) => void
  showSketch: boolean
  setShowSketch: (v: boolean) => void
  sketchCount: number
  clearSketch: () => void
  measure: Measure
  clearMeasure: () => void
  /** идёт «Предложить название» */
  naming: boolean
  suggestPin: () => void
  suggestLabel: () => void
  /** править текст подписи прямо на карте */
  editLabel: () => void
  /** кисть области заселения: размер, доля карты, стереть, открыть «Заселить» */
  area: { size: number; setSize: (v: number) => void; share: number; clear: () => void; settle: () => void }
}): ReactNode {
  const dice = (onClick: () => void) => (
    <IconButton label="Предложить название" onClick={onClick} disabled={naming}>
      {naming ? <Loader2 className="spin" aria-hidden="true" /> : <Dices aria-hidden="true" />}
    </IconButton>
  )
  /** Размер кисти в пикселях и, если задан масштаб, в км поперёк */
  const sizeShow = (px: number) => (kmPerPx ? `${px} · ${fmtKm(px * kmPerPx)}` : `${px}`)
  let dock: ReactNode
  if (selPin) {
    dock = (
      <>
        <DockTitle icon={MapPin} title="Метка" />
        <div className="wm-field">
          <span>Название</span>
          <TextField
            ref={dockInput}
            look="plain"
            size="sm"
            aria-label="Название"
            value={selPin.label}
            placeholder={pageTitle(selPin.page_id) || 'Название на карте'}
            maxLength={200}
            onChange={(e) => patchPin({ label: e.target.value }, `pin-label-${selPin.id}`)}
          />
        </div>
        {dice(suggestPin)}
        <IconRow value={selPin.icon} onPick={(icon) => patchPin({ icon })} />
        <div className="wm-field">
          <span>Статья</span>
          <Select
            size="sm"
            label="Статья"
            value={selPin.page_id ?? ''}
            onChange={(v) => patchPin({ page_id: v || null })}
            options={[
              { value: '', label: '— не связана —' },
              // разделы идут подряд: название раздела — перед названием статьи
              ...CATEGORIES.flatMap((c) =>
                pages.filter((p) => categoryOf(p) === c.id).map((p) => ({ value: p.id, label: `${c.many} · ${p.title || 'Без названия'}` })),
              ),
            ]}
          />
        </div>
        {realms.length > 0 && (
          <div className="wm-field">
            <span>Королевство</span>
            <Select
              size="sm"
              label="Королевство"
              value={selPin.realm ?? ''}
              onChange={(v) => patchPin({ realm: v || null })}
              options={[
                { value: '', label: '—' },
                ...realms.map((r) => ({ value: r.id, label: `${r.name || 'Без названия'}${r.kind ? ` · ${REALM_KIND_LABEL[r.kind]}` : ''}` })),
              ]}
            />
          </div>
        )}
        {CITY_ICONS.has(selPin.icon) && (
          <Button variant="quiet" onClick={openCity} title="План города: кварталы, стены, таверны и лавки">
            <Building2 aria-hidden="true" /> {selPin.city_id ? 'Открыть город' : 'Карта города'}
          </Button>
        )}
        {!selPin.page_id && (
          <Button variant="quiet" onClick={createArticle} title="Новая статья в разделе «Места» с этим названием">
            <FilePlus2 aria-hidden="true" /> Создать статью
          </Button>
        )}
        <DeleteBtn onClick={deleteSelected} />
      </>
    )
  } else if (selLabel) {
    dock = (
      <>
        <DockTitle icon={Type} title="Подпись" />
        <div className="wm-field wm-grow">
          <span>Текст</span>
          <TextField
            ref={dockInput}
            look="plain"
            size="sm"
            aria-label="Текст"
            value={selLabel.text}
            maxLength={200}
            onChange={(e) => patchLabel({ text: e.target.value }, `label-text-${selLabel.id}`)}
          />
        </div>
        {dice(suggestLabel)}
        <IconButton label="Править текст на карте" onClick={editLabel} title="Править текст на карте (Enter, двойной щелчок)">
          <PenLine aria-hidden="true" />
        </IconButton>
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
          min={-180}
          max={180}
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
        <Slider
          label="Разрядка"
          min={0}
          max={1}
          step={0.02}
          value={selLabel.spacing ?? 0}
          show={`${Math.round((selLabel.spacing ?? 0) * 100)}`}
          onChange={(v) => patchLabel({ spacing: v }, `label-spacing-${selLabel.id}`)}
        />
        <DeleteBtn onClick={deleteSelected} />
      </>
    )
  } else if (selBridge) {
    dock = (
      <>
        <DockTitle icon={Waves} title={selBridge.ford ? 'Брод' : 'Мост'} />
        <span className="wm-hint">{selBridge.ford ? 'Дорога переходит реку вброд' : 'Мост ставится сам там, где дорога пересекает реку'}</span>
        <Button variant="quiet" onClick={deleteSelected} title="Delete — то же самое">
          {selBridge.ford ? 'Вернуть мост' : 'Убрать мост'}
        </Button>
      </>
    )
  } else if (selLine) {
    dock = (
      <>
        <DockTitle icon={TOOL[selLine.kind].icon} title={LINE_LOOK[selLine.kind].label} />
        <div className="wm-field">
          <span>Вид</span>
          <Select
            size="sm"
            label="Вид"
            value={selLine.kind}
            onChange={(kind: LineTool) => patchLine({ kind })}
            options={(['river', 'road', 'border', 'canyon'] as const).map((k) => ({ value: k, label: LINE_LOOK[k].label }))}
          />
        </div>
        <Slider
          label="Толщина"
          min={0.3}
          max={4}
          step={0.05}
          value={selLine.width}
          show={selLine.width.toFixed(1)}
          onChange={(v) => patchLine({ width: v }, `line-w-${selLine.id}`)}
        />
        {kmPerPx && (
          <span className="wm-hint" title="Длина линии по карте">
            {fmtKm(pathLength(selLine.points.map(([x, y]): [number, number] => [x * W, y * H])) * kmPerPx)}
          </span>
        )}
        {selLine.kind === 'river' && (
          <Button
            variant="quiet"
            onClick={() => patchLine({ points: [...selLine.points].reverse() })}
            title="Река шире к устью — поменять местами исток и устье"
          >
            <Shuffle aria-hidden="true" /> Развернуть
          </Button>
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
        {brushTool === 'relief' && (
          <Segmented
            className="wm-modes"
            label="Что делает кисть"
            value={sculptMode}
            onChange={setSculptMode}
            options={SCULPT_MODES.map((m) => ({ value: m.id, label: m.label, title: m.hint }))}
          />
        )}
        <Slider label="Размер" min={8} max={400} step={1} value={b.size} show={sizeShow(b.size)} onChange={(v) => setB({ size: v })} />
        {brushTool === 'relief' && (
          <>
            <Segmented
              className="wm-modes"
              label="Где работает кисть"
              value={sculptLimit.kind}
              onChange={(kind) => setSculptLimit({ ...sculptLimit, kind })}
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
                onChange={(v) => setSculptLimit({ ...sculptLimit, height: v })}
              />
            )}
          </>
        )}
        <Slider
          label="Нажим"
          min={0.05}
          max={1}
          step={0.01}
          value={b.strength}
          show={`${Math.round(b.strength * 100)}%`}
          onChange={(v) => setB({ strength: v })}
        />
        {brushTool !== 'smooth' && brushTool !== 'relief' && (
          <Slider label="Рваный край" min={0} max={1} step={0.01} value={b.noise} show={`${Math.round(b.noise * 100)}%`} onChange={(v) => setB({ noise: v })} />
        )}
        {brushTool !== 'land' && brushTool !== 'sea' && brushTool !== 'smooth' && brushTool !== 'relief' && (
          <Button variant="quiet" on={erase} onClick={() => setErase((v) => !v)} title="Кисть стирает (E). Правая кнопка мыши тоже стирает">
            <Eraser aria-hidden="true" /> Стирать
          </Button>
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
            <Button
              variant="quiet"
              title="Тот же рисунок суши, другой узор берегов и рельефа"
              onClick={() => {
                setSeed(Math.floor(Math.random() * 1e6) + 1)
                markDirty()
              }}
            >
              <Shuffle aria-hidden="true" /> Другой узор
            </Button>
          </>
        )}
        <span className="wm-hint">{brushTool === 'relief' ? SCULPT_MODES.find((m) => m.id === sculptMode)!.hint : info.hint} · [ ] — размер</span>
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
  } else if (tool === 'measure') {
    const t = measureText(measure, kmPerPx)
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        {measure.pts.length > 1 ? (
          <>
            <span className="wm-measure">
              {measure.closed ? 'Периметр' : 'Путь'}: <b>{t.length}</b>
              {t.area && (
                <>
                  {' · '}Площадь: <b>{t.area}</b>
                </>
              )}
            </span>
            <Button variant="quiet" onClick={clearMeasure}>
              <Eraser aria-hidden="true" /> Заново
            </Button>
          </>
        ) : null}
        {!kmPerPx && <span className="wm-hint">Масштаб не задан — длина в пикселях. Задайте его в меню «Рельеф».</span>}
        <span className="wm-hint">{info.hint}</span>
      </>
    )
  } else if (tool === 'sketch') {
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        <Segmented
          className="wm-modes"
          label="Цвет карандаша"
          value={sketchColor}
          onChange={setSketchColor}
          options={(Object.keys(SKETCH_INK) as SketchColor[]).map((c) => ({
            value: c,
            label: SKETCH_INK[c].label,
            icon: <i className="wm-ink" style={{ background: SKETCH_INK[c].color }} aria-hidden="true" />,
          }))}
        />
        <Button variant="quiet" aria-pressed={!showSketch} onClick={() => setShowSketch(!showSketch)}>
          {showSketch ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />} {showSketch ? 'Скрыть' : 'Показать'}
        </Button>
        {sketchCount > 0 && (
          <Button variant="quiet" danger onClick={clearSketch}>
            <Trash2 aria-hidden="true" /> Стереть весь набросок
          </Button>
        )}
        <span className="wm-hint">{info.hint}</span>
      </>
    )
  } else if (tool === 'label') {
    const last = LABEL_KINDS.find((k) => k.style === labelStyle)
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        {last && <span className="wm-hint">Последняя: {last.label.toLowerCase()}.</span>}
        <span className="wm-hint">{info.hint}</span>
      </>
    )
  } else if (tool === 'area') {
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        <Slider label="Размер" min={20} max={600} step={1} value={area.size} show={sizeShow(area.size)} onChange={area.setSize} />
        <Button variant="quiet" on={erase} onClick={() => setErase((v) => !v)} title="Кисть стирает (E). Правая кнопка мыши тоже стирает">
          <Eraser aria-hidden="true" /> Стирать
        </Button>
        {area.share > 0 && (
          <>
            <span className="wm-measure">
              Закрашено: <b>{area.share < 0.01 ? '<1' : Math.round(area.share * 100)}%</b> карты
            </span>
            <Button variant="quiet" danger onClick={area.clear}>
              <Trash2 aria-hidden="true" /> Стереть область
            </Button>
            <Button variant="quiet" onClick={area.settle}>
              <Castle aria-hidden="true" /> Заселить область…
            </Button>
          </>
        )}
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
