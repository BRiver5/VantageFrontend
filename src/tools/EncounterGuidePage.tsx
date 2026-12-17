/**
 * Статья «Как считается сложность боя»: шкала опыта по Руководству мастера и прогноз боя
 * (combatSim) — с живыми иллюстрациями на учебном примере «четыре героя 3 уровня против огров».
 * Числа в тексте должны совпадать с combatSim.ts и encounterRules.ts.
 */
import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpenText } from 'lucide-react'
import { Corners } from '../ornaments'
import { Monsters, MonteCarlo, Two, Xp } from './encounterGuide/Basics'
import { Heroes, Turn } from './encounterGuide/HeroTurn'
import { Limits, Luck, Result } from './encounterGuide/Outcome'

const TOC = [
  { id: 'two', label: 'Два расчёта' },
  { id: 'xp', label: 'Шкала опыта' },
  { id: 'mc', label: 'Тысячи боёв' },
  { id: 'monsters', label: 'Чтение статблока' },
  { id: 'heroes', label: 'Герои и классы' },
  { id: 'turn', label: 'Как идёт ход' },
  { id: 'luck', label: 'Удача стороны' },
  { id: 'result', label: 'Что значат числа' },
  { id: 'limits', label: 'Чего модель не знает' },
]

export default function EncounterGuidePage() {
  return (
    <section className="gd-page">
      <header className="gd-hero vt-panel">
        <Corners size={18} gold />
        <Link to="/tools/encounter" className="gd-back">
          <ArrowLeft aria-hidden="true" /> К расчёту сложности
        </Link>
        <p className="gd-kicker">
          <BookOpenText aria-hidden="true" /> Инструменты мастера · статья
        </p>
        <h1 className="section-title gold-text">Как считается сложность боя</h1>
        <p className="gd-lead">
          Что значит «разыграно 1 875 боёв», откуда берётся «победа 82%», как читаются статблоки и листы персонажей и почему
          три огра для партии 3 уровня — уже почти поровну. Все графики ниже посчитаны той же моделью, что и прогноз на странице
          расчёта.
        </p>
      </header>

      <div className="gd-layout">
        <nav className="gd-toc" aria-label="Содержание">
          <ol>
            {TOC.map((t) => (
              <li key={t.id}>
                <a href={`#${t.id}`}>{t.label}</a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="gd-article">
          <Two />
          <Xp />
          <MonteCarlo />
          <Monsters />
          <Heroes />
          <Turn />
          <Luck />
          <Result />
          <Limits />
        </article>
      </div>
    </section>
  )
}
