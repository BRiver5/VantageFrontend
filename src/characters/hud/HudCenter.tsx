/** Центр экрана героя: фигура на знаке, состояния и эффекты, дуга ресурсов класса, ячейки заклинаний. */
import { Sparkles, TriangleAlert, X, Zap } from 'lucide-react'
import type { SheetEffect, SheetResource, SheetView } from '../../types/character'
import { effectTerm } from '../EnginePanel'
import type { FaceCrop } from '../portrait'
import { HeroFigure, ResourceOrb } from './HeroScene'
import { ARC_LIMIT, ROMAN, type HudTab } from './hudTypes'

export function HudCenter({
  sheet,
  portrait,
  face,
  fallbackPortrait,
  activeLabels,
  effects,
  onEndEffect,
  resources,
  activeKeys,
  onOpenAbility,
  slots,
  onTab,
}: {
  sheet: SheetView
  portrait: string | null
  face: FaceCrop | null
  fallbackPortrait: string | null
  activeLabels: string[]
  effects: SheetEffect[]
  onEndEffect?: (e: SheetEffect) => void
  resources: SheetResource[]
  activeKeys: Set<string>
  onOpenAbility: (slug: string) => void
  slots: { circle: number; max: number; used: number }[]
  onTab: (t: HudTab | null) => void
}) {
  const combat = sheet.combat
  const arc = resources.slice(0, ARC_LIMIT)
  const arcSpan = arc.length > 1 ? Math.min(112, (arc.length - 1) * 30) : 0

  return (
    <section className="ghud-center">
      <span className="ghud-aura" aria-hidden="true" />
      <svg className="ghud-sigil" viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r="96" />
        <circle cx="100" cy="100" r="80" />
        <polygon points="100,6 181,53 181,147 100,194 19,147 19,53" />
        <polygon points="100,20 169,139 31,139" />
        <polygon points="100,180 31,61 169,61" />
      </svg>
      <span className="ghud-floor" aria-hidden="true" />
      <HeroFigure src={portrait ?? fallbackPortrait} face={face} onOpen={() => onTab('hero')} />

      {(activeLabels.length > 0 || effects.length > 0 || combat.conditions.length > 0) && (
        <div className="ghud-states" aria-label="Состояния и эффекты">
          {combat.conditions.map((c) => (
            <span key={c} className="is-bad">
              <TriangleAlert aria-hidden="true" /> {c}
            </span>
          ))}
          {activeLabels.map((l) => (
            <button key={l} type="button" onClick={() => onTab('actions')}>
              <Zap aria-hidden="true" /> {l}
            </button>
          ))}
          {effects.map((e) => (
            <span key={e.id} className="is-effect" title={`${e.label} — ${effectTerm(e)}`}>
              <Sparkles aria-hidden="true" /> {e.label}
              {onEndEffect && (
                <button type="button" className="ghud-state-end" aria-label={`Снять эффект «${e.label}»`} title="Снять" onClick={() => onEndEffect(e)}>
                  <X aria-hidden="true" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {arc.length > 0 && (
        <div className="ghud-arc" role="list" aria-label="Ресурсы класса">
          {arc.map((r, i) => (
            <ResourceOrb
              key={r.key}
              r={r}
              angle={arc.length > 1 ? -arcSpan / 2 + (arcSpan * i) / (arc.length - 1) : 0}
              active={r.active ?? activeKeys.has(r.key)}
              onOpen={() => onOpenAbility(r.declared_by)}
            />
          ))}
        </div>
      )}

      {slots.length > 0 && (
        <button type="button" className="ghud-slots" onClick={() => onTab('magic')} aria-label="Ячейки заклинаний: открыть магию">
          {slots.map((s) => (
            <span key={s.circle} className="ghud-slot">
              <i>{ROMAN[s.circle] ?? s.circle}</i>
              {s.max <= 4 && slots.length <= 4 ? (
                Array.from({ length: s.max }, (_, n) => <u key={n} className={n < s.max - s.used ? 'is-on' : ''} />)
              ) : (
                <b>{s.max - s.used}</b>
              )}
            </span>
          ))}
        </button>
      )}
    </section>
  )
}
