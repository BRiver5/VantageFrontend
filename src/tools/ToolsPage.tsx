/** Инструменты мастера: один пункт меню, отсюда — трекер, сложность боя, генераторы, свой контент */
import { Link } from 'react-router-dom'
import { Dices, FlaskConical, Gauge, KeyRound, ListOrdered, ScrollText } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'
import { ArchFrame } from '../ui/Ornate'

/** tone — цвет света карты: «r g b» */
const TOOLS: { to: string; title: string; text: string; icon: LucideIcon; tone: string }[] = [
  { to: '/tools/initiative', title: 'Трекер инициативы', text: 'Очередь ходов, хиты и раунды для героев и монстров', icon: ListOrdered, tone: '224 128 110' },
  {
    to: '/tools/encounter',
    title: 'Сложность боя',
    text: 'Партия против монстров: опыт и сложность по правилам 2014 и 2024',
    icon: Gauge,
    tone: '228 196 110',
  },
  {
    to: '/tools/generators',
    title: 'Генераторы',
    text: 'Сотни генераторов: имена, существа, места, предметы, НИП и таверны',
    icon: Dices,
    tone: '183 156 240',
  },
  {
    to: '/tools/quests',
    title: 'Доска заданий',
    text: 'Квесты для партии: заказчик, люди, места, бои, награда и развилки сюжета',
    icon: ScrollText,
    tone: '214 170 120',
  },
  {
    to: '/tools/puzzles',
    title: 'Шифры и головоломки',
    text: 'Шифровки, рунные замки, загадки и сетки алиби — раздатка, подсказки и решение',
    icon: KeyRound,
    tone: '120 190 210',
  },
  { to: '/homebrew', title: 'Мастерская', text: 'Свои монстры, предметы, книги и миры', icon: FlaskConical, tone: '147 207 140' },
]

export default function ToolsPage() {
  return (
    <section className="tools-page">
      <header className="it-head">
        <h1 className="section-title gold-text">Инструменты мастера</h1>
        <p className="it-sub">Всё, что помогает вести игру — без комнаты и подготовки</p>
      </header>
      <ul className="tools-grid">
        {TOOLS.map(({ to, title, text, icon: Icon, tone }) => (
          <li key={to}>
            <Link to={to} className="tools-arch" style={{ '--kind': `rgb(${tone})`, '--kind-rgb': tone } as CSSProperties}>
              <span className="tools-arch-card">
                <ArchFrame />
                <span className="tools-arch-ico" aria-hidden="true">
                  <Icon />
                </span>
                <b>{title}</b>
              </span>
              <span className="tools-card-text">{text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
