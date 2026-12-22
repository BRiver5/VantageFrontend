/**
 * Этажи карты в конструкторе: добавить, переименовать, высоты [низ, верх),
 * поднять или опустить (этажи меняются диапазонами высот), удалить, своя
 * подложка. Сохраняются сразу (PATCH levels), не пакетом /edit.
 */
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { nextLevel, sortedLevels } from '../maps/levels'
import type { BattleMap, MapLevel } from '../maps/types'
import { uid } from './batch'
import { Button, IconButton, TextField } from '../ui/kit'

type Props = {
  map: BattleMap
  current: string | null
  onCurrent: (id: string | null) => void
  /** новый список этажей; removed — удалённый этаж (вещи с него — на все этажи) */
  onLevels: (levels: MapLevel[], removed?: string) => void
  flash: (t: string) => void
}

export function LevelsPanel({ map, current, onCurrent, onLevels, flash }: Props) {
  const levels = map.levels ?? []
  // сверху вниз, как этажи дома
  const list = sortedLevels(levels).reverse()
  const put = (id: string, patch: Partial<MapLevel>) => {
    const next = levels.map((l) => (l.id === id ? { ...l, ...patch } : l))
    const bad = next.find((l) => !(l.top_ft > l.bottom_ft))
    if (bad) return flash('Верх этажа должен быть выше низа')
    onLevels(next)
  }
  /** поменять местами диапазоны высот с соседом сверху (dir −1) или снизу (+1) */
  const swap = (i: number, dir: -1 | 1) => {
    const a = list[i]
    const b = list[i + dir]
    if (!a || !b) return
    onLevels(
      levels.map((l) =>
        l.id === a.id ? { ...l, bottom_ft: b.bottom_ft, top_ft: b.top_ft } : l.id === b.id ? { ...l, bottom_ft: a.bottom_ft, top_ft: a.top_ft } : l,
      ),
    )
  }
  const background = (l: MapLevel, url: string) => {
    const g = map.grid
    put(l.id, {
      background: url
        ? {
            id: l.background?.id ?? uid('bg'),
            image_url: url,
            x: g.offset_x,
            y: g.offset_y,
            w: g.cols * g.cell_px,
            h: g.rows * g.cell_px,
            rotation: 0,
            z: -1000,
            kind: 'background',
            opacity: 1,
          }
        : null,
    })
  }

  return (
    <section className="me-levels" data-tour="map-levels">
      <h3>Этажи</h3>
      {!list.length && <p className="tb-hint">Одноуровневая карта. Этажи разделяют стены, свет и вещи по высоте: жетон видит и ходит по своему этажу.</p>}
      {list.map((l, i) => (
        <div key={l.id} className={`me-levels-row${current === l.id ? ' is-current' : ''}`}>
          <TextField
            key={`n${l.name}`}
            look="plain"
            size="sm"
            defaultValue={l.name}
            aria-label="Название этажа"
            onFocus={() => onCurrent(l.id)}
            onBlur={(e) => e.target.value !== l.name && put(l.id, { name: e.target.value.trim() })}
          />
          <TextField
            key={`b${l.bottom_ft}`}
            look="plain"
            size="sm"
            type="number"
            step={5}
            defaultValue={l.bottom_ft}
            aria-label="Низ, фт"
            title="Низ, фт"
            onBlur={(e) => Number(e.target.value) !== l.bottom_ft && put(l.id, { bottom_ft: Number(e.target.value) || 0 })}
          />
          <TextField
            key={`t${l.top_ft}`}
            look="plain"
            size="sm"
            type="number"
            step={5}
            defaultValue={l.top_ft}
            aria-label="Верх, фт"
            title="Верх, фт (не входит)"
            onBlur={(e) => Number(e.target.value) !== l.top_ft && put(l.id, { top_ft: Number(e.target.value) || 0 })}
          />
          <span className="me-levels-btns">
            <IconButton label="Поднять этаж" title="Выше" disabled={i === 0} onClick={() => swap(i, -1)}>
              <ArrowUp aria-hidden="true" />
            </IconButton>
            <IconButton label="Опустить этаж" title="Ниже" disabled={i === list.length - 1} onClick={() => swap(i, 1)}>
              <ArrowDown aria-hidden="true" />
            </IconButton>
            <IconButton
              label="Удалить этаж"
              title="Удалить этаж: его вещи станут «на всех этажах»"
              danger
              onClick={() => {
                if (!window.confirm(`Удалить этаж «${l.name || 'Этаж'}»? Его стены, свет и вещи останутся на всех этажах.`)) return
                if (current === l.id) onCurrent(null)
                onLevels(
                  levels.filter((x) => x.id !== l.id),
                  l.id,
                )
              }}
            >
              <Trash2 aria-hidden="true" />
            </IconButton>
          </span>
          {current === l.id && (
            <TextField
              key={`bg${l.background?.image_url ?? ''}`}
              look="plain"
              size="sm"
              className="me-levels-bg"
              label="Подложка этажа (ссылка на картинку)"
              defaultValue={l.background?.image_url ?? ''}
              placeholder="нет — фон карты"
              onBlur={(e) => e.target.value.trim() !== (l.background?.image_url ?? '') && background(l, e.target.value.trim())}
            />
          )}
        </div>
      ))}
      <Button
        variant="quiet"
        onClick={() => {
          const lv = nextLevel(levels, uid('lv'))
          onLevels([...levels, lv])
          onCurrent(lv.id)
        }}
      >
        <Plus aria-hidden="true" /> Добавить этаж
      </Button>
    </section>
  )
}
