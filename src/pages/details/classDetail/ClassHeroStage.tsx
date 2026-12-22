/**
 * Шапка детали класса без мультикласса: кость хитов, портрет, имя и метки, выбранный подкласс
 * (сота с крестиком), печать «+ подкласс» и шестиугольник «Мультикласс».
 * `embedded` — внутри конструктора персонажа: без view-transition, ссылки в новой вкладке.
 */
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Shield, Sparkles, Swords, X } from 'lucide-react'
import { realImage } from '../../../api'
import type { GameClass, Subclass } from '../../../api'
import { DIE_NUM_IMAGE_URLS, DieChipIcon, hitDieType } from '../../../dice/diceAssets'
import { MulticlassAddHex, SubclassSeal } from '../../../multiclass/MulticlassStage'
import { Img } from '../../../media'
import { Chip } from '../shared'
import { IconButton } from '../../../ui/kit'

function ClassDetailPortrait({ src, alt, vt = true }: { src: string | null; alt: string; vt?: boolean }) {
  const [broken, setBroken] = useState(false)
  return (
    <div className="class-detail-portrait">
      {src && !broken ? (
        <Img src={src} alt={alt} full style={vt ? ({ viewTransitionName: 'class-hero-img' } as CSSProperties) : undefined} onError={() => setBroken(true)} />
      ) : (
        <Swords className="class-detail-fallback" aria-hidden="true" />
      )}
    </div>
  )
}

export function ClassHeroStage({
  c,
  embedded,
  subclasses,
  selectedSub,
  subLink,
  onClearSub,
  onPrimarySub,
  onMulticlass,
}: {
  c: GameClass
  embedded: boolean
  subclasses: Subclass[]
  selectedSub: Subclass | null
  /** адрес детали подкласса (с редакцией) */
  subLink: (path: string, record: Subclass) => string
  onClearSub: () => void
  onPrimarySub: (nextId: string | null) => void
  onMulticlass: () => void
}) {
  const dieType = hitDieType(c.hit_dice)

  const vt = (name: string) => (embedded ? undefined : ({ viewTransitionName: name } as CSSProperties))

  return (
    <div className="class-detail-stage">
      <div className="class-detail-aura" aria-hidden="true" />
      <Img className="class-detail-die" src={DIE_NUM_IMAGE_URLS[dieType]} alt="" aria-hidden="true" draggable={false} style={vt('class-hero-die')} />
      <ClassDetailPortrait src={realImage(c.image_gallery)} alt={c.class_name} vt={!embedded} />

      <div className="class-detail-meta">
        <h1 className="class-detail-name-plate" style={vt('class-hero-title')}>
          {c.class_name}
        </h1>
        <div className="card-chips class-detail-chips">
          <Chip icon={<DieChipIcon type={dieType} />}>к{c.hit_dice} хитов</Chip>
          {c.is_caster && <Chip icon={Sparkles}>заклинатель</Chip>}
        </div>
      </div>

      {selectedSub && (
        <div className="class-detail-subhex">
          <div className="class-detail-subhex-art">
            <Link
              to={subLink(`/subclasses/${selectedSub.id}`, selectedSub)}
              className="detail-hex detail-hex--sm"
              title={selectedSub.subclass_name}
              target={embedded ? '_blank' : undefined}
              rel={embedded ? 'noopener' : undefined}
            >
              {realImage(selectedSub.image_gallery) ? (
                <Img className="detail-hex-cover" src={realImage(selectedSub.image_gallery)!} alt={selectedSub.subclass_name} />
              ) : (
                <span className="detail-hex-fallback">
                  <Shield aria-hidden="true" />
                </span>
              )}
            </Link>
            <IconButton shape="hex" className="hex-pick hex-pick--bottom" onClick={onClearSub} label="Убрать подкласс">
              <X aria-hidden="true" />
            </IconButton>
          </div>
          <span className="class-detail-subhex-name">{selectedSub.subclass_name}</span>
        </div>
      )}

      {!embedded && !selectedSub && subclasses.length > 0 && (
        // та же печать «+ подкласс», что у портрета на сцене мультикласса: выбор подкласса прямо из шапки
        <div className="class-detail-seal">
          <SubclassSeal fig={{ key: 'primary', cls: c, subs: subclasses, sub: null, level: 20, onLevel: () => {}, onSub: onPrimarySub }} unlockAt={null} />
        </div>
      )}

      {!embedded && <MulticlassAddHex className="class-detail-mc-add" onClick={onMulticlass} label="Мультикласс" />}
    </div>
  )
}
