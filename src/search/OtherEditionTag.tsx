/** Пометка записи в списках выбора: другой редакции — «2014», своя запись («Своё») — «своё» */
import { otherEditionOf } from '../editions/edition'

const isHomebrew = (item: unknown) => !!item && typeof item === 'object' && !!(item as { homebrew?: unknown }).homebrew

export function OtherEditionTag({ item, className = '' }: { item: unknown; className?: string }) {
  if (isHomebrew(item)) {
    return (
      <span className={`other-ed-tag is-homebrew${className ? ` ${className}` : ''}`} title="Своя запись из раздела «Своё»">
        своё
      </span>
    )
  }
  const e = otherEditionOf(item)
  if (!e) return null
  return (
    <span className={`other-ed-tag${className ? ` ${className}` : ''}`} title={`Из редакции ${e}`}>
      {e}
    </span>
  )
}
