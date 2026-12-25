/** Что доска объявлений знает о городе: его имя, таверны и лавки, ближние города, руины и замки с карты мира. */
import type { HomebrewWorldMap, MapPinIcon } from '../../../api/homebrewTypes'
import type { QuestLocal } from '../../../api/quests'
import type { CityData } from '../../../api/worldCities'
import { mapName } from '../../../tools/quests/link'

type NearKind = QuestLocal['near'][number]['kind']

/** Метки карты мира, куда может вести задание: вид, как далеко (доля карты) и сколько самых близких */
const NEAR: { icons: Partial<Record<MapPinIcon, NearKind>>; far: number; max: number }[] = [
  { icons: { town: 'town', city: 'city', port: 'city', capital: 'capital' }, far: 0.25, max: 3 },
  { icons: { ruin: 'ruin', dungeon: 'dungeon' }, far: 0.12, max: 3 },
  { icons: { castle: 'castle' }, far: 0.12, max: 1 },
]

/** Без имени города нет и местного: задания придумают свои названия */
export function questLocal(
  data: Pick<CityData, 'name' | 'size' | 'places'>,
  map: HomebrewWorldMap | null | undefined,
  pinId: string | null,
  wealth?: QuestLocal['wealth'],
): QuestLocal | undefined {
  const pin = map?.pins.find((p) => p.id === pinId)
  const name = mapName(data.name || pin?.label || '')
  if (!name) return undefined
  const places = data.places.map((p) => ({ kind: p.kind, name: mapName(p.name) })).filter((p) => p.name)
  const near = NEAR.flatMap(({ icons, far, max }) =>
    !pin
      ? []
      : (map?.pins ?? [])
          .map((p) => ({ kind: icons[p.icon], name: mapName(p.label), id: p.id, d: Math.hypot(p.x - pin.x, p.y - pin.y) }))
          .filter((p): p is typeof p & { kind: NearKind } => !!p.kind && !!p.name && p.id !== pin.id && p.d < far)
          .sort((a, b) => a.d - b.d)
          .slice(0, max)
          .map(({ kind, name }) => ({ kind, name })),
  )
  const of = <K extends string>(kinds: readonly K[], max: number) =>
    kinds.flatMap((k) =>
      places
        .filter((p) => p.kind === k)
        .slice(0, max)
        .map((p) => ({ kind: k, name: p.name })),
    )
  return {
    home: { kind: data.size, name },
    taverns: of(['tavern'], 3).map((p) => p.name),
    spots: of(['shop', 'temple', 'library'] as const, 2),
    near,
    ...(wealth ? { wealth } : {}),
  }
}
