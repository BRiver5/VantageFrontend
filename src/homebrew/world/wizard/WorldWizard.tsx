/**
 * Мастер создания мира — по шагам, как создание героя: название → жанр → для чего → о мире →
 * летоисчисление → развилка «С чего начнём?» → итог. С развилки — мини-мастера (SubWizards): хронология,
 * быстрый ввод статей раздела; карта — свой мастер на странице карты. Обязательно только название; остальное
 * пропускается и остаётся в строке шагов серым. Мир сохраняется сам (HomebrewEditPage), здесь —
 * только где мы в мастере: прогресс по id мира в localStorage (wizardModel).
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, LayoutPanelLeft } from 'lucide-react'
import type { HomebrewSettingData, WorldCategory } from '../../../api/homebrewTypes'
import { Stepper } from '../../../ui/Stepper'
import { Divider } from '../../../ornaments'
import type { Setter } from '../../fields'
import type { View } from '../WorldEditor'
import { PagesSub, TimelineSub } from './SubWizards'
import { AboutStep, EraStep, GenreStep, HubStep, NameStep, PurposeStep, SummaryStep } from './WizardSteps'
import { SUB_STEPS, WIZARD_STEPS, isSkipped, saveProgress, stepIndex, type HubPath, type WizardStepId } from './wizardModel'

export function WorldWizard({
  d,
  set,
  worldId,
  nameHint,
  start,
  onExit,
  onOpenMap,
  back,
  end,
  access,
}: {
  d: HomebrewSettingData
  set: Setter<HomebrewSettingData>
  /** id сохранённого мира; у нового появится после первого сохранения */
  worldId: string | null
  nameHint: string
  /** с какого шага и до какого уже доходили */
  start?: { step: WizardStepId; max: number }
  /** выйти в редактор: view — куда (хронология, новая статья); keepOpen — мастер не закончен */
  onExit: (view: View | undefined, keepOpen: boolean) => void
  /** сохранить мир и уйти на страницу карты (оттуда вернёт на развилку) */
  onOpenMap: () => void
  /** шапка: ссылка назад (слева) и сохранение + «Готово» (справа) — от страницы правки */
  back: ReactNode
  end: ReactNode
  /** переключатель доступа — на итоге */
  access?: ReactNode
}) {
  const [idx, setIdx] = useState(() => (start ? stepIndex(start.step) : 0))
  const [max, setMax] = useState(() => (start ? Math.max(start.max, stepIndex(start.step)) : 0))
  const step = WIZARD_STEPS[idx].id
  const named = !!d.name.trim()
  // мини-мастер, открытый с развилки
  const [sub, setSub] = useState<{ kind: 'timeline'; step: number } | { kind: 'pages'; category: WorldCategory; step: number } | null>(null)
  const subSteps = sub ? SUB_STEPS[sub.kind] : null
  const subGo = (n: number | null) => {
    setSub((s) => (s && n != null ? { ...s, step: n } : null))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // где мы в мастере — переживает уход на карту и закрытую вкладку
  useEffect(() => {
    if (worldId) saveProgress(worldId, { step, max, open: true })
  }, [worldId, step, max])

  const go = useCallback((i: number) => {
    const next = Math.max(0, Math.min(WIZARD_STEPS.length - 1, i))
    setIdx(next)
    setMax((m) => Math.max(m, next))
    setSub(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  // без названия дальше первого шага не пускаем (мир без него не сохранить)
  const reach = named ? max : 0
  const steps = useMemo(() => WIZARD_STEPS.map((s, i) => ({ ...s, skipped: i !== idx && i <= max && isSkipped(s.id, d) })), [d, idx, max])

  const leave = (view: View | undefined, keepOpen: boolean) => {
    if (worldId) saveProgress(worldId, { step, max, open: keepOpen })
    onExit(view, keepOpen)
  }

  const pick = (p: HubPath) => {
    if (p === 'map') return onOpenMap()
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setSub(p === 'timeline' ? { kind: 'timeline', step: 0 } : { kind: 'pages', category: p, step: 0 })
  }

  const optional = step === 'genre' || step === 'purpose' || step === 'about' || step === 'era'
  const nextLabel = step === 'hub' ? 'К итогу' : optional && isSkipped(step, d) ? 'Пропустить' : 'Далее'

  return (
    <section className="ww">
      <header className="ww-top">
        <div className="ww-top-start">{back}</div>
        <h1 className="section-title gold-text cw-title ww-title">Создание мира</h1>
        <div className="ww-top-end">
          <button
            type="button"
            className="ww-icon-btn"
            onClick={() => leave(undefined, false)}
            disabled={!named}
            title={named ? 'Сразу в редактор мира' : 'Сначала название'}
            aria-label="Сразу в редактор мира"
          >
            <LayoutPanelLeft aria-hidden="true" />
          </button>
          {end}
        </div>
      </header>

      <Stepper steps={steps} current={idx} maxVisited={reach} onJump={go} label="Шаги создания мира" />
      <Divider />

      {sub && (
        <div className="cw-stage" key={`${sub.kind}-${sub.step}`}>
          {sub.kind === 'timeline' && <TimelineSub d={d} set={set} step={sub.step} />}
          {sub.kind === 'pages' && <PagesSub d={d} set={set} category={sub.category} />}
        </div>
      )}
      <div className="cw-stage" key={step} hidden={!!sub}>
        {step === 'name' && <NameStep d={d} set={set} nameHint={nameHint} onNext={() => go(idx + 1)} />}
        {step === 'genre' && <GenreStep d={d} set={set} />}
        {step === 'purpose' && <PurposeStep d={d} set={set} />}
        {step === 'about' && <AboutStep d={d} set={set} />}
        {step === 'era' && <EraStep d={d} set={set} />}
        {step === 'hub' && <HubStep d={d} onPick={pick} />}
        {step === 'summary' && <SummaryStep d={d} worldId={worldId} access={access} />}
      </div>

      {createPortal(
        <footer className="cw-foot">
          <div className="cw-foot-inner">
            {sub ? (
              <button type="button" className="cs-btn cs-btn--ghost" onClick={() => subGo(sub.step > 0 ? sub.step - 1 : null)}>
                <ChevronLeft aria-hidden="true" /> {sub.step > 0 ? 'Назад' : 'К развилке'}
              </button>
            ) : (
              <button type="button" className="cs-btn cs-btn--ghost" onClick={() => go(idx - 1)} disabled={idx === 0}>
                <ChevronLeft aria-hidden="true" /> Назад
              </button>
            )}
            <span className="cw-foot-hint">
              {!named && 'Миру нужно название'}
              {sub && subSteps && subSteps.length > 1 && `${subSteps[sub.step].label} · ${sub.step + 1} из ${subSteps.length}`}
            </span>
            {sub && subSteps ? (
              sub.step < subSteps.length - 1 ? (
                <button type="button" className="cs-btn cw-next" onClick={() => subGo(sub.step + 1)}>
                  Далее <ChevronRight aria-hidden="true" />
                </button>
              ) : (
                <button type="button" className="cs-btn cw-next" onClick={() => subGo(null)}>
                  Готово — к развилке
                </button>
              )
            ) : step === 'summary' ? (
              <button type="button" className="cs-btn cw-next" onClick={() => leave(undefined, false)}>
                В редактор <ChevronRight aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className={`cs-btn cw-next${nextLabel === 'Пропустить' ? ' cs-btn--ghost' : ''}`}
                onClick={() => go(idx + 1)}
                disabled={!named}
              >
                {nextLabel} <ChevronRight aria-hidden="true" />
              </button>
            )}
          </div>
        </footer>,
        document.body,
      )}
    </section>
  )
}
