/**
 * Страница заклинания (/spells/:id): печати компонентов, длительность, что делает в бою (механика
 * сервера), область в клетках и 3D-сцена области (SpellArea).
 */
import { useParams } from 'react-router-dom'
import {
  Expand,
  Eye,
  Hourglass,
  Shield,
  Sparkles,
  Star,
  Swords,
  Target,
  VenetianMask,
  X,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Spell, SpellMechanics } from '../../api'
import { SourceBadge } from '../catalog/shared'
import { SpellSchoolMark, spellSchoolIcon } from '../../spellSchools'
import { useAppShell } from '../../shell'
import { Chip, DetailShell, HexBadge, Rich, type DetailFrame } from './shared'
import { useBookRef, useContextualBack, useOne } from './hooks'
import { ElementEditionToggle } from '../../editions/EditionControls'
import { SpellArea } from './SpellArea'
import { showSpellArea } from './spellAreaGeometry'
import { DAMAGE_TYPES } from '../../rules/codes'
import { PriceMark } from '../../coins'
import { useKeybinding } from '../../input/useKeybinding'

const CONCENTRATION_HINT =
  'Концентрация: одновременно можно поддерживать только одно такое заклинание. ' +
  'Получив урон, совершите спасбросок Телосложения (Сл 10 или половина урона, что больше) — при провале заклинание прерывается. ' +
  'Также прерывается, если вы недееспособны или умерли.'

const ABILITY_RU: Record<string, string> = {
  str: 'Сила', dex: 'Ловкость', con: 'Телосложение', int: 'Интеллект', wis: 'Мудрость', cha: 'Харизма',
}
const ON_SAVE_RU: Record<string, string> = {
  half: 'при успехе — половина урона',
  none: 'при успехе — без урона',
  negate_effect: 'при успехе — эффекта нет',
}
const DAMAGE_RU = Object.fromEntries(DAMAGE_TYPES.map((d) => [d.code, d.ru.toLowerCase()]))

/** «8d6» → «8к6» */
const dice = (d: string) => d.replace(/d/gi, 'к')

/** «Концентрация, вплоть до 10 минут» → «вплоть до 10 минут» */
function durationWithoutConcentration(duration: string | null): string | null {
  if (!duration) return null
  const rest = duration.replace(/^\s*концентрация\s*[,:—-]?\s*/i, '').trim()
  return rest || null
}

/** Длительность-«нить»: у концентрации иконка в пунктирном кольце и подсказка с правилом */
function DurationChip({ s }: { s: Spell }) {
  if (!s.concentration) return s.duration ? <Chip icon={Hourglass}>{s.duration}</Chip> : null
  const rest = durationWithoutConcentration(s.duration)
  return (
    <span className="chip chip--conc" title={CONCENTRATION_HINT}>
      <span className="conc-ring" aria-hidden="true"><Eye /></span>
      {rest && <span>{rest}</span>}
      <i>концентрация</i>
    </span>
  )
}

/** Три печати В · С · М — горят нужные, гаснут лишние */
function ComponentSeals({ s }: { s: Spell }) {
  const c = s.components ?? {}
  const seals = [
    { on: !!c.verbal, letter: 'В', label: 'голос', hint: 'Вербальный: нужно произносить слова — не выйдет в тишине или с кляпом' },
    { on: !!c.somatic, letter: 'С', label: 'жест', hint: 'Соматический: нужна свободная рука для жестов' },
    { on: !!c.material, letter: 'М', label: 'материал', hint: 'Материальный: нужен компонент, мешочек или фокусировка' },
  ]
  return (
    <div className="spell-seals">
      {seals.map((x) => (
        <span key={x.letter} className={`spell-seal${x.on ? ' is-on' : ''}`} title={x.on ? x.hint : `${x.label} не нужен`}>
          <b>{x.letter}</b>
          <i>{x.label}</i>
        </span>
      ))}
    </div>
  )
}

function MaterialCard({ s }: { s: Spell }) {
  const text = s.material_components ?? s.mechanics?.components?.material_text
  if (!text) return null
  const cost = s.mechanics?.components?.material_cost_gp
  const consumed = !!s.mechanics?.components?.consumed
  return (
    <div className={`spell-material${consumed ? ' is-consumed' : ''}`}>
      <p>{text}</p>
      <div className="spell-material-tags">
        {cost ? <PriceMark costCopper={cost * 100} className="spell-material-cost" /> : null}
        {consumed && <span className="spell-material-flag">расходуется</span>}
        {!cost && <span className="spell-material-sub">можно заменить фокусировкой</span>}
      </div>
    </div>
  )
}

function upcastLine(m: SpellMechanics, level: number): string | null {
  const u = m.upcast
  if (!u || level === 0) return null
  const p = u.per_level
  const gain = [
    p.dice && `+${dice(p.dice)} урона`,
    p.heal_dice && `+${dice(p.heal_dice)} лечения`,
    p.targets && `+${p.targets} ${p.targets === 1 ? 'цель' : 'цели'}`,
    p.projectiles && `+${p.projectiles} ${p.projectiles === 1 ? 'снаряд' : 'снаряда'}`,
    p.size_ft && `+${p.size_ft} фт области`,
  ].filter(Boolean).join(', ')
  if (!gain) return u.note ?? null
  const step = u.every > 1 ? `каждые ${u.every} круга` : 'каждый круг'
  return `${gain} за ${step} выше ${u.from_level - 1}-го`
}

/** Что заклинание делает в бою — из разобранной сервером механики */
function EffectFacts({ s }: { s: Spell }) {
  const m = s.mechanics
  if (!m) return null
  const rows: { k: string; v: ReactNode }[] = []
  if (m.attack) rows.push({ k: 'Атака', v: m.attack === 'melee_spell' ? 'рукопашная атака заклинанием' : 'дальнобойная атака заклинанием' })
  if (m.save) rows.push({ k: 'Спасбросок', v: <>{ABILITY_RU[m.save.ability] ?? m.save.ability}<small>{ON_SAVE_RU[m.save.on_success]}</small></> })
  if (m.damage?.length) {
    rows.push({
      k: 'Урон',
      v: m.damage.map((d, i) => {
        const type = d.type ? DAMAGE_RU[d.type] ?? d.type : d.choices?.length ? d.choices.map((c) => DAMAGE_RU[c] ?? c).join(' / ') : null
        return (
          <span key={i} className="spell-dmg">
            <b>{dice(d.dice)}{d.add_mod ? ' + мод.' : ''}</b>
            {type && <em>{type}</em>}
          </span>
        )
      }),
    })
  }
  if (m.heal) rows.push({ k: 'Лечение', v: <b>{dice(m.heal.dice)}{m.heal.add_mod ? ' + мод.' : ''}</b> })
  const up = upcastLine(m, s.spell_level)
  if (up) rows.push({ k: 'Усиление', v: up })
  if (!rows.length) return null
  return (
    <SideBlock title="Эффект">
      <dl className="spell-effect">
        {rows.map((r) => (
          <div key={r.k}>
            <dt>{r.k}</dt>
            <dd>{r.v}</dd>
          </div>
        ))}
      </dl>
    </SideBlock>
  )
}

/** «Куб 15 фт» → сколько это клеток по 5 фт */
function areaCells(m: SpellMechanics | null | undefined): string | null {
  const a = m?.area
  if (!a?.size_ft) return null
  const n = Math.round(a.size_ft / 5)
  if (n < 1) return null
  switch (a.shape) {
    case 'cube':
    case 'square':
      return `${n}×${n} клеток`
    case 'line':
      return `${n} клеток в длину`
    case 'cone':
      return `${n} клеток от вас`
    case 'sphere':
    case 'cylinder':
    case 'circle':
    case 'emanation':
      return `радиус ${n} ${n === 1 ? 'клетка' : n < 5 ? 'клетки' : 'клеток'}`
    default:
      return null
  }
}

function SideBlock({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="spell-side-block">
      <h3>
        <span>{title}</span>
        {action}
      </h3>
      {children}
    </section>
  )
}

/** Крупный просмотр области: та же сцена, большая, её удобно крутить */
function AreaViewer({ spell, cells, onClose }: { spell: Spell; cells: string | null; onClose: () => void }) {
  useKeybinding('dialog.close', onClose)
  return createPortal(
    <div className="area-viewer" role="dialog" aria-label={`Область: ${spell.spell_name}`}>
      <button type="button" className="area-viewer-scrim" aria-label="Закрыть" onClick={onClose} />
      <div className="area-viewer-box">
        <header>
          <b>{spell.spell_name}</b>
          {cells && <span>{cells}</span>}
          <button type="button" className="area-viewer-x" onClick={onClose} aria-label="Закрыть" autoFocus>
            <X aria-hidden="true" />
          </button>
        </header>
        <SpellArea spell={spell} size={[Math.min(760, window.innerWidth - 80), Math.min(500, window.innerHeight - 200)]} />
      </div>
    </div>,
    document.body,
  )
}

/** record и frame — запись сообщества в облике страницы гримуара */
export function SpellDetailPage({ record, frame }: { record?: Spell; frame?: DetailFrame }) {
  const { id } = useParams<{ id: string }>()
  const one = useOne<Spell>('spells', record ? undefined : id)
  const s = record ?? one.data
  const error = record ? null : one.error
  const book = useBookRef(s?.spell_source)
  const { backTo, backLabel, onClick: onBackClick } = useContextualBack('/spells', 'к гримуару')
  const { app } = useAppShell()
  const [areaOpen, setAreaOpen] = useState(false)
  if (error) return <p className="status-line is-error">Заклинание не найдено: {error}</p>
  if (!s) return <p className="status-line">Разворачиваем свиток…</p>

  const comps = [
    s.components?.verbal && 'В',
    s.components?.somatic && 'С',
    s.components?.material && 'М',
  ].filter(Boolean).join(', ')

  const schoolSrc = spellSchoolIcon(s.school)
  const cells = areaCells(s.mechanics)
  const access = [
    ...(s.available_classes ?? []).map((c) => ({ c, icon: Swords })),
    ...(s.available_subclasses ?? []).map((c) => ({ c, icon: Shield })),
    ...(s.available_races ?? []).map((c) => ({ c, icon: VenetianMask })),
  ]

  return (
    <DetailShell
      frame={frame}
      reviews={{ entity: 'spells', id: s.id }}
      edition={<ElementEditionToggle resource="spells" id={s.id} record={s} />}
      favorite={{ kind: 'spells', id: s.id, title: s.spell_name, subtitle: s.spell_level === 0 ? `заговор${s.school ? ` · ${s.school}` : ''}` : `${s.spell_level} круг${s.school ? ` · ${s.school}` : ''}` }}
      backTo={backTo}
      backLabel={backLabel}
      onBackClick={onBackClick}
      kicker={s.school ? `школа: ${s.school}` : 'заклинание'}
      title={s.spell_name}
      image={schoolSrc}
      imageIcon={Sparkles}
      bareCover={!!schoolSrc}
      badge={<HexBadge value={s.spell_level === 0 ? '◈' : String(s.spell_level)} label={s.spell_level === 0 ? 'заговор' : 'круг'} />}
      heroDeco={schoolSrc ? <SpellSchoolMark school={s.school} /> : undefined}
      chips={
        <>
          <SourceBadge book={book} />
          {/* на телефоне параметры идут подписанной сеткой под шапкой */}
          {!app && s.casting_time && <Chip icon={Hourglass}>{s.casting_time}</Chip>}
          {!app && s.range && <Chip icon={Target}>{s.range}</Chip>}
          {!app && <DurationChip s={s} />}
          {app && s.concentration && <DurationChip s={{ ...s, duration: null }} />}
          {s.ritual && <Chip icon={Star}>ритуал</Chip>}
        </>
      }
    >
      {app && (
        <dl className="spell-facts">
          {s.casting_time && <div><dt>Время</dt><dd>{s.casting_time}</dd></div>}
          {s.range && <div><dt>Дистанция</dt><dd>{s.range}</dd></div>}
          {s.duration && <div><dt>Длительность</dt><dd>{s.duration}</dd></div>}
          {comps && <div><dt>Компоненты</dt><dd>{comps}</dd></div>}
        </dl>
      )}
      <div className="spell-layout">
        <article className="spell-main">
          <Rich text={s.description} />
          {s.higher_levels && (
            <div className="spell-higher">
              <Rich text={s.higher_levels} />
            </div>
          )}
        </article>

        <aside className="spell-side" aria-label="Справка по заклинанию">
          <SideBlock title="Компоненты">
            <ComponentSeals s={s} />
            <MaterialCard s={s} />
          </SideBlock>
          <EffectFacts s={s} />
          {showSpellArea(s) && (
            <SideBlock
              title="Область"
              action={
                <button type="button" className="spell-side-act" onClick={() => setAreaOpen(true)} title="Открыть крупно">
                  <Expand aria-hidden="true" />
                </button>
              }
            >
              <SpellArea spell={s} compact />
              {cells && <p className="spell-cells">{cells}</p>}
              {areaOpen && <AreaViewer spell={s} cells={cells} onClose={() => setAreaOpen(false)} />}
            </SideBlock>
          )}
          {access.length > 0 && (
            <SideBlock title="Кому доступно">
              <ul className="spell-access-list">
                {access.map(({ c, icon: Icon }) => (
                  <li key={c}><Icon aria-hidden="true" />{c}</li>
                ))}
              </ul>
            </SideBlock>
          )}
        </aside>
      </div>
    </DetailShell>
  )
}
