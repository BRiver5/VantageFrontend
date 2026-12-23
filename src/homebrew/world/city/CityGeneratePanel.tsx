/** Карта города: «Создать само» — план, вода, чем живёт, места, статья. Открыт один шаг. */
import type { ReactNode } from 'react'
import { Check, ChevronRight, Dices, Loader2 } from 'lucide-react'

import type { CityData, CityTrade, CityWealth } from '../../../api/worldCities'
import { Button, Select } from '../../../ui/kit'
import { CULTURE_OPTIONS } from '../map/placeNames'
import { HoldSlider } from './CityPanels'
import { CITY_STEPS, type CityStep } from './cityTools'
import { TRADE_LABEL, TRADES, WEALTH_LABEL, type CityProfile, type CoastSide } from './profile'
import type { PlanPatch } from './useCityPlan'

const SIZE_LABEL = { village: 'Деревня', town: 'Городок', city: 'Город', capital: 'Столица' } as const
const COAST_LABEL = { none: 'Нет', n: 'Север', s: 'Юг', e: 'Восток', w: 'Запад' } as const
const BY_SIZE = [
  { value: 'auto', label: 'По размеру' },
  { value: '1', label: 'Есть' },
  { value: '0', label: 'Нет' },
]
const TRADE_SHORT: Record<CityTrade, string> = {
  mining: 'Рудники',
  fishing: 'Рыболовство',
  harbor: 'Море',
  trade: 'Тракты',
  crafts: 'Ремёсла',
  farming: 'Хлеб и скот',
  timber: 'Лес',
  hunting: 'Охота',
  herding: 'Кони и стада',
  garrison: 'Гарнизон',
  court: 'Двор и власть',
  faith: 'Святыни',
}
// «как решит генератор» — не пустая строка: у Select пустое значение — это подсказка без выбора
const tri = (v: boolean | null | undefined) => (v == null ? 'auto' : v ? '1' : '0')
const untri = (s: string) => (s === 'auto' ? null : s === '1')

function Pick({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <div className="wm-field">
      <span>{label}</span>
      <Select size="sm" label={label} value={value} onChange={onChange} options={options} />
    </div>
  )
}

export function CityGeneratePanel({
  step,
  onStep,
  data,
  server,
  busy,
  profile,
  mapWater,
  realmCulture,
  article,
  onPlan,
  onWealth,
  onNewPlan,
  onPopulate,
  onUnpopulate,
  onArticle,
  onOpenArticle,
}: {
  step: CityStep
  onStep: (s: CityStep) => void
  data: CityData
  server: boolean
  /** идёт работа: кнопки, которые её начинают, ждут */
  busy: boolean
  profile: CityProfile
  mapWater: { coast: CoastSide | null; river: boolean }
  realmCulture: string | null
  /** у города уже есть статья */
  article: boolean
  onPlan: (p: PlanPatch) => void
  onWealth: (w: CityWealth | null) => void
  onNewPlan: () => void
  onPopulate: () => void
  onUnpopulate: () => void
  onArticle: () => void
  onOpenArticle: () => void
}) {
  const toggleTrade = (t: CityTrade) => {
    const now = profile.trades
    const next = now.includes(t) ? now.filter((x) => x !== t) : [...now, t].slice(-4)
    onPlan({ trades: next.length ? next : null })
  }
  const coasts = (server ? (['auto', 'none', 'n', 's', 'e', 'w'] as const) : (['none', 'n', 's', 'e', 'w'] as const)).map((k) => ({
    value: k,
    label: k === 'auto' ? `По карте мира: ${mapWater.coast ? COAST_LABEL[mapWater.coast].toLowerCase() : 'нет'}` : COAST_LABEL[k],
  }))
  const body: Record<CityStep, () => ReactNode> = {
    plan: () => (
      <>
        <Button
          variant="frame"
          data-tour="wc-dice"
          disabled={busy}
          onClick={onNewPlan}
          title={
            server
              ? 'Другие кварталы и улицы. Правки кварталов и домов сбросятся'
              : 'План станет подробнее: река, порт, причалы, текстуры. Правки кварталов и домов сбросятся'
          }
        >
          <Dices aria-hidden="true" /> {server ? 'Другой план' : 'Перестроить новым генератором'}
        </Button>
        <Pick
          label="Размер"
          value={data.size}
          onChange={(v) => onPlan({ size: v as CityData['size'] })}
          options={Object.entries(SIZE_LABEL).map(([value, label]) => ({ value, label }))}
        />
        <Pick label="Стены" value={tri(data.walls)} onChange={(v) => onPlan({ walls: untri(v) })} options={BY_SIZE} />
        <Pick label="Цитадель" value={tri(data.citadel)} onChange={(v) => onPlan({ citadel: untri(v) })} options={BY_SIZE} />
        {server && (
          <>
            <HoldSlider
              label="Плотность застройки"
              value={data.density ?? 1}
              min={0.3}
              max={1.6}
              step={0.1}
              show={(v) => v.toFixed(1)}
              onChange={(density) => onPlan({ density })}
            />
            <HoldSlider
              label="Леса и сады"
              value={data.greenery ?? 1}
              min={0}
              max={2}
              step={0.1}
              show={(v) => v.toFixed(1)}
              onChange={(greenery) => onPlan({ greenery })}
            />
          </>
        )}
      </>
    ),
    water: () => (
      <>
        <Pick
          label="Берег"
          value={!server && data.coast === 'auto' ? 'none' : data.coast}
          onChange={(v) => onPlan({ coast: v as CityData['coast'] })}
          options={coasts}
        />
        <Pick
          label="Река через город"
          value={server ? tri(data.river) : data.river ? '1' : '0'}
          onChange={(v) => onPlan({ river: untri(v) })}
          options={[...(server ? [{ value: 'auto', label: `По карте мира: ${mapWater.river ? 'есть' : 'нет'}` }] : []), ...BY_SIZE.slice(1)]}
        />
        {server && (data.river ?? mapWater.river) && (
          <HoldSlider
            label="Ширина реки"
            value={data.river_width ?? 1}
            min={0.4}
            max={3}
            step={0.1}
            show={(v) => `≈${Math.round(21 * v)} м`}
            onChange={(river_width) => onPlan({ river_width })}
          />
        )}
      </>
    ),
    life: () => (
      <>
        <div className="wm-pick" role="group" aria-label="Чем живёт город">
          {TRADES.map((t) => {
            const on = profile.trades.includes(t)
            return (
              <Button key={t} variant="flat" size="sm" on={on} aria-pressed={on} title={TRADE_LABEL[t]} onClick={() => toggleTrade(t)}>
                {TRADE_SHORT[t]}
              </Button>
            )
          })}
        </div>
        {data.trades?.length ? (
          <Button variant="quiet" onClick={() => onPlan({ trades: null })}>
            Как на карте мира
          </Button>
        ) : null}
        <Pick
          label="Достаток"
          value={data.wealth ?? 'auto'}
          onChange={(v) => onWealth(v === 'auto' ? null : (v as CityWealth))}
          options={[
            { value: 'auto', label: data.wealth ? 'По месту' : `По месту: ${WEALTH_LABEL[profile.wealth]}` },
            ...(Object.keys(WEALTH_LABEL) as CityWealth[]).map((w) => ({ value: w, label: WEALTH_LABEL[w] })),
          ]}
        />
        <Pick
          label="Облик"
          value={data.culture || 'realm'}
          onChange={(v) => onPlan({ culture: v === 'realm' ? realmCulture : v })}
          options={CULTURE_OPTIONS.map((c) => ({ value: c.id || 'realm', label: c.id ? c.label : 'Как у королевства' }))}
        />
      </>
    ),
    places: () => (
      <>
        <Button
          variant="frame"
          data-tour="wc-populate"
          disabled={busy}
          onClick={onPopulate}
          title="Таверны, лавки, храмы, гильдии и жители. Поставленное останется"
        >
          Населить
        </Button>
        <Button variant="flat" disabled={busy || !data.places.length} onClick={onUnpopulate} title="Места, которые вы поставили или изменили сами, останутся">
          Убрать созданное
        </Button>
      </>
    ),
    article: () => (
      <>
        <Button variant="frame" disabled={busy} onClick={onArticle} title="Чем живёт город, кто правит, беда, слухи и места">
          {article ? 'Обновить статью' : 'Создать статью'}
        </Button>
        {article && (
          <Button variant="flat" onClick={onOpenArticle}>
            Открыть статью
          </Button>
        )}
      </>
    ),
  }
  const at = CITY_STEPS.findIndex((s) => s.id === step)
  const done: Record<CityStep, boolean> = { plan: at > 0, water: at > 1, life: at > 2, places: data.places.length > 0, article }
  return (
    <ol className="wm-steps">
      {CITY_STEPS.map((s, i) => {
        const open = s.id === step
        return (
          <li key={s.id} className={open ? 'is-open' : undefined} data-tour={`wc-step-${s.id}`}>
            <Button variant="flat" aria-expanded={open} onClick={() => onStep(s.id)}>
              <i aria-hidden="true">{done[s.id] && !open ? <Check /> : i + 1}</i> {s.label}
            </Button>
            {open && <div className="wm-step-body">{body[s.id]()}</div>}
          </li>
        )
      })}
    </ol>
  )
}

/** «Дальше: Вода» внизу панели; на последнем шаге — «Готово» */
export function CityGenerateFoot({ step, busy, onStep, onFinish }: { step: CityStep; busy: boolean; onStep: (s: CityStep) => void; onFinish: () => void }) {
  const next = CITY_STEPS[CITY_STEPS.findIndex((s) => s.id === step) + 1]
  return next ? (
    <Button variant="flat" onClick={() => onStep(next.id)}>
      Дальше: {next.label} <ChevronRight aria-hidden="true" />
    </Button>
  ) : (
    <Button variant="flat" disabled={busy} onClick={onFinish} title="Сохранить город">
      {busy ? <Loader2 className="spin" aria-hidden="true" /> : <Check aria-hidden="true" />} Готово
    </Button>
  )
}
