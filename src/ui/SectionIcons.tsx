/**
 * Свои значки разделов справочника (public/assets/icons). Рисуются как <svg>, залитый currentColor
 * через CSS-маску по файлу: размер и цвет берут те же правила, что у значков lucide.
 */
import { forwardRef, type CSSProperties } from 'react'
import type { LucideIcon, LucideProps } from 'lucide-react'

/** Совместим с LucideIcon: подставляется в любые списки разделов; strokeWidth у заливки не нужен */
function makeIcon(file: string): LucideIcon {
  const url = `url("/assets/icons/${encodeURIComponent(file)}.svg")`
  const mask: CSSProperties = {
    background: 'currentColor',
    maskImage: url,
    WebkitMaskImage: url,
    maskSize: 'contain',
    WebkitMaskSize: 'contain',
    maskRepeat: 'no-repeat',
    WebkitMaskRepeat: 'no-repeat',
    maskPosition: 'center',
    WebkitMaskPosition: 'center',
  }
  const Icon = forwardRef<SVGSVGElement, LucideProps>(
    ({ size = 24, style, strokeWidth: _sw, absoluteStrokeWidth: _asw, color, children: _c, ...rest }, ref) => (
      <svg
        ref={ref}
        viewBox="0 0 24 24"
        width={size}
        height={size}
        {...rest}
        style={{ ...mask, ...(color ? { color } : null), ...style }}
      />
    ),
  )
  Icon.displayName = `SectionIcon(${file})`
  return Icon as LucideIcon
}

export const ClassesIcon = makeIcon('Classes')
export const RacesIcon = makeIcon('Races')
export const SubracesIcon = makeIcon('Subraces')
export const BackgroundsIcon = makeIcon('Backgrounds')
export const FeatsIcon = makeIcon('Feats')
export const SpellsIcon = makeIcon('Spells')
export const EquipmentIcon = makeIcon('Equipment')
export const ItemsIcon = makeIcon('Magic Items')
export const BestiaryIcon = makeIcon('Bestiary')
export const ToolsIcon = makeIcon('Tools')
export const TermsIcon = makeIcon('Glossary')
export const LanguagesIcon = makeIcon('Languages')
