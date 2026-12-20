/**
 * Создание и правка своей записи: /homebrew/new/:kind и /homebrew/:id/edit.
 *
 * Сохраняется само: новая запись появляется, как только у неё есть название (адрес сменится на
 * /homebrew/:id/edit), дальше каждая правка уходит на сервер через секунду тишины. Справа — живое
 * превью: так запись увидят на её странице. Книга и мир — свои редакторы во всю ширину (WorkEditors).
 * Открытие записи ничего не сохраняет: автосохранение — только после правки.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, CloudOff, Eye, Loader2, Save } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import {
  createHomebrew,
  getHomebrew,
  updateHomebrew,
  type Homebrew,
  type HomebrewBackgroundData,
  type HomebrewBookData,
  type HomebrewCreatureData,
  type HomebrewDataByKind,
  type HomebrewFeatData,
  type HomebrewItemData,
  type HomebrewQuestData,
  type HomebrewKind,
  type HomebrewRaceData,
  type HomebrewSettingData,
  type HomebrewSpellData,
  type HomebrewSubclassData,
} from '../api'
import { Area, Box, Check as CheckField, ImagePicker, ListText, Num, Select, Text, Traits, type Setter } from './fields'
import { BackgroundForm, FeatForm, RaceForm, SubclassForm } from './OriginForms'
import { BookEditor } from './WorkEditors'
import { WorldEditor, type View as WorldView } from './world/WorldEditor'
import { WorldWizard } from './world/wizard/WorldWizard'
import { WIZARD_STEPS, loadProgress, markReturn, takeReturn, type WizardStepId } from './world/wizard/wizardModel'
import { KIND_ICON } from './kinds'
import {
  ABILITIES,
  CLASSES,
  CR_OPTIONS,
  HIT_DIE,
  KIND_LABEL,
  RARITIES,
  SCHOOLS,
  SIZES,
  SIZE_LABEL,
  abilityMod,
  averageHp,
  crLabel,
  emptyData,
  isHomebrewKind,
  proficiencyForCr,
  signed,
  tidy,
} from './model'
import { AccessSwitch } from './publish'
import { forgetPickList } from './pickCache'
import { HomebrewBody } from './views'
import { Sigil } from '../ui/Ornate'
import { TIME } from '../lib/time'
import { useAsync } from '../hooks/useAsync'
import { GenInput } from '../tools/generators/genField'

type AnyData = HomebrewDataByKind[HomebrewKind]
type Status = 'idle' | 'needs-name' | 'needs-class' | 'pending' | 'saving' | 'saved' | 'error'

const AUTOSAVE_MS = 1100

const NAME_HINT: Record<HomebrewKind, string> = {
  creature: 'Болотный тролль',
  spell: 'Огненная плеть',
  item: 'Кольцо тихого шага',
  race: 'Лунный полурослик',
  subclass: 'Круг грибов',
  feat: 'Морская выучка',
  background: 'Лесничий',
  book: 'Тени Невервинтера',
  setting: 'Осколки Аэрона',
  quest: 'Пропавшая дочь мельника',
}

/** Генератор названия по виду записи; у подкласса — по классу. Без генератора — подсказка NAME_HINT */
const NAME_GEN: Partial<Record<HomebrewKind, string>> = {
  creature: 'creatures-monster-epithet',
  spell: 'magic-spell',
  item: 'items-artifact',
  book: 'misc-book',
  setting: 'geography-world',
  quest: 'misc-book',
}
const SUBCLASS_GEN: Record<string, string> = {
  друид: 'groups-druid-circle',
  волшебник: 'magic-school',
  жрец: 'religion-god-domain',
  паладин: 'religion-vow',
  воин: 'groups-knightly-order',
  бард: 'groups-bardic-college',
  монах: 'religion-monastic-order',
  плут: 'groups-thieves-guild',
  следопыт: 'groups-monster-hunters',
  изобретатель: 'magic-discipline',
}
function nameGen(kind: HomebrewKind, data: AnyData): string | undefined {
  if (kind !== 'subclass') return NAME_GEN[kind]
  const cls = (data as HomebrewSubclassData).parent_class_name?.trim().toLowerCase() ?? ''
  return Object.entries(SUBCLASS_GEN).find(([k]) => cls.startsWith(k))?.[1]
}

/** Данные новой записи: название из ?name=, у книги — мир из ?setting= (кнопка в итоге мастера мира) */
function startData(kind: HomebrewKind, search: URLSearchParams): AnyData {
  const d = { ...emptyData(kind), name: (search.get('name') ?? '').slice(0, 120) } as AnyData
  const setting = search.get('setting')
  if (kind === 'book' && setting) Object.assign(d, { setting_id: setting, setting_name: search.get('setting_name') || null })
  return d
}

/** Что сохранять нельзя и почему: без названия записи нет, подкласс без класса сервер не примет */
function blocker(kind: HomebrewKind, data: AnyData): Status | null {
  if (!data.name.trim()) return 'needs-name'
  if (kind === 'subclass' && !(data as HomebrewSubclassData).parent_class_id) return 'needs-class'
  return null
}

export default function HomebrewEditPage() {
  const { kind: kindParam, id: idParam } = useParams<{ kind?: string; id?: string }>()
  const [search] = useSearchParams()
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [kind, setKind] = useState<HomebrewKind | null>(isHomebrewKind(kindParam) ? kindParam : null)
  const [data, setData] = useState<AnyData | null>(() => (isHomebrewKind(kindParam) ? startData(kindParam, search) : null))
  // мир: новый создаётся мастером по шагам; null — открыт редактор
  const [wizard, setWizard] = useState<{ step: WizardStepId; max: number } | 'new' | null>(kindParam === 'setting' ? 'new' : null)
  const [worldView, setWorldView] = useState<WorldView | undefined>(undefined)
  // мастер мира не закончен — в редакторе кнопка «Продолжить настройку»
  const [wizardOpen, setWizardOpen] = useState(false)
  // запись на сервере: есть id — правим, нет — создадим при первом сохранении
  const [saved, setSaved] = useState<Homebrew | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState(false)
  // что уже на сервере (JSON): открытая запись не сохраняется, пока её не поправят
  const lastSaved = useRef<string | null>(null)
  const inFlight = useRef<Promise<void> | null>(null)
  const savedRef = useRef<Homebrew | null>(null)
  savedRef.current = saved

  useAsync(
    [idParam],
    () => {
      if (!idParam) return
      return getHomebrew(idParam)
    },
    (h) => {
      if (!h.is_mine) return setError('Менять запись может только автор — сделайте себе копию')
      // запись, созданная до новых полей, получает их значения по умолчанию
      const full = { ...emptyData(h.kind), ...h.data } as AnyData
      lastSaved.current = JSON.stringify(full)
      setKind(h.kind)
      setData(full)
      setSaved(h)
      setStatus('saved')
      if (h.kind === 'setting') {
        const progress = loadProgress(h.id)
        setWizardOpen(!!progress?.open)
        // вернулись с карты, куда увёл мастер, или мастер попросили явно (?wizard=1)
        if (takeReturn(h.id) || search.get('wizard') === '1') setWizard({ step: progress?.step ?? 'hub', max: WIZARD_STEPS.length - 1 })
      }
    },
    (e: unknown) => setError(e instanceof Error ? e.message : 'Не удалось открыть запись'),
  )

  /** Отправить текущие данные. Вызовы не накладываются: следующий ждёт предыдущий. */
  const save = useCallback(
    async (snapshot: AnyData): Promise<Homebrew | null> => {
      if (!kind) return null
      const json = JSON.stringify(snapshot)
      if (json === lastSaved.current) return savedRef.current
      const block = blocker(kind, snapshot)
      if (block) {
        setStatus(block)
        return null
      }
      while (inFlight.current) await inFlight.current
      if (json === lastSaved.current) return savedRef.current
      let result: Homebrew | null = null
      const run = (async () => {
        setStatus('saving')
        setError(null)
        try {
          const clean = tidy(kind, snapshot as never)
          const current = savedRef.current
          result = current ? await updateHomebrew(current.id, { data: clean }) : await createHomebrew(kind, clean as never)
          lastSaved.current = json
          savedRef.current = result
          setSaved(result)
          setSavedAt(new Date())
          setStatus('saved')
          if (!current) {
            forgetPickList()
            // адрес правки — без перехода: форма не перемонтируется, курсор остаётся на месте
            window.history.replaceState(window.history.state, '', `/homebrew/${result.id}/edit`)
          }
        } catch (e) {
          setStatus('error')
          setError(e instanceof Error ? e.message : 'Не удалось сохранить')
        }
      })()
      inFlight.current = run
      await run
      inFlight.current = null
      return result ?? savedRef.current
    },
    [kind],
  )

  // автосохранение после паузы в правке
  useEffect(() => {
    if (!data || !kind) return
    const json = JSON.stringify(data)
    if (json === lastSaved.current) return
    if (lastSaved.current === null && !saved && !idParam) {
      // новая запись: ждём названия
      const block = blocker(kind, data)
      if (block) return setStatus(block)
    }
    setStatus('pending')
    const t = window.setTimeout(() => void save(data), AUTOSAVE_MS)
    return () => window.clearTimeout(t)
  }, [data, kind, save, saved, idParam])

  // уходят с несохранённым — предупредить
  useEffect(() => {
    if (status !== 'pending' && status !== 'saving' && status !== 'error') return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [status])

  if (!ready) return null
  if (!user) return <Navigate to="/login" replace />
  if (!idParam && !kind) return <Navigate to="/homebrew" replace />

  const set = (patch: object) => setData((d) => (d ? ({ ...d, ...patch } as typeof d) : d))

  const done = async () => {
    if (!data || !kind) return
    const block = blocker(kind, data)
    if (block && !saved) return setStatus(block)
    const h = await save(data)
    if (h) navigate(`/homebrew/${h.id}`)
  }

  // мастер мира уводит на страницу карты: сначала сохранить, оттуда вернёт на развилку
  const openWorldMap = async () => {
    if (!data) return
    const h = await save(data)
    if (!h) return
    markReturn(h.id)
    navigate(`/homebrew/${h.id}/map?wizard=1`)
  }

  const inWizard = !!data && kind === 'setting' && !!wizard
  const isWorld = kind === 'setting'
  const big = kind === 'book' || kind === 'setting' || kind === 'quest'
  const Icon = kind ? KIND_ICON[kind] : null
  // превью: та же отрисовка, что на странице записи
  const previewItem = data && kind ? ({ ...(saved ?? blankRecord(kind)), kind, name: data.name || KIND_LABEL[kind].new, data: tidy(kind, data as never) } as Homebrew) : null

  return (
    <section className={`hb-page hb-edit is-${kind ?? 'loading'}${big ? ' is-big' : ''}${inWizard ? ' is-wizard' : ''}`}>
      {!isWorld && <div className="hb-edit-top">
        <Link to={saved ? `/homebrew/${saved.id}` : '/homebrew'} className="back-link">
          <ArrowLeft aria-hidden="true" /> {saved ? 'к записи' : 'в Мастерскую'}
        </Link>
        <SaveStatus status={status} savedAt={savedAt} onRetry={() => data && void save(data)} />
        <span className="hb-edit-top-end">
          {saved && <AccessSwitch h={saved} onChange={(h) => setSaved(h)} compact />}
          {!big && (
            <button type="button" className={`it-btn hb-preview-toggle${preview ? ' is-on' : ''}`} onClick={() => setPreview((v) => !v)} aria-pressed={preview}>
              <Eye aria-hidden="true" /> Превью
            </button>
          )}
          <button type="button" className="cs-btn" onClick={() => void done()} disabled={status === 'saving'}>
            <Check aria-hidden="true" /> Готово
          </button>
        </span>
      </div>}

      {!data && !error && <p className="it-note">Загружаем…</p>}
      {error && !data && <p className="fav-note is-error" role="alert">{error}</p>}

      {data && kind === 'setting' && wizard && (
        <WorldWizard
          d={data as HomebrewSettingData}
          set={set}
          worldId={saved?.id ?? null}
          nameHint={NAME_HINT.setting}
          start={wizard === 'new' ? undefined : wizard}
          onExit={(view, keepOpen) => {
            setWorldView(view)
            setWizardOpen(keepOpen)
            setWizard(null)
          }}
          onOpenMap={() => void openWorldMap()}
          back={
            <Link to={saved ? `/homebrew/${saved.id}` : '/homebrew'} className="back-link">
              <ArrowLeft aria-hidden="true" /> {saved ? 'к записи' : 'в Мастерскую'}
            </Link>
          }
          end={
            <>
              <SaveDot status={status} savedAt={savedAt} onRetry={() => data && void save(data)} />
              <button type="button" className="cs-btn" onClick={() => void done()} disabled={status === 'saving'}>
                <Check aria-hidden="true" /> Готово
              </button>
            </>
          }
          access={saved ? <AccessSwitch h={saved} onChange={(h) => setSaved(h)} /> : null}
        />
      )}
      {data && kind === 'setting' && !wizard && (
        <header className="ww-top">
          <div className="ww-top-start">
            <Link to={saved ? `/homebrew/${saved.id}` : '/homebrew'} className="back-link">
              <ArrowLeft aria-hidden="true" /> {saved ? 'к миру' : 'в Мастерскую'}
            </Link>
          </div>
          <span />
          <div className="ww-top-end">
            <SaveDot status={status} savedAt={savedAt} onRetry={() => void save(data)} />
            {saved && <AccessSwitch h={saved} onChange={(h) => setSaved(h)} compact />}
            <button type="button" className="cs-btn" onClick={() => void done()} disabled={status === 'saving'}>
              <Check aria-hidden="true" /> Готово
            </button>
          </div>
        </header>
      )}
      {data && kind === 'setting' && !wizard && (
        <WorldEditor
          d={data as HomebrewSettingData}
          set={set}
          worldId={saved?.id ?? null}
          nameHint={NAME_HINT.setting}
          needsName={status === 'needs-name'}
          initialView={worldView}
          wizardOpen={wizardOpen}
          onWizard={() => {
            const progress = saved ? loadProgress(saved.id) : null
            setWizard({ step: progress?.open ? progress.step : 'hub', max: WIZARD_STEPS.length - 1 })
          }}
        />
      )}

      {data && kind && kind !== 'setting' && (
        <div className={`hb-edit-grid${preview ? ' show-preview' : ''}`}>
          <div className="hb-edit-main">
            <header className={`hb-edit-head is-${kind}`}>
              <ImagePicker
                value={data.image}
                onChange={(image) => set({ image })}
                query={data.name}
                shape={kind === 'book' ? 'cover' : 'square'}
                label={kind === 'book' ? 'Обложка' : 'Картинка'}
              />
              <div className="hb-edit-title">
                <span className="hb-edit-kind">
                  {Icon && <Sigil icon={Icon} size={26} />} {KIND_LABEL[kind].one}
                </span>
                <GenInput
                  gen={nameGen(kind, data)}
                  hint={NAME_HINT[kind]}
                  className="hb-edit-name"
                  value={data.name}
                  maxLength={120}
                  autoFocus={!data.name}
                  aria-label="Название"
                  onValue={(name) => set({ name })}
                />
                {status === 'needs-name' && <small className="hb-edit-need">Дайте название — и запись сохранится сама</small>}
                {status === 'needs-class' && <small className="hb-edit-need">Выберите класс подкласса — без него сохранить нельзя</small>}
              </div>
            </header>

            {kind === 'creature' && <CreatureForm d={data as HomebrewCreatureData} set={set} />}
            {kind === 'spell' && <SpellForm d={data as HomebrewSpellData} set={set} />}
            {kind === 'item' && <ItemForm d={data as HomebrewItemData} set={set} />}
            {kind === 'race' && <RaceForm d={data as HomebrewRaceData} set={set} />}
            {kind === 'subclass' && <SubclassForm d={data as HomebrewSubclassData} set={set} />}
            {kind === 'feat' && <FeatForm d={data as HomebrewFeatData} set={set} />}
            {kind === 'background' && <BackgroundForm d={data as HomebrewBackgroundData} set={set} />}
            {kind === 'book' && <BookEditor d={data as HomebrewBookData} set={set} />}
            {kind === 'quest' && <QuestForm d={data as HomebrewQuestData} set={set} />}
          </div>
          {!big && previewItem && (
            <aside className="hb-edit-preview" aria-label="Превью">
              <span className="hb-edit-preview-label">
                <Eye aria-hidden="true" /> Так запись увидят
              </span>
              <h2 className="hb-edit-preview-name gold-text">{previewItem.name}</h2>
              <HomebrewBody h={previewItem} />
            </aside>
          )}
        </div>
      )}
      {error && data && <p className="fav-note is-error" role="alert">{error}</p>}
    </section>
  )
}

/** Пустая «обёртка» записи для превью до первого сохранения */
function blankRecord(kind: HomebrewKind): Homebrew {
  const now = new Date().toISOString()
  return { id: 'preview', kind, name: '', visibility: 'private', owner_id: '', owner_name: '', is_mine: true, created_at: now, updated_at: now, data: emptyData(kind) } as Homebrew
}

/** Сохранение одной иконкой: жёлтая точка — не сохранено, зелёная — сохранено, красная — ошибка (клик — повторить) */
function SaveDot({ status, savedAt, onRetry }: { status: Status; savedAt: Date | null; onRetry: () => void }) {
  const tone = status === 'saved' ? 'is-saved' : status === 'error' ? 'is-error' : status === 'pending' || status === 'saving' ? 'is-saving' : 'is-idle'
  const title =
    status === 'saved'
      ? `Сохранено${savedAt ? ` · ${TIME.format(savedAt)}` : ''}`
      : status === 'error'
        ? 'Не сохранилось — нажмите, чтобы повторить'
        : status === 'pending' || status === 'saving'
          ? 'Сохраняем…'
          : 'Ещё не сохранено'
  return (
    <button type="button" className={`hb-save-dot ${tone}`} onClick={status === 'error' ? onRetry : undefined} title={title} aria-label={title} role="status">
      <Save aria-hidden="true" />
    </button>
  )
}

function SaveStatus({ status, savedAt, onRetry }: { status: Status; savedAt: Date | null; onRetry: () => void }) {
  if (status === 'idle' || status === 'needs-name' || status === 'needs-class') return <span className="hb-save is-idle">Черновик ещё не сохранён</span>
  if (status === 'pending' || status === 'saving')
    return (
      <span className="hb-save is-saving" role="status">
        <Loader2 className="it-spin" aria-hidden="true" /> Сохраняем…
      </span>
    )
  if (status === 'error')
    return (
      <button type="button" className="hb-save is-error" onClick={onRetry} title="Попробовать ещё раз">
        <CloudOff aria-hidden="true" /> Не сохранилось — повторить
      </button>
    )
  return (
    <span className="hb-save is-saved" role="status">
      <Check aria-hidden="true" /> Сохранено{savedAt ? ` · ${TIME.format(savedAt)}` : ''}
    </span>
  )
}

/* ---------- задание ---------- */

/** Задание собрано на доске и хранится снимком: правятся название и заметки мастера */
function QuestForm({ d, set }: { d: HomebrewQuestData; set: Setter<HomebrewQuestData> }) {
  const meta = [d.trope_label, `уровень ${d.level}`, `героев: ${d.size}`].filter(Boolean).join(' · ')
  return (
    <div className="hb-form">
      <Box title="Заметки мастера" wide>
        <Area label="Что поменять, кого вплести, чем закончилось у вашего стола" value={d.description ?? ''} onChange={(description) => set({ description })} rows={10} />
      </Box>
      <p className="it-note">{meta}. Сюжет, люди и бои сохранены такими, какими их собрала доска.</p>
    </div>
  )
}

/* ---------- монстр ---------- */

function CreatureForm({ d, set }: { d: HomebrewCreatureData; set: Setter<HomebrewCreatureData> }) {
  const avg = averageHp(d.hp_formula)
  const conMod = abilityMod(d.constitution)
  const suggest = `${Math.max(1, Math.round((d.hp || 1) / ((HIT_DIE[d.size] + 1) / 2 + conMod || 1)))}к${HIT_DIE[d.size]}`
  return (
    <div className="hb-form">
      <Box title="Основное" wide>
        <div className="hb-head">
          <div className="hb-grid">
            <Select label="Размер" value={d.size} options={SIZES.map((s) => ({ value: s, label: SIZE_LABEL[s] }))} onChange={(size) => set({ size })} />
            <Text label="Вид" value={d.creature_type} onChange={(creature_type) => set({ creature_type })} placeholder="великан, нежить, фея…" />
            <Text label="Мировоззрение" value={d.alignment} onChange={(alignment) => set({ alignment })} placeholder="хаотично-злой" />
            <Select
              label="Опасность (ПО)"
              value={d.challenge_rating ?? 0}
              options={CR_OPTIONS.map((c) => ({ value: c, label: crLabel(c) }))}
              onChange={(challenge_rating) => set({ challenge_rating, proficiency_bonus: proficiencyForCr(challenge_rating) })}
            />
          </div>
        </div>
      </Box>

      <Box title="Защита и передвижение" wide>
        <div className="hb-grid">
          <Num label="КД" value={d.ac} min={0} max={40} onChange={(v) => set({ ac: v ?? 10 })} />
          <Text label="Доспех" value={d.ac_source} onChange={(ac_source) => set({ ac_source })} placeholder="природный доспех" />
          <Num label="Хиты" value={d.hp} min={1} max={5000} onChange={(v) => set({ hp: Math.max(1, v ?? 1) })} />
          <label className="it-field">
            <span>Формула хитов</span>
            <input value={d.hp_formula ?? ''} maxLength={60} placeholder={`${suggest} + …`} onChange={(e) => set({ hp_formula: e.target.value })} />
            {avg != null && avg !== d.hp && (
              <button type="button" className="hb-hint" onClick={() => set({ hp: avg })}>
                в среднем {avg} — подставить
              </button>
            )}
          </label>
          <Num label="Скорость, фт." value={d.speed} min={0} max={1000} step={5} onChange={(speed) => set({ speed })} />
          <Num label="Полёт" value={d.flight_speed} min={0} max={1000} step={5} onChange={(flight_speed) => set({ flight_speed })} />
          <Num label="Плавание" value={d.swim_speed} min={0} max={1000} step={5} onChange={(swim_speed) => set({ swim_speed })} />
          <Num label="Лазание" value={d.climb_speed} min={0} max={1000} step={5} onChange={(climb_speed) => set({ climb_speed })} />
        </div>
      </Box>

      <Box title="Характеристики" wide>
        <div className="hb-abilities">
          {ABILITIES.map(([key, label]) => (
            <label key={key} className="hb-ability">
              <span>{label}</span>
              <input type="number" min={1} max={30} value={d[key]} onChange={(e) => set({ [key]: Math.min(30, Math.max(1, Number(e.target.value) || 1)) } as Partial<HomebrewCreatureData>)} />
              <small>{signed(abilityMod(d[key]))}</small>
            </label>
          ))}
        </div>
      </Box>

      <Box title="Чувства и языки" wide>
        <div className="hb-grid">
          <Num label="Тёмное зрение, фт." value={d.night_vision} min={0} max={1000} step={10} onChange={(night_vision) => set({ night_vision })} />
          <Num label="Слепое зрение" value={d.blind_vision} min={0} max={1000} step={10} onChange={(blind_vision) => set({ blind_vision })} />
          <Num label="Истинное зрение" value={d.true_vision} min={0} max={1000} step={10} onChange={(true_vision) => set({ true_vision })} />
          <ListText label="Языки" value={d.languages} onChange={(languages) => set({ languages })} placeholder="Общий, Великаний" />
          <ListText label="Сопротивление урону" value={d.damage_resistances} onChange={(damage_resistances) => set({ damage_resistances })} placeholder="холод, некротическая энергия" />
          <ListText label="Иммунитет к урону" value={d.damage_imunities} onChange={(damage_imunities) => set({ damage_imunities })} placeholder="яд" />
          <ListText label="Иммунитет к состояниям" value={d.condition_imunities} onChange={(condition_imunities) => set({ condition_imunities })} placeholder="отравленный, испуганный" />
        </div>
      </Box>

      <Traits title="Особенности" hint="Регенерация. Тролль восстанавливает 10 хитов в начале своего хода…" list={d.features} onChange={(features) => set({ features })} />
      <Traits title="Действия" hint="Рукопашная атака оружием: +7 к попаданию, досягаемость 5 фт. Попадание: 11 (2к6 + 4) колющего урона." list={d.actions} onChange={(actions) => set({ actions })} />
      <Traits optional title="Бонусные действия" hint="Что существо делает бонусным действием" list={d.bonus_actions} onChange={(bonus_actions) => set({ bonus_actions })} />
      <Traits optional title="Реакции" hint="Парирование. +2 к КД против одной рукопашной атаки…" list={d.reactions} onChange={(reactions) => set({ reactions })} />
      <Traits optional title="Легендарные действия" hint="Атака. Существо совершает одну атаку." list={d.legendary_actions} onChange={(legendary_actions) => set({ legendary_actions })} />

      <Box title="Описание" wide>
        <Area label="Лор, повадки, где встречается" value={d.description} onChange={(description) => set({ description })} rows={5} />
      </Box>
    </div>
  )
}

/* ---------- заклинание ---------- */

function SpellForm({ d, set }: { d: HomebrewSpellData; set: Setter<HomebrewSpellData> }) {
  const toggleClass = (c: string) => set({ available_classes: d.available_classes.includes(c) ? d.available_classes.filter((x) => x !== c) : [...d.available_classes, c] })
  return (
    <div className="hb-form">
      <Box title="Основное" wide>
        <div className="hb-grid">
          <Select
            label="Круг"
            value={d.spell_level}
            options={Array.from({ length: 10 }, (_, i) => ({ value: i, label: i === 0 ? 'Заговор' : `${i} круг` }))}
            onChange={(spell_level) => set({ spell_level })}
          />
          <Select label="Школа" value={d.school ?? SCHOOLS[0]} options={SCHOOLS.map((s) => ({ value: s, label: s }))} onChange={(school) => set({ school })} />
          <Text label="Время накладывания" value={d.casting_time} onChange={(casting_time) => set({ casting_time })} placeholder="1 действие" />
          <Text label="Дистанция" value={d.range} onChange={(range) => set({ range })} placeholder="60 футов" />
          <Text label="Длительность" value={d.duration} onChange={(duration) => set({ duration })} placeholder="Концентрация, вплоть до 1 минуты" />
        </div>
        <div className="hb-checks">
          <CheckField label="Вербальный (В)" checked={d.components.verbal} onChange={(verbal) => set({ components: { ...d.components, verbal } })} />
          <CheckField label="Соматический (С)" checked={d.components.somatic} onChange={(somatic) => set({ components: { ...d.components, somatic } })} />
          <CheckField label="Материальный (М)" checked={d.components.material} onChange={(material) => set({ components: { ...d.components, material } })} />
          <CheckField label="Концентрация" checked={d.concentration} onChange={(concentration) => set({ concentration })} />
          <CheckField label="Ритуал" checked={d.ritual} onChange={(ritual) => set({ ritual })} />
        </div>
        {d.components.material && <Text label="Материалы" value={d.material_components} onChange={(material_components) => set({ material_components })} placeholder="щепотка серы" wide />}
      </Box>

      <Box title="Классы" wide>
        <div className="hb-checks">
          {CLASSES.map((c) => (
            <CheckField key={c} label={c} checked={d.available_classes.includes(c)} onChange={() => toggleClass(c)} />
          ))}
        </div>
      </Box>

      <Box title="Описание" wide>
        <Area label="Что делает заклинание" value={d.description} onChange={(description) => set({ description })} rows={8} />
        <Area label="На более высоких кругах" value={d.higher_levels} onChange={(higher_levels) => set({ higher_levels })} rows={3} />
        <ListText label="Виды урона" value={d.damage_types} onChange={(damage_types) => set({ damage_types })} placeholder="огонь, излучение" />
      </Box>
    </div>
  )
}

/* ---------- предмет ---------- */

function ItemForm({ d, set }: { d: HomebrewItemData; set: Setter<HomebrewItemData> }) {
  return (
    <div className="hb-form">
      <Box title="Основное" wide>
        <div className="hb-head">
          <div className="hb-grid">
            <Text label="Тип" value={d.item_type} onChange={(item_type) => set({ item_type })} placeholder="Кольцо, Оружие (длинный меч)…" />
            <Select label="Редкость" value={d.rarity} options={RARITIES.map((r) => ({ value: r, label: r[0].toUpperCase() + r.slice(1) }))} onChange={(rarity) => set({ rarity })} />
            <Num label="Вес, фнт." value={d.weight} min={0} step={0.5} onChange={(weight) => set({ weight })} />
            <Num
              label="Цена, зм"
              value={d.cost_copper == null ? null : d.cost_copper / 100}
              min={0}
              step={1}
              onChange={(v) => set({ cost_copper: v == null ? null : Math.round(v * 100) })}
            />
          </div>
        </div>
        <div className="hb-checks">
          <CheckField label="Требует настройки" checked={d.attunement_required} onChange={(attunement_required) => set({ attunement_required })} />
        </div>
        {d.attunement_required && <Text label="Кем настраивается" value={d.attunement_by} onChange={(attunement_by) => set({ attunement_by })} placeholder="заклинателем, паладином…" wide />}
      </Box>
      <Box title="Описание" wide>
        <Area label="Свойства и история предмета" value={d.description} onChange={(description) => set({ description })} rows={9} />
      </Box>
    </div>
  )
}
