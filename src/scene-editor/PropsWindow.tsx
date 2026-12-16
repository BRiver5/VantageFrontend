/**
 * Окно свойств редактора сцены: выбранная стена-сплайн, путь, игровая стена, свет, жетон, объект,
 * находка, зона (с этажом), а также метка и звук слоя (их окно открывается сразу).
 */
import type { useLayerEditor } from '../maps/layers/useLayerEditor'
import { setLevelOf } from '../maps/levels'
import { NoteProps } from '../maps/notes/NoteProps'
import { NewSoundProps, SoundProps } from '../maps/sounds/SoundProps'
import type { BattleMap, MapLight, MapObject, MapToken, MapWall } from '../maps/types'
import type { BiomeSet } from '../scene/biome'
import type { ScenePath, SceneWall } from '../scene/types'
import type { Selected } from './editorModel'
import { ItemProps } from './ItemProps'
import { LevelField } from './LevelField'
import { LightProps } from './LightProps'
import { ObjectArtFields } from './ObjectArtFields'
import { ObjectLightFields } from './ObjectLightFields'
import { ObjectProps } from './ObjectProps'
import { updateSpline } from './sceneOps'
import { SeWindow } from './SeWindow'
import { PathProps, WallArtProps } from './SplineProps'
import { TokenProps } from './TokenProps'
import { WallProps } from './WallProps'
import { ZoneProps } from './ZoneProps'

interface PropsWindowProps {
  title: string
  onClose: () => void
  roomId: string
  map: BattleMap
  sel: string | null
  found: Selected
  biome: BiomeSet | null
  lay: ReturnType<typeof useLayerEditor>
  change: (fn: (m: BattleMap) => BattleMap) => void
  remove: (id: string) => void
}

export function PropsWindow({ title, onClose, roomId, map, sel, found, biome, lay, change, remove }: PropsWindowProps) {
  const { wall: selWall, light: selLight, token: selToken, obj: selObj, item: selItem, zone: selZone, art: selArt, path: selPath } = found
  const setWall = (patch: Partial<MapWall>) => change((m) => ({ ...m, walls: m.walls.map((w) => (w.id === sel ? { ...w, ...patch } : w)) }))
  const setLight = (patch: Partial<MapLight>) => change((m) => ({ ...m, lights: m.lights.map((l) => (l.id === sel ? { ...l, ...patch } : l)) }))
  const setToken = (patch: Partial<MapToken>) => change((m) => ({ ...m, tokens: m.tokens.map((t) => (t.id === sel ? { ...t, ...patch } : t)) }))
  const setObject = (id: string, patch: Partial<MapObject>) => change((m) => ({ ...m, objects: m.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)) }))
  return (
    <SeWindow title={title} onClose={onClose}>
      <div className="me-props se-inspect">
        {selArt && (
          <WallArtProps
            key={selArt.id}
            wall={selArt}
            biome={biome}
            levels={map.levels ?? []}
            onRemove={() => remove(selArt.id)}
            onChange={(patch) => change((m) => updateSpline(m, { kind: 'wall', id: selArt.id }, (x) => ({ ...x, ...patch }) as SceneWall))}
          />
        )}
        {selPath && (
          <PathProps
            key={selPath.id}
            path={selPath}
            biome={biome}
            levels={map.levels ?? []}
            onRemove={() => remove(selPath.id)}
            onChange={(patch) => change((m) => updateSpline(m, { kind: 'path', id: selPath.id }, (x) => ({ ...x, ...patch }) as ScenePath))}
          />
        )}
        {selWall && <WallProps wall={selWall} setWall={setWall} remove={remove} />}
        {selWall?.source_id && <p className="se-hint">Эта стена собрана из стены-сплайна: её форма и правила меняются там.</p>}
        {selLight && <LightProps light={selLight} setLight={setLight} remove={remove} tokens={map.tokens} />}
        {selToken && <TokenProps token={selToken} setToken={setToken} remove={remove} />}
        {selObj && <ObjectArtFields obj={selObj} onChange={(patch) => setObject(selObj.id, patch)} />}
        {selObj && <ObjectLightFields obj={selObj} onChange={(light) => setObject(selObj.id, { light })} />}
        {selObj && <ObjectProps key={selObj.id} obj={selObj} map={map} onChange={(patch) => setObject(selObj.id, patch)} onRemove={() => remove(selObj.id)} />}
        {selItem && (
          <ItemProps
            item={selItem}
            map={map}
            onChange={(patch) => change((m) => ({ ...m, items: m.items.map((i) => (i.id === selItem.id ? { ...i, ...patch } : i)) }))}
            onRemove={() => remove(selItem.id)}
          />
        )}
        {(selWall || selLight || selObj || selItem || selZone) && (
          <LevelField
            levels={map.levels ?? []}
            value={(selWall ?? selLight ?? selObj ?? selItem ?? selZone)?.level_id}
            onChange={(id) => change((m) => setLevelOf(m, sel, id))}
            stairs={selZone?.stairs_to}
            onStairs={selZone ? (id) => change((m) => ({ ...m, zones: m.zones.map((z) => (z.id === selZone.id ? { ...z, stairs_to: id } : z)) })) : undefined}
          />
        )}
        {selZone && (
          <ZoneProps
            key={selZone.id}
            zone={selZone}
            map={map}
            onChange={(patch) => change((m) => ({ ...m, zones: m.zones.map((z) => (z.id === selZone.id ? { ...z, ...patch } : z)) }))}
            onRemove={() => remove(selZone.id)}
          />
        )}
        {lay.note && <LevelField levels={map.levels ?? []} value={lay.note.level_id} onChange={(id) => lay.note && lay.setNote(lay.note, { level_id: id })} />}
        {lay.sound && (
          <LevelField levels={map.levels ?? []} value={lay.sound.level_id} onChange={(id) => lay.sound && lay.setSound(lay.sound, { level_id: id })} />
        )}
        {lay.note && (
          <NoteProps
            key={lay.note.id}
            roomId={roomId}
            note={lay.note}
            onChange={(patch) => lay.note && lay.setNote(lay.note, patch)}
            onRemove={() => lay.note && lay.removeNote(lay.note)}
          />
        )}
        {lay.sound && (
          <SoundProps
            key={lay.sound.id}
            sound={lay.sound}
            onChange={(patch) => lay.sound && lay.setSound(lay.sound, patch)}
            onRemove={() => lay.sound && lay.removeSound(lay.sound)}
          />
        )}
        {lay.pendingSound && <NewSoundProps onPick={(body) => void lay.addSound(body)} onCancel={lay.cancelSound} />}
      </div>
    </SeWindow>
  )
}
