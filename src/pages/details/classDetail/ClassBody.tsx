/**
 * Тело детали класса (без доски мультикласса): кнопки к заклинаниям и подклассам, владения,
 * стартовое снаряжение, статья класса (или старый текст с таблицей развития) и соты подклассов —
 * своей редакции и, у класса 2024, подклассов 2014.
 */
import type { RefObject } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, Sparkles, Users } from 'lucide-react'
import type { GameClass, Subclass } from '../../../api'
import { StartingEquipment, hasStartingEquipment } from '../../StartingEquipment'
import { ClassArticle } from '../../../classArticle'
import { optionsHtml } from '../../../classOptions'
import type { SubclassFeature } from '../../../classArticleHtml'
import { hasClassProficiencies } from '../../../classProficiencies'
import { DetailSection, MobileFold, Rich, StatRow } from '../shared'
import { SubclassHive } from '../SubclassHive'
import { ClassProgressionTable } from './ClassProgressionTable'
import type { ClassArticleData, LegacySubclasses } from './classHooks'
import { Button, buttonClass } from '../../../ui/kit'

/** Как называется группа подклассов у конкретного класса (термин dnd.su). */
const SUBCLASS_GROUP_LABEL: Record<string, string> = {
  Бард: 'Коллегии барда',
  Варвар: 'Пути дикости',
  Воин: 'Воинские архетипы',
  Волшебник: 'Магические традиции',
  Друид: 'Круги друидов',
  Жрец: 'Божественные домены',
  Изобретатель: 'Специализации изобретателя',
  Колдун: 'Потусторонние покровители',
  Монах: 'Монастырские традиции',
  Паладин: 'Священные клятвы',
  Плут: 'Архетипы плута',
  Следопыт: 'Архетипы следопыта',
  Чародей: 'Происхождения чародея',
}

/** Кнопки, владения, снаряжение и статья класса. */
export function ClassText({
  c,
  embedded,
  doc,
  subclasses,
  selectedSub,
  subclassSection,
  subclassFeatures,
  onJumpToSubclasses,
}: {
  c: GameClass
  embedded: boolean
  doc: ClassArticleData
  subclasses: Subclass[]
  selectedSub: Subclass | null
  subclassSection: string | null
  subclassFeatures: SubclassFeature[] | undefined
  onJumpToSubclasses: () => void
}) {
  const { isHtml, article, proficiencies, table, descText } = doc
  return (
    <>
      <div className="class-cta-row">
        {c.is_caster && (
          <Link
            to={`/spells?class=${encodeURIComponent(c.class_name.toLowerCase())}`}
            className={buttonClass({ variant: 'primary' })}
            target={embedded ? '_blank' : undefined}
            rel={embedded ? 'noopener' : undefined}
          >
            <Sparkles aria-hidden="true" />
            Заклинания класса
          </Link>
        )}
        {subclasses.length > 0 && (
          <Button className="subclass-jump" onClick={onJumpToSubclasses}>
            <Users aria-hidden="true" />
            {selectedSub ? 'Сменить архетип' : `${SUBCLASS_GROUP_LABEL[c.class_name] ?? 'Подклассы'} — ${subclasses.length}`}
            <ArrowDown aria-hidden="true" />
          </Button>
        )}
      </div>

      {hasClassProficiencies(proficiencies) && (
        <div className="stat-rows">
          <StatRow label="Доспехи" value={proficiencies.armor} />
          <StatRow label="Оружие" value={proficiencies.weapons} />
          <StatRow label="Инструменты" value={proficiencies.tools} />
          <StatRow label="Спасброски" value={proficiencies.savingThrows} />
          <StatRow label="Навыки" value={proficiencies.skills} />
        </div>
      )}
      {hasStartingEquipment(c.starting_equipment, c.starting_equipment_text) && (
        <MobileFold title="Стартовое снаряжение">
          <StartingEquipment grants={c.starting_equipment} sourceText={c.starting_equipment_text} backLabel={c.class_name} />
        </MobileFold>
      )}
      {isHtml ? (
        <section className="detail-section">
          <ClassArticle
            html={article?.html ?? c.description!}
            subclassSectionHtml={subclassSection}
            subclassFeatures={subclassFeatures}
            isCaster={!!c.is_caster}
            backLabel={c.class_name}
          />
        </section>
      ) : (
        <>
          <DetailSection title="Описание">
            <Rich text={descText} />
          </DetailSection>
          {table && (
            <DetailSection title="Таблица развития">
              <ClassProgressionTable table={table} onOpenSubclasses={subclasses.length > 0 ? onJumpToSubclasses : undefined} />
            </DetailSection>
          )}
        </>
      )}
      {isHtml && article && article.rest.length > 0 && (
        <section className="detail-section">
          <ClassArticle html={article.rest.map(optionsHtml).join('')} cutSubclasses={false} isCaster={!!c.is_caster} backLabel={c.class_name} />
        </section>
      )}
    </>
  )
}

/** Соты подклассов: своей редакции и подклассы 2014 (нет в 2024 или переработаны). */
export function ClassSubclasses({
  c,
  subclasses,
  legacy,
  subclassId,
  returningSub,
  listRef,
  onToggle,
}: {
  c: GameClass
  subclasses: Subclass[]
  legacy: LegacySubclasses
  subclassId: string | null
  returningSub: string | undefined
  listRef: RefObject<HTMLDivElement | null>
  onToggle: (nextId: string | null) => void
}) {
  return (
    <>
      {subclasses.length > 0 && (
        <div ref={listRef}>
          <DetailSection title={`${SUBCLASS_GROUP_LABEL[c.class_name] ?? 'Подклассы'} — ${subclasses.length}`}>
            <SubclassHive subclasses={subclasses} selectedId={subclassId} returningId={returningSub} onToggle={onToggle} />
          </DetailSection>
        </div>
      )}
      {legacy.list.length > 0 && (
        <DetailSection title={`${SUBCLASS_GROUP_LABEL[c.class_name] ?? 'Подклассы'} (2014) — ${legacy.list.length}`}>
          <p className="class-legacy-note">
            {legacy.missing > 0 && <>Нет в 2024: {legacy.missing}. </>}
            {legacy.pairs.length > 0 && (
              <>
                Переработаны в 2024:{' '}
                {legacy.pairs.map(([old2014, new2024], i) => (
                  <span key={old2014}>
                    {i > 0 && ', '}«{old2014}» → «{new2024}»
                  </span>
                ))}
                .
              </>
            )}
          </p>
          <SubclassHive subclasses={legacy.list} selectedId={subclassId} onToggle={onToggle} />
        </DetailSection>
      )}
    </>
  )
}
