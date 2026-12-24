/**
 * «Создать само»: вся генерация карты одним списком шагов — мир, климат и размер, реки, жители, статьи.
 * Открыт один шаг, у каждого своя кнопка; пройти по порядку и есть «мастер». Шаги 2–4 работают
 * по всей карте или по закрашенной области.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronLeft, ChevronRight, Dices, FilePlus2, Loader2, Lock, LockOpen, Trash2 } from 'lucide-react'

import type { HomebrewMapGen, HomebrewMapPin, MapPinIcon, WorldRollPart } from '../../../api'
import { slotOf } from '../../../tools/generators/genNames'
import { Button, Checkbox, IconButton, Segmented, Select } from '../../../ui/kit'
import { ImagePicker } from '../../fields'
import { ROLL_PART_LABEL, ROLL_PARTS, rollText, type WorldRoll } from '../gen/worldRoll'
import { planetSpan, type ClimateOpts } from './climate'
import { GEN_STEPS, type GenStep } from './genSteps'
import type { Span } from './globe'
import { ScalePicker, WarmthFields } from './ClimateFields'
import { PlanetGlobe, type MapPicture } from './PlanetGlobe'
import { PRESET_LABEL, type Preset } from './masks'
import { NameInput, Slider } from './PanelParts'
import { PIN_ICONS } from './pinIcons'
import { genrePreset, mapPreview, previewSeeds } from './preview'
import { SettleStep, type SettleChoice } from './SettleStep'
import type { MapStyle } from './terrainGL'
import { EraseSwitch } from './ToolPanel'

export interface WorldStepProps {
  genre?: string | null
  style: MapStyle
  blank: boolean
  /** у мира загруженная картинка вместо нарисованной карты */
  hadUpload: boolean
  roll: WorldRoll | null
  hist: WorldRoll[]
  pos: number
  locks: WorldRollPart[]
  onLocks: (l: WorldRollPart[]) => void
  onDice: () => void
  onPos: (i: number) => void
  onShape: (preset: Preset, seed: number) => void
  onEmpty: () => void
  onUpload: (url: string) => void
}

export interface AreaProps {
  on: boolean
  setOn: (v: boolean) => void
  /** доля карты, 0 — ничего не закрашено */
  share: number
  size: number
  sizeShow: string
  setSize: (v: number) => void
  erase: boolean
  setErase: (v: boolean) => void
  clear: () => void
}

export function GeneratePanel({
  step,
  onStep,
  done,
  busy,
  world,
  area,
  climate,
  onClimate,
  liveClimate,
  onRepaint,
  W,
  H,
  kmPerPx,
  onKmPerPx,
  onPlace,
  picture,
  onRivers,
  recipe,
  onSettle,
  articles,
}: {
  step: GenStep
  onStep: (s: GenStep) => void
  done: Record<GenStep, boolean>
  busy: boolean
  world: WorldStepProps
  area: AreaProps
  climate: ClimateOpts
  onClimate: (c: ClimateOpts) => void
  /** природа перекрашивается сразу за ползунком: рисованного руками на карте нет */
  liveClimate: boolean
  onRepaint: () => void
  W: number
  H: number
  kmPerPx: number | null
  onKmPerPx: (v: number | null) => void
  /** карту передвинули или растянули на глобусе */
  onPlace: (s: Span, resized: boolean) => void
  picture: MapPicture
  onRivers: () => void
  recipe: HomebrewMapGen | null
  onSettle: (c: SettleChoice) => void
  articles: ArticlesProps
}) {
  // область выбрана, но ещё не закрашена — создавать негде
  const nowhere = area.on && area.share === 0
  const where = nowhere ? 'Сначала закрасьте область на карте' : undefined
  const body: Record<GenStep, () => ReactNode> = {
    world: () => <WorldStep {...world} busy={busy} />,
    climate: () => (
      <>
        <PlanetGlobe value={planetSpan(climate)} aspect={W / H} picture={picture} onChange={onPlace} />
        <ScalePicker W={W} kmPerPx={kmPerPx} onChange={onKmPerPx} />
        <WarmthFields value={climate} onChange={onClimate} />
        <AreaScope {...area} />
        {!liveClimate && (
          <Button
            variant="frame"
            disabled={busy || nowhere}
            title={where ?? 'Лес, пустыни, снег и болота лягут по теплу и дождям. Нарисованное этими кистями заменится'}
            onClick={onRepaint}
          >
            Перекрасить природу
          </Button>
        )}
      </>
    ),
    rivers: () => (
      <>
        <AreaScope {...area} />
        <Button variant="frame" disabled={busy || nowhere} title={where ?? 'Реки стекут по нынешнему рельефу; прежние заменятся'} onClick={onRivers}>
          Проложить реки
        </Button>
      </>
    ),
    people: () => (
      <SettleStep
        recipe={recipe}
        scope={<AreaScope {...area} />}
        disabled={busy || nowhere}
        title={where}
        onSettle={(c) => onSettle({ ...c, onlyArea: area.on })}
      />
    ),
    articles: () => <ArticlesStep {...articles} />,
  }
  return (
    <ol className="wm-steps">
      {GEN_STEPS.map((s, i) => {
        const open = s.id === step
        // без суши дальше первого шага делать нечего
        const off = world.blank && s.id !== 'world'
        return (
          <li key={s.id} data-tour={`wm-step-${s.id}`}>
            {/* раскрытый шаг выделен как выбранный, но это не переключатель: о состоянии говорит aria-expanded */}
            <Button variant="flat" on={open} aria-pressed={undefined} aria-expanded={open} disabled={off} onClick={() => onStep(s.id)}>
              <i aria-hidden="true">{done[s.id] ? <Check /> : i + 1}</i> {s.label}
            </Button>
            {open && <div className="wm-step-body">{body[s.id]()}</div>}
          </li>
        )
      })}
    </ol>
  )
}

/** «Дальше: Реки» внизу панели; на последнем шаге — «Готово» */
export function GenerateFoot({
  step,
  blank,
  saving,
  onStep,
  onFinish,
}: {
  step: GenStep
  blank: boolean
  saving: boolean
  onStep: (s: GenStep) => void
  onFinish: () => void
}) {
  const next = GEN_STEPS[GEN_STEPS.findIndex((s) => s.id === step) + 1]
  return next ? (
    <Button variant="flat" disabled={blank} data-tour="wm-next" onClick={() => onStep(next.id)}>
      Дальше: {next.label} <ChevronRight aria-hidden="true" />
    </Button>
  ) : (
    <Button variant="flat" disabled={blank || saving} data-tour="wm-next" onClick={onFinish} title="Сохранить карту">
      {saving ? <Loader2 className="spin" aria-hidden="true" /> : <Check aria-hidden="true" />} Готово
    </Button>
  )
}

/* ---------- где: вся карта или область ---------- */

function AreaScope({ on, setOn, share, size, sizeShow, setSize, erase, setErase, clear }: AreaProps) {
  return (
    <>
      <Segmented
        className="wm-seg-even"
        label="Где"
        inline={false}
        value={on ? 'area' : 'all'}
        onChange={(v) => setOn(v === 'area')}
        options={[
          { value: 'all', label: 'Вся карта' },
          { value: 'area', label: 'Область', title: 'Закрасьте кистью, где создавать; остальное не изменится (A)' },
        ]}
      />
      {on && (
        <div className="wm-area">
          <EraseSwitch erase={erase} onErase={setErase} />
          <Slider label="Размер кисти" min={20} max={600} step={1} value={size} show={sizeShow} onChange={setSize} />
          <div className="wm-area-share">
            <span>Закрашено {share > 0 && share < 0.01 ? 'меньше 1' : Math.round(share * 100)}%</span>
            <Button variant="quiet" disabled={!share} onClick={clear}>
              Очистить
            </Button>
          </div>
        </div>
      )}
    </>
  )
}

/* ---------- мир ---------- */

const PRESETS = Object.keys(PRESET_LABEL) as Preset[]
const THUMBS = 3
/** сколько прошлых миров видно полоской */
const STRIP = 5

function WorldStep({
  genre,
  style,
  blank,
  hadUpload,
  roll,
  hist,
  pos,
  locks,
  onLocks,
  onDice,
  onPos,
  onShape,
  onEmpty,
  onUpload,
  busy,
}: WorldStepProps & { busy: boolean }) {
  const from = Math.max(0, Math.min(pos - 2, hist.length - STRIP))
  return (
    <>
      <div className="wm-roll-nav">
        <IconButton label="Прошлый мир" onClick={() => onPos(pos - 1)} disabled={pos <= 0}>
          <ChevronLeft aria-hidden="true" />
        </IconButton>
        <Button variant="frame" onClick={onDice} disabled={busy} data-tour="wm-dice" title="Новая суша, климат, королевства и названия">
          <Dices aria-hidden="true" /> {blank ? 'Создать мир' : 'Другой мир'}
        </Button>
        <IconButton label="Следующий мир" onClick={() => onPos(pos + 1)} disabled={pos >= hist.length - 1}>
          <ChevronRight aria-hidden="true" />
        </IconButton>
      </div>
      {blank && hadUpload && (
        <Button variant="flat" onClick={onEmpty}>
          Рисовать на пустой
        </Button>
      )}
      {hist.length > 1 && (
        <div className="wm-roll-strip">
          {hist.slice(from, from + STRIP).map((w, i) => (
            <Thumb
              key={`${w.roll}-${w.preset}-${w.terrain}-${from + i}`}
              preset={w.preset}
              seed={w.terrain}
              style={style}
              climate={rollClimate(w)}
              delay={i * 24}
              on={from + i === pos}
              onPick={() => onPos(from + i)}
            />
          ))}
        </div>
      )}
      {roll && !blank && <RollParts roll={roll} locks={locks} onLocks={onLocks} />}
      <details className="wm-fine">
        <summary>Выбрать форму суши</summary>
        <Shapes genre={genre} style={style} roll={roll} onShape={onShape} />
      </details>
      {!(blank && hadUpload) && (
        <details className="wm-fine">
          <summary>Начать без генератора</summary>
          <Button variant="flat" size="sm" onClick={onEmpty}>
            Пустая карта
          </Button>
          <ImagePicker value={null} onChange={(v) => v && onUpload(v)} shape="map" label="Своя картинка карты" />
        </details>
      )}
    </>
  )
}

/** Части мира с замками: запертое не меняется, когда бросают «Другой мир» */
function RollParts({ roll, locks, onLocks }: { roll: WorldRoll; locks: WorldRollPart[]; onLocks: (l: WorldRollPart[]) => void }) {
  const text = rollText(roll)
  return (
    <ul className="wm-roll-parts">
      {ROLL_PARTS.map((p) => {
        const on = locks.includes(p)
        return (
          <li key={p}>
            <span>
              <small>{ROLL_PART_LABEL[p]}</small>
              {text[p]}
            </span>
            <IconButton
              label={`${on ? 'Отпереть' : 'Запереть'}: ${ROLL_PART_LABEL[p]}`}
              on={on}
              onClick={() => onLocks(on ? locks.filter((x) => x !== p) : [...locks, p])}
              title={on ? 'Заперто: не изменится в другом мире' : 'Оставить это в другом мире'}
            >
              {on ? <Lock aria-hidden="true" /> : <LockOpen aria-hidden="true" />}
            </IconButton>
          </li>
        )
      })}
    </ul>
  )
}

function Shapes({ genre, style, roll, onShape }: Pick<WorldStepProps, 'genre' | 'style' | 'roll' | 'onShape'>) {
  const [thumbs, setThumbs] = useState(() => Math.floor(Math.random() * 1e6) + 1)
  const fit = genrePreset(genre)
  return (
    <>
      {[fit, ...PRESETS.filter((p) => p !== fit)].map((preset, row) => (
        <section key={preset} className="wm-shape">
          <h4>{PRESET_LABEL[preset]}</h4>
          <div>
            {previewSeeds(thumbs + row * 7919, THUMBS).map((seed, i) => (
              <Thumb
                key={`${preset}-${seed}`}
                preset={preset}
                seed={seed}
                style={style}
                delay={(row * THUMBS + i) * 24}
                on={roll?.preset === preset && roll.terrain === seed}
                onPick={() => onShape(preset, seed)}
              />
            ))}
          </div>
        </section>
      ))}
      <Button variant="flat" size="sm" onClick={() => setThumbs((r) => r + 1)}>
        <Dices aria-hidden="true" /> Ещё варианты
      </Button>
    </>
  )
}

/** Климат мира из броска — для миниатюры */
const rollClimate = (w: WorldRoll): ClimateOpts => ({ latitude: 'globe', share: w.share, center: w.center, temperature: w.temperature, humidity: w.humidity })

function Thumb({
  preset,
  seed,
  style,
  climate,
  delay,
  on,
  onPick,
}: {
  preset: Preset
  seed: number
  style: MapStyle
  climate?: ClimateOpts
  delay: number
  on: boolean
  onPick: () => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  // климат — по значению: новый объект с теми же числами не пересчитывает миниатюру
  const ck = climate ? JSON.stringify(climate) : ''
  useEffect(() => {
    const climate = ck ? (JSON.parse(ck) as ClimateOpts) : undefined
    // миниатюры считаются по очереди, чтобы панель не замирала
    const t = window.setTimeout(() => {
      const c = ref.current
      if (!c) return
      const p = mapPreview(seed, preset, c.width, c.height, style, climate)
      c.getContext('2d')?.putImageData(new ImageData(p.rgba, p.w, p.h), 0, 0)
    }, delay)
    return () => window.clearTimeout(t)
  }, [seed, preset, style, ck, delay])
  return (
    <button
      type="button"
      className={`wm-thumb${on ? ' is-on' : ''}`}
      onClick={onPick}
      aria-pressed={on}
      aria-label={`${PRESET_LABEL[preset]}, вариант ${seed}`}
    >
      <canvas ref={ref} width={128} height={90} />
    </button>
  )
}

/* ---------- статьи ---------- */

/** Генератор названия по типу места (серверный /namegen) */
const PIN_NAMEGEN: Partial<Record<MapPinIcon, string>> = {
  capital: 'settlements-capital',
  city: 'settlements-city',
  town: 'settlements-town',
  port: 'settlements-port',
  castle: 'settlements-castle-town',
  dungeon: 'geography-dungeon',
}

export interface ArticlesProps {
  /** места без статьи: поставленные руками и столицы */
  pins: HomebrewMapPin[]
  onPatch: (id: string, p: Partial<HomebrewMapPin>, key?: string) => void
  onRemove: (id: string) => void
  onCreate: (ids: string[]) => void
}

function ArticlesStep({ pins, onPatch, onRemove, onCreate }: ArticlesProps) {
  // снятые галочки: новое место на карте сразу отмечено
  const [skip, setSkip] = useState<ReadonlySet<string>>(() => new Set())
  const picked = pins.filter((p) => !skip.has(p.id))
  return (
    <>
      <p className="wm-empty">{pins.length ? 'Щёлкните по карте, чтобы добавить место' : 'Щёлкните по карте, чтобы поставить главное место'}</p>
      {pins.length > 0 && (
        <ul className="wm-gen-places">
          {pins.map((pin) => (
            <li key={pin.id}>
              <Checkbox
                aria-label={`Статья: ${pin.label || 'без названия'}`}
                checked={!skip.has(pin.id)}
                onChange={(v) =>
                  setSkip((s) => {
                    const n = new Set(s)
                    if (v) n.delete(pin.id)
                    else n.add(pin.id)
                    return n
                  })
                }
              />
              <NameInput
                gen={PIN_NAMEGEN[pin.icon]}
                sample={slotOf(pin.id)}
                hint="Название"
                value={pin.label}
                maxLength={200}
                aria-label="Название места"
                onValue={(label) => onPatch(pin.id, { label }, `gen-label-${pin.id}`)}
              />
              <IconButton label="Убрать место с карты" onClick={() => onRemove(pin.id)}>
                <Trash2 aria-hidden="true" />
              </IconButton>
              <Select
                size="sm"
                label="Тип места"
                value={pin.icon}
                onChange={(icon: MapPinIcon) => onPatch(pin.id, { icon })}
                options={PIN_ICONS.map((i) => ({ value: i.id, label: i.label }))}
              />
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="frame"
        disabled={!picked.length}
        title="По статье в разделе «Места» на каждое отмеченное"
        onClick={() => onCreate(picked.map((p) => p.id))}
      >
        <FilePlus2 aria-hidden="true" /> Создать статьи{picked.length ? `: ${picked.length}` : ''}
      </Button>
    </>
  )
}
