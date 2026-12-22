/**
 * Редактор кубиков — конструктор кубиков. Слева кубик в 3D, справа грань крупным
 * планом, на ней рисуют. Слои кладутся на одну грань, на все грани кубика или
 * на весь набор (так рисунок симметрично повторяется на всех сторонах).
 *
 * Здесь — состояние стола и раскладка (компьютер или телефон). Куски: setup (рельс, постоянные),
 * useDesignStore (хранение, файлы, ссылки), useWorkbenchKeys (клавиши), topActions, diceChooser,
 * faceHead, settingsPanel.
 */
import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronLeft, Dices, Maximize2, Minimize2, MoreVertical } from 'lucide-react'
import { Link } from 'react-router-dom'
import { baseSet } from '../design/baseSet'
import { useAuth } from '../../auth/AuthContext'
import { loadDraft } from '../design/api'
import { CORE_EXTENT, coreDisc, layoutOf, loadModels, type FaceLayout, type Models } from '../design/render'
import { isGlassy, usesHollow, type DieKind, type PatternLayer } from '../design/types'
import FaceCanvas, { type Tool, type ToolOpts } from './FaceCanvas'
import Preview3D from './Preview3D'
import { type Stage } from './stage'
import { rollDesignPreview } from '../diceControl'
import { layersAt, useHistory, withLayers, type LayerRef, type Place, type Scope, copyDieDesign, ownDesignParts } from './state'
import { writeString } from '../../lib/storage'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { DEFAULT_OPTS, PANELS, PHONE_QUERY, RAIL, STAGE_KEY, readStage, topFace, type Panel } from './setup'
import { useDesignStore } from './useDesignStore'
import { useWorkbenchKeys } from './useWorkbenchKeys'
import { FileActions, UndoRedo } from './topActions'
import { DiceChooser } from './diceChooser'
import { FaceHead } from './faceHead'
import { SettingsPanel } from './settingsPanel'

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

function Workbench({ models: initialModels }: { models: Models }) {
  const { user } = useAuth()
  const draft = useMemo(() => loadDraft(), [])
  const history = useHistory(draft?.design ?? baseSet())
  const { design, set } = history
  // полые формы грузятся, когда впервые понадобились (выбрали форму, открыли такой набор)
  const [models, setModels] = useState(initialModels)
  const needHollow = usesHollow(design) && !models.hollow
  useEffect(() => {
    if (needHollow) void loadModels(true).then(setModels, () => undefined)
  }, [needHollow])
  const [die, setDie] = useState<DieKind>('d20')
  const [faceIndex, setFaceIndex] = useState(() => topFace(models, 'd20', draft?.design ?? baseSet()))
  const [scope, setScope] = useState<Scope>('die')
  const [tool, setTool] = useState<Tool>('brush')
  const [panel, setPanel] = useState<Panel>('tool')
  const [opts, setOpts] = useState<ToolOpts>(DEFAULT_OPTS)
  const [selected, setSelected] = useState<LayerRef | null>(null)
  const [autoRotate, setAutoRotate] = useState(true)
  const [stage, setStage] = useState<Stage>(readStage)
  useEffect(() => {
    writeString(STAGE_KEY, stage)
  }, [stage])
  // перенос оформления: на какие кубики (по умолчанию — на все остальные)
  const [copyTo, setCopyTo] = useState<DieKind[] | null>(null)
  // хром и полые кубики — только у администратора (panels.tsx: ADMIN_FINISHES, ADMIN_SHAPES)
  const admin = user?.role === 'admin'
  const store = useDesignStore({ history, draftId: draft?.id ?? null, admin, setSelected })
  const { status, flash } = store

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

  const pickTool = (id: Tool | Panel) => {
    if (PANELS.has(id)) {
      setPanel(id as Panel)
      setTool('select')
    } else {
      setTool(id as Tool)
      setPanel('tool')
    }
  }
  useWorkbenchKeys({ history, selected, setSelected, pickTool, setOpts })

  const addPattern = (layer: PatternLayer) => {
    set(withLayers(design, place, [...layersAt(design, place), layer]))
    setSelected({ place, id: layer.id })
  }
  const setOptsPart = (p: Partial<ToolOpts>) => setOpts((o) => ({ ...o, ...p }))
  const changeDie = (d: DieKind) => {
    setDie(d)
    // сначала старшая грань — её узнают по кубику
    setFaceIndex(topFace(models, d, design))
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
  const phone = useMediaQuery(PHONE_QUERY)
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
  const undoRedo = <UndoRedo history={history} />
  const fileActions = <FileActions store={store} />
  const diceChooser = (
    <DiceChooser
      design={design}
      die={die}
      admin={admin}
      onDie={changeDie}
      onShape={(d) => (set(d), setFaceIndex(0))}
      autoRotate={autoRotate}
      setAutoRotate={setAutoRotate}
      stage={stage}
      setStage={setStage}
      tryRoll={tryRoll}
      copy={{ copyTo, setCopyTo, copyOwn, copyDesign }}
      store={store}
    />
  )
  const faceHead = (
    <FaceHead
      face={face}
      pos={orderPos}
      total={layout.faces.length}
      stepFace={stepFace}
      die={die}
      scope={sc}
      glass={glass}
      onScope={(s) => (s === 'core' ? editCore() : (setScope(s), inCore && setSelected(null)))}
      phone={phone}
    />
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
    <SettingsPanel
      design={design}
      set={set}
      die={die}
      face={face}
      place={place}
      panel={panel}
      tool={tool}
      opts={opts}
      setOptsPart={setOptsPart}
      selected={selected}
      setSelected={setSelected}
      pickLayer={(r) => (setSelected(r), setTool('select'), setPanel('tool'))}
      addPattern={addPattern}
      admin={admin}
      editCore={editCore}
    />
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
      <div data-skin="dice" className="dw-page is-phone">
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
    <div data-skin="dice" className="dw-page">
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
