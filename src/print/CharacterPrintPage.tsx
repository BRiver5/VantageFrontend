/**
 * /characters/:id/print — лист героя для печати на A4 (и «Сохранить как PDF»):
 * чёрно-белый, в духе бумажного листа. Первая страница — числа, навыки, атаки,
 * снаряжение, умения и личность; вторая — заклинания; третья — предыстория и
 * заметки, если они есть. С `?auto=1` (кнопка на листе) печать стартует сама.
 * Открывается и для чужого листа «по ссылке» — без входа.
 */
import type { ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ChevronLeft, Loader2, Printer, WalletCards } from 'lucide-react'
import { cleanDescription } from '../api'
import { parseAbilityText } from '../abilities/AbilityText'
import { buildAttacks, buildFeatureRows } from '../characters/sheet/sheetRows'
import { ABILITY_LABELS } from '../types/character'
import type { SheetView } from '../types/character'
import {
  classesLine,
  clip,
  COINS,
  printAbilities,
  printItems,
  printSkills,
  printSpellLevels,
  ruDice,
  signed,
} from './sheetPrint'
import { usePrintData, usePrintDocument, type PrintData } from './usePrintData'
import './print-sheet.css'

export default function CharacterPrintPage() {
  const { id } = useParams<{ id: string }>()
  const [params] = useSearchParams()
  const state = usePrintData(id)
  const ready = state.status === 'ready'
  usePrintDocument(ready, params.get('auto') === '1', ready ? `${state.data.view.basic_info.name || 'Герой'} — лист персонажа` : null)

  return (
    <div className="ps-root">
      <nav className="ps-toolbar">
        <Link to={`/characters/${id}`} className="back-link back-link--btn">
          <ChevronLeft aria-hidden="true" /> к листу
        </Link>
        <span className="ps-toolbar-hint">A4, книжная ориентация. В окне печати можно выбрать «Сохранить как PDF».</span>
        <Link to={`/characters/${id}/spell-cards`} className="cw-mini-btn">
          <WalletCards aria-hidden="true" /> карточки заклинаний
        </Link>
        <button type="button" className="cs-btn" onClick={() => window.print()} disabled={!ready}>
          <Printer aria-hidden="true" /> Печать
        </button>
      </nav>
      {state.status === 'loading' && (
        <p className="muted ps-status">
          <Loader2 className="cw-spin" aria-hidden="true" /> Готовим лист к печати…
        </p>
      )}
      {state.status === 'error' && <p className="auth-error ps-status">{state.message}</p>}
      {ready && <PrintSheet data={state.data} />}
    </div>
  )
}

/** Текст умения одной строкой: без служебных строк уровня и требования */
function featurePlain(raw: string): string {
  return parseAbilityText(cleanDescription(raw))
    .blocks.map((b) => (b.kind === 'list' ? `${b.intro} ${b.items.join('; ')}` : b.lead ? `${b.lead}. ${b.text}` : b.text))
    .join(' ')
}

/** Подписанное поле: значение над линией, подпись под ней — как на бумажном листе */
function Field({ label, value, wide }: { label: string; value: ReactNode; wide?: boolean }) {
  return (
    <div className={`ps-field${wide ? ' is-wide' : ''}`}>
      <span className="ps-field-value">{value || ' '}</span>
      <span className="ps-field-label">{label}</span>
    </div>
  )
}

/** Кружок владения: пустой, закрашенный, двойной (компетентность) */
function Dot({ level }: { level: 0 | 1 | 2 }) {
  return <span className={`ps-dot is-${level}`} aria-label={level === 2 ? 'компетентность' : level === 1 ? 'владение' : undefined} />
}

/** Число в рамке с подписью: КД, инициатива, скорость */
function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="ps-stat">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  )
}

function Box({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`ps-box ${className}`}>
      <h3 className="ps-box-title">{title}</h3>
      {children}
    </section>
  )
}

/** Пустые кружки для отметок: ячейки, спасброски от смерти */
const Circles = ({ n, filled = 0 }: { n: number; filled?: number }) => (
  <span className="ps-circles" aria-label={`${n}`}>
    {Array.from({ length: n }, (_, i) => (
      <span key={i} className={`ps-circle${i < filled ? ' is-on' : ''}`} />
    ))}
  </span>
)

function PrintSheet({ data }: { data: PrintData }) {
  const v = data.view
  const info = v.basic_info
  const abilities = printAbilities(v)
  const skills = printSkills(v)
  const mod = (k: keyof SheetView['ability_scores']) => v.ability_scores[k].modifier ?? 0
  const attacks = buildAttacks(v, mod, v.proficiency_bonus)
  const features = buildFeatureRows(v, data.feats)
  // чем больше умений, тем короче их тексты — чтобы первая страница не расползалась
  const featLen = features.length > 18 ? 0 : features.length > 12 ? 90 : features.length > 7 ? 160 : 260
  const items = printItems(v)
  const levels = printSpellLevels(v, data.lookup)
  const sc = v.spellcasting
  const caster = info.classes.find((c) => c.is_caster)
  const flags = v.extras?.flags ?? []
  const race = [info.race.name, info.subrace?.name].filter((x) => x && x !== '—').join(', ')
  const looks = [
    ['Пол', info.gender],
    ['Возраст', info.age != null ? String(info.age) : ''],
    ['Рост', info.height],
    ['Вес', info.weight],
    ['Глаза', info.eyes],
    ['Кожа', info.skin],
    ['Волосы', info.hair],
  ].filter(([, x]) => x && String(x).trim())
  const p = v.personality
  const hasStory = !!(v.backstory.trim() || v.notes.trim())

  return (
    <div className="ps-paper">
      {/* ---------- страница 1 ---------- */}
      <section className="ps-page">
        <header className="ps-head">
          <div className="ps-name">
            <span className="ps-field-value">{info.name || ' '}</span>
            <span className="ps-field-label">Имя персонажа</span>
          </div>
          <div className="ps-head-grid">
            <Field label="Класс и уровень" value={classesLine(info)} wide />
            <Field label="Предыстория" value={info.background?.name && info.background.name !== '—' ? info.background.name : ''} />
            <Field label="Игрок" value={info.player_display_name ?? ''} />
            <Field label="Раса" value={race} />
            <Field label="Мировоззрение" value={info.alignment} />
            <Field label="Опыт" value={info.experience_points ? String(info.experience_points) : ''} />
            <Field label="Уровень" value={String(info.total_level)} />
          </div>
        </header>

        <div className="ps-cols">
          {/* --- колонка 1: характеристики, спасброски, навыки --- */}
          <div className="ps-col ps-col--stats">
            <div className="ps-abilities-wrap">
              <div className="ps-abilities">
                {abilities.map((a) => (
                  <div key={a.key} className="ps-ability">
                    <span className="ps-ability-name">{a.label}</span>
                    <b className="ps-ability-mod">{a.mod}</b>
                    <span className="ps-ability-score">{a.score}</span>
                  </div>
                ))}
              </div>
              <div className="ps-abilities-side">
                <div className="ps-pill">
                  <b className="ps-pill-box">{v.combat.inspiration ? '✓' : ' '}</b>
                  <span>Вдохновение</span>
                </div>
                <div className="ps-pill">
                  <b className="ps-pill-box">{signed(v.proficiency_bonus)}</b>
                  <span>Бонус мастерства</span>
                </div>
                <Box title="Спасброски">
                  <ul className="ps-checklist">
                    {abilities.map((a) => (
                      <li key={a.key}>
                        <Dot level={a.saveProf ? 1 : 0} />
                        <b>{a.save}</b> {a.label}
                      </li>
                    ))}
                  </ul>
                </Box>
                <Box title="Навыки">
                  <ul className="ps-checklist">
                    {skills.map((s) => (
                      <li key={s.key}>
                        <Dot level={s.prof} />
                        <b>{s.mod}</b> {s.label} <i>({s.abbr})</i>
                      </li>
                    ))}
                  </ul>
                </Box>
              </div>
            </div>
            <div className="ps-pill ps-pill--wide">
              <b className="ps-pill-box">{v.combat.passive_perception}</b>
              <span>Пассивная Мудрость (Внимательность)</span>
            </div>
            <Box title="Владения и языки" className="ps-grow">
              <dl className="ps-profs">
                {(
                  [
                    ['Доспехи', v.proficiencies.armor],
                    ['Оружие', v.proficiencies.weapons],
                    ['Инструменты', v.proficiencies.tools],
                    ['Языки', v.proficiencies.languages],
                  ] as const
                ).map(([label, list]) => (
                  <div key={label}>
                    <dt>{label}:</dt> <dd>{list.length ? list.join(', ') : '—'}</dd>
                  </div>
                ))}
              </dl>
            </Box>
          </div>

          {/* --- колонка 2: бой, атаки, снаряжение --- */}
          <div className="ps-col">
            <div className="ps-stats-row">
              <Stat label="Класс доспеха" value={v.combat.armor_class} />
              <Stat label="Инициатива" value={signed(v.combat.initiative)} />
              <Stat label="Скорость" value={`${v.combat.speed} фт.`} />
            </div>
            <div className="ps-hp">
              <div className="ps-hp-max">
                Максимум хитов: <b>{v.combat.hit_points.max}</b>
              </div>
              <div className="ps-hp-write" />
              <span className="ps-field-label">Текущие хиты</span>
            </div>
            <div className="ps-hp ps-hp--temp">
              <div className="ps-hp-write" />
              <span className="ps-field-label">Временные хиты</span>
            </div>
            <div className="ps-stats-row">
              <div className="ps-stat ps-stat--text">
                <span className="ps-stat-sub">Всего: {ruDice(v.combat.hit_dice.total)}</span>
                <span className="ps-hp-write ps-hp-write--sm" />
                <span>Кости хитов</span>
              </div>
              <div className="ps-stat ps-stat--text">
                <span className="ps-death">
                  Успехи <Circles n={3} />
                </span>
                <span className="ps-death">
                  Провалы <Circles n={3} />
                </span>
                <span>Спасброски от смерти</span>
              </div>
            </div>
            <Box title="Атаки и заклинания">
              <table className="ps-table">
                <thead>
                  <tr>
                    <th>Название</th>
                    <th>Бонус</th>
                    <th>Урон / вид</th>
                  </tr>
                </thead>
                <tbody>
                  {attacks.map((a) => (
                    <tr key={a.key}>
                      <td>
                        {a.name}
                        {a.range && <i> · {a.range}</i>}
                      </td>
                      <td>{signed(a.attack_bonus)}</td>
                      <td>
                        {ruDice(a.damage)} {a.damage_type}
                        {a.versatile && <i> ({ruDice(a.versatile)} двумя руками)</i>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {(v.extras?.perAction ?? 1) > 1 && <p className="ps-note">Атак за действие «Атака»: {v.extras?.perAction}</p>}
            </Box>
            <Box title="Снаряжение" className="ps-grow">
              <div className="ps-coins">
                {COINS.map((c) => (
                  <span key={c.key}>
                    <i>{c.label}</i>
                    <b>{v.inventory.currency[c.key] || ' '}</b>
                  </span>
                ))}
              </div>
              <ul className="ps-items">
                {items.map((it, i) => (
                  <li key={i}>
                    {it.name}
                    {it.qty > 1 && <b> ×{it.qty}</b>}
                    {it.marks && <i> ({it.marks})</i>}
                  </li>
                ))}
              </ul>
            </Box>
          </div>

          {/* --- колонка 3: личность, умения --- */}
          <div className="ps-col">
            <Box title="Личность" className="ps-persona">
              {(
                [
                  ['Черты характера', p.traits],
                  ['Идеалы', p.ideals],
                  ['Привязанности', p.bonds],
                  ['Слабости', p.flaws],
                ] as const
              ).map(([label, text]) => (
                <div key={label} className="ps-persona-row">
                  <span className="ps-field-label">{label}</span>
                  <p>{text.trim() ? clip(text, 240) : ' '}</p>
                </div>
              ))}
            </Box>
            <Box title="Умения и особенности" className="ps-grow ps-features">
              {features.map((f) => {
                const text = featLen ? clip(featurePlain(f.text), featLen) : ''
                return (
                  <p key={f.key} className={f.disabled ? 'is-off' : ''}>
                    <b>{f.title.replace(/\.$/, '')}.</b> {f.sub && <i>{f.sub.replace(/\.$/, '')}. </i>}
                    {text}
                  </p>
                )
              })}
              {flags.length > 0 && (
                <>
                  <h4 className="ps-sub">Помнить за столом</h4>
                  <ul className="ps-flags">
                    {flags.map((f) => (
                      <li key={f.key}>{f.label}</li>
                    ))}
                  </ul>
                </>
              )}
            </Box>
          </div>
        </div>
      </section>

      {/* ---------- страница 2: заклинания ---------- */}
      {(sc.is_spellcaster || levels.length > 0) && (
        <section className="ps-page ps-page--break">
          <header className="ps-head ps-head--spells">
            <div className="ps-name">
              <span className="ps-field-value">{caster?.name ?? info.name}</span>
              <span className="ps-field-label">Заклинатель</span>
            </div>
            <div className="ps-stats-row">
              <Stat
                label="Базовая характеристика"
                value={sc.spellcasting_ability ? ABILITY_LABELS[sc.spellcasting_ability].label : '—'}
              />
              <Stat label="Сл спасброска" value={sc.spell_save_dc ?? '—'} />
              <Stat label="Бонус атаки" value={sc.spell_attack_bonus != null ? signed(sc.spell_attack_bonus) : '—'} />
            </div>
          </header>
          <p className="ps-legend">
            <span className="ps-check is-on" /> подготовлено · <span className="ps-check" /> не подготовлено (можно отмечать карандашом) · К — концентрация · Р — ритуал
          </p>
          <div className="ps-spells">
            {levels.map((l) => (
              <section key={l.level} className="ps-spell-level">
                <header>
                  <b>{l.level === 0 ? 'Заговоры' : `${l.level} круг`}</b>
                  {l.slots > 0 && (
                    <span>
                      {l.pact ? 'ячейки договора' : 'ячейки'} <Circles n={l.slots} />
                    </span>
                  )}
                </header>
                {l.spells.length === 0 && <p className="ps-note">—</p>}
                <ul>
                  {l.spells.map((s) => (
                    <li key={s.name}>
                      {s.fixed ? <span className="ps-check is-none" /> : <span className={`ps-check${s.prepared ? ' is-on' : ''}`} />}
                      <span className="ps-spell-main">
                        <b>{s.name}</b>
                        {(s.conc || s.ritual) && <em> {[s.conc && 'К', s.ritual && 'Р'].filter(Boolean).join(' ')}</em>}
                        {s.note && <i> · {s.note}</i>}
                        <span className="ps-spell-facts">
                          {[s.school, s.time, s.range, s.components, s.duration].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>
      )}

      {/* ---------- страница 3: внешность, предыстория, заметки ---------- */}
      {(hasStory || looks.length > 0) && (
        <section className="ps-page ps-page--break">
          {looks.length > 0 && (
            <div className="ps-head-grid ps-looks">
              {looks.map(([label, val]) => (
                <Field key={label} label={label!} value={String(val)} />
              ))}
            </div>
          )}
          {v.backstory.trim() && (
            <Box title="Предыстория персонажа">
              <div className="ps-prose">
                {cleanDescription(v.backstory)
                  .split(/\n+/)
                  .map((t, i) => (
                    <p key={i}>{t}</p>
                  ))}
              </div>
            </Box>
          )}
          {v.notes.trim() && (
            <Box title="Заметки">
              <div className="ps-prose">
                {cleanDescription(v.notes)
                  .split(/\n+/)
                  .map((t, i) => (
                    <p key={i}>{t}</p>
                  ))}
              </div>
            </Box>
          )}
        </section>
      )}
    </div>
  )
}
