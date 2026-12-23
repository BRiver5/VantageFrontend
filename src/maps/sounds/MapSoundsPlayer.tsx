/**
 * Звуки местности у слушателя: расставленные мастером и те, что карта издаёт сама (mapScape.ts) — дождь, ручей,
 * камин, лес, таверна с её музыкой. То, что уже звучит в атмосфере комнаты, карта не повторяет; музыка таверны
 * молчит, пока мастер ведёт свою. Открытый поверх стола редактор звучит вместо стола. Раз в четверть секунды: где слушатель (свой
 * жетон; мастер — центр камеры или точка «слушать отсюда»), громкость каждого
 * источника по расстоянию, стенам и темноте карты, умноженная на личную
 * громкость. Кнопка с регулятором «Фон карты» — когда что-то слышно.
 */
import { useEffect, useRef, useState } from 'react'
import { AudioLines, Ear, Volume2 } from 'lucide-react'
import { Button, IconButton, Slider } from '../../ui/kit'
import { pxPerFt } from '../geometry'
import type { BattleMap, Pt } from '../types'
import type { MapSound } from '../layers/types'
import { AmbientMixer } from './mixer'
import { ambienceVolume, onVolumeChange, setAmbienceVolume } from './prefs'
import { emitterVolume, mapDarkness } from './volume'
import { familiesOf, mapScape, scapeLevels, tavernVolume, type Ear as MapEar, type MapScape, type SoundFamily } from './mapScape'
import { soundUrl } from './library'
import { TavernMusic } from './tavernMusic'
import { useRoom } from '../../rooms/RoomProvider'
import { useMusic } from '../../rooms/audio/musicStore'
import { getDeviceSettings } from '../../settings/settings'

/** звучит только верхний плеер: редактор открывают поверх стола */
const players: object[] = []
/** короткие звуки поверх леса и таверны: через столько секунд */
const EXTRA_FIRST = [8, 30]
const EXTRA_EVERY = [25, 80]
const later = ([a, b]: number[]) => Date.now() + (a + Math.random() * (b - a)) * 1000

export function MapSoundsPlayer({
  map,
  sounds,
  listener,
  view,
  isDm,
  listening,
  onListening,
}: {
  map: BattleMap
  sounds: readonly MapSound[]
  listener: () => Pt | null
  /** радиус видимого на экране, px карты: мастер слышит то, на что смотрит */
  view?: () => number | null
  isDm: boolean
  listening?: boolean
  onListening?: (v: boolean) => void
}) {
  const mixer = useRef<AmbientMixer | null>(null)
  const [blocked, setBlocked] = useState(false)
  const [audible, setAudible] = useState(false)
  const [open, setOpen] = useState(false)
  const [amb, setAmb] = useState(ambienceVolume)
  const { data, roomId } = useRoom()
  const { view: music } = useMusic(roomId)
  const tavern = useRef<TavernMusic | null>(null)
  const live = useRef({ map, sounds, listener, view, layers: data?.room.audio?.layers, roomMusic: false })
  live.current = { map, sounds, listener, view, layers: data?.room.audio?.layers, roomMusic: !!music?.playing && !!music.pack_id && !music.paused_at }

  useEffect(() => {
    const m = new AmbientMixer()
    m.onBlocked = setBlocked
    mixer.current = m
    const t = new TavernMusic()
    t.onBlocked = setBlocked
    tavern.current = t
    return () => {
      m.dispose()
      t.dispose()
      mixer.current = null
      tavern.current = null
    }
  }, [])

  useEffect(() => onVolumeChange(() => setAmb(ambienceVolume())), [])

  useEffect(() => {
    const me = {}
    players.push(me)
    let scape: MapScape | null = null
    let scapeOf: BattleMap | null = null
    const extraAt = new Map<SoundFamily, number>()
    const tick = () => {
      const { map: m, sounds: list, listener: where, view: seen, layers, roomMusic } = live.current
      if (players[players.length - 1] !== me) {
        mixer.current?.sync(new Map())
        tavern.current?.set(0)
        return
      }
      const at = where()
      const personal = ambienceVolume()
      const dark = mapDarkness(m.ambient?.level)
      const ppf = pxPerFt(m.grid)
      const levels = new Map<string, { url: string; volume: number }>()
      let any = false
      for (const s of list) {
        if (!s.url) continue
        const v = emitterVolume(s, at, m.walls, ppf, dark)
        if (v > 0) any = true
        levels.set(s.id, { url: s.url, volume: v * personal })
      }
      if (scapeOf !== m) {
        scape = mapScape(m)
        scapeOf = m
      }
      const ear: MapEar | null = at && { at, view: seen?.() ?? undefined }
      const busy = familiesOf([
        ...(layers ?? []).filter((l) => !l.muted && l.volume > 0).map((l) => l.name),
        ...list.filter((s) => (levels.get(s.id)?.volume ?? 0) > 0).map((s) => s.name),
      ])
      const auto = scapeLevels(scape!, ear, m, busy)
      for (const [family, { source, volume }] of auto) {
        const url = soundUrl(source.title)
        if (!url) continue
        any = true
        // голос — по звуку, а не по источнику: два соседних костра не заводят запись заново
        levels.set(`auto:${source.title}`, { url, volume: volume * personal })
        if (!source.extras?.length) continue
        const due = extraAt.get(family)
        if (due === undefined) extraAt.set(family, later(EXTRA_FIRST))
        else if (Date.now() >= due) {
          extraAt.set(family, later(EXTRA_EVERY))
          const extra = soundUrl(source.extras[Math.floor(Math.random() * source.extras.length)])
          if (extra && personal > 0) {
            const a = new Audio(extra)
            a.volume = Math.min(1, volume * personal * 0.7)
            a.play().catch(() => undefined)
          }
        }
      }
      for (const family of [...extraAt.keys()]) if (!auto.has(family)) extraAt.delete(family)
      const inn = roomMusic ? 0 : tavernVolume(scape!, ear)
      if (inn > 0) any = true
      tavern.current?.set(inn * personal * getDeviceSettings().musicVolume)
      mixer.current?.sync(levels)
      setAudible(any)
    }
    tick()
    const t = setInterval(tick, 250)
    return () => {
      clearInterval(t)
      players.splice(players.indexOf(me), 1)
    }
  }, [])

  const unlock = () => {
    mixer.current?.resume()
    tavern.current?.unlock()
  }

  // браузер не дал звук: первый жест на странице включит
  useEffect(() => {
    if (!blocked) return
    const on = unlock
    window.addEventListener('pointerdown', on, { once: true })
    return () => window.removeEventListener('pointerdown', on)
  }, [blocked])

  if (!audible && !isDm && !blocked) return null
  if (!sounds.length && !audible && !blocked) return null
  return (
    <div className={`ly-sound${open ? ' is-open' : ''}`}>
      {blocked ? (
        <Button variant="primary" size="sm" icon={<Volume2 aria-hidden="true" />} onClick={unlock}>
          Включить звуки карты
        </Button>
      ) : (
        <IconButton
          label="Звуки местности: громкость"
          title="Звуки местности"
          on={audible}
          aria-pressed={undefined}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          <AudioLines aria-hidden="true" />
        </IconButton>
      )}
      {open && (
        <span className="ly-sound-pop">
          <Slider
            className="ly-range"
            label="Фон карты"
            showLabel
            format={null}
            min={0}
            max={1}
            step={0.05}
            value={amb}
            onChange={(v) => {
              setAmb(v)
              setAmbienceVolume(v)
            }}
          />
          {isDm && onListening && (
            <Button
              variant="quiet"
              on={!!listening}
              icon={<Ear aria-hidden="true" />}
              onClick={() => onListening(!listening)}
              title="Нажмите на карту — звук будет слышен из этой точки; иначе — из центра экрана"
            >
              {listening ? 'слушаю отсюда' : 'слушать отсюда'}
            </Button>
          )}
        </span>
      )}
    </div>
  )
}
