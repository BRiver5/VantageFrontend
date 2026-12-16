/** Инструменты мастера: один пункт меню, отсюда — трекер, сложность боя, генераторы, свой контент */
import { Link } from 'react-router-dom'
import { ChevronRight, Dices, FlaskConical, Gauge, KeyRound, ListOrdered, ScrollText } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

const TOOLS: { to: string; title: string; text: string; icon: LucideIcon }[] = [
  { to: '/tools/initiative', title: 'Трекер инициативы', text: 'Очередь ходов, хиты и раунды для героев и монстров', icon: ListOrdered },
  { to: '/tools/encounter', title: 'Сложность боя', text: 'Опыт и сложность по правилам 2014 и 2024', icon: Gauge },
  { to: '/tools/generators', title: 'Генераторы', text: 'Имена, существа, места, предметы, НИП и таверны', icon: Dices },
  { to: '/tools/quests', title: 'Доска заданий', text: 'Квесты: заказчик, места, бои, награда и развилки', icon: ScrollText },
  { to: '/tools/puzzles', title: 'Шифры и головоломки', text: 'Шифровки, рунные замки, загадки и сетки алиби', icon: KeyRound },
  { to: '/homebrew', title: 'Мастерская', text: 'Свои монстры, предметы, книги и миры', icon: FlaskConical },
]

export default function ToolsPage() {
  return (
    <section className="tools-page">
      <header className="it-head">
        <h1 className="section-title gold-text">Инструменты мастера</h1>
      </header>
      <ul className="tools-list">
        {TOOLS.map(({ to, title, text, icon: Icon }) => (
          <li key={to}>
            <Link to={to} className="tools-row">
              <Icon className="tools-row-ico" aria-hidden="true" />
              <b>{title}</b>
              <span>{text}</span>
              <ChevronRight className="tools-row-go" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
