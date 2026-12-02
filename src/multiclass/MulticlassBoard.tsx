/**
 * Всё о собранном персонаже под сценой мультикласса: сводка (уровень, бонус
 * мастерства, кости хитов, хиты, ячейки), владения с учётом правил
 * мультикласса, стартовое снаряжение, ЕДИНАЯ таблица развития (строка —
 * уровень персонажа: какой класс его получил и что принёс) и тексты умений
 * в том же порядке.
 */
import { Fragment, useMemo, type CSSProperties, type ReactNode } from 'react'
import { Heart, ScrollText, Shield, Sparkles, Swords } from 'lucide-react'
import type { GameClass } from '../api'
import { ClassArticle } from '../classArticle'
import { parseClassProficiencies } from '../classProficiencies'
import { isHtmlDescription } from '../classArticleHtml'
import { StartingEquipment, hasStartingEquipment } from '../pages/StartingEquipment'
import { DetailSection } from '../pages/details/shared'
import { countLabel } from '../lib/plural'
import { buildTimeline, anchorFor, type BuildClass, type LevelOrder, type TimelineRow } from './progression'
import { multiclassPrereq, multiclassProficiencies, type MulticlassProficiencies } from './rules'
import { accentOf } from './accents'

const CIRCLES = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

/* ---------- Сборка статьи умений ---------- */

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;'))
}

/**
 * HTML умения с якорями под слот: у двух классов могут совпасть id
 * (feature.ASI у всех), поэтому все id и внутренние ссылки получают префикс.
 */
function prefixFeatureHtml(html: string, slotKey: string, anchorId: string): string {
  if (typeof DOMParser === 'undefined') return html
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const root = doc.body.firstElementChild!
  root.querySelectorAll('[id]').forEach((el) => {
    el.id = anchorFor(slotKey, el.id)
  })
  root.querySelectorAll('a[href^="#"]').forEach((a) => {
    const id = decodeURIComponent((a.getAttribute('href') ?? '').slice(1))
    if (id) a.setAttribute('href', `#${anchorFor(slotKey, id)}`)
  })
  // якорь, придуманный разбором (у заголовка не было id), — ставим на заголовок
  const want = anchorFor(slotKey, anchorId)
  if (!root.querySelector(`[id="${CSS.escape(want)}"]`)) {
    const h = root.querySelector('h3, h4')
    if (h) h.id = want
  }
  return root.innerHTML
}

function assembleArticle(classes: BuildClass[], rows: TimelineRow[]): string {
  const chunks: string[] = []
  for (const row of rows) {
    const cls = classes[row.slot]
    const entries = [
      ...cls.classFeatures.filter((f) => f.level === row.classLevel).map((f) => ({ f, key: cls.key, sub: false })),
      ...cls.subFeatures.filter((f) => f.level === row.classLevel).map((f) => ({ f, key: `${cls.key}s`, sub: true })),
    ]
    if (!entries.length) continue
    chunks.push(
      `<div class="mc-art-level" data-mc="${row.slot}">` +
        `<span class="mc-art-lvl">${row.characterLevel}</span>` +
        `<span class="mc-art-cls">${escapeHtml(cls.name)} · ${row.classLevel} ур.</span>` +
        `</div>`,
    )
    for (const { f, key, sub } of entries) {
      chunks.push(
        `<div class="mc-art-feat${sub ? ' is-sub' : ''}" data-mc="${row.slot}">` +
          (sub && cls.subclassName ? `<span class="mc-art-origin">${escapeHtml(cls.subclassName)}</span>` : '') +
          prefixFeatureHtml(f.html, key, f.anchorId) +
          `</div>`,
      )
    }
  }
  return chunks.join('')
}

/** Прокрутка к умению в статье ниже — как ссылки-«кнопки» внутри статьи класса. */
function jumpTo(id: string) {
  const target = document.getElementById(id)
  if (!target) return
  for (let d = target.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true
  target.scrollIntoView({ behavior: 'smooth', block: 'center' })
  target.classList.add('ca-flash')
  window.setTimeout(() => target.classList.remove('ca-flash'), 1400)
}

/* ---------- Части ---------- */

function Tag({ index, children }: { index: number; children: ReactNode }) {
  return (
    <span className="mc-tag" style={{ '--mc-accent': accentOf(index) } as CSSProperties}>
      {children}
    </span>
  )
}

function SummaryTile({ label, icon, children, wide }: { label: string; icon: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`mc-tile-stat${wide ? ' is-wide' : ''}`}>
      <span className="mc-tile-stat-label">
        {icon}
        {label}
      </span>
      <span className="mc-tile-stat-value">{children}</span>
    </div>
  )
}

function SlotPips({ slots }: { slots: number[] }) {
  if (!slots.length) return <span className="mc-dim">—</span>
  return (
    <span className="mc-slotpips">
      {slots.map((n, i) => (
        <span key={i} className="mc-slotpip" title={`${i + 1} круг: ${countLabel(n, ['ячейка', 'ячейки', 'ячеек'])}`}>
          <i>{i + 1}</i>
          <b>{n}</b>
        </span>
      ))}
    </span>
  )
}

/* ---------- Доска ---------- */

export interface BoardClass extends BuildClass {
  cls: GameClass
}

export function MulticlassBoard({
  classes,
  order,
  onOrder,
}: {
  classes: BoardClass[]
  order: LevelOrder
  onOrder: (o: LevelOrder) => void
}) {
  const rows = useMemo(() => buildTimeline(classes, order), [classes, order])
  const total = rows.length
  const last = rows[rows.length - 1]
  const primary = classes[0]

  const hpSum = rows.reduce((n, r) => n + r.hpGain, 0)
  const hitDice = useMemo(() => {
    const byDie = new Map<number, number>()
    for (const c of classes) byDie.set(c.hitDie, (byDie.get(c.hitDie) ?? 0) + c.level)
    return [...byDie.entries()].sort((a, b) => b[0] - a[0])
  }, [classes])

  // столбцы ячеек — только круги, которые хоть где-то появляются
  const maxCircle = rows.reduce((m, r) => Math.max(m, r.slots.length), 0)
  const hasPact = rows.some((r) => r.pact)

  const primaryProf = useMemo(
    () => (primary.cls.description && isHtmlDescription(primary.cls.description) ? parseClassProficiencies(primary.cls.description) : {}),
    [primary.cls.description],
  )
  const extraProf = classes.slice(1).map((c) => ({ c, p: multiclassProficiencies(c.name, c.edition) }))

  const article = useMemo(() => assembleArticle(classes, rows), [classes, rows])

  const profRow = (label: string, key: keyof MulticlassProficiencies, own: string | undefined) => {
    const lines: ReactNode[] = []
    if (own) lines.push(<span key="p" className="mc-prof-line"><Tag index={0}>{primary.name}</Tag>{own}</span>)
    extraProf.forEach(({ c, p }, i) => {
      const v = p?.[key]
      if (v) lines.push(<span key={c.key} className="mc-prof-line"><Tag index={i + 1}>{c.name}</Tag>{v}</span>)
    })
    if (!lines.length) return null
    return (
      <div className="stat-row mc-prof-row">
        <span className="stat-row-label">{label}</span>
        <span className="stat-row-value mc-prof-lines">{lines}</span>
      </div>
    )
  }

  const unknown = extraProf.filter(({ p }) => p == null).map(({ c }) => c.name)

  return (
    <div className="mc-board">
      {/* ---------- состав и сводка ---------- */}
      <section className="mc-summary">
        <div className="mc-compo" role="img" aria-label={classes.map((c) => `${c.name} ${c.level}`).join(', ')}>
          {classes.map((c, i) => (
            <span
              key={c.key}
              className="mc-compo-seg"
              style={{ flexGrow: c.level, '--mc-accent': accentOf(i) } as CSSProperties}
            >
              <span className="mc-compo-name">{c.name}</span>
              <b>{c.level}</b>
            </span>
          ))}
        </div>

        <div className="mc-stats">
          <SummaryTile label="Уровень" icon={<Shield aria-hidden="true" />}>
            <b className="mc-big">{total}</b>
          </SummaryTile>
          <SummaryTile label="Бонус мастерства" icon={<Swords aria-hidden="true" />}>
            <b className="mc-big">+{last?.profBonus ?? 2}</b>
          </SummaryTile>
          <SummaryTile label="Кости хитов" icon={<Heart aria-hidden="true" />}>
            {hitDice.map(([die, count], i) => (
              <Fragment key={die}>
                {i > 0 && <span className="mc-dim"> + </span>}
                <b>{count}к{die}</b>
              </Fragment>
            ))}
          </SummaryTile>
          <SummaryTile label="Хиты (среднее)" icon={<Heart aria-hidden="true" />}>
            <b className="mc-big">{hpSum}</b>
            <span className="mc-dim"> + {total} × мод. Тел</span>
          </SummaryTile>
          <SummaryTile label="Ячейки заклинаний" icon={<Sparkles aria-hidden="true" />} wide>
            <SlotPips slots={last?.slots ?? []} />
            {last?.pact && (
              <span className="mc-pact">
                Договор: <b>{last.pact.count}</b> × {last.pact.circle} круг
              </span>
            )}
          </SummaryTile>
        </div>
      </section>

      {/* ---------- требования и владения ---------- */}
      <DetailSection title="Владения">
        <div className="stat-rows mc-profs">
          <div className="stat-row mc-prof-row">
            <span className="stat-row-label">Требования</span>
            <span className="stat-row-value mc-prof-lines">
              {classes.map((c, i) => {
                const req = multiclassPrereq(c.name)
                return req ? (
                  <span key={c.key} className="mc-prof-line">
                    <Tag index={i}>{c.name}</Tag>
                    {req}
                  </span>
                ) : null
              })}
            </span>
          </div>
          {profRow('Доспехи', 'armor', primaryProf.armor)}
          {profRow('Оружие', 'weapons', primaryProf.weapons)}
          {profRow('Инструменты', 'tools', primaryProf.tools)}
          {primaryProf.savingThrows && (
            <div className="stat-row mc-prof-row">
              <span className="stat-row-label">Спасброски</span>
              <span className="stat-row-value mc-prof-lines">
                <span className="mc-prof-line">
                  <Tag index={0}>{primary.name}</Tag>
                  {primaryProf.savingThrows}
                </span>
                <span className="mc-note">Спасброски даёт только первый класс.</span>
              </span>
            </div>
          )}
          {profRow('Навыки', 'skills', primaryProf.skills)}
        </div>
        <p className="mc-note">
          Первый класс даёт все свои владения, следующие — только сокращённый набор из правил мультиклассирования.
          {unknown.length > 0 && <> Для классов «{unknown.join('», «')}» сокращённого набора в правилах нет — сверьтесь с их описанием.</>}
        </p>
      </DetailSection>

      {hasStartingEquipment(primary.cls.starting_equipment, primary.cls.starting_equipment_text) && (
        <DetailSection title="Стартовое снаряжение">
          <p className="mc-note mc-note--top">
            <Tag index={0}>{primary.name}</Tag> Снаряжение даёт только класс, с которого персонаж начинал; остальные классы его не добавляют.
          </p>
          <StartingEquipment
            grants={primary.cls.starting_equipment}
            sourceText={primary.cls.starting_equipment_text}
            backLabel={primary.name}
          />
        </DetailSection>
      )}

      {/* ---------- общая таблица ---------- */}
      <section className="detail-section">
        <div className="mc-table-head">
          <h2 className="detail-subtitle gold-text">Таблица развития</h2>
          <div className="mc-seg" role="radiogroup" aria-label="Порядок уровней">
            <span className="mc-seg-label">Уровни:</span>
            <button type="button" role="radio" aria-checked={order === 'sequential'} className={`mc-seg-btn${order === 'sequential' ? ' is-on' : ''}`} onClick={() => onOrder('sequential')}>
              подряд
            </button>
            <button type="button" role="radio" aria-checked={order === 'alternate'} className={`mc-seg-btn${order === 'alternate' ? ' is-on' : ''}`} onClick={() => onOrder('alternate')}>
              поочерёдно
            </button>
          </div>
        </div>

        <div className="ctable-wrap mc-table-wrap">
          <table className="ctable mc-table">
            <thead>
              <tr>
                <th rowSpan={maxCircle ? 2 : 1} className="ctable-lvl-h">Ур.</th>
                <th rowSpan={maxCircle ? 2 : 1} className="mc-th-cls">Класс</th>
                <th rowSpan={maxCircle ? 2 : 1} className="ctable-num-h" title="Бонус мастерства">БМ</th>
                <th rowSpan={maxCircle ? 2 : 1} className="ctable-num-h" title="Хиты за уровень (среднее, без Телосложения)">Хиты</th>
                <th rowSpan={maxCircle ? 2 : 1} className="ctable-feat-h">Умения</th>
                {maxCircle > 0 && <th colSpan={maxCircle} className="ctable-group-h">Ячейки заклинаний</th>}
                {hasPact && <th rowSpan={maxCircle ? 2 : 1} className="ctable-num-h">Договор</th>}
              </tr>
              {maxCircle > 0 && (
                <tr>
                  {CIRCLES.slice(0, maxCircle).map((c) => (
                    <th key={c} className="ctable-num-h">{c}</th>
                  ))}
                </tr>
              )}
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const cls = classes[r.slot]
                const prev = rows[i - 1]
                const switched = !prev || prev.slot !== r.slot
                return (
                  <tr
                    key={r.characterLevel}
                    className={`mc-tr${switched ? ' is-switch' : ''}`}
                    style={{ '--mc-accent': accentOf(r.slot) } as CSSProperties}
                  >
                    <td className="ctable-lvl mc-td-lvl">{r.characterLevel}</td>
                    <td className="mc-td-cls">
                      <span className="mc-cls-chip">
                        {cls.name} <b>{r.classLevel}</b>
                      </span>
                    </td>
                    <td className={`ctable-prof${prev && prev.profBonus !== r.profBonus ? ' mc-up' : ''}`}>+{r.profBonus}</td>
                    <td className="ctable-num mc-td-hp">
                      {r.hpFirst ? <span title="Первый уровень — максимум кости">{r.hpGain}</span> : `+${r.hpGain}`}
                    </td>
                    <td className="ctable-feat">
                      {r.features.length ? (
                        r.features.map((f, fi) =>
                          f.anchor ? (
                            <button
                              key={fi}
                              type="button"
                              className={`ctable-feat-item mc-feat-chip${f.origin === 'subclass' ? ' is-sub' : ''}`}
                              onClick={() => jumpTo(f.anchor!)}
                              title={f.origin === 'subclass' ? `${cls.subclassName ?? 'Подкласс'}` : cls.name}
                            >
                              {f.name}
                            </button>
                          ) : (
                            <span key={fi} className={`ctable-feat-item mc-feat-chip${f.origin === 'subclass' ? ' is-sub' : ''}`}>
                              {f.name}
                            </span>
                          ),
                        )
                      ) : (
                        <span className="ctable-dash">—</span>
                      )}
                      {r.resources.length > 0 && (
                        <span className="mc-res">
                          {r.resources.map((x) => (
                            <span key={x.label}>
                              {x.label}: <b>{x.value}</b>
                            </span>
                          ))}
                        </span>
                      )}
                    </td>
                    {CIRCLES.slice(0, maxCircle).map((_, ci) => {
                      const v = r.slots[ci]
                      const grew = v != null && v !== (prev?.slots[ci] ?? undefined)
                      return (
                        <td key={ci} className={`ctable-num mc-td-slot${grew ? ' mc-up' : ''}`}>
                          {v ?? <span className="ctable-dash">—</span>}
                        </td>
                      )
                    })}
                    {hasPact && (
                      <td className="ctable-num mc-td-pact">
                        {r.pact ? (
                          <>
                            {r.pact.count}<span className="mc-dim">×</span>{r.pact.circle}
                          </>
                        ) : (
                          <span className="ctable-dash">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mc-note">
          Бонус мастерства — по общему уровню персонажа. Хиты: на 1-м уровне максимум кости первого класса, дальше
          среднее кости того класса, что получил уровень. {maxCircle > 0 && 'Ячейки — по таблице мультиклассового заклинателя (один заклинатель — по своей таблице).'}{' '}
          {hasPact && 'Ячейки Магии договора колдуна считаются отдельно и тратятся на любые заклинания.'}
        </p>
      </section>

      {/* ---------- тексты умений ---------- */}
      {article && (
        <section className="detail-section mc-article">
          <h2 className="detail-subtitle gold-text">
            <ScrollText aria-hidden="true" className="mc-h-icon" /> Умения по уровням
          </h2>
          <ClassArticle html={article} cutSubclasses={false} backLabel={classes.map((c) => c.name).join(' / ')} />
        </section>
      )}
    </div>
  )
}
