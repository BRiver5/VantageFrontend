/** Папки избранного: дерево слева, строки папок в списке, путь сверху. Всё — цели перетаскивания */
import { useState } from 'react'
import { ChevronRight, Folder, FolderOpen, Link2, Plus, Star } from 'lucide-react'
import { plural } from '../lib/plural'
import { dragSource, useDragging, useDropTarget } from './dnd'
import { childrenOf, pathTo } from './folders'
import { createCollection, type FavoriteCollection } from './store'
import { Button, TextField } from '../ui/kit'

/* ---------- дерево слева ---------- */

export function FolderTree({
  cols,
  active,
  total,
  open,
  onToggle,
  onPick,
}: {
  cols: FavoriteCollection[]
  active: string | null
  total: number
  open: Set<string>
  onToggle: (id: string) => void
  onPick: (id: string | null) => void
}) {
  const drop = useDropTarget(null)
  const dragging = useDragging()
  return (
    <nav aria-label="Папки" className={`fav-tree${dragging ? ' is-dragging' : ''}`}>
      <h3>Папки</h3>
      <ul role="tree">
        <li role="treeitem" aria-selected={!active}>
          <button type="button" className={`fav-node${!active ? ' is-on' : ''}${drop.dropClass}`} onClick={() => onPick(null)} {...drop.props}>
            <span className="fav-node-ico">
              <Star aria-hidden="true" />
            </span>
            <span className="fav-node-name">Всё избранное</span>
            <small>{total}</small>
          </button>
        </li>
        <Branch cols={cols} parent={null} depth={0} active={active} open={open} onToggle={onToggle} onPick={onPick} />
        <li>
          <NewFolder parent={null} onCreated={onPick} label="Новая папка" />
        </li>
      </ul>
    </nav>
  )
}

function Branch(props: {
  cols: FavoriteCollection[]
  parent: string | null
  depth: number
  active: string | null
  open: Set<string>
  onToggle: (id: string) => void
  onPick: (id: string | null) => void
}) {
  return (
    <>
      {childrenOf(props.cols, props.parent).map((c) => (
        <Node key={c.id} {...props} col={c} />
      ))}
    </>
  )
}

function Node({
  col,
  cols,
  depth,
  active,
  open,
  onToggle,
  onPick,
}: {
  col: FavoriteCollection
  cols: FavoriteCollection[]
  depth: number
  active: string | null
  open: Set<string>
  onToggle: (id: string) => void
  onPick: (id: string | null) => void
}) {
  const drop = useDropTarget(col.id, true)
  const kids = childrenOf(cols, col.id)
  const isOpen = open.has(col.id)
  const on = active === col.id
  const Icon = isOpen && kids.length ? FolderOpen : Folder
  return (
    <li role="treeitem" aria-selected={on} aria-expanded={kids.length ? isOpen : undefined}>
      <div
        className={`fav-node${on ? ' is-on' : ''}${drop.dropClass}`}
        style={{ paddingLeft: 4 + depth * 16 }}
        {...dragSource({ type: 'folder', id: col.id }, col.name)}
        {...drop.props}
      >
        {kids.length ? (
          <button
            type="button"
            className={`fav-node-chev${isOpen ? ' is-open' : ''}`}
            onClick={() => onToggle(col.id)}
            aria-label={isOpen ? 'Свернуть' : 'Развернуть'}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        ) : (
          <span className="fav-node-chev" aria-hidden="true" />
        )}
        <button type="button" className="fav-node-main" onClick={() => onPick(col.id)}>
          <span className="fav-node-ico">
            <Icon aria-hidden="true" />
          </span>
          <span className="fav-node-name">{col.name}</span>
          {col.shared && <Link2 className="fav-node-shared" aria-label="доступна по ссылке" />}
          <small>{col.items.length}</small>
        </button>
      </div>
      {isOpen && kids.length > 0 && (
        <ul role="group">
          <Branch cols={cols} parent={col.id} depth={depth + 1} active={active} open={open} onToggle={onToggle} onPick={onPick} />
        </ul>
      )}
    </li>
  )
}

/** «+ Новая папка»: строка превращается в поле, Enter — создать, Esc — передумать */
export function NewFolder({
  parent,
  onCreated,
  label,
  link,
}: {
  parent: string | null
  onCreated: (id: string) => void
  label: string
  /** словом-ссылкой (строка действий папки), иначе тихой кнопкой (дерево) */
  link?: boolean
}) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const create = async () => {
    const n = name.trim()
    if (!n) return setAdding(false)
    const col = await createCollection(n, undefined, parent)
    if (col) {
      setName('')
      setAdding(false)
      onCreated(col.id)
    }
  }
  if (!adding)
    return (
      <Button variant={link ? 'link' : 'quiet'} className="fav-add" onClick={() => setAdding(true)}>
        <Plus aria-hidden="true" /> {label}
      </Button>
    )
  return (
    <form
      className="fav-new"
      onSubmit={(e) => {
        e.preventDefault()
        void create()
      }}
    >
      <TextField
        look="plain"
        size="sm"
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => !name.trim() && setAdding(false)}
        onKeyDown={(e) => e.key === 'Escape' && (setName(''), setAdding(false))}
        maxLength={80}
        placeholder="Название папки"
        aria-label="Название папки"
      />
    </form>
  )
}

/* ---------- папки строками в списке ---------- */

const folderNote = (cols: FavoriteCollection[], c: FavoriteCollection) => {
  const n = c.items.length
  const k = childrenOf(cols, c.id).length
  return (
    [n ? `${n} ${plural(n, ['запись', 'записи', 'записей'])}` : '', k ? `${k} ${plural(k, ['папка', 'папки', 'папок'])}` : ''].filter(Boolean).join(' · ') ||
    'пусто'
  )
}

export function FolderRows({ cols, parent, onPick }: { cols: FavoriteCollection[]; parent: string | null; onPick: (id: string) => void }) {
  const list = childrenOf(cols, parent)
  if (!list.length) return null
  return (
    <section className="fav-group">
      <h2 className="fav-group-title">
        Папки <small>{list.length}</small>
      </h2>
      <ul className="fav-rows">
        {list.map((c) => (
          <FolderRow key={c.id} col={c} note={folderNote(cols, c)} onPick={onPick} />
        ))}
      </ul>
    </section>
  )
}

function FolderRow({ col, note, onPick }: { col: FavoriteCollection; note: string; onPick: (id: string) => void }) {
  const drop = useDropTarget(col.id)
  return (
    <li className={drop.dropClass.trim() || undefined} {...dragSource({ type: 'folder', id: col.id }, col.name)} {...drop.props}>
      <button type="button" className="fav-row" onClick={() => onPick(col.id)}>
        <span className="fav-row-pic is-folder" aria-hidden="true">
          <Folder />
        </span>
        <b>{col.name}</b>
        <small>{note}</small>
      </button>
    </li>
  )
}

/* ---------- путь ---------- */

export function Crumbs({ cols, id, onPick }: { cols: FavoriteCollection[]; id: string; onPick: (id: string | null) => void }) {
  const path = pathTo(cols, id).slice(0, -1)
  return (
    <nav className="fav-crumbs" aria-label="Путь">
      <Crumb target={null} label="Всё избранное" onPick={onPick} />
      {path.map((c) => (
        <Crumb key={c.id} target={c.id} label={c.name} onPick={onPick} />
      ))}
    </nav>
  )
}

function Crumb({ target, label, onPick }: { target: string | null; label: string; onPick: (id: string | null) => void }) {
  const drop = useDropTarget(target)
  return (
    <>
      <Button variant="link" className={`fav-crumb${drop.dropClass}`} onClick={() => onPick(target)} {...drop.props}>
        {label}
      </Button>
      <ChevronRight className="fav-crumb-sep" aria-hidden="true" />
    </>
  )
}
