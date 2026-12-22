/**
 * Лист героя: страницы листа — вкладки кита.
 */
import { BellRing } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { countLabel } from '../../lib/plural'
import { Tabs } from '../../ui/kit'
import type { SheetTab } from '../CharacterSheet'

export type TabRow = { id: SheetTab; label: string; icon: LucideIcon; badge?: number; alert?: number }

/** Вкладки страниц сохранённого листа */
export function SheetTabs({ rows, current, onTab }: { rows: TabRow[]; current: SheetTab; onTab: (tab: SheetTab) => void }) {
  return (
    <Tabs
      className="cw-tabs"
      label="Страницы листа"
      data-tour="sheet-tabs"
      value={current}
      onChange={onTab}
      options={rows.map(({ id, label, icon: Icon, badge, alert }) => ({
        value: id,
        icon: <Icon aria-hidden="true" />,
        label: (
          <>
            {label}
            {badge ? <small>{badge}</small> : null}
            {alert ? (
              // выборы из плашки «Требует решения» (навыки, заклинания черт, ASI…)
              <em className="cw-tab-alert" title={`${countLabel(alert, ['выбор ждёт', 'выбора ждут', 'выборов ждут'])} решения — плашка «Требует решения» над листом`}>
                <BellRing aria-hidden="true" />
                {alert}
              </em>
            ) : null}
          </>
        ),
      }))}
    />
  )
}
