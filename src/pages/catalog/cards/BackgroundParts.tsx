/**
 * Карточки каталога: предыстория и заголовок, который мягко ужимается под ширину.
 */
import { splitBackgroundText } from '../../details/backgroundText'
import { useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Landmark,
  Star,
} from 'lucide-react'
import {
  descriptionPreview,
  ellipsizePenultimate,
  realImage,
} from '../../../api'
import type {
  Book,
  Background,
} from '../../../api'
import { ABILITY_LABELS } from '../../../types/character'
import { abilitiesFromSkills } from '../../../skills'
import { EquipmentIconRow } from '../../StartingEquipment'
import { Img } from '../../../media'
import { Chip, SourceBadge } from '../shared'

/** Общий холст для замера строк: мерить текстом в DOM — раскладка всей страницы на каждый замер */
let measureCtx: CanvasRenderingContext2D | null | undefined

/** Ширина строки шрифтом элемента, без записи в DOM */
function textWidth(text: string, cs: CSSStyleDeclaration): number | null {
  if (measureCtx === undefined) measureCtx = document.createElement('canvas').getContext('2d')
  if (!measureCtx) return null
  measureCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  const spacing = parseFloat(cs.letterSpacing) || 0
  return measureCtx.measureText(text).width + spacing * text.length
}

export function SoftTitle({ text, className = 'card-name' }: { text: string; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  const [display, setDisplay] = useState(text)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return

    // Только чтение раскладки (ширина, стиль) и замер на холсте: в DOM ничего не пишется,
    // поэтому сотни карточек каталога делят одну раскладку, а не пересчитывают её
    // по десятку раз каждая — раньше это вешало страницу черт на секунды.
    const fit = () => {
      const width = el.clientWidth
      const cs = getComputedStyle(el)
      // нет места, пусто или на мобиле заголовок переносится — умный эллипсис не нужен
      if (width <= 0 || text.length === 0 || cs.whiteSpace !== 'nowrap') {
        setDisplay(text)
        return
      }
      const fits = (s: string) => {
        const w = textWidth(s, cs)
        return w === null || w <= width + 1
      }
      if (fits(text)) {
        setDisplay(text)
        return
      }
      // бинарный поиск максимальной длины, при которой строка ещё влезает
      let lo = 4
      let hi = text.length
      let best = ellipsizePenultimate(text, lo)
      while (lo <= hi) {
        const mid = (lo + hi) >> 1
        const candidate = ellipsizePenultimate(text, mid)
        if (fits(candidate)) {
          best = candidate
          lo = mid + 1
        } else {
          hi = mid - 1
        }
      }
      setDisplay(best)
    }

    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    // шрифт заголовков догрузился — ширины на холсте поменялись
    let alive = true
    document.fonts?.ready.then(() => alive && fit())
    return () => {
      alive = false
      ro.disconnect()
    }
  }, [text])

  return (
    <h3 className={className} ref={ref} title={text}>
      {display}
    </h3>
  )
}

export function BackgroundCard({ bg, book }: { bg: Background; book: Book | undefined }) {
  const [broken, setBroken] = useState(false)
  const src = realImage(bg.image_gallery)
  // у 2024 сверху строки-параметры («Характеристики: …») — в анонс идёт только рассказ
  const preview = descriptionPreview(splitBackgroundText(bg.description).lore || bg.description, 180)
  const abilities = abilitiesFromSkills(bg.skill_proficiencies)

  return (
    <article className="card card--bg">
      <span className="bg-card-hex" aria-hidden={!src}>
        <span className="bg-card-hex-inner">
          {src && !broken ? (
            <Img
              src={src}
              alt={bg.background_name}
              loading="lazy"
              onError={() => setBroken(true)}
            />
          ) : (
            <Landmark className="bg-card-hex-fallback" aria-hidden="true" />
          )}
        </span>
      </span>
      <div className="bg-card-body">
        <div className="bg-card-head">
          <SoftTitle text={bg.background_name} />
          <SourceBadge book={book} />
        </div>
        {preview && <p className="bg-card-desc">{preview}</p>}
        {abilities.length > 0 && (
          <div className="bg-card-abilities">
            {abilities.map((a) => (
              <span className="bg-ability" key={a}><b>{ABILITY_LABELS[a].abbr}</b></span>
            ))}
          </div>
        )}
        {!!bg.skill_proficiencies?.length && (
          <div className="card-chips bg-card-skills">
            {bg.skill_proficiencies.map((s) => (
              <Chip key={s} icon={Star}>{s}</Chip>
            ))}
          </div>
        )}
        <div className="bg-card-foot">
          <EquipmentIconRow grants={bg.starting_equipment} max={6} />
          <span className="bg-card-go">
            перейти <ArrowRight aria-hidden="true" />
          </span>
        </div>
      </div>
    </article>
  )
}
