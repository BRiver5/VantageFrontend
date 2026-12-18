/**
 * Мастер создания мира — по шагам, как создание героя: название → жанр → для чего → о мире →
 * летоисчисление → развилка «С чего начнём?» → итог. Обязательно только название; остальное
 * пропускается и остаётся в строке шагов серым. Мир сохраняется сам (HomebrewEditPage), здесь —
 * только где мы в мастере: прогресс по id мира в localStorage (wizardModel).
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, LayoutPanelLeft, Wand2 } from 'lucide-react'
import type { HomebrewSettingData, HomebrewWikiPage } from '../../../api/homebrewTypes'
import { Stepper } from '../../../ui/Stepper'
import { Divider } from '../../../ornaments'
import type { Setter } from '../../fields'
import { newPartId } from '../../model'
import type { View } from '../WorldEditor'
import { AboutStep, EraStep, GenreStep, HubStep, NameStep, PurposeStep, SummaryStep } from './WizardSteps'
import { WIZARD_STEPS, isSkipped, saveProgress, stepIndex, type HubPath, type WizardStepId } from './wizardModel'

export function WorldWizard({
  d,
  set,
  worldId,
  nameHint,
  start,
  onExit,
  onOpenMap,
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
}) {
  const [idx, setIdx] = useState(() => (start ? stepIndex(start.step) : 0))
  const [max, setMax] = useState(() => (start ? Math.max(start.max, stepIndex(start.step)) : 0))
  const step = WIZARD_STEPS[idx].id
  const named = !!d.name.trim()

  // где мы в мастере — переживает уход на карту и закрытую вкладку
  useEffect(() => {
    if (worldId) saveProgress(worldId, { step, max, open: true })
  }, [worldId, step, max])

  const go = useCallback((i: number) => {
    const next = Math.max(0, Math.min(WIZARD_STEPS.length - 1, i))
    setIdx(next)
    setMax((m) => Math.max(m, next))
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
    if (p === 'timeline') return leave({ at: 'timeline' }, true)
    const page: HomebrewWikiPage = { id: newPartId(), title: '', body: '', tags: [], category: p, parent_id: null }
    set({ pages: [...(d.pages ?? []), page] })
    leave({ at: 'page', id: page.id }, true)
  }

  const optional = step === 'genre' || step === 'purpose' || step === 'about' || step === 'era'
  const nextLabel = step === 'hub' ? 'К итогу' : optional && isSkipped(step, d) ? 'Пропустить' : 'Далее'

  return (
    <section className="ww">
      <header className="ww-top">
        <h1 className="section-title gold-text ww-title">
          <Wand2 aria-hidden="true" /> Создание мира
        </h1>
        <button
          type="button"
          className="cs-btn cs-btn--ghost ww-skip-all"
          onClick={() => leave(undefined, false)}
          disabled={!named}
          title={named ? 'Открыть весь редактор мира: дерево статей, карта, хронология' : 'Сначала название'}
        >
          <LayoutPanelLeft aria-hidden="true" /> Сразу в редактор
        </button>
      </header>

      <Stepper steps={steps} current={idx} maxVisited={reach} onJump={go} label="Шаги создания мира" />
      <Divider />

      <div className="cw-stage" key={step}>
        {step === 'name' && <NameStep d={d} set={set} nameHint={nameHint} onNext={() => go(idx + 1)} />}
        {step === 'genre' && <GenreStep d={d} set={set} />}
        {step === 'purpose' && <PurposeStep d={d} set={set} />}
        {step === 'about' && <AboutStep d={d} set={set} />}
        {step === 'era' && <EraStep d={d} set={set} />}
        {step === 'hub' && <HubStep d={d} onPick={pick} />}
        {step === 'summary' && <SummaryStep d={d} worldId={worldId} onFinish={() => leave(undefined, false)} />}
      </div>

      {createPortal(
        <footer className="cw-foot">
          <div className="cw-foot-inner">
            <button type="button" className="cs-btn cs-btn--ghost" onClick={() => go(idx - 1)} disabled={idx === 0}>
              <ChevronLeft aria-hidden="true" /> Назад
            </button>
            <span className="cw-foot-hint">{!named && 'Миру нужно название'}</span>
            {step === 'summary' ? (
              <button type="button" className="cs-btn cw-next" onClick={() => leave(undefined, false)}>
                Готово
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
