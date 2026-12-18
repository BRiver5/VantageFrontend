/**
 * Строка шагов мастера: номер в шестиграннике и подпись. Пройденные и текущий — кликабельны,
 * дальше самого дальнего посещённого не пускает. Общая для создания героя и создания мира.
 */
export interface StepperStep {
  id: string
  label: string
  /** шаг пропущен: виден серым, но к нему можно вернуться */
  skipped?: boolean
}

export function Stepper({
  steps,
  current,
  maxVisited,
  onJump,
  label = 'Шаги создания',
  tour,
}: {
  steps: readonly StepperStep[]
  current: number
  maxVisited: number
  onJump: (index: number) => void
  label?: string
  /** data-tour для обучающего тура */
  tour?: string
}) {
  return (
    <nav className="cw-rail" aria-label={label} data-tour={tour}>
      {steps.map((step, i) => {
        const state = i === current ? 'is-current' : step.skipped ? 'is-skipped' : i < current ? 'is-done' : ''
        const reachable = i <= maxVisited
        return (
          <button
            key={step.id}
            type="button"
            className={`cw-rail-step ${state}`}
            onClick={() => reachable && onJump(i)}
            disabled={!reachable}
            aria-current={i === current ? 'step' : undefined}
          >
            <span className="cw-rail-hex">{i + 1}</span>
            <span className="cw-rail-label">{step.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
