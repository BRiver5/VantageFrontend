/**
 * Звук комнаты. Музыка — адаптивная (rooms/audio/music.ts, MusicEngine): состояние приходит
 * событием music.state (musicStore), напряжение — music.intensity; часы сверяем по server_time. Контракт —
 * vantageserver/docs/MUSIC.md. Браузер не даёт играть без жеста: тогда показываем кнопку
 * «Включить звук». Саундборд — эфемерный audio.sfx, он ненадолго приглушает музыку.
 *
 * Атмосфера — слои фона (src/rooms/audio): петли и случайные звуки, у всех
 * одновременно. Сохранённые атмосферы живут в аккаунте мастера.
 *
 * Личная громкость — по шинам: музыка, атмосфера, эффекты (фон карты — у карты).
 *
 * Пульт мастера — rooms/sound: плеер внизу стола и виджет «Звуки» на ширме.
 * У мастера своей ноты здесь нет: громкость у него на пульте.
 */
import { useEffect, useRef, useState } from 'react'
import { AudioLines, Music2, Volume2, VolumeX } from 'lucide-react'
import { getAttribution, type AssetCredit } from '../maps/assets'
import type { AmbientLayer } from '../types/rooms'
import { useRoom, useRoomEvents } from './RoomProvider'
import { getAudio } from './roomsApi'
import { setDeviceSettings, useDeviceSettings, type DeviceSettings } from '../settings/settings'
import { AtmosphereEngine } from './audio/atmosphere'
import { MusicEngine } from './audio/music'
import { useMusic } from './audio/musicStore'
import type { MusicView } from '../types/music'
import { presetOf } from './sound/presets'
import { clamp01 } from '../lib/math'
import { holdSiteMusic } from '../music/siteMusic'
import { Button, IconButton, Slider } from '../ui/kit'

/** Плеер: невидим, пока всё играет; кнопка — если браузер не дал звук */
export function RoomAudioPlayer() {
  const { data, roomId, isDm } = useRoom()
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

  // за столом играет музыка мастера, а не та, что была на сайте
  useEffect(() => holdSiteMusic(), [])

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
    const p = msg.payload as {
      server_time?: string
      url?: string
      volume?: number
      fade_sec?: number
      layer_id?: string
      duck?: boolean
      music?: MusicView
      intensity?: number
      held?: boolean
    }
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
  if (isDm && !blocked) return null
  return (
    <div className={`ra-player${open ? ' is-open' : ''}`}>
      {blocked ? (
        <Button className="ra-unlock" icon={<Volume2 aria-hidden="true" />} onClick={unlock}>
          Включить звук
        </Button>
      ) : (
        <>
          <IconButton
            shape="hex"
            className="ra-note"
            label="Звук комнаты: громкость у меня"
            title={undefined}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {silent ? <VolumeX aria-hidden="true" /> : playing ? <Music2 aria-hidden="true" /> : <AudioLines aria-hidden="true" />}
          </IconButton>
          {open && (
            <span className="ra-pop ra-pop--buses">
              {playing && view && <i>{presetOf(view).title}</i>}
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
      <Slider min={0} max={1} step={0.05} value={value} format={null} label={`${label}: громкость у меня`} onChange={(v) => setDeviceSettings({ [k]: v })} />
    </label>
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
      <Button variant="quiet" size="sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        авторы звуков
      </Button>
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
