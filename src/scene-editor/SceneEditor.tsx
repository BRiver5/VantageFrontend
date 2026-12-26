/**
 * Редактор сцены (мастер, компьютер) — вместо старого конструктора. Карта рисуется живьём (WebGL-сцена
 * под MapCanvas): земля биома, пути с мостами и лестницами, объекты с тенями и ветром, стены-сплайны
 * с декором, мировой свет. Игровое (двери, окна, свет, жетоны, зоны, находки, метки, звуки, правила
 * местности, этажи, сценарий) — теми же формами, что и раньше.
 *
 * Правки копятся локально со стеком отмены и раз в пару секунд уходят на сервер (useMapDoc): пакет /edit,
 * рельеф и сцена — PATCH. Игровые стены из стен-сплайнов собирает сервер.
 *
 * Раскладка в духе BG2/NWN: холст на весь экран, слева колонка инструментов (игровое — в меню «Игровое»),
 * снизу одна полоса по смыслу — настройки активного инструмента (у «Объектов» — и лента ассетов) или
 * действия над выбранным. Свойства выбранного (двойной клик, Enter), настройки карты и мир — в плавающих
 * окнах поверх холста. Рамкой выбирается протяжкой по пустому месту; панорама — средней кнопкой или пробелом.
 *
 * Здесь — состояние редактора и раскладка. Куски: editorModel (типы, поправки карты), editorCtx (контекст
 * для обработчиков), pointerDraw / pointerPlace / pointerSelect (мышь по инструментам), placing и spaces
 * (что ставим, помещения), useSceneOverlay (наложение холста), useEditorKeys, useToolSettings, EditorHead,
 * ToolDock, CanvasMenus, PropsWindow, MapWindow.
 */
import { useCallback, useMemo, useRef, useState, type DragEvent as RDragEvent, type PointerEvent } from 'react'
import { useRoom } from '../rooms/RoomProvider'
import { clockOf, useCalendar } from '../rooms/gm/useCalendar'
import { mapAtTime } from '../scene/sun'
import { useHoldPreview } from '../maps/radial/useHoldPreview'
import { dist, snapToCorner } from '../maps/geometry'
import { LevelSwitcher } from '../maps/LevelSwitcher'
import { mapOnLevel, stampLevel } from '../maps/levels'
import { MapCanvas, type MapCanvasHandle } from '../maps/MapCanvas'
import { MapSoundsPlayer } from '../maps/sounds/MapSoundsPlayer'
import { useLayerEditor } from '../maps/layers/useLayerEditor'
import type { BattleMap, Pt } from '../maps/types'
import { defaultBiome, listBiomes } from '../scene/biome'
import { DEFAULT_WORLD, emptyScene, type MapScene } from '../scene/types'
import { ringAt } from './lightRings'
import { cornerHandlesOf } from './rotateHandle'
import { selKindOf, SEL_KINDS } from './selection'
import { WorldPanel } from './WorldPanel'
import { SCENE_ASSET_MIME, type Pick } from './pick'
import { settleNewObjects } from './layering'
import { toolTip } from './edit'
import { PlaceablesPanel } from './PlaceablesPanel'
import { sceneOf, splineKindOf, swapBiome, withScene, type SplineRef } from './sceneOps'
import { SeWindow } from './SeWindow'
import { Toolbar } from './Toolbar'
import type { Tool } from './types'
import { useMapDoc } from './useMapDoc'
import { ART_ONLY, fixCuts, kindName, rebakeRooms, selectedOf, syncGameWalls, type Drag } from './editorModel'
import type { EditorCtx } from './editorCtx'
import { draftPointer, menuPointer, pathPointer, reliefPointer, roomPointer, wallPointer, waterPointer, type PointerKind } from './pointerDraw'
import { dropPointer, objectPointer, roomFillPointer, rulesPointer } from './pointerPlace'
import { selectPointer } from './pointerSelect'
import { placePick, wheelRotate } from './placing'
import { useSceneOverlay } from './useSceneOverlay'
import { useEditorKeys } from './useEditorKeys'
import { useToolSettings } from './useToolSettings'
import { useCanvasMenus } from './useCanvasMenus'
import { useSceneBiome } from './useSceneBiome'
import { useEditActions } from './useEditActions'
import { useRoomArt } from './useRoomArt'
import { EditorHead } from './EditorHead'
import { ToolDock } from './ToolDock'
import { CanvasMenus } from './CanvasMenus'
import { PropsWindow } from './PropsWindow'
import { MapWindow, type MapSide } from './MapWindow'
import { CloseButton } from '../ui/kit'

export function SceneEditor({ mapId, onClose }: { mapId: string; onClose: () => void }) {
  const { roomId, data } = useRoom()
  const doc = useMapDoc(roomId, mapId)
  const { map, setMap, undo, redo, state, setState, error, setError, change: changeAll, save, patchProps } = doc
  const [level, setLevel] = useState<string | null>(null)
  const change = useCallback(
    (fn: (m: BattleMap) => BattleMap) => changeAll((m) => rebakeRooms(m, syncGameWalls(m, settleNewObjects(m, stampLevel(m, fixCuts(fn(m)), level))))),
    [changeAll, level],
  )
  /** карта до протяжки: при отпускании мыши перезапекаем помещения от неё (во время протяжки — дорого) */
  const liveStart = useRef<BattleMap | null>(null)
  /** правка во время протяжки: первая — со стеком отмены, дальше — без */
  const live = useCallback(
    (fn: (m: BattleMap) => BattleMap, first: boolean) => {
      if (first)
        return change((m) => {
          liveStart.current = m
          return fn(m)
        })
      setMap((m) => (m ? syncGameWalls(m, settleNewObjects(m, stampLevel(m, fixCuts(fn(m)), level))) : m))
      setState('dirty')
    },
    [change, setMap, setState, level],
  )
  // время суток комнаты: солнце, тени, темнота; preview — пока тянут ручку в круговом меню
  const { cal, setMinute } = useCalendar()
  const menus = useCanvasMenus()
  const { dayPreview, setDayPreview, weatherPreview, roomHover, fill, objMenu, outlineReady } = menus
  useHoldPreview(dayPreview, setDayPreview, cal, map?.ambient)
  const view = useMemo(() => {
    if (!map) return null
    const timed = mapAtTime(mapOnLevel(map, level), clockOf(cal, dayPreview), dayPreview != null)
    return weatherPreview ? { ...timed, weather: weatherPreview } : timed
  }, [map, level, cal, dayPreview, weatherPreview])

  const [tool, setToolRaw] = useState<Tool>('select')
  const [picked, setPicked] = useState<string[]>([])
  const sel = picked.length === 1 ? picked[0] : null
  const setSel = useCallback((id: string | null) => setPicked(id ? [id] : []), [])
  /** рамка выбора: set — заменить выбор, add — Shift, sub — Alt */
  const [box, setBox] = useState<EditorCtx['box']>(null)
  /** пробел зажат — ЛКМ двигает карту */
  const space = useRef(false)
  const lastPick = useRef<{ id: string; t: number } | null>(null)
  const [draft, setDraft] = useState<Pt[]>([])
  const [hover, setHover] = useState<Pt | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [showList, setShowList] = useState(false)
  /** окно свойств выбранного; окно настроек карты */
  const [inspect, setInspect] = useState(false)
  const [mapWin, setMapWin] = useState(false)
  const [side, setSide] = useState<MapSide>('map')
  const [eyes, setEyes] = useState<string | null>(null)
  // настройки инструментов
  const ts = useToolSettings()
  const { wallMode, wallDef, pathDef, reliefBrush, waterBrush, selRoom, obj, pick, placeRot, setPlaceRot } = ts
  const wheel = useRef({ acc: 0, at: 0 })

  const canvas = useRef<MapCanvasHandle>(null)
  const drag = useRef<Drag | null>(null)
  const toggle = useRef<{ id: string; from: Pt } | null>(null)
  const lastClick = useRef(0)
  const lay = useLayerEditor({ roomId, mapId, tool, canvas, level, onError: (t) => setError(t) })

  const flash = useCallback((t: string) => {
    setNote(t)
    setTimeout(() => setNote((n) => (n === t ? null : n)), 2600)
  }, [])
  const setTool = useCallback((t: Tool) => {
    setToolRaw(t)
    setDraft([])
    drag.current = null
  }, [])

  // набор биома сцены; для россыпи — с валунами из библиотеки
  const { biome, scatterBiome } = useSceneBiome(map?.scene?.biome ?? null, tool)

  /** старая карта из картинки: включить живую сцену (картинка останется слоем над землёй) */
  const enableScene = useCallback(async () => {
    const info = defaultBiome(await listBiomes())
    change((m) => ({ ...m, scene: { ...emptyScene(info?.id ?? 'summer'), world: { ...DEFAULT_WORLD, ...(info?.world ?? {}) } } }))
  }, [change])

  const g = map?.grid
  const k = canvas.current?.zoom() ?? 1
  const tol = 8 / k
  const snap = useCallback((p: Pt, free: boolean) => (free || !g ? { x: Math.round(p.x), y: Math.round(p.y) } : snapToCorner(g, p)), [g])

  const selSpline = useMemo<SplineRef | null>(() => {
    const kind = sel && map ? splineKindOf(map.scene, sel) : null
    return kind && sel ? { kind, id: sel } : null
  }, [sel, map])

  const { finishDraft, removeMany, duplicate } = useEditActions({
    map,
    change,
    tool,
    setTool,
    draft,
    setDraft,
    wallMode,
    wallDef,
    pathDef,
    level,
    picked,
    setPicked,
    setSel,
    setInspect,
  })

  useEditorKeys({
    map,
    view,
    setMap,
    setState,
    undo,
    redo,
    change,
    tool,
    setTool,
    picked,
    setPicked,
    setSel,
    draft,
    setDraft,
    inspect,
    setInspect,
    finishDraft,
    removeMany,
    duplicate,
    flash,
    setReliefBrush: ts.setReliefBrush,
    setWaterBrush: ts.setWaterBrush,
    selRoom,
    setSelRoom: ts.setSelRoom,
    space,
  })

  const { artOf, creatureRefs } = useRoomArt(data)

  const { cuts, zoomK, plusR, viewer, gameDraft, overlays } = useSceneOverlay({
    view,
    eyes,
    tool,
    canvas,
    drag,
    hover,
    picked,
    sel,
    selSpline,
    box,
    draft,
    wallMode,
    wallDef,
    pathDef,
    reliefBrush,
    waterBrush,
    obj,
    pick,
    placeRot,
    fill,
    roomHover,
    objMenu,
    outlineReady,
    selRoom,
    level,
  })

  if (!map || !view || !g) {
    return (
      <div className="se-shell" data-skin="scene" role="dialog" aria-label="Редактор карты">
        <p className="se-hint">{error ?? 'Открываем карту…'}</p>
        <CloseButton onClick={onClose} />
      </div>
    )
  }
  const scene: MapScene = sceneOf(map)
  const onScene = (fn: (s: MapScene) => MapScene) => change((m) => withScene(m, fn))

  const E: EditorCtx = {
    roomId,
    data,
    map,
    view,
    scene,
    g,
    level,
    k,
    zoomK,
    tol,
    plusR,
    tool,
    wallMode,
    wallDef,
    pathDef,
    reliefBrush,
    waterBrush,
    obj,
    brush: ts.brush,
    pick,
    placeRot,
    scatterSet: ts.scatterSet,
    scatterBiome,
    stamp: ts.stamp,
    stampHidden: ts.stampHidden,
    selRoom,
    roomLight: ts.roomLight,
    picked,
    sel,
    selSpline,
    box,
    draft,
    cuts,
    gameDraft,
    roomHover,
    fill,
    canvas,
    drag,
    toggle,
    lastClick,
    lastPick,
    roomProbe: menus.roomProbe,
    setTool,
    setSel,
    setPicked,
    setBox,
    setDraft,
    setHover,
    setInspect,
    setSelRoom: ts.setSelRoom,
    setRoomHover: menus.setRoomHover,
    setFill: menus.setFill,
    setRadial: menus.setRadial,
    setWallMenu: menus.setWallMenu,
    setOpenMenu: menus.setOpenMenu,
    setObjMenu: menus.setObjMenu,
    setSpaceMenu: menus.setSpaceMenu,
    setOutlineReady: menus.setOutlineReady,
    setError,
    change,
    live,
    onScene,
    flash,
    finishDraft,
    snap,
  }

  const onPointer = (kind: PointerKind, p: Pt, e: PointerEvent): boolean | void => {
    const out = onPointerTool(kind, p, e)
    // отпустили после протяжки (стену двигали, тянули точки) — перезапечь помещения
    if (kind === 'up' && liveStart.current) {
      const base = liveStart.current
      liveStart.current = null
      setMap((m) => (m ? rebakeRooms(base, m) : m))
    }
    return out
  }

  /** событие мыши — инструменту: метки и звуки слоя, ПКМ, панорама, затем активный инструмент */
  const onPointerTool = (kind: PointerKind, p: Pt, e: PointerEvent): boolean | void => {
    const free = e.shiftKey
    const layered = lay.pointer(kind, p, e)
    if (layered !== undefined) {
      if (layered && kind === 'down') setSel(null)
      return layered
    }
    if (kind === 'down' && e.button === 2) return menuPointer(E, p, e)
    // пробел или средняя кнопка — двигать карту
    if (kind === 'down' && (space.current || e.button === 1)) return false
    const d = drag.current
    if (kind === 'move')
      setHover(gameDraft || (tool === 'wall' && wallMode === 'line') ? snap(p, free) : tool === 'path' ? { x: Math.round(p.x), y: Math.round(p.y) } : p)

    if (gameDraft || (tool === 'wall' && wallMode === 'line')) return draftPointer(E, kind, p, e)
    if (tool === 'wall') return wallPointer(E, kind, p, e, d)
    if (tool === 'relief') return reliefPointer(E, kind, p, e, d)
    if (tool === 'water') return waterPointer(E, kind, p, e, d)
    if (tool === 'room') return roomPointer(E, kind, p, e)
    if (tool === 'path') return pathPointer(E, kind, p, e, d)
    if (tool === 'object' && obj.room) return roomFillPointer(E, kind, p, e)
    if (tool === 'object') return objectPointer(E, kind, p, e, d)
    if (tool === 'rules') return rulesPointer(E, kind, p, e, d)
    if (tool === 'light' || tool === 'item' || tool === 'token') return dropPointer(E, kind, p, e)
    if (tool !== 'select') return
    return selectPointer(E, kind, p, e, d)
  }

  const onDrop = (e: RDragEvent) => {
    if (lay.drop(e)) return
    const raw = e.dataTransfer.getData(SCENE_ASSET_MIME)
    if (!raw || !canvas.current) return
    e.preventDefault()
    try {
      placePick(E, JSON.parse(raw) as Pick, canvas.current.toMap(e.clientX, e.clientY), obj.snap !== e.shiftKey)
    } catch {
      /* чужое перетаскивание */
    }
  }

  const found = selectedOf(map, scene, sel, selSpline)
  const remove = (id: string) => removeMany([id])
  const selOb = tool === 'select' && sel && picked.length === 1 ? view.objects.find((o) => o.id === sel) : undefined
  const tip =
    toolTip(tool, wallMode) ??
    (tool === 'select' && !picked.length
      ? 'Клик — выбрать, протяжка по пустому — рамкой (Shift — добавить, Alt — убрать), Ctrl+A — всё, пробел — двигать карту'
      : selOb
        ? 'Углы рамки — размер (Alt — растянуть по осям, Shift — без шага), кружок — поворот, Alt+колёсико — поворот на 15°'
        : null)
  const ringHot = !!(found.light && hover && ringAt(found.light, hover, g.cell_px / g.feet_per_cell, tol * 1.5))
  const resizeHot = !!(selOb && hover && cornerHandlesOf(selOb).some((c) => dist(c, hover) <= 9 / zoomK))
  const one = picked.length === 1
  /** окно свойств: по запросу для выбранного; метки и звуки — сразу */
  const layerProps = !!(lay.note || lay.sound || lay.pendingSound)
  const propsWin = (inspect && one) || layerProps
  const selName = one && sel ? found.obj?.name || found.token?.label || found.item?.name || found.zone?.name || null : null
  const selKind = one && sel ? selKindOf(map, sel) : null
  const kindTitle = selKind ? SEL_KINDS.find((x) => x.id === selKind)!.label : 'Свойства'
  const editing = !eyes

  return (
    <div className="se-shell" data-skin="scene" data-tour="map-editor" role="dialog" aria-label={`Редактор карты: ${map.name}`}>
      <EditorHead
        map={map}
        state={state}
        save={save}
        patchProps={patchProps}
        enableScene={enableScene}
        showList={showList}
        setShowList={setShowList}
        mapWin={mapWin}
        setMapWin={setMapWin}
        onClose={onClose}
      />

      <Toolbar tool={tool} setTool={setTool} />

      <div className="se-canvas" onDragOver={(e) => (e.dataTransfer.types.includes(SCENE_ASSET_MIME) ? e.preventDefault() : lay.dragOver(e))} onDrop={onDrop}>
        <CanvasMenus E={E} m={{ ...menus, cal, setMinute, patchProps }} />
        {(map.levels?.length ?? 0) > 0 && <LevelSwitcher levels={map.levels ?? []} level={level} onLevel={setLevel} all />}
        <MapCanvas
          ref={canvas}
          map={view}
          viewer={viewer}
          artOf={artOf}
          overlays={eyes ? { ...overlays, notes: lay.overlays.notes, drawings: lay.overlays.drawings } : { ...overlays, ...lay.overlays }}
          onPointer={onPointer}
          onWheelTool={(e) => wheelRotate(E, wheel, setPlaceRot, e)}
          className={
            tool === 'select' || tool === 'world' ? (resizeHot || drag.current?.kind === 'resize' ? 'is-resize' : ringHot ? 'is-ring' : '') : 'is-drawing'
          }
        />
        <MapSoundsPlayer map={view} sounds={lay.overlays.sounds ?? []} listener={() => canvas.current?.center() ?? null} view={() => canvas.current?.seen() ?? null} isDm />
        {(error || note) && (
          <p className="se-note" role="alert">
            {error ?? note}
          </p>
        )}
        {tip && <p className="se-tip">{tip}</p>}
        {!map.scene && ART_ONLY.has(tool) && (
          <p className="se-tip is-warn">Карта из картинки — включите «Живую сцену» в шапке, чтобы рисовать землю, пути и стены.</p>
        )}
        {editing && (
          <ToolDock
            tool={tool}
            ts={ts}
            map={map}
            scene={scene}
            data={data}
            biome={biome}
            scatterBiome={scatterBiome}
            picked={picked}
            setPicked={setPicked}
            change={change}
            onScene={onScene}
            name={selName ? `${kindTitle.replace(/ы$|и$/, '')}: ${selName}` : selKind ? kindName(selKind, kindTitle) : null}
            propsOpen={propsWin}
            onProps={() => setInspect((v) => !v)}
            onDuplicate={duplicate}
            onRemove={() => removeMany(picked)}
            flash={flash}
          />
        )}

        {showList && (
          <SeWindow title="Объекты сцены" side="left" width={320} onClose={() => setShowList(false)}>
            <PlaceablesPanel
              map={map}
              picked={picked}
              setPicked={setPicked}
              change={change}
              onCenter={(p) => canvas.current?.panTo(p)}
              onOpen={(id) => {
                setPicked([id])
                setTool('select')
                setInspect(true)
              }}
              onClose={() => setShowList(false)}
            />
          </SeWindow>
        )}

        {propsWin && (
          <PropsWindow
            title={selName ?? (layerProps ? (lay.note ? 'Метка' : 'Звук') : kindName(selKind, kindTitle))}
            onClose={() => (lay.pendingSound ? lay.cancelSound() : layerProps ? lay.clear() : setInspect(false))}
            roomId={roomId}
            map={map}
            sel={sel}
            found={found}
            biome={biome}
            lay={lay}
            change={change}
            remove={remove}
          />
        )}

        {tool === 'world' && editing && (
          <SeWindow title="Мир и биом" onClose={() => setTool('select')} width={360}>
            <div className="me-props se-inspect">
              <WorldPanel
                scene={scene}
                biome={biome}
                onScene={onScene}
                onBiome={(set, keepWorld) => change((m) => swapBiome(m, set, keepWorld))}
                flash={flash}
              />
            </div>
          </SeWindow>
        )}

        {mapWin && (
          <MapWindow
            roomId={roomId}
            mapId={mapId}
            map={map}
            left={propsWin || tool === 'world'}
            onClose={() => setMapWin(false)}
            side={side}
            setSide={setSide}
            level={level}
            setLevel={setLevel}
            eyes={eyes}
            setEyes={setEyes}
            creatureRefs={creatureRefs}
            change={change}
            save={save}
            patchProps={patchProps}
            flash={flash}
            setError={setError}
          />
        )}
      </div>
    </div>
  )
}
