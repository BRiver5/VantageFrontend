/**
 * Звуки местности у слушателя. Раз в четверть секунды: где слушатель (свой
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

export function MapSoundsPlayer({
  map,
  sounds,
  listener,
  isDm,
  listening,
  onListening,
}: {
  map: BattleMap
  sounds: readonly MapSound[]
  listener: () => Pt | null
  isDm: boolean
  listening?: boolean
  onListening?: (v: boolean) => void
}) {
  const mixer = useRef<AmbientMixer | null>(null)
  const [blocked, setBlocked] = useState(false)
  const [audible, setAudible] = useState(false)
  const [open, setOpen] = useState(false)
  const [amb, setAmb] = useState(ambienceVolume)
  const live = useRef({ map, sounds, listener })
  live.current = { map, sounds, listener }

  useEffect(() => {
    const m = new AmbientMixer()
    m.onBlocked = setBlocked
    mixer.current = m
    return () => {
      m.dispose()
      mixer.current = null
    }
  }, [])

  useEffect(() => onVolumeChange(() => setAmb(ambienceVolume())), [])

  useEffect(() => {
    const tick = () => {
      const { map: m, sounds: list, listener: where } = live.current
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
      mixer.current?.sync(levels)
      setAudible(any)
    }
    tick()
    const t = setInterval(tick, 250)
    return () => clearInterval(t)
  }, [])

  // браузер не дал звук: первый жест на странице включит
  useEffect(() => {
    if (!blocked) return
    const on = () => mixer.current?.resume()
    window.addEventListener('pointerdown', on, { once: true })
    return () => window.removeEventListener('pointerdown', on)
  }, [blocked])

  if (!audible && !isDm && !blocked) return null
  if (!sounds.length) return null
  return (
    <div className={`ly-sound${open ? ' is-open' : ''}`}>
      {blocked ? (
        <Button variant="primary" size="sm" icon={<Volume2 aria-hidden="true" />} onClick={() => mixer.current?.resume()}>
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
