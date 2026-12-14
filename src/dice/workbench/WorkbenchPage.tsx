/**
 * Редактор кубиков — конструктор кубиков. Слева кубик в 3D, справа грань крупным
 * планом, на ней рисуют. Слои кладутся на одну грань, на все грани кубика или
 * на весь набор (так рисунок симметрично повторяется на всех сторонах).
 */
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import {
  Brush,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Dices,
  Eraser,
  Hash,
  Maximize2,
  Minimize2,
  MoreVertical,
  MousePointer2,
  PaintBucket,
  PenLine,
  Redo2,
  Shapes,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { PRESETS } from '../design/presets'
import { baseSet } from '../design/baseSet'
import { DceError, decodeDce, downloadDce, pickDceFile } from '../design/dce'
import AccessRows from '../design/AccessRows'
import { useAuth } from '../../auth/AuthContext'
import { DieImage } from '../diceAssets'
import { ApiError } from '../../api/http'
import {
  ACCESS_NOT_SAVED,
  accessApplied,
  createDesign,
  deleteDesign,
  fetchDesign,
  listDesigns,
  loadDraft,
  rememberDesign,
  saveDraft,
  setDesignAccess,
  updateDesign,
  setDesignPortrait,
  type DesignRecord,
  type DesignVisibility,
} from '../design/api'
import { CORE_EXTENT, coreDisc, layoutOf, loadModels, paintColor, type FaceLayout, type Models } from '../design/render'
import { DIE_KINDS, bodyOf, isGlassy, isLockedFinish, solid, usesHollow, type DiceDesign, type DieKind, type Layer, type PatternLayer } from '../design/types'
import FaceCanvas, { type Tool, type ToolOpts } from './FaceCanvas'
import { keyOf } from '../../input/keybindings'
import Preview3D from './Preview3D'
import { STAGES, STAGE_TITLES, type Stage } from './stage'
import { rollDesignPreview } from '../diceControl'
import { BodyPanel, BrushOptions, LayerPlaceRow, LayerProps, LayersPanel, NumbersPanel, PatternsPanel, ShapeOptions, ShapeSwitch, paintCss } from './panels'
import {
  SCOPE_TITLES,
  findLayer,
  layersAt,
  moveLayer,
  relocateLayer,
  removeLayer,
  updateLayer,
  useHistory,
  withLayers,
  type LayerRef,
  type Place,
  type Scope,
  copyDieDesign,
  ownDesignParts,
} from './state'

type Panel = 'tool' | 'patterns' | 'numbers' | 'body'

const RAIL: { id: Tool | Panel; title: string; key: string; icon: typeof Brush }[] = [
  { id: 'select', title: 'Выбор и перемещение', key: 'V', icon: MousePointer2 },
  { id: 'brush', title: 'Кисть', key: 'B', icon: Brush },
  { id: 'eraser', title: 'Ластик', key: 'E', icon: Eraser },
  { id: 'shape', title: 'Фигуры', key: 'S', icon: Shapes },
  { id: 'patterns', title: 'Узоры', key: 'P', icon: Sparkles },
  { id: 'numbers', title: 'Числа', key: 'N', icon: Hash },
  { id: 'glyph', title: 'Нарисовать свой знак числа', key: 'G', icon: PenLine },
  { id: 'body', title: 'Корпус и отделка', key: 'C', icon: PaintBucket },
]
const PANELS = new Set<string>(['patterns', 'numbers', 'body'])

/** Телефон: узкий экран или телефон боком (низкий экран с пальцем вместо мыши) */
const PHONE_QUERY = '(max-width: 760px), (pointer: coarse) and (max-height: 560px)'
function usePhone(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(PHONE_QUERY)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  )
}

const DEFAULT_OPTS: ToolOpts = {
  brush: { size: 0.12, noise: 0, softness: 0, paint: solid('#d8b25a'), mix: null, seed: 1 },
  mode: 'paint',
  blend: 'source-over',
  opacity: 1,
  shape: 'circle',
  fill: null,
  stroke: { paint: solid('#d8b25a'), width: 0.06 },
  symmetry: 'none',
  material: 'paint',
}

export default function WorkbenchPage() {
  const [models, setModels] = useState<Models | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    loadModels(loadDraft()?.design)
      .then(setModels)
      .catch(() => setError('Не удалось загрузить модели кубиков'))
  }, [])
  if (error) return <p className="status-line">{error}</p>
  if (!models) return <p className="status-line">Расставляем склянки…</p>
  return <Workbench models={models} />
}

const STAGE_KEY = 'vantage-dice-stage'
const readStage = (): Stage => {
  try {
    const v = localStorage.getItem(STAGE_KEY)
    return (STAGES as readonly string[]).includes(v ?? '') ? (v as Stage) : 'studio'
  } catch {
    return 'studio'
  }
}

function Workbench({ models: initialModels }: { models: Models }) {
  const { user, updateMe } = useAuth()
  const draft = useMemo(() => loadDraft(), [])
  const history = useHistory(draft?.design ?? baseSet())
  const { design, set } = history
  // полые формы грузятся, когда впервые понадобились (выбрали форму, открыли такой набор)
  const [models, setModels] = useState(initialModels)
  const needHollow = usesHollow(design) && !models.hollow
  useEffect(() => {
    if (needHollow) void loadModels(true).then(setModels, () => undefined)
  }, [needHollow])
  const [designId, setDesignId] = useState<string | null>(draft?.id ?? null)
  const [die, setDie] = useState<DieKind>('d20')
  const [faceIndex, setFaceIndex] = useState(() => {
    const faces = layoutOf(models, 'd20', (draft?.design ?? baseSet()).dice.d20.shape).faces
    return faces.reduce((best, f, i) => (f.value > faces[best].value ? i : best), 0)
  })
  const [scope, setScope] = useState<Scope>('die')
  const [tool, setTool] = useState<Tool>('brush')
  const [panel, setPanel] = useState<Panel>('tool')
  const [opts, setOpts] = useState<ToolOpts>(DEFAULT_OPTS)
  const [selected, setSelected] = useState<LayerRef | null>(null)
  const [autoRotate, setAutoRotate] = useState(true)
  const [stage, setStage] = useState<Stage>(readStage)
  useEffect(() => {
    try {
      localStorage.setItem(STAGE_KEY, stage)
    } catch {
      /* без хранилища — до перезагрузки */
    }
  }, [stage])
  // перенос оформления: на какие кубики (по умолчанию — на все остальные)
  const [copyTo, setCopyTo] = useState<DieKind[] | null>(null)
  const [mine, setMine] = useState<DesignRecord[]>([])
  const [status, setStatus] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const layout = layoutOf(models, die, design.dice[die].shape)
  const face = layout.faces[Math.min(faceIndex, layout.faces.length - 1)]
  // листаем грани по порядку значений, а не по порядку в модели
  const order = useMemo(
    () =>
      layout.faces
        .map((f, i) => [f.value, i])
        .sort((x, y) => x[0] - y[0] || x[1] - y[1])
        .map((p) => p[1]),
    [layout],
  )
  const orderPos = Math.max(0, order.indexOf(faceIndex))
  const stepFace = (d: number) => (setFaceIndex(order[(orderPos + d + order.length) % order.length]), setSelected(null))
  // картинка внутри — только у хрусталя; холст тогда показывает её круг (виден в кубике именно он)
  const glass = isGlassy(design.finish)
  const sc: Scope = scope === 'core' && !glass ? 'die' : scope
  const inCore = sc === 'core'
  const coreFace = useMemo((): FaceLayout | null => {
    if (!inCore) return null
    const disc = coreDisc(models, design, die)
    const r = disc ? (CORE_EXTENT * disc.radius) / disc.half : 1
    const poly = Array.from({ length: 64 }, (_, i): [number, number] => [Math.cos((i / 64) * Math.PI * 2) * r, Math.sin((i / 64) * Math.PI * 2) * r])
    return { value: -1, rect: [0, 0, 0, 0], k: 1, poly, labels: [], sym: 6 }
    // от дизайна нужны только форма кубика и размер картинки
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inCore, models, die, design.dice[die].shape, design.core?.size])
  const canvasFace = coreFace ?? face
  const place: Place = { scope: sc, die, face: canvasFace.value }
  const editCore = () => {
    setScope('core')
    setSelected(null)
    if (tool === 'glyph') setTool('brush')
    setPanel('tool')
  }
  const activeId = user?.preferences?.dice?.design_id || null
  // хром и полые кубики — только у администратора (panels.tsx: ADMIN_FINISHES, ADMIN_SHAPES)
  const admin = user?.role === 'admin'

  // черновик в браузере — всегда, чтобы ничего не пропало
  useEffect(() => {
    const t = setTimeout(() => saveDraft({ id: designId, design }), 400)
    return () => clearTimeout(t)
  }, [design, designId])

  const refreshMine = useCallback(() => {
    if (!user) return
    listDesigns()
      .then(setMine)
      .catch(() => setMine([]))
  }, [user])
  useEffect(refreshMine, [refreshMine])
  // набор класса не правится: если черновик остался от него — начинаем новый
  const draftIsClass = !!designId && !!mine.find((r) => r.id === designId)?.origin
  useEffect(() => {
    if (!draftIsClass) return
    history.reset(baseSet())
    setDesignId(null)
    setSelected(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftIsClass])
  const own = mine.filter((r) => !r.origin)

  const flash = (text: string) => {
    setStatus(text)
    setTimeout(() => setStatus((s) => (s === text ? null : s)), 3500)
  }

  const save = async () => {
    if (!user) return flash('Войдите, чтобы сохранить набор — черновик хранится в этом браузере')
    setSaving(true)
    try {
      const rec = designId ? await updateDesign(designId, design) : await createDesign(design)
      rememberDesign(rec)
      setDesignId(rec.id)
      refreshMine()
      flash('Сохранено')
      // снимок набора для витрины профиля — в фоне: сохранение его не ждёт
      void import('../design/portrait')
        .then(({ snapshotDesign }) => snapshotDesign(design))
        .then((shot) => setDesignPortrait(rec.id, shot))
        .then((next) => rememberDesign(next))
        .catch(() => undefined)
      return rec
    } catch (e) {
      flash(e instanceof ApiError && e.status === 404 ? 'Сервер ещё не умеет хранить наборы — черновик сохранён в браузере' : 'Не удалось сохранить')
      return null
    } finally {
      setSaving(false)
    }
  }

  const useAsMine = async () => {
    const rec = await save()
    if (!rec) return
    await updateMe({ preferences: { dice: { design_id: rec.id } } })
      .then(() => flash('Теперь это ваши кубики'))
      .catch(() => flash('Не удалось выбрать набор'))
  }

  const open = (rec: DesignRecord) => {
    history.reset(rec.data)
    setDesignId(rec.id)
    setSelected(null)
  }

  const create = () => {
    history.reset(baseSet())
    setDesignId(null)
    setSelected(null)
  }

  // заготовка: новый набор по образцу; ?preset=id открывает её сразу.
  // Только в разработке: на сайте эти наборы забирают со страниц справочника (PageDiceSet),
  // а presets.ts — исходник для vantageserver/data/dice_sets/*.json
  const fromPreset = (make: () => DiceDesign) => {
    history.reset(make())
    setDesignId(null)
    setSelected(null)
  }
  const [params, setParams] = useSearchParams()
  const presetParam = params.get('preset')
  useEffect(() => {
    const p = import.meta.env.DEV ? PRESETS.find((x) => x.id === presetParam && !x.secret && (admin || !x.admin)) : undefined
    if (!p) return
    fromPreset(p.make)
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetParam])

  // ?design=id — открыть набор по ссылке: свой — как есть, чужой — копией
  const designParam = params.get('design')
  useEffect(() => {
    if (!designParam) return
    setParams({}, { replace: true })
    void fetchDesign(designParam).then((rec) => {
      if (!rec) return flash('Набор по ссылке не найден')
      if (user && rec.owner_id === user.id) return rec.origin ? flash(`«${rec.name}» — набор класса, его нельзя изменить`) : open(rec)
      // автор запретил забирать (или это набор с сайта): копию не открываем
      if (!rec.copyable) return flash(`«${rec.name}» забрать нельзя — автор закрыл копирование`)
      history.reset(unlocked(rec.data))
      setDesignId(null)
      setSelected(null)
      flash('Открыта копия чужого набора — сохраните, чтобы он стал вашим')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [designParam])

  /**
   * Чужой набор (копия по ссылке, файл .dce): закрытые отделки (хрусталь, матовое стекло, хром)
   * у не-администратора сменяются глянцем — их выдают за достижения, а не копированием.
   */
  const unlocked = (d: DiceDesign): DiceDesign => {
    if (admin || !isLockedFinish(d.finish)) return d
    setTimeout(() => flash('Эта отделка пока недоступна — набор открыт с глянцем'), 3600)
    return { ...d, finish: 'gloss' }
  }

  /* ---------- файлы .dce ---------- */
  const importFile = async (file: File | null) => {
    if (!file) return
    try {
      const dce = await decodeDce(file)
      history.reset(unlocked(dce.design))
      setDesignId(null)
      setSelected(null)
      flash(dce.author ? `Открыт «${dce.name}» от @${dce.author.nickname} — сохраните, чтобы он стал вашим` : `Открыт «${dce.name}»`)
    } catch (e) {
      flash(e instanceof DceError ? e.message : 'Не удалось прочитать файл')
    }
  }
  // набор с сайта файлом не уносится — иначе его раздали бы мимо страницы, где он выдаётся
  const fromSite = !!mine.find((r) => r.id === designId)?.origin
  const exportFile = () =>
    fromSite
      ? flash('Набор с сайта нельзя скачать файлом')
      : void downloadDce(design, user ? { nickname: user.nickname, name: user.display_name || undefined } : null).catch(() => flash('Не удалось собрать файл'))
  // перетащить .dce на стол
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
    }
    const drop = (e: DragEvent) => {
      const f = e.dataTransfer?.files?.[0]
      if (!f) return
      e.preventDefault()
      void importFile(f)
    }
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
    }
  })

  const shareLink = async (rec: DesignRecord) => {
    const url = `${location.origin}/dice?design=${rec.id}`
    await navigator.clipboard.writeText(url).then(
      () => flash('Ссылка на набор скопирована'),
      () => flash(url),
    )
  }
  const changeAccess = async (rec: DesignRecord, access: { visibility?: DesignVisibility; copyable?: boolean }) => {
    const next = await setDesignAccess(rec.id, access).catch(() => null)
    if (!next) return flash('Не удалось изменить')
    setMine((list) => list.map((r) => (r.id === next.id ? next : r)))
    if (!accessApplied(next, access)) return flash(ACCESS_NOT_SAVED)
    if (access.visibility) flash(next.public ? 'Набор виден в вашем профиле' : next.visibility === 'private' ? 'Набор видите только вы' : 'Набор открывается по ссылке')
    else flash(next.copyable ? 'Другие смогут забрать копию' : 'Забрать копию больше нельзя')
  }

  const remove = async (rec: DesignRecord) => {
    if (!window.confirm(`Удалить набор «${rec.name}»?`)) return
    await deleteDesign(rec.id).catch(() => undefined)
    if (rec.id === designId) setDesignId(null)
    refreshMine()
  }

  const pickTool = (id: Tool | Panel) => {
    if (PANELS.has(id)) {
      setPanel(id as Panel)
      setTool('select')
    } else {
      setTool(id as Tool)
      setPanel('tool')
    }
  }

  // горячие клавиши
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable]')) return
      const mod = e.metaKey || e.ctrlKey
      // и на русской раскладке: Ctrl+Я = Ctrl+Z, Х = [
      const k = keyOf(e)
      if (mod && k === 'z') {
        e.preventDefault()
        return e.shiftKey ? history.redo() : history.undo()
      }
      if (mod && k === 'y') return (e.preventDefault(), history.redo())
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
        e.preventDefault()
        set(removeLayer(design, selected))
        setSelected(null)
        return
      }
      if (mod) return
      const hit = RAIL.find((r) => r.key.toLowerCase() === k)
      if (hit) pickTool(hit.id)
      if (k === '[') setOpts((o) => ({ ...o, brush: { ...o.brush, size: Math.max(0.02, o.brush.size * 0.8) } }))
      if (k === ']') setOpts((o) => ({ ...o, brush: { ...o.brush, size: Math.min(1, o.brush.size * 1.25) } }))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  const selLayer = findLayer(design, selected)
  const addPattern = (layer: PatternLayer) => {
    set(withLayers(design, place, [...layersAt(design, place), layer]))
    setSelected({ place, id: layer.id })
  }
  const setOptsPart = (p: Partial<ToolOpts>) => setOpts((o) => ({ ...o, ...p }))
  const changeDie = (d: DieKind) => {
    setDie(d)
    // сначала старшая грань — её узнают по кубику
    const faces = layoutOf(models, d, design.dice[d].shape).faces
    setFaceIndex(faces.reduce((best, f, i) => (f.value > faces[best].value ? i : best), 0))
    setSelected(null)
  }

  /** Пробный бросок несохранённого набора на настоящий стол */
  const tryRoll = (notation: string | string[]) => {
    rollDesignPreview(notation, design).catch((e: unknown) => flash(e instanceof Error ? e.message : 'Не удалось бросить'))
  }
  // у каких из выбранных кубиков уже своё оформление (оно заменится)
  const copyOwn = (copyTo ?? []).map((d) => [d, ownDesignParts(design.dice[d])] as const).filter(([, p]) => p.length)
  const copyDesign = () => {
    if (!copyTo?.length) return
    if (
      copyOwn.length &&
      !window.confirm(
        `У этих кубиков уже своё оформление, оно будет заменено оформлением ${die}:\n${copyOwn.map(([d, p]) => `${d}: ${p.join(', ')}`).join('\n')}\n\nПеренести? (Отменить можно Ctrl+Z)`,
      )
    )
      return
    const values = (d: DieKind) => layoutOf(models, d, design.dice[d].shape).faces.map((f) => f.value)
    set(copyDieDesign(design, die, copyTo, values))
    flash(`Оформление ${die} перенесено: ${copyTo.join(', ')}`)
    setCopyTo(null)
  }

  const railActive = panel === 'tool' ? tool : panel

  // телефон: настройки — в выезжающей снизу панели, 3D — окошком слева сверху
  const phone = usePhone()
  const [sheet, setSheet] = useState<'tool' | 'dice' | null>(null)
  const [orbBig, setOrbBig] = useState(false)
  const [menu, setMenu] = useState(false)
  /** Нажали инструмент на телефоне: настройки открываются сразу; повторное нажатие их прячет */
  const tapTool = (id: Tool | Panel) => {
    if (railActive === id && sheet === 'tool') return setSheet(null)
    pickTool(id)
    setSheet('tool')
  }

  /* ---------- куски разметки: собираются в стол (компьютер) или в телефонный вид ---------- */
  const undoRedo = (
    <>
      <button type="button" className="dw-icon" onClick={history.undo} disabled={!history.canUndo} title="Отменить (Ctrl+Z)" aria-label="Отменить">
        <Undo2 size={17} />
      </button>
      <button type="button" className="dw-icon" onClick={history.redo} disabled={!history.canRedo} title="Повторить (Ctrl+Shift+Z)" aria-label="Повторить">
        <Redo2 size={17} />
      </button>
    </>
  )
  const fileActions = (
    <>
      <button type="button" onClick={create}>
        Новый
      </button>
      <button type="button" onClick={() => void pickDceFile().then(importFile)} title="Открыть набор из файла .dce (можно просто перетащить файл на стол)">
        Открыть .dce
      </button>
      <button type="button" onClick={exportFile} title="Скачать этот набор файлом .dce">
        Скачать .dce
      </button>
      <button type="button" onClick={() => void save()} disabled={saving}>
        Сохранить
      </button>
      <button
        type="button"
        className="dw-primary"
        onClick={() => void useAsMine()}
        disabled={saving || !user}
        title={user ? undefined : 'Войдите, чтобы бросать эти кубики'}
      >
        {designId && designId === activeId ? 'Это мои кубики' : 'Бросать эти кубики'}
      </button>
    </>
  )
  const diceChooser = (
    <>
      <div className="dw-dice" role="tablist" aria-label="Кубик набора">
        {DIE_KINDS.map((d) => {
          const own = ownDesignParts(design.dice[d])
          return (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={d === die}
              className={`${d === die ? 'is-on' : ''}${own.length ? ' has-own' : ''}`}
              title={own.length ? `У ${d} своё оформление: ${own.join(', ')}` : undefined}
              onClick={() => changeDie(d)}
            >
              <DieImage type={Number(d.slice(1)) as 4} size={30} />
              <span>{d}</span>
            </button>
          )
        })}
      </div>
      <div className="dw-left-rows">
        <ShapeSwitch design={design} die={die} admin={admin} onChange={(d) => (set(d), setFaceIndex(0))} />
        <label className="dw-inline">
          <input type="checkbox" checked={autoRotate} onChange={(e) => setAutoRotate(e.target.checked)} />
          Вращать сам
        </label>
        <label className="dw-inline">
          Свет
          <select value={stage} onChange={(e) => setStage(e.target.value as Stage)} aria-label="Свет и фон превью">
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_TITLES[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="dw-try" role="group" aria-label="Пробный бросок">
        <button type="button" onClick={() => tryRoll(`1${die}`)} title="Бросить этот кубик на стол — как в игре">
          <Dices size={15} /> Бросить {die}
        </button>
        <button type="button" onClick={() => tryRoll(DIE_KINDS.map((d) => `1${d}`))} title="Бросить весь набор">
          Весь набор
        </button>
      </div>
      <div className="dw-copy">
        <button type="button" className="dw-link" aria-expanded={!!copyTo} onClick={() => setCopyTo((c) => (c ? null : DIE_KINDS.filter((d) => d !== die)))}>
          Перенести оформление {die}…
        </button>
        {copyTo && (
          <div className="dw-copy-box">
            <p>Корпус, числа, форма, слои и слова на гранях {die} заменят оформление выбранных кубиков:</p>
            <div className="dw-copy-dice">
              {DIE_KINDS.filter((d) => d !== die).map((d) => (
                <label key={d} className={`dw-inline${ownDesignParts(design.dice[d]).length ? ' has-own' : ''}`}>
                  <input
                    type="checkbox"
                    checked={copyTo.includes(d)}
                    onChange={(e) => setCopyTo((c) => (c ? (e.target.checked ? [...c, d] : c.filter((x) => x !== d)) : c))}
                  />
                  {d}
                </label>
              ))}
            </div>
            {copyOwn.length > 0 && (
              <p className="dw-copy-warn" role="alert">
                Уже своё оформление, будет заменено:
                {copyOwn.map(([d, p]) => (
                  <span key={d}>
                    <b>{d}</b> — {p.join(', ')}
                  </span>
                ))}
              </p>
            )}
            <span className="dw-inline">
              <button type="button" className="dw-primary" disabled={!copyTo.length} onClick={copyDesign}>
                Перенести
              </button>
              <button type="button" className="dw-link" onClick={() => setCopyTo(null)}>
                Отмена
              </button>
            </span>
          </div>
        )}
      </div>
      {user && own.length > 0 && (
        <div className="dw-mine">
          <h4>Мои наборы</h4>
          <ul>
            {own.map((r) => (
              <li key={r.id} className={r.id === designId ? 'is-on' : ''}>
                <div className="dw-mine-row">
                  <button type="button" onClick={() => open(r)} aria-current={r.id === designId || undefined}>
                    <span className="dw-set-swatch" style={{ background: paintCss(r.data.body) }} />
                    {r.name}
                    {r.id === activeId && <em>бросаю</em>}
                  </button>
                  <button type="button" className="dw-icon dw-mine-icon" onClick={() => void remove(r)} title="Удалить набор" aria-label={`Удалить набор «${r.name}»`}>
                    <Trash2 size={15} />
                  </button>
                </div>
                {r.id === designId && (
                  <AccessRows rec={r} onChange={(a) => void changeAccess(r, a)}>
                    {/* закрытый набор по ссылке никому не откроется — копировать нечего */}
                    {r.visibility !== 'private' && (
                      <>
                        <dt>Ссылка</dt>
                        <dd>
                          <button type="button" className="is-act" onClick={() => void shareLink(r)}>
                            Скопировать
                          </button>
                        </dd>
                      </>
                    )}
                  </AccessRows>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
  const faceHead = (
    <div className="dw-face-head">
      {!inCore && (
        <button type="button" className="dw-icon" onClick={() => stepFace(-1)} aria-label="Предыдущая грань">
          <ChevronLeft size={18} />
        </button>
      )}
      <span className="dw-face-title">
        {inCore ? (
          'Картинка внутри'
        ) : (
          <>
            Грань {face.labels.map((l) => l.text).join(' · ')}
            <small>
              {' '}
              {orderPos + 1} из {layout.faces.length}
            </small>
          </>
        )}
      </span>
      {!inCore && (
        <button type="button" className="dw-icon" onClick={() => stepFace(1)} aria-label="Следующая грань">
          <ChevronRight size={18} />
        </button>
      )}
      <span className="dw-scope" role="radiogroup" aria-label="Рисовать на">
        {(glass ? ['face', 'die', 'set', 'core'] : ['face', 'die', 'set']).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={sc === s}
            className={sc === s ? 'is-on' : ''}
            onClick={() => (s === 'core' ? editCore() : (setScope(s as Scope), inCore && setSelected(null)))}
          >
            {phone
              ? s === 'face'
                ? 'Грань'
                : s === 'die'
                  ? `Все ${die}`
                  : s === 'set'
                    ? 'Набор'
                    : 'Внутри'
              : s === 'die'
                ? `${SCOPE_TITLES.die} ${die}`
                : SCOPE_TITLES[s as Scope]}
          </button>
        ))}
      </span>
    </div>
  )
  const board = (
    <div className="dw-board-slot">
      <div className="dw-board">
        <FaceCanvas
          design={design}
          die={die}
          face={canvasFace}
          tool={inCore && tool === 'glyph' ? 'brush' : tool}
          opts={opts}
          place={place}
          selected={selected}
          onSelect={setSelected}
          onChange={(d, commit) => set(d, commit)}
        />
        <i className="dw-clasp is-n" aria-hidden="true" />
        <i className="dw-clasp is-e" aria-hidden="true" />
        <i className="dw-clasp is-s" aria-hidden="true" />
        <i className="dw-clasp is-w" aria-hidden="true" />
      </div>
    </div>
  )
  const settings = (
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
            <button
              type="button"
              className="dw-link"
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
            </button>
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
          onSelect={(r) => (setSelected(r), setTool('select'), setPanel('tool'))}
          onToggle={(r) => set(updateLayer(design, r, (l) => ({ ...l, hidden: !l.hidden })))}
          onMove={(r, d) => set(moveLayer(design, r, d))}
          onDelete={(r) => (set(removeLayer(design, r)), setSelected(null))}
        />
      </section>
    </>
  )

  if (phone) {
    const preview = (
      <Preview3D
        models={models}
        design={design}
        die={die}
        face={faceIndex}
        autoRotate={autoRotate}
        stage={stage}
        onPickFace={(i) => (setFaceIndex(i), setSelected(null), setOrbBig(false))}
      />
    )
    return (
      <div className="dw-page is-phone">
        <header className="dw-top">
          <Link to="/me?tab=dice" className="dw-icon dw-back" aria-label="В профиль">
            <ChevronLeft size={20} />
          </Link>
          <input
            className="dw-name"
            value={design.name}
            maxLength={80}
            onChange={(e) => set({ ...design, name: e.target.value }, false)}
            onBlur={() => set(design)}
            aria-label="Название набора"
          />
          {undoRedo}
          <button type="button" className="dw-icon" onClick={() => setMenu((m) => !m)} aria-label="Ещё" aria-expanded={menu}>
            <MoreVertical size={20} />
          </button>
          {menu && (
            <>
              <div className="dw-backdrop is-clear" onClick={() => setMenu(false)} />
              <div className="dw-menu" onClick={() => setMenu(false)}>
                {fileActions}
              </div>
            </>
          )}
          {status && (
            <span className="dw-status" role="status">
              {status}
            </span>
          )}
        </header>

        <div className="dw-phone-stage">
          <div className="dw-phone-head">
            <div className={`dw-mini${orbBig ? ' is-big' : ''}`}>
              {preview}
              <button type="button" className="dw-mini-toggle" onClick={() => setOrbBig((b) => !b)} aria-label={orbBig ? 'Уменьшить кубик' : 'Кубик крупно'}>
                {orbBig ? <Minimize2 size={15} /> : <Maximize2 size={14} />}
              </button>
            </div>
            {faceHead}
          </div>
          {board}
          {orbBig && <div className="dw-backdrop" onClick={() => setOrbBig(false)} />}
        </div>

        {sheet && (
          <section className="dw-right dw-sheet" aria-label={sheet === 'dice' ? 'Кубик и наборы' : 'Настройки'}>
            <header className="dw-sheet-head">
              <i aria-hidden="true" />
              <button type="button" className="dw-icon" onClick={() => setSheet(null)} aria-label="Спрятать настройки">
                <ChevronDown size={20} />
              </button>
            </header>
            <div className="dw-right-scroll">
              {sheet === 'dice' ? (
                <section className="dw-sheet-dice">
                  <h3>Кубик</h3>
                  {diceChooser}
                </section>
              ) : (
                settings
              )}
            </div>
          </section>
        )}

        <nav className="dw-tools" aria-label="Инструменты">
          <button
            type="button"
            aria-label="Кубик и наборы"
            aria-pressed={sheet === 'dice'}
            className={`dw-tools-dice${sheet === 'dice' ? ' is-open' : ''}`}
            onClick={() => setSheet((s) => (s === 'dice' ? null : 'dice'))}
          >
            <Dices size={21} />
          </button>
          {RAIL.map((r) => {
            const Icon = r.icon
            const on = railActive === r.id
            return (
              <button
                key={r.id}
                type="button"
                aria-label={r.title}
                aria-pressed={on}
                className={`${on ? 'is-on' : ''}${on && sheet === 'tool' ? ' is-open' : ''}`}
                onClick={() => tapTool(r.id)}
              >
                <Icon size={21} />
              </button>
            )
          })}
        </nav>
      </div>
    )
  }

  return (
    <div className="dw-page">
      <header className="dw-top">
        <Link to="/me?tab=dice" className="dw-back" title="В профиль">
          <ChevronLeft size={16} /> Профиль
        </Link>
        <input
          className="dw-name"
          value={design.name}
          maxLength={80}
          onChange={(e) => set({ ...design, name: e.target.value }, false)}
          onBlur={() => set(design)}
          aria-label="Название набора"
        />
        <span className="dw-top-actions">
          {undoRedo}
          {fileActions}
        </span>
        {status && (
          <span className="dw-status" role="status">
            {status}
          </span>
        )}
      </header>

      <div className="dw-main">
        <section className="dw-left" aria-label="Кубик">
          <div className="dw-orb">
            <Preview3D
              models={models}
              design={design}
              die={die}
              face={faceIndex}
              autoRotate={autoRotate}
              stage={stage}
              onPickFace={(i) => (setFaceIndex(i), setSelected(null))}
            />
          </div>
          {diceChooser}
        </section>

        <section className="dw-center" aria-label="Грань">
          <nav className="dw-rail" aria-label="Инструменты">
            {RAIL.map((r) => {
              const Icon = r.icon
              return (
                <button
                  key={r.id}
                  type="button"
                  title={`${r.title} (${r.key})`}
                  aria-label={r.title}
                  aria-pressed={railActive === r.id}
                  className={railActive === r.id ? 'is-on' : ''}
                  onClick={() => pickTool(r.id)}
                >
                  <Icon size={20} />
                </button>
              )
            })}
          </nav>
          <div className="dw-board-area">
            {faceHead}
            {board}
          </div>
        </section>

        <aside className="dw-right" aria-label="Настройки">
          <div className="dw-right-scroll">{settings}</div>
        </aside>
      </div>
    </div>
  )
}
