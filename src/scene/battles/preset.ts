/**
 * Боевая карта в «Мои карты» мастера и на стол комнаты: пресет сцены сервера (/scene-presets). Героев из примера
 * нет — в комнате свои: они ждут в углу у входа и расходятся сами. Противники и прочие NPC сразу стоят на местах,
 * засады — скрытыми: их видит только мастер, пока не откроет.
 */
import type { ScenePresetBody } from '../../maps/api'
import { cellCenter, cellOf, dist, pointInPolygon } from '../../maps/geometry'
import { groundLevel, onLevel, tokenLevel } from '../../maps/levels'
import type { BattleMap, MapToken, MapWall, Pt } from '../../maps/types'
import { exitMarks, secretStairs, stairMarks, type BattlePlan } from './plan'

/** мест для героев комнаты; не дальше скольких шагов от входа искать угол и сколько клеток держать до NPC */
const SEATS = 10
const REACH = 12
const APART = 4
const ARROWS = ['↑', '→', '↓', '←']

export const battleTag = (campaign: string, id: string) => `battle:${campaign}/${id}`

export function battlePreset(id: string, p: BattlePlan, map: BattleMap): ScenePresetBody {
  const { id: _id, room_id: _room, revision: _rev, tokens, ...rest } = map
  const party = tokens.filter((t) => t.side === 'party')
  return {
    title: p.title,
    tags: [battleTag(p.scene.campaign, id)],
    map: {
      ...rest,
      revealed: false,
      tokens: [],
      // сюда сервер ставит героев комнаты, когда карту кладут на стол
      zones: [
        ...map.zones,
        {
          id: 'start',
          name: 'старт',
          shape: {
            kind: 'cells',
            cells: seats(
              map,
              party,
              tokens.filter((t) => t.side !== 'party'),
            ),
          },
          visible_to_players: false,
          enabled: true,
          level_id: groundLevel(map),
        },
      ],
    },
    layers: { notes: notes(p, map) },
    encounters: [
      {
        group: 'npc',
        title: p.title,
        creatures: tokens.flatMap((t, i) => {
          if (t.side === 'party') return []
          const sheet = p.sheets?.[p.fighters[i][4]?.sheet ?? '']
          return [{ catalog_ref: sheet?.id ?? null, name: t.label, x: t.x, y: t.y, elevation_ft: t.elevation_ft, side: t.side ?? 'enemies', hidden: t.hidden }]
        }),
      },
    ],
  }
}

/** лестницы и выходы — метками карты: на столе комнаты своих стрелок у них нет */
function notes(p: BattlePlan, map: BattleMap): ScenePresetBody['layers']['notes'] {
  const secret = secretStairs(p)
  return (map.levels ?? []).flatMap((l) => [
    ...map.zones
      .filter((z) => z.level_id === l.id)
      .flatMap((z) =>
        stairMarks({ ...map, zones: [z] }).map((s) => ({
          ...s.at,
          label: `${s.up ? '↑' : '↓'} ${s.label}`,
          icon: 'flag' as const,
          size: 28,
          tint: '#f5d06a',
          hidden: secret.has(z.id),
          level_id: l.id,
        })),
      ),
    ...(p.exits ?? [])
      .filter((e) => e.on === l.id)
      .map((e) => ({
        ...exitMarks({ ...p, exits: [e] }, l.id, false)[0].at,
        label: `${ARROWS[Math.round(e.dir / 90) % 4]} ${e.label}`,
        icon: 'door' as const,
        size: 28,
        tint: '#6fb3ff',
        hidden: !!e.secret,
        level_id: l.id,
      })),
  ])
}

/**
 * Места героев комнаты: свободные клетки у ближайшего к входу угла карты. Туда можно дойти от входа, не проходя
 * стен и дверей, — иначе в подземелье угол оказался бы в толще скалы.
 */
function seats(map: BattleMap, party: MapToken[], npc: MapToken[]): string[] {
  const { grid } = map
  const level = groundLevel(map)
  const walls = map.walls.filter((w) => onLevel(w, level))
  const near = npc.filter((t) => tokenLevel(map, t) === level)
  const things = map.objects.filter((o) => onLevel(o, level) && (o.blocks_move || o.height_ft >= 3))
  const stairs = map.zones.filter((z) => z.stairs_to && onLevel(z, level))
  const entry = party.map((t) => cellOf(grid, t))
  // крыша, причал, улица: ждут там же, где вход, а не в пустоте между крышами и не на воде
  const floors = (map.scene?.interiors ?? []).filter((r) => onLevel(r, level))
  const floorAt = (c: Cell) => floors.findLast((r) => pointInPolygon(cellCenter(grid, ...c), r.points))?.id
  const same = new Set(entry.map(floorAt))
  const gap = (c: Cell, t: MapToken) => dist(cellCenter(grid, ...c), t) / grid.cell_px - t.size / 2
  const free = (c: Cell) => {
    const p = cellCenter(grid, ...c)
    return (
      near.every((t) => gap(c, t) >= 0.5) &&
      !things.some((o) => Math.abs(o.x - p.x) < o.w / 2 && Math.abs(o.y - p.y) < o.h / 2) &&
      !stairs.some((z) => pointInPolygon(p, z.shape.points ?? []))
    )
  }
  /** клетки, до которых доходят из from, ближние первыми */
  const walk = (from: Cell[], steps: number): Cell[] => {
    const out = from.map((c) => ({ c, n: 0 }))
    const seen = new Set(from.map(String))
    for (let i = 0; i < out.length; i++) {
      const { c, n } = out[i]
      if (n >= steps) continue
      for (const [dc, dr] of SIDES) {
        const next: Cell = [c[0] + dc, c[1] + dr]
        if (seen.has(String(next)) || next[0] < 0 || next[1] < 0 || next[0] >= grid.cols! || next[1] >= grid.rows!) continue
        if (walls.some((w) => crosses(w, cellCenter(grid, ...c), cellCenter(grid, ...next)))) continue
        seen.add(String(next))
        out.push({ c: next, n: n + 1 })
      }
    }
    return out.map((x) => x.c)
  }
  const open = walk(entry, REACH).filter(free)
  const around = open.filter((c) => same.has(floorAt(c)))
  const calm = around.filter((c) => near.every((t) => gap(c, t) >= APART))
  const pool = calm.length >= SEATS ? calm : around
  const span = (a: Cell, b: Cell) => Math.hypot(a[0] - b[0], a[1] - b[1])
  const corners = [0, grid.cols! - 1].flatMap((c) => [0, grid.rows! - 1].map((r): Cell => [c, r]))
  const corner = corners.reduce((a, b) => (span(b, entry[0]) < span(a, entry[0]) ? b : a))
  const first = pool.reduce((a, b) => (span(b, corner) < span(a, corner) ? b : a), pool[0] ?? entry[0])
  const ok = new Set(pool.map(String))
  // сначала вплотную к углу; если там тесно — остальные клетки у входа, на узкой тропе — и рядом с ней
  const cells = [...walk([first], REACH).filter((c) => ok.has(String(c))), ...pool, ...open]
  return [...new Set(cells.map(String))].slice(0, SEATS)
}

type Cell = [number, number]
const SIDES: Cell[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
]
const side = (a: Pt, b: Pt, p: Pt) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x))
const crosses = (w: MapWall, a: Pt, b: Pt) => side(a, b, w.a) !== side(a, b, w.b) && side(w.a, w.b, a) !== side(w.a, w.b, b)
