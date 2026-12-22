/** Разделы 7–9 статьи о сложности боя: удача сторон, что значат числа прогноза, чего модель не знает */
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { rateMeter } from '../encounterRules'
import { SWING } from '../combatSim'
import { exampleOgre, exampleParty, luckDensity, outcomesByCount } from '../guideData'
import { GuideFigure, LineChart, StackedRows } from '../guideCharts'
import { C1, OUTCOMES, pct1 } from './style'
import { Section } from './Section'
import { buttonClass } from '../../ui/kit'

export function Luck() {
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

export function Result() {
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

export function Limits() {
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
        <Link to="/tools/encounter" className={buttonClass({ variant: 'primary', size: 'sm' })}>
          <ArrowLeft aria-hidden="true" /> К расчёту сложности
        </Link>
      </p>
    </Section>
  )
}
