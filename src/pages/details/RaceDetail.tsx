/**
 * Страница расы (/races/:id): герой с портретом, факты, языки, описание и подрасы. Тело показывает и
 * конструктор героя; подрасы и тексты 2024 — в raceDetail/.
 */
import { RaceSizeCard } from '../../creature/HeightChart'
import { darkvisionLabel } from '../../raceDarkvision'
import { LanguageText } from '../../languages/LanguageLinks'
import { isRaceText2024 } from './raceText'
import { useEffect, useMemo, useState } from 'react'
import { ReviewsPanel } from '../../reviews/Reviews'
import type { CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Eye,
  Feather,
  Footprints,
  Hourglass,
  Landmark,
  Languages,
  Mountain,
  Ruler,
  Users,
  Waves,
} from 'lucide-react'
import {
  getSubraces,
  realImage,
  sizeRu,
  creatureTypeRu,
} from '../../api'
import type {
  Race,
  Subrace,
} from '../../api'
import { Divider } from '../../ornaments'
import { SourceBadge } from '../catalog/shared'
import { RaceBoosts, boostInfo } from '../../raceBoosts'
import { ClassArticle, OpenLinksInNewTab } from '../../classArticle'
import { isHtmlDescription } from '../../classArticleHtml'
import { WorldBackdrop } from '../../creature/CreatureStage'
import { useBookWorld, type BookWorld } from '../../worldArt'
import { splitRaceArticle } from '../../raceArticle'
import { Chip, DetailSection, Rich, DetailTopline, ListBackLink } from './shared'
import { useBookRef, useOne } from './hooks'
import { countLabel, plural } from '../../lib/plural'
import { ElementEditionToggle } from '../../editions/EditionControls'
import { useEditionLink, useRecordEdition } from '../../editions/useEdition'
import { RaceDetailPortrait, RaceFact, SubraceCard } from './raceDetail/RaceParts'
import { RaceText2024 } from './raceDetail/RaceText2024'

/**
 * Тело страницы расы: герой с портретом, факты, языки, описание и подрасы.
 * Его же показывает попап выбора расы в конструкторе персонажа — поэтому
 * `embedded` убирает переходы и список подрас: ветвь выбирается следующим шагом.
 */
export function RaceDetailBody({
  race: r,
  world,
  embedded = false,
}: {
  race: Race
  world: BookWorld | null
  embedded?: boolean
}) {
  const book = useBookRef(r.book_source_id)
  const [subraces, setSubraces] = useState<Subrace[]>([])
  // подрасы — в той редакции, которую показывает раса
  const edition = useRecordEdition('races', r)
  const editionLink = useEditionLink('subraces')

  useEffect(() => {
    setSubraces([])
    getSubraces(r.id, edition).then(setSubraces).catch(() => {})
  }, [r.id, edition])
  // тексты подрас из статьи — на их карточках, в статье расы они только мешают
  const article = useMemo(
    () => (isHtmlDescription(r.description) ? splitRaceArticle(r.description!, r.race_name, subraces).race : null),
    [r.description, r.race_name, subraces],
  )

  return (
    <OpenLinksInNewTab.Provider value={embedded}>
      <header className="race-detail-hero">
        <div className="race-detail-stage">
          <div className="race-detail-aura" aria-hidden="true" />
          <div className="race-detail-ring" aria-hidden="true" />
          <RaceDetailPortrait src={realImage(r.image_gallery)} alt={r.race_name} />

          <div className="class-detail-meta race-detail-meta">
            <h1
              className="class-detail-name-plate race-detail-name-plate"
              style={embedded ? undefined : ({ viewTransitionName: 'class-hero-title' } as CSSProperties)}
            >
              {r.race_name}
            </h1>
            <div className="race-detail-tags">
              <span className="race-detail-kind">
                {r.race_type ? `Вид: ${creatureTypeRu(r.race_type)}` : 'раса'}
              </span>
              <SourceBadge book={book} />
              {world?.id &&
                (embedded ? (
                  <span className="chip">
                    <Landmark aria-hidden="true" /> {world.name}
                  </span>
                ) : (
                  <Link to={`/settings/${world.id}`} className="chip chip--link">
                    <Landmark aria-hidden="true" /> {world.name}
                  </Link>
                ))}
            </div>
            <RaceBoosts info={boostInfo(r, subraces.length > 0)} className="race-detail-boosts" />
          </div>
        </div>
      </header>

      <Divider />

      <div className="race-facts">
        <RaceFact icon={Ruler} label="Размер" value={sizeRu(r.size)} />
        <RaceFact icon={Footprints} label="Скорость" value={`${r.speed} фт.`} />
        <RaceFact icon={Eye} label="Тёмное зрение" value={darkvisionLabel(r.darkvision, subraces) ?? 'нет'} />
        <RaceFact icon={Feather} label="Полёт" value={r.flight_speed > 0 ? `${r.flight_speed} фт.` : null} />
        <RaceFact icon={Waves} label="Плавание" value={r.swimming_speed > 0 ? `${r.swimming_speed} фт.` : null} />
        <RaceFact icon={Mountain} label="Лазание" value={r.climbing_speed > 0 ? `${r.climbing_speed} фт.` : null} />
        <RaceFact icon={Hourglass} label="Зрелость" value={r.age_of_adulthood ? countLabel(r.age_of_adulthood, ['год', 'года', 'лет']) : null} />
        <RaceFact icon={Hourglass} label="Живут до" value={r.max_age ? `${r.max_age} ${plural(r.max_age, ['года', 'лет', 'лет'])}` : null} />
      </div>

      <div className="race-size-row">
        <RaceSizeCard size={r.size} names={[r.race_name]} image={realImage(r.image_gallery)} />
      </div>

      {r.languages && r.languages.length > 0 && (
        <div className="race-langs">
          <span className="race-langs-label">
            <Languages aria-hidden="true" /> Языки
          </span>
          <div className="card-chips">
            {r.languages.map((l) => <Chip key={l} icon={Users}><LanguageText text={l} /></Chip>)}
          </div>
        </div>
      )}

      {article !== null ? (
        // размеченное описание с dnd.su (таблицы, отдельные способности, языки)
        <section className="detail-section">
          <ClassArticle html={article} cutSubclasses={false} backLabel={r.race_name} />
        </section>
      ) : isRaceText2024(r.description) ? (
        // вид 2024 плоским текстом: параметры, особенности карточками, варианты внутри, рассказ
        <RaceText2024
          text={r.description!}
          // уже в плитках под названием — в тексте не повторяем
          hideParams={r.speed > 0 ? ['Скорость'] : []}
          hideTraits={darkvisionLabel(r.darkvision, subraces) ? ['Тёмное зрение'] : []}
          subraces={subraces}
          subraceHref={(sr) => editionLink(`/subraces/${sr.id}`, sr)}
        />
      ) : r.description ? (
        <DetailSection title="Описание">
          <Rich text={r.description} />
        </DetailSection>
      ) : null}

      {/* своя раса («Своё»): особенности текстом автора */}
      {!!r.traits_list?.length && (
        <DetailSection title="Особенности">
          {r.traits_list.map((t, i) => (
            <p key={i}>
              <strong>{t.name}.</strong> {t.description}
            </p>
          ))}
        </DetailSection>
      )}


      {!embedded && subraces.length > 0 && (
        <DetailSection title={`Подрасы — ${subraces.length}`}>
          <div className="subrace-grid">
            {subraces.map((sr) => (
              <SubraceCard key={sr.id} sr={sr} parent={r} href={editionLink(`/subraces/${sr.id}`, sr)} />
            ))}
          </div>
        </DetailSection>
      )}
    </OpenLinksInNewTab.Provider>
  )
}

export function RaceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: r, error } = useOne<Race>('races', id)
  // фоном — арт мира, в книге которого раса появилась
  const world = useBookWorld(r?.book_source_id)

  if (error) return <p className="status-line is-error">Раса не найдена: {error}</p>
  if (!r) return <p className="status-line">Изучаем родословные…</p>

  return (
    <section className={`book-page race-detail-page${world ? ' has-world' : ''}`}>
      {world && <WorldBackdrop art={world.art} />}
      <DetailTopline edition={<ElementEditionToggle resource="races" id={r.id} record={r} />} favorite={{ kind: 'races', id: r.id, title: r.race_name }}>
        <ListBackLink base="/races">
          <ArrowLeft aria-hidden="true" /> к расам
        </ListBackLink>
      </DetailTopline>
      <RaceDetailBody race={r} world={world} />
      <ReviewsPanel entity="races" id={r.id} />
    </section>
  )
}

export { SubraceDetailPage } from './raceDetail/SubraceDetailPage'
