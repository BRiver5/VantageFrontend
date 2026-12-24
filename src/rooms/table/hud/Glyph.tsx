/** Предмет: своя картинка; силуэт — только когда её нет */
import { Glyph, type Tone } from '../../../spellIcon'

export { Glyph, type Tone }

export function ItemPic({ art, src, tone }: { art?: string | null; src: string; tone?: Tone }) {
  return art ? <img className="bh-item-art" src={art} alt="" draggable={false} /> : <Glyph src={src} tone={tone} />
}
