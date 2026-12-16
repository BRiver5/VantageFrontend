/**
 * Колёса и всплывающие окна над холстом редактора сцены: время и погода (ПКМ по пустому), стена
 * (что встроить), дверь/окно и его библиотека, объект, обстановка помещения, пространство в стенах и пол.
 */
import { RadialMenu } from '../maps/radial/RadialMenu'
import type { BattleMap } from '../maps/types'
import type { useCalendar } from '../rooms/gm/useCalendar'
import { INTERIOR_LIGHT } from '../scene/interiors'
import { addOpening, patchOpening, removeOpening } from '../scene/openings'
import { isPlant } from '../scene/sway'
import { uid } from './batch'
import type { EditorCtx } from './editorCtx'
import type { CanvasMenusState } from './useCanvasMenus'
import { FloorPicker } from './FloorPicker'
import { ROOM_PRESETS } from './furnish'
import { bringUp, sendDown } from './layering'
import { ObjectWheel } from './ObjectWheel'
import { OpeningWheel, WallWheel } from './OpeningWheels'
import { PortalPicker } from './PortalPicker'
import { defaultPortal } from './portals'
import { RoomFillBar } from './RoomFillBar'
import { withScene } from './sceneOps'
import { forgetSpace, rejectFill, retryFill, spaceInfo, updateSpace } from './spaces'
import { SpaceWheel } from './SpaceWheel'

/** что открыто над холстом (useCanvasMenus) и время суток комнаты */
export type MenuState = CanvasMenusState & {
  cal: ReturnType<typeof useCalendar>['cal']
  setMinute: ReturnType<typeof useCalendar>['setMinute']
  patchProps: (body: Partial<BattleMap>) => Promise<void>
}

export function CanvasMenus({ E, m }: { E: EditorCtx; m: MenuState }) {
  const { map, scene, g, change, live, flash, fill } = E
  const { radial, wallMenu, openMenu, portalPop, setPortalPop, objMenu, spaceMenu, floorPop, setFloorPop, tileDrag } = m
  const { cal, setMinute, dayPreview, setDayPreview, weatherPreview, setWeatherPreview, patchProps } = m
  return (
    <>
      {radial && (
        <RadialMenu
          at={radial}
          minute={dayPreview ?? cal?.minute ?? null}
          period={dayPreview == null ? cal?.period : undefined}
          onMinute={setDayPreview}
          onCommit={(mn) =>
            void setMinute(mn).catch((err) => {
              setDayPreview(null)
              E.setError(err instanceof Error ? err.message : 'Не удалось поменять время')
            })
          }
          weather={weatherPreview ?? map.weather}
          onWeather={(w, commit) => {
            setWeatherPreview(w)
            if (commit) void patchProps({ weather: w }).finally(() => setWeatherPreview(null))
          }}
          onClose={() => E.setRadial(null)}
        />
      )}
      {wallMenu && (
        <WallWheel
          at={wallMenu}
          onAdd={(kind) => {
            const { wallId, p } = wallMenu
            const width = g ? (g.cell_px / g.feet_per_cell) * 5 : 50
            const id = uid('door')
            const sc = scene && addOpening(scene, wallId, p, kind, width, id)
            E.setWallMenu(null)
            if (!sc) return flash('Здесь не помещается: мало прямой стены или мешает другой проём')
            change((mp) => withScene(mp, () => sc))
            if (kind === 'gap') return
            E.setOpenMenu({ x: wallMenu.x, y: wallMenu.y, wallId, slotId: id })
            // настоящая дверь/окно из библиотеки, если есть (без новой точки отмены)
            void defaultPortal(kind).then(
              (asset) =>
                asset &&
                live(
                  (mp) =>
                    withScene(mp, (x) => {
                      const w = x.walls_art.find((y) => y.doors.some((d) => d.id === id))
                      return w ? patchOpening(x, w.id, id, { asset }) : x
                    }),
                  false,
                ),
            )
          }}
          onProps={() => {
            E.setSel(wallMenu.wallId)
            E.setPicked([wallMenu.wallId])
            E.setInspect(true)
            E.setWallMenu(null)
          }}
          onClose={() => E.setWallMenu(null)}
        />
      )}
      {openMenu &&
        (() => {
          const w = scene?.walls_art.find((x) => x.id === openMenu.wallId)
          const slot = w?.doors.find((x) => x.id === openMenu.slotId)
          if (!w || !slot) return null
          return (
            <OpeningWheel
              at={openMenu}
              slot={slot}
              onPatch={(patch) => change((mp) => withScene(mp, (sc) => patchOpening(sc, w.id, slot.id, patch)))}
              onRemove={() => {
                change((mp) => withScene(mp, (sc) => removeOpening(sc, w.id, slot.id)))
                E.setOpenMenu(null)
              }}
              onLibrary={() => {
                setPortalPop(openMenu)
                E.setOpenMenu(null)
              }}
              onClose={() => E.setOpenMenu(null)}
            />
          )
        })()}
      {portalPop &&
        (() => {
          const w = scene?.walls_art.find((x) => x.id === portalPop.wallId)
          const slot = w?.doors.find((x) => x.id === portalPop.slotId)
          if (!w || !slot || slot.kind === 'gap') return null
          return (
            <PortalPicker
              at={portalPop}
              kind={slot.kind}
              value={slot.asset}
              onPick={(asset) => change((mp) => withScene(mp, (sc) => patchOpening(sc, w.id, slot.id, { asset })))}
              onBack={() => {
                E.setOpenMenu(portalPop)
                setPortalPop(null)
              }}
              onClose={() => setPortalPop(null)}
            />
          )
        })()}
      {objMenu &&
        (() => {
          const o = map.objects.find((x) => x.id === objMenu.id)
          if (!o) return null
          return (
            <ObjectWheel
              key={o.id}
              at={objMenu}
              obj={o}
              plant={isPlant(`${o.name} ${o.biome_key ?? ''}`)}
              onPatch={(patch, first) => live((mp) => ({ ...mp, objects: mp.objects.map((x) => (x.id === o.id ? { ...x, ...patch } : x)) }), first)}
              onUp={() => change((mp) => bringUp(mp, o.id))}
              onDown={() => change((mp) => sendDown(mp, o.id))}
              onProps={() => {
                E.setInspect(true)
                E.setObjMenu(null)
              }}
              onClose={() => E.setObjMenu(null)}
            />
          )
        })()}
      {fill && (
        <RoomFillBar
          canvas={E.canvas}
          poly={fill.poly}
          label={`${ROOM_PRESETS.find((x) => x.id === fill.preset)?.label ?? 'Обстановка'} · ${fill.ids.length}`}
          busy={fill.busy}
          onAccept={() => E.setFill(null)}
          onReject={() => rejectFill(E)}
          onRetry={() => retryFill(E)}
        />
      )}
      {spaceMenu &&
        (() => {
          const { t } = spaceMenu
          const { info } = spaceInfo(E, t)
          return (
            <SpaceWheel
              at={spaceMenu}
              info={info}
              onFloor={() => {
                tileDrag.current = true
                setFloorPop({ x: spaceMenu.x, y: spaceMenu.y, t })
                E.setSpaceMenu(null)
              }}
              onRoof={(v) => updateSpace(E, t, v ? { roof: true, light: spaceInfo(E, t).rec?.light ?? INTERIOR_LIGHT } : { roof: false }, true)}
              onLight={(v, first) => updateSpace(E, t, { roof: true, light: v }, first)}
              onWeather={() => {
                E.setRadial({ x: spaceMenu.x, y: spaceMenu.y })
                E.setSpaceMenu(null)
              }}
              onForget={() => {
                forgetSpace(E, t)
                E.setSpaceMenu(null)
              }}
              onClose={() => E.setSpaceMenu(null)}
            />
          )
        })()}
      {floorPop &&
        (() => {
          const { t } = floorPop
          const cur = spaceInfo(E, t)
          return (
            <FloorPicker
              at={floorPop}
              value={cur.floor}
              tile={cur.tile}
              onPick={(v) => updateSpace(E, t, { floor: v }, true)}
              onTile={(v) => {
                updateSpace(E, t, { floor_tile_px: v }, tileDrag.current)
                tileDrag.current = false
              }}
              onClose={() => setFloorPop(null)}
              onRadial={() => {
                E.setSpaceMenu({ x: floorPop.x, y: floorPop.y, t })
                setFloorPop(null)
              }}
            />
          )
        })()}
    </>
  )
}
