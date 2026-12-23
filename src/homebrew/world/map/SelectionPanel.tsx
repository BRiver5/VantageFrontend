/** Редактор карты мира: выбранное место, подпись, линия или мост — в правой панели. */
import type { ReactNode } from 'react'
import { Building2, Dices, FilePlus2, Loader2, PenLine, Shuffle } from 'lucide-react'

import type { HomebrewMapLabel, HomebrewMapLine, HomebrewMapPin, HomebrewMapRealm, HomebrewWikiPage, MapPinIcon } from '../../../api'
import { Button, IconButton, Select, TextField } from '../../../ui/kit'
import { CATEGORIES, categoryOf } from '../worldModel'
import { REALM_KIND_LABEL } from './cultures'
import { DeleteBtn, IconRow, Slider, StyleSelect } from './PanelParts'
import { pathLength } from './overlays'
import type { LineTool } from './painterTools'
import { fmtKm } from './relief'
import { LINE_LOOK } from './vectors'

/** у каких мест бывает карта города */
const CITY_ICONS = new Set<MapPinIcon>(['capital', 'city', 'town', 'port', 'castle'])

function NameRow({ naming, onDice, children }: { naming: boolean; onDice: () => void; children: ReactNode }) {
  return (
    <div className="wm-name-row">
      {children}
      <IconButton label="Предложить название" onClick={onDice} disabled={naming}>
        {naming ? <Loader2 className="spin" aria-hidden="true" /> : <Dices aria-hidden="true" />}
      </IconButton>
    </div>
  )
}

export function PinPanel({
  pin,
  pages,
  pageTitle,
  realms,
  naming,
  inputRef,
  onPatch,
  onSuggest,
  onCreateArticle,
  onCity,
  onDelete,
}: {
  pin: HomebrewMapPin
  pages: HomebrewWikiPage[]
  pageTitle: (pid?: string | null) => string
  realms: HomebrewMapRealm[]
  naming: boolean
  inputRef: (el: HTMLInputElement | null) => void
  onPatch: (p: Partial<HomebrewMapPin>, key?: string) => unknown
  onSuggest: () => void
  onCreateArticle: () => void
  /** открыть или создать карту города */
  onCity: () => void
  onDelete: () => void
}) {
  return (
    <>
      <NameRow naming={naming} onDice={onSuggest}>
        <TextField
          ref={inputRef}
          look="plain"
          size="sm"
          label="Название"
          value={pin.label}
          placeholder={pageTitle(pin.page_id) || 'Название на карте'}
          maxLength={200}
          onChange={(e) => onPatch({ label: e.target.value }, `pin-label-${pin.id}`)}
        />
      </NameRow>
      <IconRow value={pin.icon} onPick={(icon) => onPatch({ icon })} />
      <div className="wm-field">
        <span>Статья</span>
        <Select
          size="sm"
          label="Статья"
          placeholder="Не связана"
          value={pin.page_id ?? ''}
          onChange={(v) => onPatch({ page_id: v || null })}
          options={[
            { value: '', label: 'Не связана' },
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
            placeholder="Ничьё"
            value={pin.realm ?? ''}
            onChange={(v) => onPatch({ realm: v || null })}
            options={[
              { value: '', label: 'Ничьё' },
              ...realms.map((r) => ({ value: r.id, label: `${r.name || 'Без названия'}${r.kind ? ` · ${REALM_KIND_LABEL[r.kind]}` : ''}` })),
            ]}
          />
        </div>
      )}
      <div className="wm-acts">
        {CITY_ICONS.has(pin.icon) && (
          <Button variant="flat" size="sm" onClick={onCity} title="План города: кварталы, стены, таверны и лавки">
            <Building2 aria-hidden="true" /> {pin.city_id ? 'Открыть город' : 'Карта города'}
          </Button>
        )}
        {!pin.page_id && (
          <Button variant="flat" size="sm" onClick={onCreateArticle} title="Новая статья в разделе «Места» с этим названием">
            <FilePlus2 aria-hidden="true" /> Создать статью
          </Button>
        )}
        <DeleteBtn onClick={onDelete} />
      </div>
    </>
  )
}

export function LabelPanel({
  label,
  naming,
  inputRef,
  onPatch,
  onSuggest,
  onEdit,
  onDelete,
  fixedStyle,
}: {
  label: HomebrewMapLabel
  /** без выбора вида: на карте города его задаёт инструмент */
  fixedStyle?: boolean
  naming: boolean
  inputRef: (el: HTMLInputElement | null) => void
  onPatch: (p: Partial<HomebrewMapLabel>, key?: string) => unknown
  onSuggest: () => void
  /** править текст прямо на карте */
  onEdit: () => void
  onDelete: () => void
}) {
  const id = label.id
  const pct = (v: number) => `${Math.round(v * 100)}%`
  return (
    <>
      <NameRow naming={naming} onDice={onSuggest}>
        <TextField
          ref={inputRef}
          look="plain"
          size="sm"
          label="Текст"
          value={label.text}
          maxLength={200}
          onChange={(e) => onPatch({ text: e.target.value }, `label-text-${id}`)}
        />
      </NameRow>
      {!fixedStyle && <StyleSelect value={label.style} onChange={(style) => onPatch({ style })} />}
      <Slider
        label="Размер"
        min={0.4}
        max={4}
        step={0.05}
        value={label.size}
        show={pct(label.size)}
        onChange={(size) => onPatch({ size }, `label-size-${id}`)}
      />
      <Slider
        label="Наклон"
        min={-180}
        max={180}
        step={1}
        value={label.angle}
        show={`${Math.round(label.angle)}°`}
        onChange={(angle) => onPatch({ angle }, `label-angle-${id}`)}
      />
      <Slider
        label="Изгиб"
        min={-1}
        max={1}
        step={0.02}
        value={label.curve ?? 0}
        show={pct(label.curve ?? 0)}
        onChange={(v) => onPatch({ curve: Math.abs(v) < 0.03 ? 0 : v }, `label-curve-${id}`)}
      />
      <Slider
        label="Разрядка"
        min={0}
        max={1}
        step={0.02}
        value={label.spacing ?? 0}
        show={pct(label.spacing ?? 0)}
        onChange={(spacing) => onPatch({ spacing }, `label-spacing-${id}`)}
      />
      <div className="wm-acts">
        <Button variant="flat" size="sm" onClick={onEdit} title="Enter или двойной щелчок по подписи">
          <PenLine aria-hidden="true" /> Править на карте
        </Button>
        <DeleteBtn onClick={onDelete} />
      </div>
    </>
  )
}

export function LinePanel({
  line,
  kmPerPx,
  W,
  H,
  onPatch,
  onDelete,
}: {
  line: HomebrewMapLine
  kmPerPx: number | null
  W: number
  H: number
  onPatch: (p: Partial<HomebrewMapLine>, key?: string) => unknown
  onDelete: () => void
}) {
  return (
    <>
      <div className="wm-field">
        <span>Вид</span>
        <Select
          size="sm"
          label="Вид"
          value={line.kind}
          onChange={(kind: LineTool) => onPatch({ kind })}
          options={(['river', 'road', 'border', 'canyon'] as const).map((k) => ({ value: k, label: LINE_LOOK[k].label }))}
        />
      </div>
      <Slider
        label="Толщина"
        min={0.3}
        max={4}
        step={0.05}
        value={line.width}
        show={line.width.toFixed(1)}
        onChange={(width) => onPatch({ width }, `line-w-${line.id}`)}
      />
      {kmPerPx && (
        <dl className="wm-facts">
          <dt>Длина</dt>
          <dd>{fmtKm(pathLength(line.points.map(([x, y]): [number, number] => [x * W, y * H])) * kmPerPx)}</dd>
        </dl>
      )}
      <div className="wm-acts">
        {line.kind === 'river' && (
          <Button
            variant="flat"
            size="sm"
            onClick={() => onPatch({ points: [...line.points].reverse() })}
            title="Река шире к устью — поменять местами исток и устье"
          >
            <Shuffle aria-hidden="true" /> Развернуть
          </Button>
        )}
        <DeleteBtn onClick={onDelete} />
      </div>
    </>
  )
}

export function BridgePanel({ ford, onToggle }: { ford: boolean; onToggle: () => void }) {
  return (
    <div className="wm-acts">
      <Button variant="flat" size="sm" onClick={onToggle} title="Delete — то же самое">
        {ford ? 'Вернуть мост' : 'Убрать мост'}
      </Button>
    </div>
  )
}
