/**
 * Звук комнаты. Плеер у всех: трек, позиция и громкость — от сервера,
 * позиция = position_sec + (сейчас − started_at), часы сверяем по
 * server_time. Смена трека — плавная. Браузер не даёт играть без жеста:
 * тогда показываем кнопку «Включить звук». Саундборд — эфемерный audio.sfx.
 *
 * Атмосфера — слои фона (src/rooms/audio): петли и случайные звуки, у всех
 * одновременно. Сохранённые атмосферы живут в аккаунте мастера.
 *
 * Личная громкость — по шинам: музыка, атмосфера, эффекты (фон карты — у карты).
 *
 * Пульт мастера (виджет дашборда «Звуки»): атмосфера, музыка, кнопки эффектов, поиск.
 */
import { useEffect, useRef, useState } from 'react'
import { AudioLines, Check, CloudRain, Compass, Link2, Link2Off, Music2, Pause, Pencil, Play, Plus, Save, Search, Shuffle, Square, Swords, Trash2, Trophy, Upload, Volume2, VolumeX, Waves, X, Zap } from 'lucide-react'
import { searchAssets, assetTitle, uploadAsset, getAttribution, type Asset, type AssetCredit } from '../maps/assets'
import type { AmbientLayer, RoomAudioState } from '../types/rooms'
import { useRoom, useRoomEvents } from './RoomProvider'
import {
  audioControl,
  createSoundMix,
  deleteSoundMix,
  getAudio,
  listMusicPacks,
  patchLayer,
  patchMusic,
  pauseMusic,
  playSfx,
  putAmbience,
  putPads,
  resumeMusic,
  startMusic,
  stopAmbience,
  stopMusic,
  updateSoundMix,
  type LayerInput,
  type SoundMix,
} from './roomsApi'
import { setDeviceSettings, useDeviceSettings, type DeviceSettings } from '../settings/settings'
import { AtmosphereEngine } from './audio/atmosphere'
import { MusicEngine } from './audio/music'
import { zoneOf } from './audio/musicMath'
import { useMusic } from './audio/musicStore'
import type { MusicPackSummary, MusicView, Pillar } from '../types/music'
import { applyMix, duckPref, playPad, setDuckPref, soundMixes, toLayerInput as toInput, toMixLayer } from './audio/actions'
import { writeSlotDrag } from '../hotbar/source'
import { patchMap } from '../maps/api'

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

/** Плеер: невидим, пока всё играет; кнопка — если браузер не дал звук */
export function RoomAudioPlayer() {
  const { data, roomId } = useRoom()
  const state = data?.room.audio
  const offset = useRef(0) // серверное время − местное, мс (атмосфера)
  const [musicBlocked, setMusicBlocked] = useState(false)
  const [atmoBlocked, setAtmoBlocked] = useState(false)
  const device = useDeviceSettings()
  const local = device.musicVolume
  const [open, setOpen] = useState(false)
  const engine = useRef<AtmosphereEngine | null>(null)
  const music = useRef<MusicEngine | null>(null)
  const { view, pack, live, store } = useMusic(roomId)
  const nextFade = useRef(1.5) // первое включение при входе — мягко

  useEffect(() => {
    const e = new AtmosphereEngine(() => Date.now() + offset.current)
    e.onBlocked = setAtmoBlocked
    engine.current = e
    const m = new MusicEngine(store.now)
    m.onBlocked = setMusicBlocked
    m.onNeedRefresh = () => void store.refresh()
    music.current = m
    return () => {
      e.dispose()
      m.dispose()
      engine.current = null
      music.current = null
    }
  }, [store])

  // сверка часов: при входе
  useEffect(() => {
    const t0 = Date.now()
    getAudio(roomId).then(
      (a) => {
        if (a.server_time) offset.current = Date.parse(a.server_time) - (t0 + Date.now()) / 2
      },
      () => undefined,
    )
  }, [roomId])

  useRoomEvents((msg) => {
    const p = msg.payload as { server_time?: string; url?: string; volume?: number; fade_sec?: number; layer_id?: string; duck?: boolean; music?: MusicView; intensity?: number; held?: boolean }
    const recent = !msg.ts || Date.now() - Date.parse(msg.ts) < 5000
    if (msg.type.startsWith('audio.') && p.server_time && recent) offset.current = Date.parse(p.server_time) - Date.now()
    if (msg.type === 'music.state') store.set(p.music, recent)
    if (msg.type === 'music.intensity' && typeof p.intensity === 'number') store.setLive(p.intensity, p.held)
    if (msg.type === 'audio.ambience' && typeof p.fade_sec === 'number') nextFade.current = p.fade_sec
    if (msg.type === 'audio.layer' && p.layer_id && typeof p.volume === 'number') engine.current?.live(p.layer_id, p.volume)
    if (msg.type === 'audio.sfx' && p.url) {
      const a = new Audio(p.url)
      a.volume = clamp01((p.volume ?? 1) * device.sfxVolume)
      a.play().catch(() => setMusicBlocked(true))
      // приглушить фон и музыку на время эффекта (длительность — когда файл скажет её сам)
      if (p.duck !== false && device.sfxVolume > 0) {
        let done = false
        const go = (sec: number) => {
          if (done) return
          done = true
          engine.current?.duck(sec)
          music.current?.duck(sec)
        }
        a.addEventListener('loadedmetadata', () => go(Number.isFinite(a.duration) ? a.duration : 1.5))
        setTimeout(() => go(1.5), 400)
      }
    }
  })

  // атмосфера: слои и громкость шины
  const layers = state?.layers
  const seed = state?.seed ?? 0
  useEffect(() => {
    engine.current?.sync(layers ?? [], seed, nextFade.current)
    nextFade.current = 3
  }, [layers, seed])
  const atmoBus = (state?.ambience_volume ?? 1) * device.atmosphereVolume
  useEffect(() => engine.current?.setBus(atmoBus), [atmoBus])

  // музыка: пакет, таймлайн, ползунок, личная громкость
  useEffect(() => music.current?.setPack(pack), [pack])
  useEffect(() => music.current?.setView(view), [view])
  useEffect(() => {
    if (live) music.current?.setLive(live.intensity, live.held)
  }, [live])
  useEffect(() => music.current?.setLocal(local), [local])

  const blocked = musicBlocked || atmoBlocked
  const unlock = () => {
    engine.current?.resume()
    music.current?.resume()
    setMusicBlocked(false)
  }

  // браузер не дал звук: первый жест на странице включит
  useEffect(() => {
    if (!blocked) return
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => window.removeEventListener('pointerdown', unlock)
  })

  const playing = !!view?.playing && !!view.pack_id && !view.paused_at
  const atmo = (layers?.length ?? 0) > 0
  if (!playing && !atmo && !blocked) return null
  const silent = (!playing || local === 0) && (!atmo || device.atmosphereVolume === 0)
  return (
    <div className={`ra-player${open ? ' is-open' : ''}`}>
      {blocked ? (
        <button type="button" className="ra-unlock" onClick={unlock}>
          <Volume2 aria-hidden="true" /> Включить звук
        </button>
      ) : (
        <>
          <button type="button" className="ra-note" onClick={() => setOpen((v) => !v)} aria-label="Звук комнаты: громкость у меня" aria-expanded={open}>
            {silent ? <VolumeX aria-hidden="true" /> : playing ? <Music2 aria-hidden="true" /> : <AudioLines aria-hidden="true" />}
          </button>
          {open && (
            <span className="ra-pop ra-pop--buses">
              {playing && <i title={view?.title}>{view?.title}</i>}
              <BusSlider label="Музыка" k="musicVolume" value={device.musicVolume} />
              <BusSlider label="Атмосфера" k="atmosphereVolume" value={device.atmosphereVolume} />
              <BusSlider label="Эффекты" k="sfxVolume" value={device.sfxVolume} />
              <SoundCredits layers={layers ?? []} />
            </span>
          )}
        </>
      )}
    </div>
  )
}

function BusSlider({ label, k, value }: { label: string; k: keyof Pick<DeviceSettings, 'musicVolume' | 'atmosphereVolume' | 'sfxVolume'>; value: number }) {
  return (
    <label className="ra-bus">
      <span>{label}</span>
      <input type="range" min={0} max={1} step={0.05} value={value} aria-label={`${label}: громкость у меня`} onChange={(e) => setDeviceSettings({ [k]: Number(e.target.value) })} />
    </label>
  )
}

/* ---------- пульт мастера ---------- */

export function SoundboardPanel() {
  const { data, roomId } = useRoom()
  const a: RoomAudioState | undefined = data?.room.audio
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<'ambience' | 'sfx'>('ambience')
  const [found, setFound] = useState<Asset[]>([])
  const [url, setUrl] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [editPads, setEditPads] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [duck, setDuck] = useState(duckPref)

  useEffect(() => {
    let on = true
    const t = setTimeout(() => {
      searchAssets({ kind, q: q.trim(), limit: 12 }).then(
        (r) => on && setFound(r.items),
        () => on && setFound([]),
      )
    }, 250)
    return () => {
      on = false
      clearTimeout(t)
    }
  }, [q, kind])

  if (!a) return null
  const run = (fn: () => Promise<unknown>) => {
    setErr(null)
    fn().catch((e) => setErr(e instanceof Error ? e.message : 'Не получилось'))
  }
  const addPad = (pad: { label?: string; asset_id?: string; url?: string }) => run(() => putPads(roomId, [...a.pads.map((p) => ({ id: p.id, label: p.label, url: p.url, icon: p.icon })), pad]))
  const layers = a.layers ?? []
  const addLayer = (layer: LayerInput) => {
    if (layer.url && layers.some((l) => l.url === layer.url)) return setErr('Этот звук уже в атмосфере')
    if (layers.length >= 12) return setErr('Не больше 12 слоёв')
    run(() => putAmbience(roomId, { layers: [...layers.map(toInput), layer], fade_sec: 2, mix_id: a.mix_id ?? null }))
  }

  return (
    <div className="ra-board">
      <AtmosphereSection roomId={roomId} audio={a} run={run} />

      <MusicSection roomId={roomId} run={run} />

      <h4 className="ra-h">
        <Zap aria-hidden="true" /> Эффекты
        <label className="ra-duck" title="На время эффекта фон и музыка у всех тише вдвое">
          <input type="checkbox" checked={duck} onChange={(e) => (setDuckPref(e.target.checked), setDuck(e.target.checked))} /> приглушать фон
        </label>
      </h4>
      <div className="ra-pads">
        {a.pads.map((p) => (
          <span key={p.id} className="ra-pad">
            <button
              type="button"
              onClick={() => run(() => playPad(roomId, p.id))}
              draggable
              onDragStart={(e) => writeSlotDrag(e.dataTransfer, { kind: 'sfx', ref: p.id, label: p.label })}
              title="Перетащите на панель быстрых действий — звук по клавише"
            >
              <Zap aria-hidden="true" /> {p.label}
            </button>
            {editPads && (
              <button type="button" className="ra-pad-x" onClick={() => run(() => putPads(roomId, a.pads.filter((x) => x.id !== p.id).map((x) => ({ id: x.id, label: x.label, url: x.url, icon: x.icon }))))} aria-label={`Убрать ${p.label}`}>
                <Trash2 aria-hidden="true" />
              </button>
            )}
          </span>
        ))}
        {a.pads.length > 0 ? (
          <button type="button" className="tb-linkbtn" onClick={() => setEditPads((v) => !v)}>
            {editPads ? 'готово' : 'править'}
          </button>
        ) : (
          <span className="tb-hint">Найдите звук ниже и нажмите «+».</span>
        )}
      </div>

      <div className="ra-find">
        <nav>
          {(
            [
              ['ambience', 'Фон'],
              ['sfx', 'Звуки'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}>
              {l}
            </button>
          ))}
          <label>
            <Search aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="таверна, гроза, ветер" aria-label="Поиск звука" />
          </label>
        </nav>
        <ul>
          {found.map((x) => (
            <li key={x.id}>
              <span title={x.attribution ?? undefined}>{assetTitle(x)}</span>
              {kind === 'sfx' && (
                <button type="button" className="sc-iconbtn" onClick={() => run(() => playSfx(roomId, { asset_id: x.id, duck }))} aria-label="Проиграть всем" title="Проиграть всем">
                  <Play aria-hidden="true" />
                </button>
              )}
              <button type="button" className="sc-iconbtn" onClick={() => addLayer({ asset_id: x.id, name: assetTitle(x), mode: kind === 'sfx' ? 'random' : 'loop' })} aria-label={kind === 'sfx' ? 'В атмосферу: случайно' : 'В атмосферу: петлёй'} title={kind === 'sfx' ? 'В атмосферу: звучит время от времени' : 'В атмосферу: звучит непрерывно'}>
                {kind === 'sfx' ? <Shuffle aria-hidden="true" /> : <Waves aria-hidden="true" />}
              </button>
              {kind === 'sfx' && (
                <button type="button" className="sc-iconbtn" onClick={() => addPad({ asset_id: x.id, label: assetTitle(x) })} aria-label="В кнопки эффектов" title="В кнопки эффектов">
                  <Plus aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
          {found.length === 0 && <li className="tb-hint">В библиотеке пока нет звуков этого вида — можно дать ссылку или загрузить файл.</li>}
        </ul>
        <form
          className="ra-url"
          onSubmit={(e) => {
            e.preventDefault()
            const u = url.trim()
            if (!/^https?:\/\//.test(u)) return setErr('Нужна ссылка на файл: https://…mp3')
            if (kind === 'sfx') addPad({ url: u })
            else addLayer({ url: u, mode: 'loop' })
            setUrl('')
          }}
        >
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="или ссылка на mp3 / ogg" aria-label="Ссылка на звук" />
          <button type="submit" className="sc-iconbtn" aria-label="Добавить">
            <Plus aria-hidden="true" />
          </button>
          {/* свой файл: в библиотеку ассетов, затем сразу в дело */}
          <label className={`sc-iconbtn ra-upload${uploading ? ' is-busy' : ''}`} title={kind === 'sfx' ? 'Загрузить звук в кнопки' : 'Загрузить слой фона'} aria-label="Загрузить файл">
            <Upload aria-hidden="true" />
            <input
              type="file"
              accept="audio/*"
              hidden
              disabled={uploading}
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                setUploading(true)
                setErr(null)
                try {
                  const asset = await uploadAsset(f, kind)
                  if (kind === 'sfx') addPad({ asset_id: asset.id, label: assetTitle(asset) })
                  else addLayer({ asset_id: asset.id, name: assetTitle(asset), mode: 'loop' })
                } catch (er) {
                  setErr(er instanceof Error ? er.message : 'Не загрузилось')
                } finally {
                  setUploading(false)
                }
              }}
            />
          </label>
        </form>
      </div>
      {err && <p className="tb-err">{err}</p>}
    </div>
  )
}

/* ---------- музыка ---------- */

const PILLARS: { key: Pillar; label: string; Icon: typeof Compass }[] = [
  { key: 'explore', label: 'Исследование', Icon: Compass },
  { key: 'combat', label: 'Бой', Icon: Swords },
  { key: 'victory', label: 'Победа', Icon: Trophy },
]
const ZONE_NAMES = ['тихо', 'спокойно', 'оживлённо', 'напряжённо', 'на пределе']

/**
 * Пульт музыки: пакет, режим (исследование / бой / победа), интенсивность, вокал, громкость для всех.
 * Ползунок интенсивности: нажали — held, тянут — live (слои у всех сразу), отпустили — переход по правилам.
 */
function MusicSection({ roomId, run }: { roomId: string; run: (fn: () => Promise<unknown>) => void }) {
  const { data } = useRoom()
  const map = data?.activeMap ?? null
  const { view, pack, live, store } = useMusic(roomId)
  const [packs, setPacks] = useState<MusicPackSummary[] | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [drag, setDrag] = useState<number | null>(null)
  const lastLive = useRef(0)

  useEffect(() => {
    listMusicPacks().then(
      (r) => setPacks(r.items),
      () => setPacks([]),
    )
  }, [])

  const act = (fn: () => Promise<unknown>) =>
    run(async () => {
      const v = await fn()
      if (v && typeof v === 'object' && 'timeline' in v) store.set(v as MusicView)
    })
  const on = !!view?.pack_id && !!view.playing
  const current = packs?.find((x) => x.id === view?.pack_id)
  const playlists = pack?.playlists ?? current?.playlists ?? []
  const zones = pack?.zones ?? current?.zones ?? [12, 38, 62, 88]
  const intensity = drag ?? live?.intensity ?? view?.intensity ?? 50
  const zone = zoneOf(zones, intensity)
  const hasVocals = !!pack?.segments.some((sg) => sg.tracks.some((t) => t.vocals || (t.variant_mode === 'switch' && t.variant_switch === 'vocals')))
  const bound = map?.audio?.soundtrack ?? null

  const pushLive = (v: number) => {
    setDrag(v)
    const now = performance.now()
    if (now - lastLive.current < LIVE_MS) return
    lastLive.current = now
    patchMusic(roomId, { intensity: v, live: true }).catch(() => undefined)
  }
  const commit = () => {
    if (drag === null) return
    const v = drag
    setDrag(null)
    act(() => patchMusic(roomId, { intensity: v, held: false }))
  }
  const bind = (on: boolean) =>
    map &&
    view?.pack_id &&
    run(() =>
      patchMap(roomId, map.id, {
        audio: {
          ...(map.audio ?? { soundtrack: null, ambience: [], soundboard: [], volume: 0.8 }),
          soundtrack: on ? { pack_id: view.pack_id!, title: view.title, pillar: view.pillar, intensity: Math.round(view.intensity), auto: true } : null,
        },
      }),
    )

  return (
    <section className="ra-music">
      <h4 className="ra-h">
        <Music2 aria-hidden="true" /> Музыка
      </h4>
      <div className="ra-now">
        <b title={current?.description || undefined}>{on ? view!.title : 'Тишина'}</b>
        {on && (
          <>
            <button type="button" className="sc-iconbtn" onClick={() => act(() => (view!.paused_at ? resumeMusic(roomId) : pauseMusic(roomId)))} aria-label={view!.paused_at ? 'Продолжить' : 'Пауза'}>
              {view!.paused_at ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
            </button>
            <button type="button" className="sc-iconbtn" onClick={() => act(() => stopMusic(roomId, 3))} aria-label="Стоп: плавно затихнет">
              <Square aria-hidden="true" />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              defaultValue={view!.volume}
              key={view!.volume}
              aria-label="Громкость музыки для всех"
              title="Громкость музыки для всех"
              onPointerUp={(e) => act(() => patchMusic(roomId, { volume: Number((e.target as HTMLInputElement).value) }))}
              onKeyUp={(e) => act(() => patchMusic(roomId, { volume: Number((e.target as HTMLInputElement).value) }))}
            />
          </>
        )}
      </div>

      {on && (
        <>
          <div className="ra-pillars" role="group" aria-label="Режим музыки">
            {PILLARS.map(({ key, label, Icon }) => {
              const avail = key === 'explore' || playlists.includes(key)
              return (
                <button
                  key={key}
                  type="button"
                  className={view!.pillar === key ? 'is-on' : ''}
                  aria-pressed={view!.pillar === key}
                  disabled={!avail}
                  title={avail ? undefined : 'В этом пакете нет такой музыки'}
                  onClick={() => act(() => patchMusic(roomId, { pillar: key }))}
                >
                  <Icon aria-hidden="true" /> {label}
                </button>
              )
            })}
          </div>
          <label className="ra-intensity">
            <span>
              Накал <b>{Math.round(intensity)}</b> · {ZONE_NAMES[Math.min(zone, ZONE_NAMES.length - 1)]}
            </span>
            <span className="ra-intensity-track">
              {zones.map((z) => (
                <i key={z} style={{ left: `${z}%` }} aria-hidden="true" />
              ))}
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={intensity}
                aria-label="Накал музыки: слои и плейлисты по зонам"
                onPointerDown={() => patchMusic(roomId, { held: true }).catch(() => undefined)}
                onChange={(e) => pushLive(Number(e.target.value))}
                onPointerUp={commit}
                onKeyUp={commit}
                onBlur={commit}
              />
            </span>
          </label>
          {hasVocals && (
            <label className="ra-duck ra-vocals">
              <input type="checkbox" checked={view!.vocals} onChange={(e) => act(() => patchMusic(roomId, { vocals: e.target.checked }))} /> вокал
            </label>
          )}
        </>
      )}

      {packs && packs.length > 0 && (choosing || !on) ? (
        <div className="ra-mixes">
          {packs.map((x) => (
            <span key={x.id} className="ra-mix">
              <button
                type="button"
                className={x.id === view?.pack_id && on ? 'is-on' : ''}
                title={x.description || undefined}
                onClick={() => {
                  setChoosing(false)
                  act(() => startMusic(roomId, { pack_id: x.id }))
                }}
              >
                {x.title}
              </button>
            </span>
          ))}
          {on && (
            <button type="button" className="tb-linkbtn" onClick={() => setChoosing(false)}>
              скрыть
            </button>
          )}
        </div>
      ) : on ? (
        <button type="button" className="tb-linkbtn" onClick={() => setChoosing(true)}>
          другая музыка
        </button>
      ) : null}
      {packs && packs.length === 0 && <p className="tb-hint">Пакетов музыки пока нет.</p>}

      {map && (bound || on) && (
        <div className="ra-bind">
          {bound ? (
            <>
              <span title="Когда карту кладут на стол, музыка включается всем сама">
                <Link2 aria-hidden="true" /> «{map.name}» звучит как «{bound.title}»
              </span>
              {(view?.pack_id !== bound.pack_id || !on) && (
                <button type="button" className="tb-linkbtn" onClick={() => act(() => startMusic(roomId, { pack_id: bound.pack_id, pillar: bound.pillar, ...(bound.intensity != null ? { intensity: bound.intensity } : {}) }))}>
                  включить
                </button>
              )}
              {on && view?.pack_id !== bound.pack_id && (
                <button type="button" className="tb-linkbtn" onClick={() => bind(true)}>
                  заменить на текущую
                </button>
              )}
              <button type="button" className="tb-linkbtn" onClick={() => bind(false)}>
                <Link2Off aria-hidden="true" /> отвязать
              </button>
            </>
          ) : (
            <button type="button" className="tb-linkbtn" onClick={() => bind(true)} title="Когда карту кладут на стол, эта музыка включится всем сама">
              <Link2 aria-hidden="true" /> привязать к карте «{map.name}»
            </button>
          )}
        </div>
      )}
    </section>
  )
}

/* ---------- атмосфера ---------- */

function AtmosphereSection({ roomId, audio: a, run }: { roomId: string; audio: RoomAudioState; run: (fn: () => Promise<unknown>) => void }) {
  const { data } = useRoom()
  const map = data?.activeMap ?? null
  const bound = map?.audio?.atmosphere ?? null
  const [mixes, setMixes] = useState<SoundMix[]>([])
  const [editMixes, setEditMixes] = useState(false)
  const [naming, setNaming] = useState<string | null>(null)
  const layers = a.layers ?? []
  const active = mixes.find((m) => m.id === a.mix_id)

  const reload = (fresh = true) => soundMixes(fresh).then(setMixes)
  useEffect(() => {
    void reload(false)
  }, [])

  const apply = (m: SoundMix) => run(() => applyMix(roomId, m))
  /** привязать звучащие слои к карте на столе: «Положить на стол» включит их всем сама */
  const bind = (on: boolean) =>
    map &&
    run(() =>
      patchMap(roomId, map.id, {
        audio: {
          ...(map.audio ?? { soundtrack: null, ambience: [], soundboard: [], volume: 0.8 }),
          atmosphere: on ? { mix_id: a.mix_id ?? null, title: active?.title ?? 'Своя атмосфера', layers: layers.map(toMixLayer), auto: true } : null,
        },
      }),
    )
  const saveNew = (title: string) =>
    run(async () => {
      const m = await createSoundMix({ title, icon: null, layers: layers.map(toMixLayer) })
      setNaming(null)
      await reload()
      await putAmbience(roomId, { layers: layers.map(toInput), fade_sec: 0, mix_id: m.id })
    })
  const saveActive = () => active && run(() => updateSoundMix(active.id, { title: active.title, icon: active.icon, layers: layers.map(toMixLayer) }).then(() => reload()))
  const putLayers = (next: AmbientLayer[], fade = 1) => run(() => putAmbience(roomId, { layers: next.map(toInput), fade_sec: fade, mix_id: a.mix_id ?? null }))

  return (
    <section className="ra-atmo">
      <h4 className="ra-h">
        <CloudRain aria-hidden="true" /> Атмосфера
        {layers.length > 0 && (
          <>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              defaultValue={a.ambience_volume ?? 1}
              key={a.ambience_volume ?? 1}
              aria-label="Громкость атмосферы для всех"
              title="Громкость атмосферы для всех"
              onPointerUp={(e) => run(() => audioControl(roomId, { action: 'ambience_volume', volume: Number((e.target as HTMLInputElement).value) }))}
              onKeyUp={(e) => run(() => audioControl(roomId, { action: 'ambience_volume', volume: Number((e.target as HTMLInputElement).value) }))}
            />
            <button type="button" className="tb-linkbtn" onClick={() => run(() => stopAmbience(roomId, 4))} title="Все слои плавно затихнут">
              тишина
            </button>
          </>
        )}
      </h4>

      {mixes.length > 0 && (
        <div className="ra-mixes">
          {mixes.map((m) => (
            <span key={m.id} className="ra-mix">
              <button
                type="button"
                className={m.id === a.mix_id ? 'is-on' : ''}
                onClick={() => apply(m)}
                title={`${m.layers.map((l) => l.name).join(', ')}\nПеретащите на панель быстрых действий — атмосфера по клавише`}
                draggable
                onDragStart={(e) => writeSlotDrag(e.dataTransfer, { kind: 'ambience', ref: m.id, label: m.title })}
              >
                {m.title}
              </button>
              {editMixes && m.mine && (
                <button
                  type="button"
                  className="ra-pad-x"
                  aria-label={`Удалить атмосферу ${m.title}`}
                  onClick={() => {
                    if (window.confirm(`Удалить атмосферу «${m.title}»?`)) run(() => deleteSoundMix(m.id).then(() => reload()))
                  }}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              )}
            </span>
          ))}
          {mixes.some((m) => m.mine) && (
            <button type="button" className="tb-linkbtn" onClick={() => setEditMixes((v) => !v)}>
              {editMixes ? 'готово' : 'править'}
            </button>
          )}
        </div>
      )}

      {layers.length > 0 ? (
        <ul className="ra-layers">
          {layers.map((l) => (
            <LayerRow
              key={l.id}
              roomId={roomId}
              layer={l}
              run={run}
              onRemove={() => putLayers(layers.filter((x) => x.id !== l.id), 2)}
            />
          ))}
        </ul>
      ) : (
        <p className="tb-hint">Тишина. Выберите атмосферу или добавьте слои из поиска ниже: «≋» — звучит непрерывно, «⤨» — время от времени.</p>
      )}

      <SoundCredits layers={layers} />

      {map && (bound || layers.length > 0) && (
        <div className="ra-bind">
          {bound ? (
            <>
              <span title="Когда карту кладут на стол, атмосфера включается всем сама">
                <Link2 aria-hidden="true" /> «{map.name}» звучит как «{bound.title}»
              </span>
              {a.mix_id !== bound.mix_id && (
                <button type="button" className="tb-linkbtn" onClick={() => run(() => putAmbience(roomId, { layers: bound.layers.map(toInput), fade_sec: 4, mix_id: bound.mix_id }))}>
                  включить
                </button>
              )}
              {layers.length > 0 && (
                <button type="button" className="tb-linkbtn" onClick={() => bind(true)} title="Привязать то, что звучит сейчас">
                  заменить на текущую
                </button>
              )}
              <button type="button" className="tb-linkbtn" onClick={() => bind(false)}>
                <Link2Off aria-hidden="true" /> отвязать
              </button>
            </>
          ) : (
            <button type="button" className="tb-linkbtn" onClick={() => bind(true)} title="Когда карту кладут на стол, эта атмосфера включится всем сама">
              <Link2 aria-hidden="true" /> привязать к карте «{map.name}»
            </button>
          )}
        </div>
      )}

      {layers.length > 0 && (
        <div className="ra-mix-save">
          {naming !== null ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (naming.trim()) saveNew(naming.trim())
              }}
            >
              <input autoFocus value={naming} maxLength={80} onChange={(e) => setNaming(e.target.value)} placeholder="Название: Таверна ночью" aria-label="Название атмосферы" />
              <button type="submit" className="sc-iconbtn" aria-label="Сохранить" disabled={!naming.trim()}>
                <Check aria-hidden="true" />
              </button>
              <button type="button" className="sc-iconbtn" aria-label="Отмена" onClick={() => setNaming(null)}>
                <X aria-hidden="true" />
              </button>
            </form>
          ) : (
            <>
              <button type="button" className="tb-linkbtn" onClick={() => setNaming('')}>
                <Save aria-hidden="true" /> сохранить как атмосферу
              </button>
              {active?.mine && (
                <button type="button" className="tb-linkbtn" onClick={saveActive}>
                  <Pencil aria-hidden="true" /> обновить «{active.title}»
                </button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  )
}

const LIVE_MS = 150

function LayerRow({ roomId, layer: l, run, onRemove }: { roomId: string; layer: AmbientLayer; run: (fn: () => Promise<unknown>) => void; onRemove: () => void }) {
  const [vol, setVol] = useState(l.volume)
  const last = useRef(0)
  const dragging = useRef(false)
  useEffect(() => {
    if (!dragging.current) setVol(l.volume)
  }, [l.volume])

  const live = (v: number) => {
    setVol(v)
    dragging.current = true
    const now = performance.now()
    if (now - last.current < LIVE_MS) return
    last.current = now
    patchLayer(roomId, l.id, { volume: v, live: true }).catch(() => undefined)
  }
  const commit = () => {
    if (!dragging.current) return
    dragging.current = false
    run(() => patchLayer(roomId, l.id, { volume: vol }))
  }
  const interval = (k: 'every_min' | 'every_max', raw: string) => {
    const v = Math.round(Number(raw))
    if (!Number.isFinite(v) || v < 1 || v === l[k]) return
    run(() => patchLayer(roomId, l.id, { [k]: Math.min(3600, v) }))
  }

  return (
    <li className={`ra-layer${l.muted ? ' is-muted' : ''}`}>
      <span className="ra-layer-kind" title={l.mode === 'loop' ? 'Звучит непрерывно' : 'Звучит время от времени'}>
        {l.mode === 'loop' ? <Waves aria-hidden="true" /> : <Shuffle aria-hidden="true" />}
      </span>
      <span className="ra-layer-name" title={l.name}>
        {l.name || l.url.split('/').pop()}
      </span>
      {l.mode === 'random' && (
        <span className="ra-every" title="Промежуток между звуками, секунды">
          <input type="number" min={1} max={3600} defaultValue={l.every_min} key={`a${l.every_min}`} aria-label="Не чаще, чем раз в … с" onBlur={(e) => interval('every_min', e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
          –
          <input type="number" min={1} max={3600} defaultValue={l.every_max} key={`b${l.every_max}`} aria-label="Не реже, чем раз в … с" onBlur={(e) => interval('every_max', e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />с
        </span>
      )}
      <input type="range" min={0} max={1} step={0.05} value={vol} aria-label={`Громкость: ${l.name}`} onChange={(e) => live(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} />
      <button type="button" className="sc-iconbtn" aria-pressed={l.muted} aria-label={l.muted ? `Включить ${l.name}` : `Заглушить ${l.name}`} onClick={() => run(() => patchLayer(roomId, l.id, { muted: !l.muted }))}>
        {l.muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      </button>
      <button type="button" className="sc-iconbtn" aria-label={`Убрать ${l.name}`} onClick={onRemove}>
        <X aria-hidden="true" />
      </button>
    </li>
  )
}

/** Авторы звучащих слоёв: CC BY и CC BY-NC-ND требуют показать их слушателям */
function SoundCredits({ layers }: { layers: readonly AmbientLayer[] }) {
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<AssetCredit[] | null>(null)
  const ids = layers.map((l) => l.asset_id).filter((x): x is string => !!x)
  const key = ids.join(',')
  useEffect(() => setList(null), [key])
  useEffect(() => {
    if (!open || list || !key) return
    getAttribution(key.split(',')).then(setList, () => setList([]))
  }, [open, list, key])
  if (!ids.length) return null
  const shown = (list ?? []).filter((c) => c.attribution)
  return (
    <div className="ra-credits">
      <button type="button" className="tb-linkbtn" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        авторы звуков
      </button>
      {open && (
        <ul>
          {list === null && <li className="tb-hint">Загружаем…</li>}
          {list !== null && shown.length === 0 && <li className="tb-hint">Свои звуки без указания авторов.</li>}
          {shown.map((c) => (
            <li key={c.id}>
              {c.attribution}
              {c.license.url && (
                <>
                  {' · '}
                  <a href={c.license.url} target="_blank" rel="noreferrer">
                    лицензия
                  </a>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
