/** Разделы 1–4 статьи о сложности боя: два расчёта, шкала опыта, «Монте-Карло», как читаются монстры */
import { useMemo } from 'react'
import { formatXp } from '../../rooms/gm/encounter'
import { rateMeter } from '../encounterRules'
import { convergence, exampleOgre, exampleParty } from '../guideData'
import { GuideFigure, LineChart } from '../guideCharts'
import { C1, C2, pct, pct1 } from './style'
import { Section } from './Section'

export function Two() {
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

export function Xp() {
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

export function MonteCarlo() {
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

export function Monsters() {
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
