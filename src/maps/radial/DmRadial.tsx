/**
 * Круговое меню мастера на карте (правый клик): время суток, погода и пинг.
 * Время и погода сначала показываются предпросмотром, потом уходят на сервер.
 */
import { MapPin } from 'lucide-react'
import { patchMap } from '../api'
import type { BattleMap, Pt } from '../types'
import { RadialMenu } from './RadialMenu'
import type { useDayWeather } from './useDayWeather'

export function DmRadial({
  at,
  day,
  map,
  roomId,
  onPing,
  onNote,
  onClose,
}: {
  at: { x: number; y: number; p: Pt }
  day: ReturnType<typeof useDayWeather>
  map: BattleMap
  roomId: string
  onPing: (p: Pt) => void
  onNote: (text: string) => void
  onClose: () => void
}) {
  const { cal, setMinute, dayPreview, setDayPreview, weatherPreview, setWeatherPreview } = day
  return (
    <RadialMenu
      at={at}
      minute={dayPreview ?? cal?.minute ?? null}
      period={dayPreview == null ? cal?.period : undefined}
      onMinute={setDayPreview}
      onCommit={(m) =>
        void setMinute(m).catch(() => {
          setDayPreview(null)
          onNote('Не удалось поменять время')
        })
      }
      weather={weatherPreview ?? map.weather}
      onWeather={(w, commit) => {
        setWeatherPreview(w)
        if (!commit) return
        void patchMap(roomId, map.id, { weather: w, revision: map.revision } as Partial<BattleMap>).then(
          () => setTimeout(() => setWeatherPreview((p) => (p === w ? null : p)), 3000),
          () => {
            setWeatherPreview(null)
            onNote('Не удалось поменять погоду')
          },
        )
      }}
      extra={[
        {
          id: 'ping',
          label: 'Отметить здесь',
          icon: MapPin,
          run: () => {
            onPing(at.p)
            onClose()
          },
        },
      ]}
      onClose={onClose}
    />
  )
}
