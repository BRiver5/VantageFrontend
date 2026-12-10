/** Инструменты мастера: один пункт меню, отсюда — трекер, сложность боя, генераторы, свой контент */
import { Link } from 'react-router-dom'
import { Dices, FlaskConical, Gauge, ListOrdered } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Corners } from '../ornaments'

const TOOLS: { to: string; title: string; text: string; icon: LucideIcon }[] = [
  { to: '/tools/initiative', title: 'Трекер инициативы', text: 'Очередь ходов, хиты и раунды для героев и монстров', icon: ListOrdered },
  { to: '/tools/encounter', title: 'Сложность боя', text: 'Партия против монстров: опыт и сложность по правилам 2014 и 2024', icon: Gauge },
  { to: '/tools/generators', title: 'Генераторы', text: 'Сотни генераторов: имена, существа, места, предметы, НИП и таверны', icon: Dices },
  { to: '/homebrew', title: 'Мастерская', text: 'Свои монстры, предметы, книги и миры — и лента сообщества', icon: FlaskConical },
]

export default function ToolsPage() {
  return (
    <section className="tools-page">
      <header className="it-head">
        <h1 className="section-title gold-text">Инструменты мастера</h1>
        <p className="it-sub">Всё, что помогает вести игру — без комнаты и подготовки</p>
      </header>
      <ul className="tools-grid">
        {TOOLS.map(({ to, title, text, icon: Icon }) => (
          <li key={to}>
            <Link to={to} className="tools-card vt-panel">
              <Corners size={18} gold />
              <span className="tools-card-ico" aria-hidden="true">
                <Icon />
              </span>
              <b>{title}</b>
              <span className="tools-card-text">{text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
