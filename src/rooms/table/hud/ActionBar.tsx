/**
 * Панель действий внизу: герой с хитами, что осталось от хода, ячейки, действия, движение и конец хода.
 * Только вид: что показывать и что делать по нажатию — от экрана комнаты.
 */
import { Hourglass, Shield } from 'lucide-react'
import { IconButton } from '../../../ui/kit'
import { useState, type CSSProperties, type ReactNode } from 'react'
import { DRAG_ITEM } from './BagPanel'
import { Glyph, ItemPic, type Tone } from './Glyph'
import { States, type UnitState } from './States'

export interface BarItem {
  id: string
  title: string
  icon: string
  /** картинка предмета или оружия */
  art?: string | null
  tone?: Tone
  /** чего стоит: точка в углу значка */
  cost?: 'action' | 'bonus' | 'reaction'
  /** круг заклинания */
  level?: number
  /** сколько осталось (зелья, стрелы) */
  count?: number
  disabled?: boolean
}

/** Кнопка рядом с панелью: проверки, сумка, лист */
export interface BarTool {
  id: string
  title: string
  icon: string
  on?: boolean
  onClick: () => void
}

/** Заряды умения вместо ячеек: ярость, ци, второе дыхание */
export interface BarPool {
  id: string
  title: string
  icon: string
  tone?: Tone
  max: number
  left: number
}

export interface BarHero {
  name: string
  art: string | null
  hp: number
  max: number
  temp?: number
  ac: number
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']
/** шестиугольник обода: длина пути — для дуги хитов */
const HEX = 'M50 2 L93.3 27 V77 L50 102 L6.7 77 V27 Z'
const HEX_LEN = 300

export function ActionBar({
  hero,
  economy,
  states = [],
  slots,
  pools = [],
  groups,
  before,
  after = [],
  fan,
  selected,
  move,
  onHero,
  onPick,
  onEnd,
  onDropItem,
}: {
  hero: BarHero
  /** true — ещё есть; нет поля целиком — вне боя */
  economy?: { action: boolean; bonus: boolean; reaction: boolean } | null
  states?: UnitState[]
  slots: { level: number; max: number; left: number }[]
  pools?: BarPool[]
  groups: BarItem[][]
  selected?: string | null
  /** движение в футах; need — сколько уйдёт на путь под курсором */
  move?: { max: number; left: number; need?: number } | null
  /** слева от портрета; fan раскрывается над ней */
  before?: BarTool
  fan?: ReactNode
  /** справа от действий: сумка, полный лист */
  after?: BarTool[]
  onHero: () => void
  onPick: (item: BarItem) => void
  onEnd?: () => void
  /** предмет из сумки положили в панель */
  onDropItem?: (id: string) => void
}) {
  const hp = Math.max(0, Math.min(1, hero.hp / Math.max(1, hero.max)))
  const pct = (ft: number) => `${Math.max(0, Math.min(1, ft / Math.max(1, move?.max ?? 1))) * 100}%`
  const [over, setOver] = useState(false)
  const tool = (t: BarTool) => (
    <button key={t.id} type="button" className="bh-tool-tile" title={t.title} aria-label={t.title} aria-pressed={!!t.on} data-tool={t.id} onClick={t.onClick}>
      <Glyph src={t.icon} tone="radiant" />
    </button>
  )
  return (
    <section className="bh-bar" data-tour="action-bar" aria-label="Действия">
      {before && (
        <div className="bh-before">
          {fan}
          {tool(before)}
        </div>
      )}
      <button type="button" className="bh-hero" onClick={onHero} title={hero.name} aria-label={`${hero.name}: открыть лист`}>
        <span className="bh-hero-face">{hero.art ? <img src={hero.art} alt="" draggable={false} /> : <b>{hero.name.charAt(0)}</b>}</span>
        <svg viewBox="0 0 100 104" aria-hidden="true">
          <path className="bh-hero-rim" d={HEX} pathLength={HEX_LEN} />
          <path className="bh-hero-hp" d={HEX} pathLength={HEX_LEN} strokeDasharray={`${hp * HEX_LEN} ${HEX_LEN}`} />
        </svg>
        <span className="bh-hero-num">
          {hero.hp}
          {!!hero.temp && <em>+{hero.temp}</em>}
          <i>/{hero.max}</i>
        </span>
        <span className="bh-hero-ac" title="Класс доспеха">
          <Shield aria-hidden="true" />
          <b>{hero.ac}</b>
        </span>
      </button>

      <div className="bh-deck">
        <States list={states} max={8} side="top" />
        <div className="bh-means">
          {economy && (
            <span className="bh-eco">
              <i className={`is-action${economy.action ? '' : ' is-spent'}`} title="Действие" />
              <i className={`is-bonus${economy.bonus ? '' : ' is-spent'}`} title="Бонусное действие" />
              <i className={`is-reaction${economy.reaction ? '' : ' is-spent'}`} title="Реакция" />
            </span>
          )}
          {slots.map((s) => (
            <span key={s.level} className="bh-slots" title={`Ячейки ${s.level} круга: ${s.left} из ${s.max}`}>
              <b>{ROMAN[s.level]}</b>
              {Array.from({ length: s.max }, (_, i) => (
                <i key={i} className={i < s.left ? '' : 'is-spent'} />
              ))}
            </span>
          ))}
          {pools.map((p) => (
            <span key={p.id} className="bh-pool" title={`${p.title}: ${p.left} из ${p.max}`}>
              <span>
                <Glyph src={p.icon} tone={p.tone} />
              </span>
              {Array.from({ length: p.max }, (_, i) => (
                <i key={i} className={i < p.left ? '' : 'is-spent'} />
              ))}
            </span>
          ))}
        </div>
        <div
          className={`bh-tiles${over ? ' is-over' : ''}`}
          onDragOver={(e) => {
            if (!onDropItem || !e.dataTransfer.types.includes(DRAG_ITEM)) return
            e.preventDefault()
            setOver(true)
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            setOver(false)
            const id = e.dataTransfer.getData(DRAG_ITEM)
            if (id) onDropItem?.(id)
          }}
        >
          {groups.map((g, i) => (
            <div
              key={i}
              className={`bh-group${!slots.length && !i && g.length <= 3 ? ' is-big' : ''}`}
              style={{ '--cols': Math.ceil(g.length / 2) } as CSSProperties}
            >
              {g.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  className={`bh-tile${selected === it.id ? ' is-on' : ''}`}
                  disabled={it.disabled}
                  onClick={() => onPick(it)}
                  title={it.title}
                  aria-label={it.title}
                  aria-pressed={selected === it.id}
                >
                  <ItemPic art={it.art} src={it.icon} tone={it.tone} />
                  {!!it.level && <b className="bh-tile-lvl">{ROMAN[it.level]}</b>}
                  {it.count != null && <b className="bh-tile-n">{it.count}</b>}
                  {it.cost && it.cost !== 'action' && <i className={`bh-tile-cost is-${it.cost}`} />}
                </button>
              ))}
            </div>
          ))}
        </div>
        {move && (
          <div
            className="bh-move"
            title="Движение"
            role="meter"
            aria-label="Осталось движения"
            aria-valuemin={0}
            aria-valuemax={move.max}
            aria-valuenow={move.left}
          >
            <i style={{ width: pct(move.left) }} />
            {!!move.need && (
              <i
                className={`is-need${move.need > move.left ? ' is-over' : ''}`}
                style={{ left: pct(move.left - move.need), width: pct(Math.min(move.need, move.left)) }}
              />
            )}
            <b>{move.need ? `${move.left - move.need} / ${move.max}` : `${move.left} / ${move.max}`} фт</b>
          </div>
        )}
      </div>

      {!!after.length && <div className="bh-after">{after.map(tool)}</div>}
      {onEnd && (
        <IconButton shape="hex" className="bh-end" label="Конец хода" onClick={onEnd}>
          <Hourglass aria-hidden="true" />
        </IconButton>
      )}
    </section>
  )
}
