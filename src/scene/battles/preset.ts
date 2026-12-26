/**
 * Боевая карта в «Мои карты» мастера и на стол комнаты: пресет сцены сервера (/scene-presets). Героев из примера
 * нет — в комнате свои. Противники и прочие NPC стоят рядом в углу своего этажа, мастер расставляет их сам.
 */
import type { ScenePresetBody } from '../../maps/api'
import { cellCenter, cellOf } from '../../maps/geometry'
import { groundLevel, tokenLevel } from '../../maps/levels'
import type { BattleMap, MapWall, Pt } from '../../maps/types'
import { exitMarks, secretStairs, stairMarks, type BattlePlan } from './plan'

/** NPC в ряду угла и сколько мест у входа для героев комнаты */
const ROW = 6
const SEATS = 10
const ARROWS = ['↑', '→', '↓', '←']

export const battleTag = (campaign: string, id: string) => `battle:${campaign}/${id}`

export function battlePreset(id: string, p: BattlePlan, map: BattleMap): ScenePresetBody {
  const { id: _id, room_id: _room, revision: _rev, tokens, ...rest } = map
  const party = tokens.filter((t) => t.side === 'party')
  const corner = cornerSeats(map, p.cols)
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
          shape: { kind: 'cells', cells: seats(map, party) },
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
          const level = tokenLevel(map, t) ?? ''
          const at = corner(level, t.size)
          const sheet = p.sheets?.[p.fighters[i][4]?.sheet ?? '']
          return [{ catalog_ref: sheet?.id ?? null, name: t.label, ...at, elevation_ft: t.elevation_ft, side: t.side ?? 'enemies' }]
        }),
      },
    ],
  }
}

/** ряды в правом верхнем углу этажа: большой жетон занимает столько клеток, сколько ему нужно */
function cornerSeats(map: BattleMap, cols: number) {
  const next: Record<string, { col: number; row: number; high: number }> = {}
  return (level: string, size: number): Pt => {
    const n = Math.max(1, Math.ceil(size))
    const at = (next[level] ??= { col: 0, row: 0, high: 0 })
    if (at.col + n > ROW) Object.assign(at, { col: 0, row: at.row + at.high, high: 0 })
    const a = cellCenter(map.grid, cols - 1 - at.col, at.row)
    const b = cellCenter(map.grid, cols - at.col - n, at.row + n - 1)
    at.col += n
    at.high = Math.max(at.high, n)
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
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

/** клетки героев из примера, потом соседние, до которых можно дойти, не проходя стен и дверей */
function seats(map: BattleMap, party: Pt[]): string[] {
  const { grid } = map
  const level = groundLevel(map)
  const walls = map.walls.filter((w) => !w.level_id || w.level_id === level)
  const out = party.map((t) => cellOf(grid, t))
  const seen = new Set(out.map(String))
  for (let i = 0; i < out.length && out.length < SEATS; i++) {
    const [c, r] = out[i]
    for (const [dc, dr] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const next: [number, number] = [c + dc, r + dr]
      if (out.length >= SEATS || seen.has(String(next)) || next[0] < 0 || next[1] < 0 || next[0] >= grid.cols! || next[1] >= grid.rows!) continue
      if (walls.some((w) => crosses(w, cellCenter(grid, c, r), cellCenter(grid, ...next)))) continue
      seen.add(String(next))
      out.push(next)
    }
  }
  return out.map(([c, r]) => `${c},${r}`)
}

const side = (a: Pt, b: Pt, p: Pt) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x))
const crosses = (w: MapWall, a: Pt, b: Pt) => side(a, b, w.a) !== side(a, b, w.b) && side(w.a, w.b, a) !== side(w.a, w.b, b)
