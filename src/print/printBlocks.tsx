/**
 * Блоки первой страницы листа: характеристики, пассивная Мудрость, владения, бой, атаки,
 * снаряжение, личность, внешность, умения. Блок рисует часть своих строк (Part): что не влезло
 * на первую страницу, уходит «продолжением» на вторую (usePageSpill). Добавленные пустые строки
 * («+ строка») и линовка — из настроек листа (printLayout).
 */
import type { ReactNode } from 'react'
import { cleanDescription } from '../api'
import { parseAbilityText } from '../abilities/AbilityText'
import { buildAttacks, buildFeatureRows } from '../characters/sheet/sheetRows'
import type { SheetView } from '../types/character'
import { E } from './Editable'
import { Box, Circles, Dot, Field, Stat } from './printBits'
import type { BlockId, PrintPrefs } from './printLayout'
import { clip, COINS, printAbilities, printItems, printSkills, ruDice, signed } from './sheetPrint'
import type { PrintData } from './usePrintData'

/** Текст умения одной строкой: без служебных строк уровня и требования */
function featurePlain(raw: string): string {
  return parseAbilityText(cleanDescription(raw))
    .blocks.map((b) => (b.kind === 'list' ? `${b.intro} ${b.items.join('; ')}` : b.lead ? `${b.lead}. ${b.text}` : b.text))
    .join(' ')
}

/** Часть блока: строки [from, to) и пометка «продолжение» */
export interface Part {
  from: number
  to?: number
  cont?: boolean
}
export const FULL: Part = { from: 0 }

/** Все блоки первой страницы: id блока → как нарисовать его часть */
export function sheetBlocks(data: PrintData, prefs: PrintPrefs): Record<BlockId, (part: Part) => ReactNode> {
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
  const flags = v.extras?.flags ?? []
  // все поля внешности — и пустые: на бумаге это линия, чтобы вписать от руки
  const looks = (
    [
      ['Пол', info.gender],
      ['Возраст', info.age != null ? String(info.age) : ''],
      ['Рост', info.height],
      ['Вес', info.weight],
      ['Глаза', info.eyes],
      ['Кожа', info.skin],
      ['Волосы', info.hair],
    ] as [string, string | null | undefined][]
  ).map(([label, x]) => [label, x && String(x).trim() !== '-' ? String(x).trim() : ''] as [string, string])
  const p = v.personality
  const extra = (b: BlockId) => Array.from({ length: prefs.extra[b] ?? 0 }, (_, i) => i)
  const lined = prefs.lined

  // строки умений: сами умения и (последней строкой) «Помнить за столом»
  type FeatureRow = { f: (typeof features)[number] } | { flags: true } | { extra: number }
  const featureRows: FeatureRow[] = [
    ...features.map((f) => ({ f })),
    ...(flags.length ? [{ flags: true as const }] : []),
    ...extra('features').map((n) => ({ extra: n })),
  ]

  const title = (t: string, part: Part) => (part.cont ? `${t} (продолжение)` : t)
  const slice = <T,>(list: T[], part: Part) => list.slice(part.from, part.to)

  return {
    abilities: () => (
      <div className="ps-abilities-wrap">
        <div className="ps-abilities">
          {abilities.map((a) => (
            <div key={a.key} className="ps-ability">
              <span className="ps-ability-name">{a.label}</span>
              <b className="ps-ability-mod">
                <E k={`ab.${a.key}.mod`} text={a.mod} />
              </b>
              <span className="ps-ability-score">
                <E k={`ab.${a.key}.score`} text={String(a.score)} />
              </span>
            </div>
          ))}
        </div>
        <div className="ps-abilities-side">
          <div className="ps-pill">
            <b className="ps-pill-box">
              <E k="inspiration" text={v.combat.inspiration ? '✓' : ''} />
            </b>
            <span>Вдохновение</span>
          </div>
          <div className="ps-pill">
            <b className="ps-pill-box">
              <E k="pb" text={signed(v.proficiency_bonus)} />
            </b>
            <span>Бонус мастерства</span>
          </div>
          <Box title="Спасброски">
            <ul className="ps-checklist">
              {abilities.map((a) => (
                <li key={a.key}>
                  <Dot level={a.saveProf ? 1 : 0} />
                  <b>
                    <E k={`save.${a.key}`} text={a.save} />
                  </b>{' '}
                  {a.label}
                </li>
              ))}
            </ul>
          </Box>
          <Box title="Навыки">
            <ul className="ps-checklist">
              {skills.map((s) => (
                <li key={s.key}>
                  <Dot level={s.prof} />
                  <b>
                    <E k={`skill.${s.key}`} text={s.mod} />
                  </b>{' '}
                  {s.label} <i>({s.abbr})</i>
                </li>
              ))}
            </ul>
          </Box>
        </div>
      </div>
    ),
    passive: () => (
      <div className="ps-pill ps-pill--wide">
        <b className="ps-pill-box">
          <E k="passive" text={String(v.combat.passive_perception)} />
        </b>
        <span>Пассивная Мудрость (Внимательность)</span>
      </div>
    ),
    profs: () => (
      <Box title="Владения и языки" lined={lined}>
        <dl className="ps-profs">
          {(
            [
              ['armor', 'Доспехи', v.proficiencies.armor],
              ['weapons', 'Оружие', v.proficiencies.weapons],
              ['tools', 'Инструменты', v.proficiencies.tools],
              ['languages', 'Языки', v.proficiencies.languages],
            ] as const
          ).map(([key, label, list]) => (
            <div key={key}>
              <dt>{label}:</dt>{' '}
              <dd>
                <E k={`prof.${key}`} text={list.length ? list.join(', ') : '—'} multiline />
              </dd>
            </div>
          ))}
          {extra('profs').map((n) => (
            <div key={`x${n}`} className="ps-extra-row">
              <E k={`prof.x${n}`} text="" multiline />
            </div>
          ))}
        </dl>
      </Box>
    ),
    combat: () => (
      <div className="ps-combat">
        <div className="ps-stats-row">
          <Stat k="ac" label="Класс доспеха" value={String(v.combat.armor_class)} />
          <Stat k="init" label="Инициатива" value={signed(v.combat.initiative)} />
          <Stat k="speed" label="Скорость" value={`${v.combat.speed} фт.`} />
        </div>
        <div className="ps-hp">
          <div className="ps-hp-max">
            Максимум хитов:{' '}
            <b>
              <E k="hp.max" text={String(v.combat.hit_points.max)} />
            </b>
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
            <span className="ps-stat-sub">
              Всего: <E k="hd" text={ruDice(v.combat.hit_dice.total)} />
            </span>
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
      </div>
    ),
    attacks: (part) => (
      <Box title={title('Атаки и заклинания', part)} lined={lined && !part.cont}>
        <table className="ps-table">
          <thead>
            <tr>
              <th>Название</th>
              <th>Бонус</th>
              <th>Урон / вид</th>
            </tr>
          </thead>
          <tbody>
            {slice([...attacks.map((a) => ({ a })), ...extra('attacks').map((n) => ({ n }))], part).map((row) =>
              'n' in row ? (
                <tr key={`x${row.n}`} data-item="" className="ps-extra-row">
                  <td>
                    <E k={`atk.x${row.n}.name`} text="" />
                  </td>
                  <td>
                    <E k={`atk.x${row.n}.bonus`} text="" />
                  </td>
                  <td>
                    <E k={`atk.x${row.n}.dmg`} text="" />
                  </td>
                </tr>
              ) : (
                <tr key={row.a.key} data-item="">
                  <td>
                    <E k={`atk.${row.a.key}.name`} text={row.a.name + (row.a.range ? ` · ${row.a.range}` : '')} />
                  </td>
                  <td>
                    <E k={`atk.${row.a.key}.bonus`} text={signed(row.a.attack_bonus)} />
                  </td>
                  <td>
                    <E
                      k={`atk.${row.a.key}.dmg`}
                      text={`${ruDice(row.a.damage)} ${row.a.damage_type}${row.a.versatile ? ` (${ruDice(row.a.versatile)} двумя руками)` : ''}`}
                      multiline
                    />
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
        {!part.cont && (v.extras?.perAction ?? 1) > 1 && <p className="ps-note">Атак за действие «Атака»: {v.extras?.perAction}</p>}
      </Box>
    ),
    equipment: (part) => (
      <Box title={title('Снаряжение', part)} lined={lined && !part.cont} className="ps-equipment">
        {!part.cont && (
          <div className="ps-coins">
            {COINS.map((c) => (
              <span key={c.key}>
                <i>{c.label}</i>
                <b>
                  <E k={`coin.${c.key}`} text={v.inventory.currency[c.key] ? String(v.inventory.currency[c.key]) : ''} />
                </b>
              </span>
            ))}
          </div>
        )}
        <ul className={`ps-items${part.cont ? ' is-cont' : ''}`}>
          {slice([...items.map((it, i) => ({ it, i })), ...extra('equipment').map((n) => ({ n }))], part).map((row) =>
            'n' in row ? (
              <li key={`x${row.n}`} data-item="" className="ps-extra-row">
                <E k={`item.x${row.n}`} text="" />
              </li>
            ) : (
              <li key={row.i} data-item="">
                <E k={`item.${row.i}`} text={`${row.it.name}${row.it.qty > 1 ? ` ×${row.it.qty}` : ''}${row.it.marks ? ` (${row.it.marks})` : ''}`} />
              </li>
            ),
          )}
        </ul>
      </Box>
    ),
    persona: () => (
      <Box title="Личность" className="ps-persona">
        {(
          [
            ['traits', 'Черты характера', p.traits],
            ['ideals', 'Идеалы', p.ideals],
            ['bonds', 'Привязанности', p.bonds],
            ['flaws', 'Слабости', p.flaws],
          ] as const
        ).map(([key, label, text]) => (
          <div key={key} className="ps-persona-row">
            <span className="ps-field-label">{label}</span>
            <p>
              <E k={`persona.${key}`} text={text.trim() ? clip(text, 240) : ''} multiline />
            </p>
          </div>
        ))}
      </Box>
    ),
    looks: () => (
      <Box title="Внешность" className="ps-looks-box">
        <div className="ps-looks">
          {looks.map(([label, val]) => (
            <Field key={label} k={`look.${label}`} label={label} value={val} />
          ))}
        </div>
      </Box>
    ),
    features: (part) => (
      <Box title={title('Умения и особенности', part)} className="ps-features" lined={lined && !part.cont}>
        {slice(featureRows, part).map((row) =>
          'extra' in row ? (
            <p key={`x${row.extra}`} data-item="" className="ps-extra-row">
              <E k={`feat.x${row.extra}`} text="" multiline />
            </p>
          ) : 'flags' in row ? (
            <div key="flags" data-item="">
              <h4 className="ps-sub">Помнить за столом</h4>
              <ul className="ps-flags">
                {flags.map((f) => (
                  <li key={f.key}>
                    <E k={`flag.${f.key}`} text={f.label} />
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p key={row.f.key} className={row.f.disabled ? 'is-off' : ''} data-item="">
              <b>
                <E k={`feat.${row.f.key}.title`} text={`${row.f.title.replace(/\.$/, '')}.`} />
              </b>{' '}
              {row.f.sub && <i>{row.f.sub.replace(/\.$/, '')}. </i>}
              <E k={`feat.${row.f.key}.text`} text={featLen ? clip(featurePlain(row.f.text), featLen) : ''} multiline />
            </p>
          ),
        )}
      </Box>
    ),
  }
}
