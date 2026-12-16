/** Генераторы: мелкие общие элементы — загрузка, ошибка, шапка вида, значок категории, кнопка переброса. */
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronRight, Dices, Loader2, RotateCcw, Sparkles, Star } from 'lucide-react'

import { Corners } from '../../ornaments'
import type { Fav } from './state'
import { CAT_ICONS, HUB } from './tree'

export function Pending({ text = 'Загружаем…' }: { text?: string }) {
  return (
    <div className="it-empty vt-panel gen-pending" role="status">
      <Corners size={16} gold />
      <Loader2 className="gen-spin" aria-hidden="true" />
      <p>{text}</p>
    </div>
  )
}

export function Failed({ retry, text = 'Не удалось связаться с сервером.' }: { retry: () => void; text?: string }) {
  return (
    <div className="it-empty vt-panel" role="alert">
      <Corners size={16} gold />
      <p>{text}</p>
      <button type="button" className="it-btn" onClick={retry}>
        <RotateCcw aria-hidden="true" /> Повторить
      </button>
    </div>
  )
}

export interface Crumb {
  label: string
  to: string
}

export function ViewHead({ title, id, fav, crumbs = [] }: { title: string; id: string; fav: Fav; crumbs?: Crumb[] }) {
  const on = fav.isFav(id)
  return (
    <header className="gen-view-head">
      <nav className="gen-crumbs" aria-label="Путь">
        <Link to={HUB} className="gen-back">
          <ArrowLeft aria-hidden="true" /> Генераторы
        </Link>
        {crumbs.map((c) => (
          <span key={c.to} className="gen-crumb">
            <ChevronRight aria-hidden="true" />
            <Link to={c.to}>{c.label}</Link>
          </span>
        ))}
      </nav>
      <div className="gen-view-title">
        <h1>{title}</h1>
        <button
          type="button"
          className={`it-icon-btn gen-fav${on ? ' is-on' : ''}`}
          aria-pressed={on}
          onClick={() => fav.toggle(id, title)}
          title={on ? 'Убрать из избранного' : 'В избранное'}
          aria-label={on ? 'Убрать из избранного' : 'В избранное'}
        >
          <Star aria-hidden="true" />
        </button>
      </div>
    </header>
  )
}

export function CatIcon({ id }: { id: string }) {
  const Icon = CAT_ICONS[id] ?? Sparkles
  return <Icon aria-hidden="true" />
}

/* ---------- общее ---------- */

export function RerollBtn({ onClick, what, busy }: { onClick: () => void; what: string; busy?: boolean }) {
  return (
    <button
      type="button"
      className="it-icon-btn gen-reroll"
      onClick={onClick}
      disabled={busy}
      title={`Перебросить: ${what}`}
      aria-label={`Перебросить: ${what}`}
    >
      {busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />}
    </button>
  )
}
