/**
 * Книга заклинаний: значок школы магии.
 */
import { Sparkles } from 'lucide-react'
import { Img } from '../../media'
import { spellSchoolIcon } from '../../spellSchools'

/** Значок школы магии; школы нет или картинки к ней нет — искры */
export function SchoolGlyph({ school, className }: { school: string | null | undefined; className?: string }) {
  const src = spellSchoolIcon(school)
  return src ? <Img className={className} src={src} alt="" draggable={false} /> : <Sparkles className={className} aria-hidden="true" />
}
