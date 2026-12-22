/**
 * Знамя героя в лобби «Мои персонажи» (и в чужом профиле — без меню и удаления)
 * и пустой слот «+», ведущий в мастер создания.
 */
import { useState, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Folder, GripVertical, MoreHorizontal, Plus, Trash2, UserRound } from 'lucide-react'
import { originImage, realImage, type Character, type GameClass, type Race, type Subrace } from '../../api'
import { parsePortrait } from '../../characters/portrait'
import { EditionBadge } from '../../characters/EditionBadge'
import { Img } from '../../media'
import { VISIBILITY } from '../../characters/VisibilityPicker'
import { folderOf } from '../../characters/heroFolders'
import { IconButton } from '../../ui/kit'

/** Пустой угловатый слот с «+» — ведёт в мастер создания */
export function EmptySlot({ main = false, to }: { main?: boolean; to: string }) {
  return (
    <Link to={to} className={`lobby-slot${main ? ' lobby-slot--main' : ''}`} aria-label="Создать персонажа">
      <span className="lobby-slot-inner">
        <Plus aria-hidden="true" />
        {main && <span className="lobby-slot-label">Новый герой</span>}
      </span>
    </Link>
  )
}

/** Знамя героя: портрет, плашка с именем, гекс уровня внизу (без onDelete — чужой герой, только посмотреть) */
export function HeroBanner({
  c,
  classById,
  race,
  subrace,
  onDelete,
  onMenu,
  pick,
  arrange,
}: {
  c: Character
  classById: Map<string, GameClass>
  race: Race | null
  subrace: Subrace | null
  onDelete?: () => void
  /** меню героя: копия, папка, удаление (нет в чужом профиле) */
  onMenu?: (x: number, y: number) => void
  /** режим выбора нескольких: щелчок отмечает героя вместо перехода в лист */
  pick?: { on: boolean; toggle: () => void }
  /** режим «свой порядок»: стрелки и перетаскивание вместо перехода в лист */
  arrange?: { first: boolean; last: boolean; onMove: (d: -1 | 1) => void; onDragStart: () => void; onDrop: () => void; dragging: boolean }
}) {
  const [broken, setBroken] = useState(false)
  const raceName = race?.race_name ?? null
  // в документе v2 только ссылки — названия и арт берём из каталога;
  // без своего портрета — арт расы, класс лишь запасной вариант
  const first = classById.get(c.classes?.[0]?.class_id ?? '')
  const art = parsePortrait(c.avatar_url).src || originImage(race, subrace) || realImage(first?.image_gallery)
  const classes = (c.classes ?? []).map((cl) => `${classById.get(cl.class_id)?.class_name ?? 'Класс'} ${cl.level}`).join(' / ')
  const level = (c.classes ?? []).reduce((s, cl) => s + cl.level, 0) || 1
  const vis = VISIBILITY[c.visibility] ?? VISIBILITY.private
  const VisIcon = vis.icon

  const dragProps = arrange
    ? {
        draggable: true,
        onDragStart: (e: DragEvent) => {
          e.dataTransfer.effectAllowed = 'move'
          arrange.onDragStart()
        },
        onDragOver: (e: DragEvent) => e.preventDefault(),
        onDrop: (e: DragEvent) => {
          e.preventDefault()
          arrange.onDrop()
        },
      }
    : {}
  const folder = folderOf(c)
  return (
    <div
      className={`lobby-hero${arrange ? ' is-arrange' : ''}${arrange?.dragging ? ' is-dragging' : ''}${pick ? ' is-picking' : ''}${pick?.on ? ' is-picked' : ''}`}
      {...dragProps}
      onContextMenu={(e) => {
        if (arrange || !onMenu) return
        e.preventDefault()
        onMenu(e.clientX, e.clientY)
      }}
    >
      {arrange && (
        <div className="lobby-arrange">
          <IconButton disabled={arrange.first} onClick={() => arrange.onMove(-1)} label={`Сдвинуть «${c.character_name}» левее`} title={undefined}>
            <ArrowLeft aria-hidden="true" />
          </IconButton>
          <GripVertical aria-hidden="true" className="lobby-grip" />
          <IconButton disabled={arrange.last} onClick={() => arrange.onMove(1)} label={`Сдвинуть «${c.character_name}» правее`} title={undefined}>
            <ArrowRight aria-hidden="true" />
          </IconButton>
        </div>
      )}
      <Link
        to={`/characters/${c.id}`}
        className="lobby-hero-link"
        onClick={(e) => {
          if (arrange) e.preventDefault()
          else if (pick) {
            e.preventDefault()
            pick.toggle()
          }
        }}
        draggable={false}
        aria-pressed={pick ? pick.on : undefined}
      >
        <span className="lobby-hero-frame">
          <span className="lobby-hero-art">
            {art && !broken ? (
              <Img src={art} alt="" loading="lazy" onError={() => setBroken(true)} />
            ) : (
              <UserRound className="lobby-hero-fallback" aria-hidden="true" />
            )}
          </span>
        </span>
        <span className="lobby-hero-vis" title={vis.label}>
          <VisIcon aria-hidden="true" />
        </span>
        {pick && (
          <span className="lobby-hero-pick" aria-hidden="true">
            {pick.on && <Check />}
          </span>
        )}
        <EditionBadge edition={c.edition} className="lobby-hero-ed" />
        <span className="lobby-hero-plate">
          <span className="lobby-hero-name">{c.character_name || 'Без имени'}</span>
          <span className="lobby-hero-meta">{[classes, raceName].filter(Boolean).join(' · ')}</span>
          {folder && (
            <span className="lobby-hero-folder" title="Папка">
              <Folder aria-hidden="true" /> {folder}
            </span>
          )}
        </span>
        <span className="lobby-hero-level" title="Уровень">
          <span>{level}</span>
        </span>
      </Link>
      {onMenu && (
        <IconButton
          shape="hex"
          className="lobby-hero-menu"
          label={`Меню «${c.character_name || 'персонажа'}»`}
          aria-haspopup="menu"
          title="Копия, папка и другое"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            onMenu(r.left, r.bottom + 4)
          }}
        >
          <MoreHorizontal aria-hidden="true" />
        </IconButton>
      )}
      {onDelete && (
        <IconButton shape="hex" danger className="lobby-hero-del" label={`Удалить «${c.character_name || 'персонажа'}»`} title="Удалить" onClick={onDelete}>
          <Trash2 aria-hidden="true" />
        </IconButton>
      )}
    </div>
  )
}
