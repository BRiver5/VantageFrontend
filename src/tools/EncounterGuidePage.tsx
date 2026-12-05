/**
 * Статья «Как считается сложность боя»: шкала опыта по Руководству мастера и прогноз боя
 * (combatSim) — с живыми иллюстрациями на учебном примере «четыре героя 3 уровня против огров».
 * Числа в тексте должны совпадать с combatSim.ts и encounterRules.ts.
 */
import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpenText } from 'lucide-react'
import { Corners } from '../ornaments'
import { formatXp } from '../rooms/gm/encounter'
import { rateMeter } from './encounterRules'
import { SWING, attackAvg, typicalHero } from './combatSim'
import { convergence, damagePmf, exampleOgre, exampleParty, hitCurve, luckDensity, outcomesByCount } from './guideData'
import { GuideFigure, Histogram, LineChart, StackedRows, type StackPart } from './guideCharts'

/** Палитра графиков: проверена валидатором на тёмном фоне сайта (#131519) */
const C1 = '#b88f30'
const C2 = '#6a93d8'
/** исходы боя — цвета состояний сайта (хорошо → плохо), всегда с подписями */
const OUTCOMES: StackPart[] = [
  { key: 'clean', label: 'Победа без потерь', color: 'var(--success)' },
  { key: 'win', label: 'Победа с упавшими', color: '#e3b341' },
  { key: 'stall', label: 'Затяжной бой', color: 'var(--silver-1)' },
  { key: 'wipe', label: 'Гибель партии', color: 'var(--danger)' },
]

const pct = (x: number) => `${Math.round(x * 100)}%`
const pct1 = (x: number) => `${(x * 100).toLocaleString('ru-RU', { maximumFractionDigits: 1 })}%`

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

function Section({ id, n, title, children }: { id: string; n: number; title: string; children: ReactNode }) {
  return (
    <section id={id} className="gd-section">
      <h2>
        <span className="gd-num" aria-hidden="true">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  )
}

/* ---------- 1. два расчёта ---------- */

function Two() {
  return (
    <Section id="two" n={1} title="Два расчёта на одной странице">
      <p>
        <b>Шкала опыта</b> — официальное правило Руководства мастера. Она складывает опыт противников и сравнивает его с
        порогами партии. Это быстро и привычно, но шкала знает только опыт: ей всё равно, кто в партии — четыре воина или
        четыре волшебника, и чем бьют монстры.
      </p>
      <p>
        <b>Прогноз боя</b> — наша модель. Она берёт хиты, КД и атаки каждого участника и разыгрывает бой от первого броска
        инициативы до последнего удара — с настоящими бросками к20 и костей урона. Потом ещё раз. И ещё — тысячи раз. Проценты
        — это просто доля боёв с таким исходом.
      </p>
      <div className="gd-callout">
        Учебный пример всей статьи: <b>четыре героя 3 уровня</b> без листа против <b>огров</b> (68 хитов, КД 11, палица +6,
        13 (2к8 + 4) дробящего урона).
      </div>
    </Section>
  )
}

/* ---------- 2. шкала опыта ---------- */

function Xp() {
  const levels = [3, 3, 3, 3]
  const rows = [1, 2, 3, 4].map((n) => ({ n, m: rateMeter('2014', levels, Array<number>(n).fill(2)) }))
  const t = rows[0].m.ticks
  const max = Math.max(t[t.length - 1].xp * 1.25, ...rows.map((r) => r.m.xp * 1.08))
  const W = 640
  const L = 92
  const PW = W - L - 20
  const x = (v: number) => L + (Math.min(v, max) / max) * PW
  const tones = ['var(--silver-1)', 'var(--success)', '#e3b341', '#e8853a', 'var(--danger)']
  const RH = 22
  const top = 48
  return (
    <Section id="xp" n={2} title="Шкала опыта: правило Руководства мастера">
      <p>
        У каждого противника есть опыт по показателю опасности (ПО): у огра (ПО 2) — 450. У каждого уровня героя — пороги
        сложности; у героя 3 уровня это 75 (лёгкий), 150 (средний), 225 (трудный) и 400 (смертельный). Пороги партии — сумма
        порогов героев.
      </p>
      <p>
        <b>Правила 2014</b> умножают опыт противников на множитель за их число: ×1 за одного, ×1,5 за двоих, ×2 за 3–6, ×2,5 за
        7–10, ×3 за 11–14 и ×4 за 15 и больше. Для партии меньше трёх героев множитель берётся на ступень выше, для шести и
        больше — на ступень ниже. Толпа слабых монстров опаснее одного сильного с тем же суммарным опытом: у неё больше атак за
        раунд и её дольше убивать.
      </p>
      <p>
        <b>Правила 2024</b> множитель убрали: опыт просто складывается и сравнивается с бюджетом партии (низкий, умеренный,
        высокий). Перерасход высокого бюджета — бой «выше высокой» сложности.
      </p>
      <GuideFigure
        caption="Огры против четырёх героев 3 уровня по правилам 2014"
        note="Цветные зоны — пороги партии; метка — опыт противников с множителем"
        table={{ head: ['Огров', 'Опыт', 'Множитель', 'С множителем', 'Сложность'], rows: rows.map((r) => [r.n, formatXp(r.m.baseXp), `×${(r.m.multiplier ?? 1).toLocaleString('ru-RU')}`, formatXp(r.m.xp), r.m.label]) }}
      >
        <svg className="gd-xp" viewBox={`0 0 ${W} ${top + rows.length * (RH + 14) + 30}`} role="img" aria-label={rows.map((r) => `${r.n} огр: ${formatXp(r.m.xp)} опыта — ${r.m.label}`).join('; ')}>
          {/* пороги сверху */}
          {rows[0].m.segments.map((s, i) => (
            <rect key={i} x={x(s.from)} y={top - 14} width={Math.max(0, x(s.to ?? max) - x(s.from) - 2)} height={6} rx={2} fill={tones[s.tone]} opacity={0.85} />
          ))}
          {/* подписи порогов — в два яруса, чтобы соседние не налезали */}
          {t.map((tk, i) => (
            <g key={tk.key}>
              <line className="gd-grid" x1={x(tk.xp)} x2={x(tk.xp)} y1={top - (i % 2 ? 18 : 32)} y2={top + rows.length * (RH + 14)} />
              <text className="gd-tick" x={x(tk.xp)} y={top - (i % 2 ? 22 : 36)} textAnchor="middle">
                {tk.label} {formatXp(tk.xp)}
              </text>
            </g>
          ))}
          {rows.map((r, i) => {
            const y = top + 6 + i * (RH + 14)
            return (
              <g key={r.n}>
                <text className="gd-row-label" x={L - 10} y={y + RH / 2} textAnchor="end" dominantBaseline="central">
                  {r.n} {r.n === 1 ? 'огр' : r.n < 5 ? 'огра' : 'огров'}
                </text>
                <rect x={L} y={y} width={Math.max(4, x(r.m.xp) - L)} height={RH} rx={4} fill={tones[r.m.tone]} opacity={0.9} />
                {/* длинная полоса — подпись внутри у конца, иначе справа */}
                {x(r.m.xp) > W - 190 ? (
                  <text className="gd-in-label" x={x(r.m.xp) - 10} y={y + RH / 2} textAnchor="end" dominantBaseline="central">
                    {formatXp(r.m.xp)} · {r.m.label.toLowerCase()}
                  </text>
                ) : (
                  <text className="gd-bar-label" x={x(r.m.xp) + 8} y={y + RH / 2} dominantBaseline="central">
                    {formatXp(r.m.xp)} · {r.m.label.toLowerCase()}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </GuideFigure>
      <p>
        Шкала говорит: один огр — лёгкий бой, два — трудный, три — уже далеко за «смертельным». Прогноз ниже проверит это
        бросками.
      </p>
    </Section>
  )
}

/* ---------- 3. Монте-Карло ---------- */

function MonteCarlo() {
  const marks = useMemo(() => {
    const out: number[] = []
    for (let i = 1; i <= 2000; i = i < 20 ? i + 1 : i < 200 ? i + 5 : i + 25) out.push(i)
    if (out[out.length - 1] !== 2000) out.push(2000)
    return out
  }, [])
  const party = useMemo(() => exampleParty(), [])
  const ogres = useMemo(() => [0, 1, 2].map(exampleOgre), [])
  const a = useMemo(() => convergence(party, ogres, 2000, 101, marks), [party, ogres, marks])
  const b = useMemo(() => convergence(party, ogres, 2000, 202, marks), [party, ogres, marks])
  const lg = (pts: { x: number; y: number }[]) => pts.map((p) => ({ x: Math.log10(p.x), y: p.y }))
  const final = (a[a.length - 1].y + b[b.length - 1].y) / 2
  const at = (n: number) => marks.indexOf(n)
  return (
    <Section id="mc" n={3} title="Что значит «разыграно 2 000 боёв»">
      <p>
        Это <b>метод Монте-Карло</b>: вместо формулы, которую для боя с десятком участников не вывести, бой просто проигрывается
        много раз. Каждый раз заново бросаются инициатива, атаки и урон. После каждого боя считаем, какая доля боёв кончилась
        победой. Сначала эта доля мечется — после трёх боёв это 0%, 33%, 67% или 100%, — но с каждым новым боем успокаивается и
        подходит к настоящей вероятности.
      </p>
      <GuideFigure
        wide
        caption="Две независимые серии боёв: 4 героя 3 уровня против 3 огров"
        note="Наведите на график — доля побед после N боёв. Горизонтальная шкала логарифмическая"
        table={{
          head: ['Боёв', 'Серия А', 'Серия Б'],
          rows: [1, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].filter((n) => at(n) >= 0).map((n) => [n, pct1(a[at(n)].y), pct1(b[at(n)].y)]),
        }}
      >
        <LineChart
          label="Доля побед по мере роста числа разыгранных боёв, две серии сходятся к одному значению"
          series={[
            { key: 'a', label: 'Серия А', color: C1, points: lg(a) },
            { key: 'b', label: 'Серия Б', color: C2, points: lg(b) },
          ]}
          x={{ min: 0, max: Math.log10(2000), ticks: [0, 1, 2, 3, Math.log10(2000)], fmt: (v) => String(Math.round(10 ** v)), label: 'Разыграно боёв' }}
          y={{ min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], fmt: pct, label: 'Доля побед' }}
          refLine={{ y: final, label: `≈${pct(final)}` }}
          tip={(i) => (
            <>
              <b>После {marks[i].toLocaleString('ru-RU')} боёв</b>
              <span>Серия А: {pct1(a[i].y)}</span>
              <span>Серия Б: {pct1(b[i].y)}</span>
            </>
          )}
        />
      </GuideFigure>
      <p>
        После 2 000 боёв случайная погрешность — около ±2%: две серии с разными костями дают почти одно и то же. Чем больше
        бойцов, тем дольше каждый бой, поэтому число прогонов подстраивается: 2 000 для стычки, меньше для большой битвы, но не
        меньше 200. Отсюда «разыграно 1 875 боёв» и подобные числа.
      </p>
      <p>
        Набор костей зависит только от состава боя. Одна и та же партия против тех же врагов всегда даёт тот же прогноз — он не
        прыгает при каждом обновлении страницы.
      </p>
    </Section>
  )
}

/* ---------- 4. статблок ---------- */

function Monsters() {
  return (
    <Section id="monsters" n={4} title="Как читается статблок противника">
      <p>
        Хиты и КД берутся из статблока как есть. Атаки модель читает прямо из текста действий — ищет бонус к попаданию, урон при
        попадании и «Мультиатаку». Понимаются обе редакции правил:
      </p>
      <GuideFigure caption="Что модель находит в тексте действий" note="Подчёркнутое — то, что попадает в расчёт">
        <div className="gd-statblock">
          <p>
            <b>Мультиатака.</b> Тролль <mark className="is-multi">совершает три атаки</mark>: одну укусом и две когтями.
          </p>
          <p>
            <b>Укус.</b> Рукопашная атака оружием: <mark className="is-bonus">+7 к попаданию</mark>, досягаемость 5 фт., одна цель.{' '}
            <i>Попадание:</i> 7 <mark className="is-dmg">(1к6 + 4)</mark> колющего урона.
          </p>
          <p>
            <b>Когти.</b> <mark className="is-bonus">Бросок рукопашной атаки: +7</mark>, досягаемость 5 фт. <i>Попадание:</i> 11{' '}
            <mark className="is-dmg">(2к6 + 4)</mark> рубящего урона <mark className="is-dmg">плюс 7 (2к6)</mark> урона ядом.
          </p>
          <ul className="gd-keys">
            <li className="is-multi">число атак за ход — 3</li>
            <li className="is-bonus">бонус к попаданию — 2014 и 2024</li>
            <li className="is-dmg">кости урона, «плюс» складывается</li>
          </ul>
        </div>
      </GuideFigure>
      <p>
        Атаки за ход чередуются между двумя самыми сильными: когти, укус, когти. Если атаки не нашлись — необычный текст или
        монстр бьёт только заклинаниями, — модель берёт средние числа для его ПО из таблицы Руководства мастера «Характеристики
        монстров по ПО»: бонус атаки и урон за раунд. Под прогнозом тогда появляется примечание, у скольких противников так
        вышло.
      </p>
    </Section>
  )
}

/* ---------- 5. герои ---------- */

const CLASS_ROWS: [string, string, string][] = [
  ['Варвар', 'Ярость', '+2 / +3 / +4 к урону в ближнем бою (уровни 1, 9, 16); входящий урон вдвое меньше'],
  ['Плут', 'Скрытая атака', 'к6 за каждые два уровня — раз в ход к первому попаданию'],
  ['Воин', 'Всплеск действий', 'лишний набор атак раз за бой, с 17 уровня — дважды'],
  ['Воин-чемпион', 'Улучшенный крит', 'крит на 19–20, с 15 уровня на 18–20'],
  ['Паладин', 'Божественная кара', '2к8 за ячейку 1 круга, +1к8 за круг выше (до 5к8); с 11 уровня ещё +1к8 к каждому удару'],
  ['Следопыт', 'Метка охотника', '+1к6 к каждому попаданию'],
  ['Колдун', 'Мистический заряд', '1–4 луча по уровню; к каждому +Харизма (Мучительный взрыв) и +1к6 (Порча)'],
  ['Монах', 'Боевые искусства, Шквал', 'удар бонусным действием костью Боевых искусств; Шквал — ещё удар, пока хватает ци'],
  ['Волшебник, чародей, друид', 'Заклинания по площади', 'ячейки на урон по площади — до трёх врагов'],
  ['Жрец, бард, изобретатель', 'Заклинания по цели', 'ячейки на урон по одной цели с броском атаки'],
]
const SINGLE = [2, 3, 5, 6, 8, 10, 11, 12, 15]
const AREA = [2, 4, 6, 7, 8, 11, 12, 13, 14]

function Heroes() {
  const typical = [1, 3, 5, 11, 17].map((L) => ({ L, u: typicalHero(L, 'h', 'h') }))
  return (
    <Section id="heroes" n={5} title="Как читаются герои и их классы">
      <p>
        Из листа персонажа берутся максимум хитов, КД, атаки оружием — с бонусами и уроном, которые посчитал движок листа, —
        число атак за действие, бонус атаки заклинанием, классы с уровнями и подклассами, модификаторы характеристик и ячейки
        заклинаний. Против среднего КД противников выбирается лучший вариант действия: лучшее оружие × число атак или
        атакующий заговор (к10, на 5, 11 и 17 уровнях костей больше).
      </p>
      <p>Поверх этого — основные способности классов:</p>
      <div className="gd-table-wrap">
        <table className="gd-classes">
          <thead>
            <tr>
              <th>Класс</th>
              <th>Способность</th>
              <th>Что добавляет в расчёт</th>
            </tr>
          </thead>
          <tbody>
            {CLASS_ROWS.map(([c, f, d]) => (
              <tr key={c + f}>
                <td>{c}</td>
                <td>{f}</td>
                <td>{d}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Урон заклинаний из ячеек — по таблице Руководства мастера «Урон заклинаний»: заклинатель тратит самую высокую ячейку из
        выделенных на бой.
      </p>
      <div className="gd-table-wrap">
        <table className="gd-classes is-compact">
          <thead>
            <tr>
              <th>Круг ячейки</th>
              {SINGLE.map((_, i) => (
                <th key={i}>{i + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Одна цель</td>
              {SINGLE.map((n, i) => (
                <td key={i}>{n}к10</td>
              ))}
            </tr>
            <tr>
              <td>По площади</td>
              {AREA.map((n, i) => (
                <td key={i}>{n}к6</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Переключатель <b>«Экономно / Всё на бой»</b> решает, сколько ресурсов герои готовы потратить: половину ячеек, кары и ци —
        бой не последний за день — или всё.
      </p>
      <p>
        <b>Герои без листа</b> — типичный герой уровня: хиты 10 + 7 за уровень, КД от 15 до 18, атака к8 + модификатор (две атаки
        с 5 уровня) и добавка раз в ход к6 за каждые два уровня — она изображает способности и заклинания разных классов в
        среднем:
      </p>
      <div className="gd-table-wrap">
        <table className="gd-classes is-compact">
          <thead>
            <tr>
              <th>Уровень</th>
              <th>Хиты</th>
              <th>КД</th>
              <th>Атаки</th>
              <th>Добавка раз в ход</th>
            </tr>
          </thead>
          <tbody>
            {typical.map(({ L, u }) => (
              <tr key={L}>
                <td>{L}</td>
                <td>{u.hp}</td>
                <td>{u.ac}</td>
                <td>
                  {u.attacks.length} × +{u.attacks[0].bonus}, ~{attackAvg(u.attacks[0]).toLocaleString('ru-RU')} урона
                </td>
                <td>{u.onHit?.[0].n}к6</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  )
}

/* ---------- 6. ход ---------- */

function D20Strip({ bonus, ac }: { bonus: number; ac: number }) {
  const need = ac - bonus
  const cells = Array.from({ length: 20 }, (_, i) => i + 1)
  const kind = (n: number) => (n === 1 ? 'is-fumble' : n === 20 ? 'is-crit' : n >= need ? 'is-hit' : 'is-miss')
  return (
    <div className="gd-d20">
      <ol className="gd-d20-cells" aria-label={`К20 с бонусом +${bonus} против КД ${ac}: попадание на ${need} и выше`}>
        {cells.map((n) => (
          <li key={n} className={kind(n)}>
            {n}
          </li>
        ))}
      </ol>
      <ul className="gd-keys">
        <li className="is-fumble">1 — всегда промах</li>
        <li className="is-miss">меньше {need} — промах</li>
        <li className="is-hit">
          {need}–19 — попадание ({need} + {bonus} = {ac})
        </li>
        <li className="is-crit">20 — крит, кости урона вдвое</li>
      </ul>
    </div>
  )
}

function Turn() {
  const hits = useMemo(() => [hitCurve(5), hitCurve(9)], [])
  const dmg = useMemo(() => damagePmf([{ n: 2, d: 8 }], 4), [])
  const top = Math.max(...dmg.map((d) => d.p))
  return (
    <Section id="turn" n={6} title="Как идёт один бой">
      <ol className="gd-steps">
        <li>
          <b>Инициатива.</b> Порядок ходов случайный в каждом из тысяч боёв.
        </li>
        <li>
          <b>Ход заклинателя.</b> Пока есть выделенные на бой ячейки, он тратит самую высокую. Заклинание по площади задевает до
          трёх случайных врагов: каждый проваливает спасбросок в 55% случаев и получает полный урон, иначе половину. Заклинание
          по одной цели — бросок атаки заклинанием.
        </li>
        <li>
          <b>Атаки.</b> Остальные бьют оружием или заговором: к20 + бонус против КД цели. Первое попадание за ход получает
          Скрытую атаку или кару; затем Всплеск действий, Шквал и удары бонусным действием.
        </li>
        <li>
          <b>Цели.</b> Герои добивают самого раненого врага — так быстрее снимаются вражеские атаки. Противники бьют случайного
          героя.
        </li>
        <li>
          <b>Выбывание.</b> Герой на 0 хитов выбывает до конца боя: лечения и спасбросков от смерти в модели нет. Бой кончается,
          когда одна сторона выбыла целиком, или после 20 раундов — это «затяжной бой».
        </li>
      </ol>

      <GuideFigure caption="Бросок атаки: герой +5 против огра с КД 11" note="Каждая грань к20 выпадает с шансом 5%">
        <D20Strip bonus={5} ac={11} />
      </GuideFigure>

      <GuideFigure
        wide
        caption="Шанс попасть в зависимости от КД цели"
        note="1 на к20 — всегда промах, 20 — всегда попадание, поэтому шанс не бывает ниже 5% и выше 95%"
        table={{ head: ['КД', 'Бонус +5', 'Бонус +9'], rows: hits[0].map((p, i) => [p.x, pct(p.y), pct(hits[1][i].y)]) }}
      >
        <LineChart
          label="Шанс попасть падает на 5% за каждое очко КД, от 95% до 5%"
          series={[
            { key: 'b5', label: 'Бонус +5', color: C1, points: hits[0] },
            { key: 'b9', label: 'Бонус +9', color: C2, points: hits[1] },
          ]}
          x={{ min: 8, max: 24, ticks: [8, 10, 12, 14, 16, 18, 20, 22, 24], fmt: String, label: 'КД цели' }}
          y={{ min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], fmt: pct, label: 'Шанс попасть' }}
          tip={(i) => (
            <>
              <b>КД {hits[0][i].x}</b>
              <span>Бонус +5: {pct(hits[0][i].y)}</span>
              <span>Бонус +9: {pct(hits[1][i].y)}</span>
            </>
          )}
        />
      </GuideFigure>

      <p>
        Урон тоже бросается, а не берётся средним. Палица огра — 2к8 + 4: в статблоке написано 13, но в бою выпадает от 6 до
        20, и средние значения выпадают чаще крайних. Именно из-за этого разброса бои с одинаковым составом заканчиваются по-
        разному.
      </p>
      <GuideFigure
        caption="Урон палицы огра: 2к8 + 4"
        note="Наведите на столбик — шанс выбросить столько урона. Выделено самое частое значение"
        table={{ head: ['Урон', 'Шанс'], rows: dmg.map((d) => [d.value, pct1(d.p)]) }}
      >
        <Histogram
          label="Распределение урона 2к8 + 4: от 6 до 20, чаще всего 13"
          color={C2}
          accent={C1}
          bars={dmg.map((d) => ({ x: d.value, value: d.p, strong: d.p === top }))}
          y={{ min: 0, max: Math.ceil(top * 20) / 20, ticks: [0, 0.05, 0.1, 0.15].filter((v) => v <= Math.ceil(top * 20) / 20), fmt: pct, label: 'Шанс' }}
          xLabel="Урон за попадание"
          tip={(i) => (
            <>
              <b>{dmg[i].value} урона</b>
              <span>шанс {pct1(dmg[i].p)}</span>
            </>
          )}
        />
      </GuideFigure>
    </Section>
  )
}

/* ---------- 7. удача ---------- */

function Luck() {
  const pts = useMemo(() => luckDensity(30), [])
  return (
    <Section id="luck" n={7} title="Удача стороны">
      <p>
        Модель не знает многого: удачной позиции, сна и паралича, тактики, особых способностей. Чтобы это не превращало прогноз в
        «0% или 100%», в каждом бою урон каждой стороны умножается на случайную «удачу» — от ×{(1 - SWING).toLocaleString('ru-RU')}{' '}
        до ×{(1 + SWING).toLocaleString('ru-RU')}. Чаще всего удача около ×1, крайние значения редки: это сумма двух случайных
        чисел, у неё треугольное распределение.
      </p>
      <GuideFigure
        caption={`Множитель урона стороны на весь бой: ±${Math.round(SWING * 100)}%`}
        note="Чем выше линия, тем чаще выпадает такой множитель"
        table={{ head: ['Множитель', 'Относительная частота'], rows: pts.filter((_, i) => i % 3 === 0).map((p) => [`×${p.x.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, p.y.toLocaleString('ru-RU', { maximumFractionDigits: 2 })]) }}
      >
        <LineChart
          label="Треугольное распределение множителя удачи с пиком на ×1"
          series={[{ key: 'l', label: 'Удача', color: C1, points: pts, area: true }]}
          x={{ min: 1 - SWING, max: 1 + SWING, ticks: [0.7, 0.85, 1, 1.15, 1.3], fmt: (v) => `×${v.toLocaleString('ru-RU')}`, label: 'Множитель урона стороны' }}
          y={{ min: 0, max: 1 / SWING, ticks: [0, 1 / SWING / 2, 1 / SWING], fmt: (v) => (v ? (v === 1 / SWING ? 'часто' : '') : 'редко'), label: 'Частота' }}
          tip={(i) => (
            <>
              <b>×{pts[i].x.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>
              <span>{pts[i].y > 2.4 ? 'частый исход' : pts[i].y > 1 ? 'обычный' : 'редкий'}</span>
            </>
          )}
        />
      </GuideFigure>
    </Section>
  )
}

/* ---------- 8. результат ---------- */

function Result() {
  const party = useMemo(() => exampleParty(), [])
  const data = useMemo(() => outcomesByCount(party, exampleOgre, [1, 2, 3, 4, 5]), [party])
  const levels = [3, 3, 3, 3]
  const word = (n: number) => (n === 1 ? 'огр' : n < 5 ? 'огра' : 'огров')
  return (
    <Section id="result" n={8} title="Что значат числа прогноза">
      <p>
        Каждый разыгранный бой кончается одним из четырёх исходов: <b>победа без потерь</b> (никто из героев не упал),{' '}
        <b>победа с упавшими</b>, <b>затяжной бой</b> (20 раундов без развязки) и <b>гибель партии</b>. «Победа» на странице —
        первые два вместе.
      </p>
      <GuideFigure
        wide
        caption="Исходы для четырёх героев 3 уровня против 1–5 огров"
        note="Наведите на полосу — доля исхода. Справа — сложность по шкале опыта (2014)"
        table={{
          head: ['Огров', 'Без потерь', 'С упавшими', 'Затяжной', 'Гибель', 'Раундов', 'Шкала опыта'],
          rows: data.map(({ count, r }) => [count, pct1(r.clean), pct1(r.win - r.clean), pct1(Math.max(0, 1 - r.win - r.wipe)), pct1(r.wipe), r.rounds.toFixed(1), rateMeter('2014', levels, Array<number>(count).fill(2)).label]),
        }}
      >
        <StackedRows
          label="Чем больше огров, тем меньше побед без потерь и больше гибелей партии"
          parts={OUTCOMES}
          rows={data.map(({ count, r }) => ({
            label: `${count} ${word(count)}`,
            note: rateMeter('2014', levels, Array<number>(count).fill(2)).label.toLowerCase(),
            values: { clean: r.clean, win: r.win - r.clean, stall: Math.max(0, 1 - r.win - r.wipe), wipe: r.wipe },
          }))}
        />
      </GuideFigure>
      <p>
        Видно, как резко меняется исход: один огр — прогулка, два — почти всегда победа, но кто-то падает, три — монетка, четыре
        — почти верная гибель. Так и бывает в D&D: каждый лишний противник добавляет атак за раунд и раунд к бою, и это
        складывается.
      </p>
      <dl className="gd-defs">
        <div>
          <dt>Итог</dt>
          <dd>
            Лёгкая победа — побеждают в 95% боёв и в трёх четвертях без потерь; победа с потерями — побеждают в 85%; рискованно — от
            60%; скорее поражение — от 30%; ниже — почти верная гибель.
          </dd>
        </div>
        <div>
          <dt>Урон партии и противников</dt>
          <dd>Сколько в среднем наносит каждая сторона за раунд в разыгранных боях — со всеми способностями и заклинаниями.</dd>
        </div>
        <div>
          <dt>Длится</dt>
          <dd>Средняя длина боя в раундах.</dd>
        </div>
        <div>
          <dt>Падает героев</dt>
          <dd>Сколько героев в среднем оказывается на 0 хитов к концу боя.</dd>
        </div>
        <div>
          <dt>Урон/раунд у героя</dt>
          <dd>Средний урон за его ход в разыгранных боях.</dd>
        </div>
        <div>
          <dt>На врага</dt>
          <dd>Сколько раундов герою нужно в одиночку на среднего противника: средние хиты врага ÷ его урон за раунд.</dd>
        </div>
        <div>
          <dt>Шанс упасть</dt>
          <dd>Доля боёв, где герой опустился до 0 хитов. Ниже — сколько хитов у него в среднем остаётся к концу боя.</dd>
        </div>
      </dl>
    </Section>
  )
}

/* ---------- 9. ограничения ---------- */

function Limits() {
  return (
    <Section id="limits" n={9} title="Чего модель не знает">
      <ul className="gd-limits">
        <li>лечения и спасбросков от смерти — упавший герой выбывает до конца боя;</li>
        <li>контроля: сна, паралича, страха, опутывания;</li>
        <li>бонусных действий, реакций и легендарных действий монстров;</li>
        <li>регенерации, сопротивлений и иммунитетов монстров;</li>
        <li>дыхания и других перезаряжаемых способностей;</li>
        <li>укрытия, местности, тактики и отступления.</li>
      </ul>
      <p>
        Поэтому прогноз — ориентир для мастера, а не приговор. Монстры с яркими особыми способностями обычно опаснее, чем
        показывает модель, а партия с жрецом — живучее.
      </p>
      <p className="gd-end">
        <Link to="/tools/encounter" className="it-btn is-main">
          <ArrowLeft aria-hidden="true" /> К расчёту сложности
        </Link>
      </p>
    </Section>
  )
}
