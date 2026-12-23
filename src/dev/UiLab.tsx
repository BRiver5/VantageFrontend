/**
 * /dev/ui — витрина UI-кита (только dev, план «6. UI-кит»).
 * Все компоненты src/ui/kit во всех вариантах и шкурках — эталон для снимков.
 * Выбор канона (6.1) закончен, его итог — docs/ui-zoo/choices.json.
 */
import { KitShowcase } from './KitShowcase'
import './ui-lab.css'

export default function UiLab() {
  return (
    <main className="lab-page">
      <header className="lab-head">
        <h1>UI-кит</h1>
      </header>
      <KitShowcase />
    </main>
  )
}
