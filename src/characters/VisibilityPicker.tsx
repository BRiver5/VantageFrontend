/**
 * Видимость листа героя: все, по ссылке или только вы — выпадающий выбор (Select кита) с иконками.
 */
import { Eye, EyeOff, Link2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { CharacterVisibility } from '../types/auth'
import { Select } from '../ui/kit'

/** Кто видит лист: открытый глаз — все, цепочка — по ссылке, зачёркнутый глаз — только вы */
export const VISIBILITY: Record<CharacterVisibility, { icon: LucideIcon; label: string }> = {
  private: { icon: EyeOff, label: 'Только вы' },
  unlisted: { icon: Link2, label: 'По ссылке' },
  public: { icon: Eye, label: 'Публичный' },
}
const ORDER: CharacterVisibility[] = ['private', 'unlisted', 'public']
const OPTIONS = ORDER.map((v) => {
  const Icon = VISIBILITY[v].icon
  return { value: v, label: VISIBILITY[v].label, icon: <Icon aria-hidden="true" /> }
})

/** Выбор видимости с иконками в шапке листа */
export function VisibilityPicker({ value, onChange }: { value: CharacterVisibility; onChange: (v: CharacterVisibility) => void }) {
  return (
    <span className="cw-vis-wrap" data-tour="sheet-vis">
      <Select value={value} options={OPTIONS} onChange={(v) => v !== value && onChange(v)} label="Кто видит лист" />
    </span>
  )
}
