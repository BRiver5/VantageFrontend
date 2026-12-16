/**
 * Редактор карты мира: /homebrew/:id/map. Карта во весь экран, слева инструменты, снизу — настройки
 * инструмента или выбранного (стиль редакторов BG2/NWN, как редактор сцен).
 *
 * Кисти красят маски (суша, горы, лес, пустыня, снег, болото), шейдер строит из них берег с шумом,
 * мелководье, рельеф и цвета; значки гор и деревьев расставляются сами. Поверх — реки, дороги,
 * границы, подписи и метки, связанные со статьями мира. «Сохранить» загружает маски и готовую
 * картинку и пишет карту в данные мира.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Download, Check, Dices, Eye, Loader2, Maximize, Paintbrush, Redo2, Save, Undo2 } from 'lucide-react'

import { useAuth } from '../../../auth/AuthContext'
import {
  getHomebrew,
  type HomebrewMapLabel,
  type HomebrewMapLine,
  type HomebrewMapPin,
  type HomebrewOf,
  type HomebrewWikiPage,
  type MapLabelStyle,
  type MapPinIcon,
} from '../../../api'
import { newPartId } from '../../model'
import { worldMap } from '../worldModel'
import { PRESET_LABEL, type Preset, type Rect } from './masks'
import type { MapStyle } from './terrainGL'
import { drawVectors, LINE_LOOK, type Selection } from './vectors'
import { useAsync } from '../../../hooks/useAsync'
import { DEFAULT_BRUSH, TOOL, TOOL_GROUPS, isBrush, isLine, type LineTool, type SaveState, type Tool, type Live, type Vec } from './painterTools'
import { useMapEngine } from './useMapEngine'
import { useMapView } from './useMapView'
import { useUndoHistory } from './useUndoHistory'
import { useMapPointer } from './useMapPointer'
import { useMapKeys } from './useMapKeys'
import { useMapSave } from './useMapSave'
import { mapDock } from './mapDock'

export default function MapPainterPage() {
  const { id = '' } = useParams()
  const { user, ready: authReady } = useAuth()
  const [world, setWorld] = useState<HomebrewOf<'setting'> | null>(null)
  const [error, setError] = useState<string | null>(null)

  useAsync(
    [id],
    () => getHomebrew(id),
    (h) => {
      if (h.kind !== 'setting') setError('Это не мир — у этой записи нет карты')
      else if (!h.is_mine) setError('Рисовать карту может только автор мира')
      else setWorld(h)
    },
    () => setError('Мир не найден'),
  )

  if (authReady && !user) return <MapMessage id={id} text="Войдите, чтобы рисовать карту мира" />
  if (error) return <MapMessage id={id} text={error} />
  if (!world) {
    return (
      <div className="wm-page wm-loading">
        <Loader2 className="spin" aria-hidden="true" /> Открываю карту…
      </div>
    )
  }
  return <Painter world={world} />
}

function MapMessage({ id, text }: { id: string; text: string }) {
  return (
    <div className="wm-page wm-loading">
      <p>{text}</p>
      <Link to={`/homebrew/${id}`} className="cs-btn">
        <ArrowLeft aria-hidden="true" /> К миру
      </Link>
    </div>
  )
}

function Painter({ world }: { world: HomebrewOf<'setting'> }) {
  const navigate = useNavigate()
  const initial = useMemo(() => worldMap(world.data), [world])
  const W = initial?.width ?? 2048
  const H = initial?.height ?? 1440
  const hadUpload = !!initial?.image && !initial.layers.length

  const [tool, setTool] = useState<Tool>('land')
  const [brushes, setBrushes] = useState(DEFAULT_BRUSH)
  const [lineWidth, setLineWidth] = useState<Record<LineTool, number>>({
    river: LINE_LOOK.river.width,
    road: 1,
    border: 1,
    canyon: 1,
  })
  const [labelStyle, setLabelStyle] = useState<MapLabelStyle>('realm')
  const [pinIcon, setPinIcon] = useState<MapPinIcon>('city')
  const [erase, setErase] = useState(false)
  const [style, setStyle] = useState<MapStyle>(initial?.style ?? 'painted')
  const [seed, setSeed] = useState(initial?.seed ?? 1)
  const [roughness, setRoughness] = useState(initial?.roughness ?? 0.5)
  const [vec, setVec] = useState<Vec>(() => ({
    pins: initial?.pins ?? [],
    labels: initial?.labels ?? [],
    lines: initial?.lines ?? [],
  }))
  const [newPages, setNewPages] = useState<HomebrewWikiPage[]>([])
  const [sel, setSel] = useState<Selection>(null)
  const [save, setSave] = useState<SaveState>('clean')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [glError, setGlError] = useState<string | null>(null)
  const [blank, setBlank] = useState(true)
  const [intro, setIntro] = useState(true)
  const [zoom, setZoom] = useState(1)

  const pages = useMemo(() => [...world.data.pages, ...newPages], [world, newPages])

  // ---------- движок ----------
  const stageRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const vecCanvas = useRef<HTMLCanvasElement>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  // свежие значения для обработчиков мыши и клавиатуры
  const live = useRef<Live>({ tool, brushes, lineWidth, labelStyle, pinIcon, style, seed, roughness, vec, sel, erase })
  live.current = { tool, brushes, lineWidth, labelStyle, pinIcon, style, seed, roughness, vec, sel, erase }

  const markDirty = useCallback(() => setSave((s) => (s === 'saving' ? s : 'dirty')), [])

  const { glCanvas, glyphCanvas, masks, terrain, flush, schedule } = useMapEngine({
    W,
    H,
    initial,
    live,
    style,
    seed,
    roughness,
    ready,
    setReady,
    setGlError,
    setBlank,
    setIntro,
  })

  // векторный слой
  const pageTitle = useCallback((pid?: string | null) => (pid ? (pages.find((p) => p.id === pid)?.title ?? '') : ''), [pages])
  useEffect(() => {
    const c = vecCanvas.current
    if (!c || !ready) return
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, c.width, c.height)
    drawVectors(ctx, vec, {
      style,
      selection: sel,
      pins: true,
      pinTitle: (p) => p.label || pageTitle(p.page_id),
      draft: draftRef.current,
    })
  })

  const { view, userMoved, applyView, fit, zoomAt, toMap } = useMapView({ W, H, stageRef, worldRef, setZoom })
  const { undoN, redoN, pushUndo, changeVec, lastVecKey, doUndo, doRedo } = useUndoHistory({ masks, live, setVec, setSel, setBlank, schedule, markDirty })
  const focusDock = useRef(false)
  const { onPointerDown, onPointerMove, onPointerUp, draftRef, spaceDown } = useMapPointer({
    ready,
    W,
    H,
    stageRef,
    vecCanvas,
    cursorRef,
    masks,
    live,
    view,
    userMoved,
    applyView,
    setZoom,
    toMap,
    schedule,
    setIntro,
    setSel,
    setVec,
    setBlank,
    changeVec,
    pushUndo,
    markDirty,
    lastVecKey,
    focusDock,
    pageTitle,
  })
  const { deleteSelected, saveRef } = useMapKeys({ live, changeVec, setSel, doUndo, doRedo, spaceDown, stageRef, setBrushes, setErase, fit, zoomAt, setTool })

  // незаконченная работа — предупредить при уходе
  useEffect(() => {
    if (save !== 'dirty' && save !== 'saving') return
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [save])

  // ---------- генератор ----------
  const [genMenu, setGenMenu] = useState(false)
  const generate = (preset: Preset = 'continent') => {
    setGenMenu(false)
    const m = masks.current
    if (!m || !ready) return
    if (!blank && !window.confirm('Нарисовать новый материк поверх? Текущие кисти пропадут (можно отменить Ctrl+Z).')) return
    const full: Rect = { x0: 0, y0: 0, x1: m.w, y1: m.h }
    pushUndo({ t: 'mask', rect: full, parts: m.copyRect(full) })
    const s = Math.floor(Math.random() * 1e6) + 1
    m.generate(s, preset)
    setSeed(s)
    setBlank(false)
    setIntro(false)
    schedule({ upload: full, terrain: true, glyphs: 'all' })
    markDirty()
  }

  const { doSave, download } = useMapSave({
    W,
    H,
    world,
    newPages,
    setNewPages,
    save,
    setSave,
    setSaveError,
    masks,
    terrain,
    glCanvas,
    glyphCanvas,
    live,
    flush,
  })
  saveRef.current = () => void doSave()

  const leave = (to: string) => {
    if ((save === 'dirty' || save === 'error') && !window.confirm('Карта не сохранена. Уйти без сохранения?')) return
    navigate(to)
  }

  // ---------- выбранное ----------
  const selPin = sel?.kind === 'pin' ? vec.pins.find((x) => x.id === sel.id) : undefined
  const selLabel = sel?.kind === 'label' ? vec.labels.find((x) => x.id === sel.id) : undefined
  const selLine = sel?.kind === 'line' ? vec.lines.find((x) => x.id === sel.id) : undefined
  const dockInput = useCallback((el: HTMLInputElement | null) => {
    if (el && focusDock.current) {
      focusDock.current = false
      el.focus()
      el.select()
    }
  }, [])

  const patchPin = (p: Partial<HomebrewMapPin>, key?: string) =>
    selPin &&
    changeVec(
      (v) => ({
        ...v,
        pins: v.pins.map((x) => (x.id === selPin.id ? { ...x, ...p } : x)),
      }),
      key,
    )
  const patchLabel = (p: Partial<HomebrewMapLabel>, key?: string) =>
    selLabel &&
    changeVec(
      (v) => ({
        ...v,
        labels: v.labels.map((x) => (x.id === selLabel.id ? { ...x, ...p } : x)),
      }),
      key,
    )
  const patchLine = (p: Partial<HomebrewMapLine>, key?: string) =>
    selLine &&
    changeVec(
      (v) => ({
        ...v,
        lines: v.lines.map((x) => (x.id === selLine.id ? { ...x, ...p } : x)),
      }),
      key,
    )

  const createArticle = () => {
    if (!selPin) return
    const title = selPin.label.trim() || 'Новое место'
    const page: HomebrewWikiPage = {
      id: newPartId(),
      title,
      body: '',
      tags: [],
      category: 'place',
      parent_id: null,
    }
    setNewPages((ps) => [...ps, page])
    patchPin({ page_id: page.id, label: '' })
  }

  const brushTool = isBrush(tool) ? tool : null
  const info = TOOL[tool]

  const dock = mapDock({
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
  })

  const saveLabel =
    save === 'saving' ? (
      <>
        <Loader2 className="spin" aria-hidden="true" /> Сохраняю…
      </>
    ) : save === 'saved' ? (
      <>
        <Check aria-hidden="true" /> Сохранено
      </>
    ) : (
      <>
        <Save aria-hidden="true" /> Сохранить
      </>
    )

  return (
    <div className="wm-page">
      <div className="wm-top">
        <button type="button" className="wm-back" onClick={() => leave(`/homebrew/${world.id}/edit`)}>
          <ArrowLeft aria-hidden="true" /> {world.data.name || 'Мир'}
        </button>
        <span className="wm-title">Карта мира</span>
        <nav className="wm-style" aria-label="Стиль карты">
          {(
            [
              ['painted', 'Цветная'],
              ['parchment', 'Пергамент'],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              className={style === v ? 'is-on' : ''}
              aria-pressed={style === v}
              onClick={() => {
                setStyle(v)
                markDirty()
              }}
            >
              {l}
            </button>
          ))}
        </nav>
        <span className="wm-top-gap" />
        <button type="button" className="wm-icon" onClick={doUndo} disabled={!undoN} title="Отменить (Ctrl+Z)" aria-label="Отменить">
          <Undo2 aria-hidden="true" />
        </button>
        <button type="button" className="wm-icon" onClick={doRedo} disabled={!redoN} title="Вернуть (Ctrl+Shift+Z)" aria-label="Вернуть">
          <Redo2 aria-hidden="true" />
        </button>
        <div className="wm-menu">
          <button
            type="button"
            className="wm-btn"
            onClick={() => setGenMenu((v) => !v)}
            disabled={!ready}
            aria-expanded={genMenu}
            title="Случайная суша с горами, лесами и пустынями"
          >
            <Dices aria-hidden="true" /> Случайный мир
          </button>
          {genMenu && (
            <div className="wm-menu-list" role="menu">
              {(Object.keys(PRESET_LABEL) as Preset[]).map((p) => (
                <button key={p} type="button" role="menuitem" onClick={() => generate(p)}>
                  {PRESET_LABEL[p]}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          className="wm-icon"
          onClick={() => void download()}
          disabled={!ready}
          title="Скачать картинку карты (PNG, без меток)"
          aria-label="Скачать картинку"
        >
          <Download aria-hidden="true" />
        </button>
        <button type="button" className="wm-btn" onClick={() => leave(`/homebrew/${world.id}?w=map`)} title="Страница мира, вкладка «Карта»">
          <Eye aria-hidden="true" /> На странице мира
        </button>
        <button
          type="button"
          className={`cs-btn wm-save${save === 'dirty' ? ' is-dirty' : ''}`}
          onClick={() => void doSave()}
          disabled={!ready || save === 'saving'}
          title="Сохранить (Ctrl+S)"
        >
          {saveLabel}
        </button>
      </div>
      {saveError && (
        <p className="wm-error" role="alert">
          {saveError}
        </p>
      )}

      <div className="wm-body">
        <nav className="wm-tools" aria-label="Инструменты">
          {TOOL_GROUPS.map((g, i) => (
            <div key={i} className="wm-tool-group">
              {g.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={tool === t.id ? 'is-on' : ''}
                  aria-pressed={tool === t.id}
                  title={`${t.label} (${t.key})`}
                  aria-label={t.label}
                  onClick={() => {
                    setTool(t.id)
                    if (t.id !== 'select') setSel(null)
                  }}
                >
                  <t.icon aria-hidden="true" />
                </button>
              ))}
            </div>
          ))}
          <div className="wm-tool-group wm-tool-end">
            <button type="button" onClick={fit} title="Вся карта (0)" aria-label="Вся карта">
              <Maximize aria-hidden="true" />
            </button>
            <span className="wm-zoom">{Math.round(zoom * 100)}%</span>
          </div>
        </nav>

        <div
          ref={stageRef}
          className={`wm-stage is-${isBrush(tool) ? 'brush' : isLine(tool) || tool === 'label' || tool === 'pin' ? 'place' : 'select'}${erase && isBrush(tool) && tool !== 'land' && tool !== 'sea' && tool !== 'smooth' ? ' is-erase' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={() => cursorRef.current && (cursorRef.current.style.display = 'none')}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div ref={worldRef} className="wm-world" style={{ width: W, height: H }}>
            <canvas ref={glCanvas} width={W} height={H} />
            <canvas ref={glyphCanvas} width={W} height={H} />
            <canvas ref={vecCanvas} width={W} height={H} />
            <div ref={cursorRef} className="wm-cursor" />
          </div>
          {glError && <p className="wm-stage-msg">{glError}</p>}
          {ready && intro && blank && (
            <div className="wm-intro" onPointerDown={(e) => e.stopPropagation()}>
              <h2>С чего начать</h2>
              <p>
                Нарисуйте сушу кистью — берега сами станут неровными, у побережья появятся волны. Потом горы и леса: значки встанут сами. Реки, подписи и метки
                городов — в конце.
              </p>
              {hadUpload && <p className="wm-intro-note">У мира сейчас загруженная карта-картинка. Нарисованная заменит её, когда вы сохраните.</p>}
              <p className="wm-intro-sub">Случайный мир — потом всё можно перерисовать:</p>
              <div className="wm-presets">
                {(Object.keys(PRESET_LABEL) as Preset[]).map((p) => (
                  <button key={p} type="button" className="wm-btn" onClick={() => generate(p)}>
                    <Dices aria-hidden="true" /> {PRESET_LABEL[p]}
                  </button>
                ))}
              </div>
              <div className="wm-intro-actions">
                <button
                  type="button"
                  className="wm-btn"
                  onClick={() => {
                    setTool('land')
                    setIntro(false)
                  }}
                >
                  <Paintbrush aria-hidden="true" /> Рисовать с нуля
                </button>
              </div>
              <p className="wm-intro-keys">
                <kbd>B</kbd> суша · <kbd>W</kbd> вода · <kbd>M</kbd> горы · <kbd>F</kbd> лес · <kbd>[</kbd> <kbd>]</kbd> размер кисти · правая кнопка — стереть
                · <kbd>Пробел</kbd> — двигать карту
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="wm-dock" role="toolbar" aria-label="Настройки инструмента">
        {dock}
      </div>
    </div>
  )
}
