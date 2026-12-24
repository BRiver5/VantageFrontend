/** По чему идут в этой точке карты: от этого зависит звук шага. Чистая функция — карта и точка в поверхность */
import { interiorAt, pointInPolygon } from '../../scene/interiors'
import { flatten, nearest } from '../../scene/spline'
import { sceneWater } from '../../scene/water'
import type { MapScene } from '../../scene/types'
import type { Pt } from '../types'

export type Surface = 'grass' | 'earth' | 'stone' | 'wood' | 'water'

/** порядок важен: «деревянный настил по камням» — дерево */
const WORDS: [Surface, RegExp][] = [
  ['wood', /wood|plank|parquet|board|дерев|доск|доща|паркет|настил|брев/i],
  ['stone', /stone|cobble|brick|tile|marble|slab|pav|rock|flagstone|dungeon|cave|камен|камн|плит|мощ|мрамор|кирпич|брусчат|булыж|скал/i],
  ['grass', /grass|leaf|leaves|moss|meadow|forest|трав|лист|мох|мша|луг|лес/i],
  ['water', /water|puddle|swamp|вод[аы]|луж|болот/i],
  ['earth', /dirt|earth|soil|sand|mud|path|road|snow|ash|gravel|земл|грунт|пес[о]?к|гряз|троп|дорог|снег|пепел/i],
]

/** ключ биома или название текстуры → поверхность; id ассета без названия — null */
export function surfaceOf(name: string | null | undefined): Surface | null {
  return (name && WORDS.find(([, re]) => re.test(name))?.[0]) || null
}

const polys = new WeakMap<object, Pt[]>()
function polyOf(x: { points: Parameters<typeof flatten>[0] }, closed: boolean): Pt[] {
  let p = polys.get(x)
  if (!p) polys.set(x, (p = flatten(x.points, closed)))
  return p
}

function wet(scene: MapScene, p: Pt): boolean {
  let on = false
  // мазки ложатся по порядку: поздний ластик сушит ранний мазок
  for (const s of sceneWater(scene.water)?.strokes ?? []) {
    const line = polyOf(s, false)
    const d = line.length > 1 ? nearest(line, p).dist : Math.hypot(line[0].x - p.x, line[0].y - p.y)
    if (d <= s.radius) on = !s.erase
  }
  return on
}

/** title — название ассета по его id, если уже известно */
export function surfaceAt(scene: MapScene | null | undefined, p: Pt, level: string | null = null, title: (ref: string) => string | null = () => null): Surface {
  if (!scene) return 'stone'
  const kind = (ref: string | null | undefined) => surfaceOf(ref) ?? (ref ? surfaceOf(title(ref)) : null)
  const here = (x: { level_id?: string | null }) => (x.level_id ?? null) === level
  const inside = interiorAt(scene, p, level)
  const room = scene.walls_art.find((w) => w.room && w.floor && here(w) && pointInPolygon(p, polyOf(w, true)))
  const floor = inside?.floor ?? room?.floor
  // тропа лежит поверх земли, верхняя — та, что рисуется последней
  const path = scene.paths
    .filter((x) => here(x) && x.opacity > 0.3)
    .sort((a, b) => b.z - a.z)
    .find((x) => {
      const line = polyOf(x, x.closed)
      return line.length > 1 && nearest(line, p).dist <= x.width / 2
    })
  if (path) return kind(path.texture) ?? 'earth'
  if (floor) return kind(floor) ?? 'stone'
  if (wet(scene, p)) return 'water'
  return kind(scene.ground.base) ?? surfaceOf(scene.biome) ?? 'grass'
}

/** миллисекунд на клетку: шаг, а не скольжение; дальний путь не затягивается */
export const stepMs = (cells: number) => Math.min(170, 2600 / Math.max(1, cells))
