/**
 * Мастер карты мира — панель поверх холста, каждое решение сразу видно на карте за ней:
 * способ (сгенерировать / нарисовать / загрузить) → форма (миниатюры пресетов, «ещё варианты») →
 * вид (стиль, неровность берега) → ключевые места (клик по карте ставит метку; при «Готово» каждая
 * метка получает статью раздела «Места»). Между формой и видом — масштаб (км на карте, линейка в углу)
 * и климат (где холодно, теплее/холоднее, суше/влажнее — карта перекрашивается сразу).
 */
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Dices, Loader2, MapPin, Paintbrush, Trash2, Upload, Wand2, X } from 'lucide-react'
import type { HomebrewMapPin, MapPinIcon } from '../../../api'
import { generateNames } from '../../../api/namegen'
import { ImagePicker } from '../../fields'
import { PRESET_LABEL, type Preset } from './masks'
import { genrePreset, genreStyle, mapPreview, previewSeeds } from './preview'
import { PIN_ICONS } from './pinIcons'
import { ClimatePicker, ScalePicker } from './ReliefPanel'
import type { ClimateOpts } from './climate'
import type { MapStyle } from './terrainGL'

export type MapWizardStep = 'way' | 'shape' | 'scale' | 'climate' | 'look' | 'places'
const STEPS: { id: MapWizardStep; label: string }[] = [
  { id: 'way', label: 'Способ' },
  { id: 'shape', label: 'Форма' },
  { id: 'scale', label: 'Масштаб' },
  { id: 'climate', label: 'Климат' },
  { id: 'look', label: 'Вид' },
  { id: 'places', label: 'Места' },
]

const PRESETS = Object.keys(PRESET_LABEL) as Preset[]
const PRESET_HINT: Record<Preset, string> = {
  continent: 'один большой материк в океане',
  archipelago: 'россыпь островов',
  twin: 'два материка через пролив',
  inland: 'суша вокруг внутреннего моря',
}

/** Генератор названия по типу метки (серверный /namegen) */
const PIN_NAMEGEN: Partial<Record<MapPinIcon, string>> = {
  capital: 'settlements-capital',
  city: 'settlements-city',
  town: 'settlements-town',
  port: 'settlements-port',
  castle: 'settlements-castle-town',
  dungeon: 'geography-dungeon',
}

const THUMBS = 3

export function MapWizard({
  start,
  genre,
  blank,
  hadUpload,
  style,
  roughness,
  W,
  climate,
  onClimate,
  kmPerPx,
  onKmPerPx,
  pins,
  newPinIds,
  picked,
  saving,
  onStyle,
  onRoughness,
  onGenerate,
  onDraw,
  onUpload,
  onPlaces,
  onPinPatch,
  onPinRemove,
  onFinish,
  onClose,
}: {
  start: MapWizardStep
  genre?: string | null
  blank: boolean
  /** у мира сейчас загруженная картинка вместо нарисованной карты */
  hadUpload: boolean
  style: MapStyle
  roughness: number
  /** ширина карты в пикселях — для масштаба */
  W: number
  climate: ClimateOpts
  onClimate: (c: ClimateOpts) => void
  kmPerPx: number | null
  onKmPerPx: (v: number | null) => void
  pins: HomebrewMapPin[]
  /** метки, поставленные в этом мастере */
  newPinIds: ReadonlySet<string>
  /** последняя выбранная миниатюра */
  picked: { preset: Preset; seed: number } | null
  saving: boolean
  onStyle: (s: MapStyle) => void
  onRoughness: (r: number) => void
  onGenerate: (preset: Preset, seed: number) => void
  onDraw: () => void
  onUpload: (url: string) => void
  /** шаг «Места» открыт: включить инструмент метки */
  onPlaces: () => void
  onPinPatch: (id: string, p: Partial<HomebrewMapPin>, key?: string) => void
  onPinRemove: (id: string) => void
  onFinish: () => void
  onClose: () => void
}) {
  const [step, setStep] = useState<MapWizardStep>(start)
  const idx = STEPS.findIndex((s) => s.id === step)
  const go = (s: MapWizardStep) => {
    setStep(s)
    if (s === 'places') onPlaces()
  }
  // открыли сразу на «Местах» — инструмент метки тоже сразу
  const placesOnStart = useRef(start === 'places')
  useEffect(() => {
    if (placesOnStart.current) onPlaces()
  }, [onPlaces])

  const canNext = step === 'shape' ? !blank : step !== 'way' && step !== 'places'

  return (
    <aside className="wm-wiz" onPointerDown={(e) => e.stopPropagation()} aria-label="Мастер карты">
      <header className="wm-wiz-head">
        <Wand2 aria-hidden="true" />
        <b>Мастер карты</b>
        <span>
          {idx + 1} из {STEPS.length} · {STEPS[idx].label}
        </span>
        <button type="button" className="wm-icon" onClick={onClose} title="Закрыть мастер: дальше кистями" aria-label="Закрыть мастер">
          <X aria-hidden="true" />
        </button>
      </header>
      <ol className="wm-wiz-rail" aria-hidden="true">
        {STEPS.map((s, i) => (
          <li key={s.id} className={i === idx ? 'is-on' : i < idx ? 'is-done' : undefined} />
        ))}
      </ol>

      <div className="wm-wiz-body">
        {step === 'way' && <WayStep blank={blank} hadUpload={hadUpload} onGenerate={() => go('shape')} onDraw={onDraw} onUpload={onUpload} />}
        {step === 'shape' && <ShapeStep genre={genre} style={style} picked={picked} onGenerate={onGenerate} />}
        {step === 'scale' && (
          <>
            <h2>Насколько велик мир?</h2>
            <p className="wm-wiz-lead">Масштаб нужен для линейки на карте и для расстояний в пути. Можно пропустить и задать позже в «Рельефе».</p>
            <ScalePicker W={W} kmPerPx={kmPerPx} onChange={onKmPerPx} />
          </>
        )}
        {step === 'climate' && (
          <>
            <h2>Какой климат?</h2>
            <p className="wm-wiz-lead">
              Леса, пустыни, снег и болота раскладываются по температуре и дождям: за хребтами — сухо, у экватора — джунгли. Карта перекрасится сразу.
            </p>
            <ClimatePicker value={climate} onChange={onClimate} />
          </>
        )}
        {step === 'look' && <LookStep genre={genre} style={style} roughness={roughness} onStyle={onStyle} onRoughness={onRoughness} />}
        {step === 'places' && <PlacesStep pins={pins.filter((p) => newPinIds.has(p.id))} onPatch={onPinPatch} onRemove={onPinRemove} />}
      </div>

      <footer className="wm-wiz-foot">
        {idx > 0 && (
          <button type="button" className="wm-btn" onClick={() => go(STEPS[idx - 1].id)} disabled={saving}>
            <ChevronLeft aria-hidden="true" /> Назад
          </button>
        )}
        <span className="wm-top-gap" />
        {step === 'places' ? (
          <button type="button" className="cs-btn" onClick={onFinish} disabled={saving}>
            {saving ? <Loader2 className="spin" aria-hidden="true" /> : null} Готово — сохранить карту
          </button>
        ) : (
          step !== 'way' && (
            <button
              type="button"
              className="cs-btn"
              onClick={() => go(STEPS[idx + 1].id)}
              disabled={!canNext}
              title={canNext ? undefined : 'Сначала выберите форму'}
            >
              Далее <ChevronRight aria-hidden="true" />
            </button>
          )
        )}
      </footer>
    </aside>
  )
}

/* ---------- способ ---------- */

function WayStep({
  blank,
  hadUpload,
  onGenerate,
  onDraw,
  onUpload,
}: {
  blank: boolean
  hadUpload: boolean
  onGenerate: () => void
  onDraw: () => void
  onUpload: (url: string) => void
}) {
  return (
    <>
      <h2>Как сделаем карту?</h2>
      {hadUpload && <p className="wm-intro-note">У мира сейчас загруженная карта-картинка. Нарисованная заменит её, когда вы сохраните.</p>}
      <div className="wm-wiz-ways">
        <button type="button" onClick={onGenerate}>
          <Dices aria-hidden="true" />
          <b>Сгенерировать</b>
          <small>Выберите форму из готовых вариантов — потом всё можно перерисовать кистями</small>
        </button>
        <button type="button" onClick={onDraw}>
          <Paintbrush aria-hidden="true" />
          <b>Нарисовать с нуля</b>
          <small>Кистью суши — берега станут неровными сами, у побережья появятся волны</small>
        </button>
      </div>
      {blank && (
        <div className="wm-wiz-upload">
          <p>
            <Upload aria-hidden="true" /> Или загрузите готовую картинку карты
          </p>
          <ImagePicker value={null} onChange={(v) => v && onUpload(v)} shape="map" label="Картинка карты" />
        </div>
      )}
      <p className="wm-intro-keys">
        <kbd>B</kbd> суша · <kbd>W</kbd> вода · <kbd>M</kbd> горы · <kbd>F</kbd> лес · <kbd>[</kbd> <kbd>]</kbd> размер кисти · правая кнопка — стереть ·{' '}
        <kbd>Пробел</kbd> — двигать карту
      </p>
    </>
  )
}

/* ---------- форма ---------- */

function ShapeStep({
  genre,
  style,
  picked,
  onGenerate,
}: {
  genre?: string | null
  style: MapStyle
  picked: { preset: Preset; seed: number } | null
  onGenerate: (preset: Preset, seed: number) => void
}) {
  const [roll, setRoll] = useState(() => Math.floor(Math.random() * 1e6) + 1)
  const fit = genrePreset(genre)
  const order = [fit, ...PRESETS.filter((p) => p !== fit)]
  return (
    <>
      <h2>Какой формы мир?</h2>
      <p className="wm-wiz-lead">Нажмите на вариант — он появится на карте. Не нравится ни один — «Ещё варианты».</p>
      {order.map((preset, row) => (
        <section key={preset} className="wm-wiz-shape">
          <h3>
            {PRESET_LABEL[preset]} <small>{PRESET_HINT[preset]}</small>
            {preset === fit && genre && <em>к жанру</em>}
          </h3>
          <div className="wm-wiz-thumbs">
            {previewSeeds(roll + row * 7919, THUMBS).map((seed, i) => (
              <Thumb
                key={`${preset}-${seed}`}
                preset={preset}
                seed={seed}
                style={style}
                delay={(row * THUMBS + i) * 24}
                on={picked?.preset === preset && picked.seed === seed}
                onPick={() => onGenerate(preset, seed)}
              />
            ))}
          </div>
        </section>
      ))}
      <button type="button" className="wm-btn wm-wiz-more" onClick={() => setRoll((r) => r + 1)}>
        <Dices aria-hidden="true" /> Ещё варианты
      </button>
    </>
  )
}

function Thumb({ preset, seed, style, delay, on, onPick }: { preset: Preset; seed: number; style: MapStyle; delay: number; on: boolean; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    // миниатюры считаются по очереди, чтобы панель не замирала
    const t = window.setTimeout(() => {
      const c = ref.current
      if (!c) return
      const p = mapPreview(seed, preset, c.width, c.height, style)
      c.getContext('2d')?.putImageData(new ImageData(p.rgba, p.w, p.h), 0, 0)
    }, delay)
    return () => window.clearTimeout(t)
  }, [seed, preset, style, delay])
  return (
    <button
      type="button"
      className={`wm-wiz-thumb${on ? ' is-on' : ''}`}
      onClick={onPick}
      aria-pressed={on}
      aria-label={`${PRESET_LABEL[preset]}, вариант ${seed}`}
    >
      <canvas ref={ref} width={128} height={90} />
    </button>
  )
}

/* ---------- вид ---------- */

function LookStep({
  genre,
  style,
  roughness,
  onStyle,
  onRoughness,
}: {
  genre?: string | null
  style: MapStyle
  roughness: number
  onStyle: (s: MapStyle) => void
  onRoughness: (r: number) => void
}) {
  const fit = genreStyle(genre)
  return (
    <>
      <h2>Как карта выглядит?</h2>
      <div className="wm-wiz-styles">
        {(
          [
            ['painted', 'Цветная', 'Зелень, моря и горы в красках'],
            ['parchment', 'Пергамент', 'Чернила на старой бумаге'],
          ] as const
        ).map(([v, l, hint]) => (
          <button key={v} type="button" className={style === v ? 'is-on' : undefined} aria-pressed={style === v} onClick={() => onStyle(v)}>
            <b>
              {l} {v === fit && genre && <em>к жанру</em>}
            </b>
            <small>{hint}</small>
          </button>
        ))}
      </div>
      <label className="wm-wiz-range">
        <span>Берега: {roughness < 0.34 ? 'плавные' : roughness < 0.67 ? 'неровные' : 'изрезанные'}</span>
        <input type="range" min={0} max={1} step={0.05} value={roughness} onChange={(e) => onRoughness(Number(e.target.value))} />
      </label>
    </>
  )
}

/* ---------- ключевые места ---------- */

function PlacesStep({
  pins,
  onPatch,
  onRemove,
}: {
  pins: HomebrewMapPin[]
  onPatch: (id: string, p: Partial<HomebrewMapPin>, key?: string) => void
  onRemove: (id: string) => void
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const suggest = async (pin: HomebrewMapPin) => {
    const gen = PIN_NAMEGEN[pin.icon]
    if (!gen) return
    setBusy(pin.id)
    try {
      const r = await generateNames(gen, { count: 1, gender: 'any', family: false })
      if (r.items[0]) onPatch(pin.id, { label: r.items[0].text })
    } catch {
      /* без подсказки — название можно ввести самому */
    } finally {
      setBusy(null)
    }
  }
  return (
    <>
      <h2>Главные места</h2>
      <p className="wm-wiz-lead">
        Кликните по карте, чтобы поставить 3–5 главных мест: столицу, порт, руины, подземелье. Каждое станет статьёй раздела «Места», когда вы нажмёте «Готово».
      </p>
      {!pins.length && (
        <p className="wm-wiz-empty">
          <MapPin aria-hidden="true" /> Пока ни одного места
        </p>
      )}
      <ul className="wm-wiz-places">
        {pins.map((pin) => (
          <li key={pin.id}>
            <select value={pin.icon} onChange={(e) => onPatch(pin.id, { icon: e.target.value as MapPinIcon })} aria-label="Тип места">
              {PIN_ICONS.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.label}
                </option>
              ))}
            </select>
            <input
              value={pin.label}
              maxLength={200}
              placeholder="Название"
              aria-label="Название места"
              onChange={(e) => onPatch(pin.id, { label: e.target.value }, `wiz-label-${pin.id}`)}
            />
            {PIN_NAMEGEN[pin.icon] && (
              <button
                type="button"
                className="wm-icon"
                onClick={() => void suggest(pin)}
                disabled={busy === pin.id}
                title="Предложить название"
                aria-label="Предложить название"
              >
                {busy === pin.id ? <Loader2 className="spin" aria-hidden="true" /> : <Dices aria-hidden="true" />}
              </button>
            )}
            <button type="button" className="wm-icon" onClick={() => onRemove(pin.id)} title="Убрать место" aria-label="Убрать место">
              <Trash2 aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
