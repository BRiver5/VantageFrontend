/** Карта города: правая панель — настройки инструментов, выбранный квартал или дом, «Вид», «О городе», клавиши. */
import { useState } from 'react'
import { Eye, EyeOff, RotateCcw, Trash2 } from 'lucide-react'

import type { CityData, CityPlace, CityPlaceKind } from '../../../api/worldCities'
import { Button, IconButton, Segmented, Select, Slider as KitSlider, TextArea, TextField } from '../../../ui/kit'
import { PLACE_LOOK } from './cityDraw'
import { WARD_CHOICES, WARD_LABEL, type Building, type WardKind } from './cityGen'
import { CITY_LABELS, CITY_TOOLS, type CityLabelKind, type CityShow, type CityTool, type WardBrush } from './cityTools'
import { WARD_CHOICES_V3, type ServerWard } from './serverPlan'

const PLACE_KINDS = Object.keys(PLACE_LOOK) as CityPlaceKind[]
const wardChoices = (server: boolean) => (server ? WARD_CHOICES_V3 : WARD_CHOICES)
const pct = (v: number) => `${Math.round(v * 100)}%`

/** Ползунок, который пишет значение один раз — когда отпустили: план перестраивается не на каждый шаг */
export function HoldSlider({
  label,
  value,
  min,
  max,
  step,
  show,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  show: (v: number) => string
  onChange: (v: number) => void
}) {
  const [v, setV] = useState(value)
  const [held, setHeld] = useState(false)
  return (
    <KitSlider
      label={label}
      showLabel
      format={show}
      min={min}
      max={max}
      step={step}
      value={held ? v : value}
      onPointerDown={() => (setV(value), setHeld(true))}
      onChange={(x) => {
        setV(x)
        if (!held) onChange(x)
      }}
      onRelease={() => {
        if (!held) return
        setHeld(false)
        if (v !== value) onChange(v)
      }}
    />
  )
}

function KindGrid({ value, onPick }: { value: CityPlaceKind | null; onPick: (k: CityPlaceKind) => void }) {
  return (
    <div className="wm-pick" role="group" aria-label="Что за место">
      {PLACE_KINDS.map((k) => (
        <Button key={k} variant="flat" size="sm" on={value === k} aria-pressed={value === null ? undefined : value === k} onClick={() => onPick(k)}>
          <span aria-hidden="true">{PLACE_LOOK[k].glyph}</span> {k === 'board' ? 'Доска' : PLACE_LOOK[k].label}
        </Button>
      ))}
    </div>
  )
}

export function CityToolPanel({
  tool,
  server,
  brush,
  setBrush,
  restore,
  setRestore,
  placeKind,
  setPlaceKind,
  labelKind,
  setLabelKind,
  places,
  onOpen,
}: {
  tool: CityTool
  server: boolean
  brush: WardBrush
  setBrush: (b: WardBrush) => void
  restore: boolean
  setRestore: (v: boolean) => void
  placeKind: CityPlaceKind
  setPlaceKind: (k: CityPlaceKind) => void
  labelKind: CityLabelKind
  setLabelKind: (k: CityLabelKind) => void
  places: CityPlace[]
  onOpen: (p: CityPlace) => void
}) {
  if (tool === 'wards')
    return (
      <>
        {server && (
          <Segmented
            className="wm-seg-even"
            label="Чем красит кисть"
            inline={false}
            value={brush.op}
            onChange={(op) => setBrush(op === 'ward' ? { op, kind: 'residential' } : { op, value: op === 'density' ? 1 : 0.3 })}
            options={[
              { value: 'ward', label: 'Вид' },
              { value: 'density', label: 'Застройка' },
              { value: 'trees', label: 'Деревья' },
            ]}
          />
        )}
        {brush.op === 'ward' ? (
          <div className="wm-pick" role="group" aria-label="Вид квартала">
            {wardChoices(server).map((k) => (
              <Button key={k} variant="flat" size="sm" on={brush.kind === k} aria-pressed={brush.kind === k} onClick={() => setBrush({ op: 'ward', kind: k })}>
                {WARD_SHORT[k]}
              </Button>
            ))}
          </div>
        ) : (
          <KitSlider
            label={brush.op === 'density' ? 'Застройка' : 'Деревья'}
            showLabel
            min={brush.op === 'density' ? 0.05 : 0}
            max={brush.op === 'density' ? 1.6 : 1}
            step={0.05}
            value={brush.value}
            format={pct}
            onChange={(value) => setBrush({ op: brush.op, value })}
          />
        )}
      </>
    )
  if (tool === 'houses')
    return (
      <Segmented
        className="wm-seg-even"
        label="Что делать с домами"
        inline={false}
        value={restore ? 'back' : 'gone'}
        onChange={(v) => setRestore(v === 'back')}
        options={[
          { value: 'gone', label: 'Снести', title: 'E — переключить' },
          { value: 'back', label: 'Вернуть', title: 'E — переключить. Правая кнопка мыши делает обратное' },
        ]}
      />
    )
  if (tool === 'places') return <KindGrid value={placeKind} onPick={setPlaceKind} />
  if (tool === 'label')
    return (
      <div className="wm-pick" role="group" aria-label="Что подписать">
        {CITY_LABELS.map((k) => (
          <Button key={k.id} variant="flat" size="sm" on={labelKind === k.id} aria-pressed={labelKind === k.id} onClick={() => setLabelKind(k.id)}>
            {k.label}
          </Button>
        ))}
      </div>
    )
  return places.length ? (
    <ul className="wm-place-list">
      {places.map((p) => (
        <li key={p.id}>
          <Button variant="flat" size="sm" onClick={() => onOpen(p)}>
            <i className="wc-glyph" aria-hidden="true">
              {PLACE_LOOK[p.kind].glyph}
            </i>
            <span>{p.name || PLACE_LOOK[p.kind].label}</span>
          </Button>
        </li>
      ))}
    </ul>
  ) : (
    <p className="wm-empty">Мест пока нет.</p>
  )
}

const WARD_SHORT: Record<WardKind, string> = {
  market: 'Рынок',
  temple: 'Храм',
  castle: 'Цитадель',
  merchant: 'Купцы',
  craft: 'Ремёсла',
  residential: 'Жильё',
  slum: 'Трущобы',
  park: 'Сад',
  harbour: 'Порт',
  fishing: 'Рыбаки',
  suburb: 'Слобода',
  farm: 'Поля',
  wild: 'Пустошь',
  water: 'Вода',
}

export function WardPanel({
  ward,
  name,
  server,
  editable,
  edited,
  onName,
  onKind,
  onDensity,
  onTrees,
  onReset,
}: {
  ward: ServerWard
  name: string
  server: boolean
  editable: boolean
  /** у квартала есть правки: можно вернуть как было */
  edited: boolean
  onName: (v: string) => void
  onKind: (k: WardKind) => void
  onDensity: (v: number) => void
  onTrees: (v: number) => void
  onReset: () => void
}) {
  const facts = (
    <dl className="wm-facts">
      <dt>Домов</dt>
      <dd>{ward.buildings.filter((b) => !b.removed).length}</dd>
    </dl>
  )
  if (!editable || ward.kind === 'water') return facts
  return (
    <>
      <TextField look="plain" size="sm" label="Имя" value={name} maxLength={200} placeholder={WARD_LABEL[ward.kind]} onChange={(e) => onName(e.target.value)} />
      <div className="wm-field">
        <span>Вид</span>
        <Select size="sm" label="Вид" value={ward.kind} onChange={onKind} options={wardChoices(server).map((k) => ({ value: k, label: WARD_LABEL[k] }))} />
      </div>
      {server && ward.density !== undefined && (
        <HoldSlider label="Застройка" value={ward.density} min={0.05} max={1.6} step={0.05} show={pct} onChange={onDensity} />
      )}
      {server && <HoldSlider label="Деревья" value={ward.trees ?? 0} min={0} max={1} step={0.05} show={pct} onChange={onTrees} />}
      {facts}
      {edited && (
        <div className="wm-acts">
          <Button variant="flat" size="sm" onClick={onReset} title="Убрать имя, вид и снос домов этого квартала">
            <RotateCcw aria-hidden="true" /> Как было
          </Button>
        </div>
      )}
    </>
  )
}

export function HousePanel({
  house,
  editable,
  onRemove,
  onPlace,
}: {
  house: Building
  editable: boolean
  onRemove: (gone: boolean) => void
  onPlace: (k: CityPlaceKind) => void
}) {
  if (!editable) return null
  return (
    <>
      <div className="wm-acts">
        <Button variant="flat" size="sm" onClick={() => onRemove(!house.removed)}>
          {house.removed ? <RotateCcw aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
          {house.removed ? 'Вернуть дом' : 'Снести дом'}
        </Button>
      </div>
      {!house.removed && (
        <>
          <h3>Сделать местом</h3>
          <KindGrid value={null} onPick={onPlace} />
        </>
      )}
    </>
  )
}

const SHOW: { id: keyof CityShow; label: string }[] = [
  { id: 'places', label: 'Места' },
  { id: 'labels', label: 'Подписи' },
  { id: 'names', label: 'Имена кварталов' },
  { id: 'ghosts', label: 'Снесённые дома' },
]

export function CityViewPanel({ show, onShow }: { show: CityShow; onShow: (s: CityShow) => void }) {
  return (
    <ul className="wm-layers">
      {SHOW.map((l) => (
        <li key={l.id} className={show[l.id] ? undefined : 'is-hidden'}>
          <span>{l.label}</span>
          <IconButton
            label={`${l.label}: ${show[l.id] ? 'скрыть' : 'показать'}`}
            aria-pressed={show[l.id]}
            onClick={() => onShow({ ...show, [l.id]: !show[l.id] })}
          >
            {show[l.id] ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
          </IconButton>
        </li>
      ))}
    </ul>
  )
}

export function CityAboutPanel({
  data,
  houses,
  editable,
  onName,
  onNotes,
}: {
  data: CityData
  houses: number
  editable: boolean
  onName: (v: string) => void
  onNotes: (v: string) => void
}) {
  return (
    <>
      <TextField look="plain" size="sm" label="Название" value={data.name} maxLength={200} disabled={!editable} onChange={(e) => onName(e.target.value)} />
      <div className="wm-field">
        <span>Заметки</span>
        <TextArea aria-label="Заметки" value={data.notes ?? ''} maxLength={20000} disabled={!editable} rows={8} onChange={(e) => onNotes(e.target.value)} />
      </div>
      <dl className="wm-facts">
        <dt>Домов</dt>
        <dd>{houses.toLocaleString('ru-RU')}</dd>
        <dt>Мест</dt>
        <dd>{data.places.length}</dd>
      </dl>
    </>
  )
}

const KEYS: [string, string][] = [
  ...CITY_TOOLS.map((t): [string, string] => [t.key, t.label]),
  ['E', 'снести или вернуть'],
  ['Пробел + мышь', 'двигать план'],
  ['Колесо, + −', 'ближе и дальше'],
  ['0', 'весь город'],
  ['Ctrl+Z', 'отменить'],
  ['Ctrl+Shift+Z', 'вернуть'],
  ['Delete', 'удалить выбранное'],
  ['Enter', 'править подпись на плане'],
  ['Esc', 'снять выбор'],
  ['Ctrl+S', 'сохранить'],
]

export function CityKeysPanel() {
  return (
    <dl className="wm-keys">
      {KEYS.map(([k, t]) => (
        <div key={k}>
          <dt>
            <kbd>{k}</kbd>
          </dt>
          <dd>{t}</dd>
        </div>
      ))}
    </dl>
  )
}
