/** Боковая панель без выбора: вкладки «Карта» (фон, сетка, свет, правила, глазами игрока) и «Сценарий» */
import { Eye, ImagePlus } from 'lucide-react'
import { uploadMedia } from '../api'
import { fireTrigger } from '../maps/api'
import type { BattleMap } from '../maps/types'
import { errText, uid } from './batch'
import { GridFields } from './GridFields'
import { gridFit } from '../maps/hex'
import { imageFileSize } from '../lib/image'
import { SpawnsPanel } from './SpawnsPanel'
import { TriggersPanel } from './TriggersPanel'
import { WeatherFields } from './WeatherFields'
import type { Change, PatchProps } from './types'
import { Checkbox, Select, Tabs, buttonClass } from '../ui/kit'
import { Pick } from './fields'

type Props = {
  map: BattleMap
  roomId: string
  mapId: string
  side: 'map' | 'script'
  setSide: (s: 'map' | 'script') => void
  eyes: string | null
  setEyes: (id: string | null) => void
  creatureRefs: { ref: string; name: string }[]
  change: Change
  save: () => Promise<void>
  patchProps: PatchProps
  flash: (t: string) => void
  setError: (e: string | null) => void
  /** свои вкладки «Карта / Сценарий»; false — вкладки снаружи */
  tabs?: boolean
}

export function SidePanel({ map, roomId, mapId, side, setSide, eyes, setEyes, creatureRefs, change, save, patchProps, flash, setError, tabs = true }: Props) {
  const g = map.grid
  const bg = map.layers.find((l) => l.kind === 'background')
  const heroTokens = map.tokens.filter((t) => t.character_id)
  return (
    <>
      {tabs && (
        <Tabs
          className="me-tabs is-top"
          label="Карта и сценарий"
          value={side}
          onChange={setSide}
          options={[
            { value: 'map', label: 'Карта' },
            {
              value: 'script',
              label: (
                <>
                  Сценарий
                  {(map.triggers?.length ?? 0) + (map.spawns?.length ?? 0) > 0 && <small>{(map.triggers?.length ?? 0) + (map.spawns?.length ?? 0)}</small>}
                </>
              ),
            },
          ]}
        />
      )}
      {side === 'script' ? (
        <>
          <TriggersPanel
            map={map}
            onChange={(triggers) => change((m) => ({ ...m, triggers }))}
            onFire={(id) => {
              void save()
                .then(() => fireTrigger(roomId, mapId, id))
                .then(
                  () => flash('Триггер запущен'),
                  (e) => setError(errText(e)),
                )
            }}
          />
          <SpawnsPanel map={map} creatures={creatureRefs} onChange={(spawns) => change((m) => ({ ...m, spawns }))} />
        </>
      ) : (
        <>
          <section>
            <h3>Фон</h3>
            <label className={buttonClass({ variant: 'frame', size: 'sm' })}>
              <ImagePlus aria-hidden="true" /> {bg ? 'Заменить картинку' : 'Загрузить картинку'}
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  try {
                    const [{ url }, size] = await Promise.all([uploadMedia(f), imageFileSize(f)])
                    const layer = {
                      id: bg?.id ?? uid('bg'),
                      image_url: url,
                      x: 0,
                      y: 0,
                      w: size.w,
                      h: size.h,
                      rotation: 0,
                      z: 0,
                      kind: 'background' as const,
                      opacity: 1,
                    }
                    change((m) => ({ ...m, layers: [...m.layers.filter((l) => l.id !== layer.id), layer] }))
                    await patchProps({ grid: { ...g, ...gridFit(g, size.w, size.h) } })
                  } catch (err) {
                    setError(errText(err))
                  } finally {
                    e.target.value = ''
                  }
                }}
              />
            </label>
          </section>
          <section>
            <h3>Сетка</h3>
            <GridFields grid={g} onChange={(grid) => void patchProps({ grid })} />
          </section>
          <section>
            <h3>Свет и туман</h3>
            <Pick<BattleMap['ambient']['level']>
              label="Освещение"
              value={map.ambient.level}
              options={[
                { value: 'bright', label: 'яркое' },
                { value: 'dim', label: 'сумерки' },
                { value: 'dark', label: 'темнота' },
              ]}
              onChange={(level) => void patchProps({ ambient: { ...map.ambient, level } })}
            />
            <Pick<BattleMap['fog']['mode']>
              label="Туман"
              value={map.fog.mode}
              options={[
                { value: 'off', label: 'нет' },
                { value: 'dynamic', label: 'по обзору героев' },
              ]}
              onChange={(mode) => void patchProps({ fog: { ...map.fog, mode } })}
            />
            {map.fog.mode !== 'off' && (
              <>
                <Checkbox checked={map.fog.shared_party_vision} onChange={(v) => void patchProps({ fog: { ...map.fog, shared_party_vision: v } })}>
                  общий обзор отряда
                </Checkbox>
                <Checkbox
                  checked={map.fog.honest}
                  onChange={(v) => void patchProps({ fog: { ...map.fog, honest: v } })}
                  title="Сервер не присылает игроку то, чего его герой не видит"
                >
                  честный туман
                </Checkbox>
                {!map.fog.honest && <p className="tb-hint">Туман на клиенте: скрытое лишь не нарисовано.</p>}
              </>
            )}
          </section>
          <section>
            <h3>Погода</h3>
            <WeatherFields weather={map.weather} onChange={(weather) => void patchProps({ weather })} />
          </section>
          <section>
            <h3>Правила</h3>
            <Pick
              label="Поднять предмет в бою"
              value={map.rules?.pickup_costs ?? 'object'}
              options={[
                { value: 'object', label: 'свободно' },
                { value: 'bonus', label: 'бонусное действие' },
                { value: 'action', label: 'действие' },
              ]}
              onChange={(v) => void patchProps({ rules: { high_ground_advantage: map.rules?.high_ground_advantage ?? false, ...map.rules, pickup_costs: v } })}
            />
            <Checkbox
              checked={!!map.rules?.high_ground_advantage}
              onChange={(v) => void patchProps({ rules: { pickup_costs: 'object', ...map.rules, high_ground_advantage: v } })}
              title="Домашнее правило: кто выше цели на заданную высоту, атакует с преимуществом (рукопашная — по соседу внизу, дальняя — на любой дистанции)"
            >
              высота даёт преимущество
            </Checkbox>
            {map.rules?.high_ground_advantage && (
              <Pick
                label="Выше цели хотя бы на, фт"
                value={String(map.rules.high_ground_min_ft ?? 10)}
                options={[5, 10, 15, 20].map((n) => ({ value: String(n), label: String(n) }))}
                onChange={(v) => void patchProps({ rules: { ...map.rules!, high_ground_min_ft: Number(v) } })}
              />
            )}
          </section>
          {heroTokens.length > 0 && (
            <section>
              <h3>
                <Eye aria-hidden="true" /> Глазами игрока
              </h3>
              <Select
                size="sm"
                className="se-wide"
                label="Чьими глазами смотреть"
                placeholder="мастер"
                value={eyes ?? ''}
                options={[{ value: '', label: 'мастер' }, ...heroTokens.map((t) => ({ value: t.id, label: t.label }))]}
                onChange={(v) => setEyes(v || null)}
              />
            </section>
          )}
        </>
      )}
    </>
  )
}
