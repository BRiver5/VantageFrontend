/** Значки меток карты мира: одни и те же контуры в редакторе (Canvas Path2D) и на странице мира (SVG) */
import type { MapPinIcon } from '../../../api'

export const PIN_ICONS: { id: MapPinIcon; label: string; path: string }[] = [
  {
    id: 'capital',
    label: 'Столица',
    path: 'M4 18h16M5 18 4 8l5 4 3-6 3 6 5-4-1 10',
  },
  {
    id: 'city',
    label: 'Город',
    path: 'M4 20V10l5-3v13M9 20V5h7v15M16 20v-9h4v9M3 20h18',
  },
  { id: 'town', label: 'Посёлок', path: 'M4 20v-9l8-6 8 6v9zM10 20v-5h4v5' },
  {
    id: 'castle',
    label: 'Крепость',
    path: 'M5 20V7h3v3h2V7h4v3h2V7h3v13zM10 20v-4a2 2 0 0 1 4 0v4',
  },
  {
    id: 'ruin',
    label: 'Руины',
    path: 'M6 20V9M10 20v-6M15 20V7l2 2M19 20v-4M3 20h18M4.5 9h3M13.5 7h3',
  },
  {
    id: 'dungeon',
    label: 'Подземелье',
    path: 'M4 20v-8a8 8 0 0 1 16 0v8M8 20v-6a4 4 0 0 1 8 0v6M3 20h18',
  },
  {
    id: 'temple',
    label: 'Храм',
    path: 'M3 9l9-5 9 5M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18',
  },
  {
    id: 'port',
    label: 'Порт',
    path: 'M12 7v13M8 10h8M5 14a7 7 0 0 0 14 0M12 3a2 2 0 1 1 0 4 2 2 0 1 1 0-4',
  },
  {
    id: 'camp',
    label: 'Лагерь',
    path: 'M3 20 12 5l9 15M12 20l-3.5-6M12 20l3.5-6M2 20h20',
  },
  {
    id: 'poi',
    label: 'Место',
    path: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z',
  },
]

export const PIN_ICON = Object.fromEntries(PIN_ICONS.map((p) => [p.id, p])) as Record<MapPinIcon, (typeof PIN_ICONS)[number]>

/** Значок метки для Leaflet divIcon */
export const pinSvg = (icon: MapPinIcon) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${(PIN_ICON[icon] ?? PIN_ICON.poi).path}"/></svg>`
