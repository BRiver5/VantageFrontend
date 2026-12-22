/**
 * Страница подрасы: шапка с портретом (арт подрасы или расы), факты поверх расы, языки,
 * часть статьи расы про эту подрасу, описание, черты и соседние подрасы.
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Eye, Feather, Footprints, Languages, Mountain, Ruler, Users, VenetianMask, Waves } from 'lucide-react'
import { RaceSizeCard } from '../../../creature/HeightChart'
import { LanguageText } from '../../../languages/LanguageLinks'
import { ReviewsPanel } from '../../../reviews/Reviews'
import { getSubraces, originImage, sizeRu } from '../../../api'
import type { Race, Subrace } from '../../../api'
import { Divider } from '../../../ornaments'
import { SourceBadge } from '../../catalog/shared'
import { RaceBoosts, boostInfo } from '../../../raceBoosts'
import { ClassArticle } from '../../../classArticle'
import { isHtmlDescription } from '../../../classArticleHtml'
import { WorldBackdrop } from '../../../creature/CreatureStage'
import { useBookWorld } from '../../../worldArt'
import { splitRaceArticle } from '../../../raceArticle'
import { Chip, DetailSection, Rich, DetailTopline, ListBackLink } from '../shared'
import { useBookRef, useOne } from '../hooks'
import { ElementEditionToggle } from '../../../editions/EditionControls'
import { useEditionLink, useRecordEdition } from '../../../editions/useEdition'
import { RaceDetailPortrait, RaceFact, SubraceCard } from './RaceParts'

/**
 * Плоский текст подрасы с бэка идёт как «Название . описание» на каждой строке.
 * Оборачиваем ярлык-название в **жирный**, чтобы RichText отрисовал его как
 * <strong> и разбил на абзацы — черты становятся опрятными, как у рас/классов.
 */
function structureTraitText(text: string | null | undefined): string {
  if (!text) return ''
  return text
    .split(/\n+/)
    .map((raw) => {
      const line = raw.trim()
      if (!line) return ''
      // «Ярлык . описание» → «**Ярлык.** описание» (ярлык короткий, без . ! ?)
      const m = line.match(/^([А-ЯЁA-Z][^.!?]{1,50}?)\s\.\s(.+)$/u)
      return m ? `**${m[1].trim()}.** ${m[2].trim()}` : line
    })
    .filter(Boolean)
    .join('\n')
}

export function SubraceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: sr, error } = useOne<Subrace>('subraces', id)
  // раса — той же редакции, что и подраса
  const editionLink = useEditionLink('races')
  const subraceLink = useEditionLink('subraces')
  const book = useBookRef(sr?.book_source_id)
  const { data: parent } = useOne<Race>('races', sr?.parent_race_id)
  // фоном — арт мира книги подрасы (или её расы)
  const world = useBookWorld(sr?.book_source_id ?? parent?.book_source_id)
  // соседние ветви той же расы — внизу страницы
  const edition = useRecordEdition('subraces', sr)
  const [siblings, setSiblings] = useState<Subrace[]>([])
  useEffect(() => {
    setSiblings([])
    if (sr?.parent_race_id)
      getSubraces(sr.parent_race_id, edition)
        .then(setSiblings)
        .catch(() => {})
  }, [sr?.parent_race_id, edition])
  const article = useMemo(
    () =>
      sr && parent && isHtmlDescription(parent.description)
        ? (splitRaceArticle(parent.description!, parent.race_name, [sr]).bySubrace.get(sr.id) ?? null)
        : null,
    [sr, parent],
  )
  if (error) return <p className="status-line is-error">Подраса не найдена: {error}</p>
  if (!sr) return <p className="status-line">Изучаем родословную…</p>

  const others = siblings.filter((o) => o.id !== sr.id)
  const showTraits = sr.traits && sr.traits !== sr.description
  // факты подрасы поверх расы: что подраса не меняет — берём у расы
  const baseSpeed = sr.speed ?? parent?.speed ?? null
  const speed = baseSpeed != null ? baseSpeed + (sr.speed_bonus ?? 0) : null
  const darkvision = sr.darkvision_override ?? parent?.darkvision ?? null
  const flight = sr.flight_speed || parent?.flight_speed || 0
  const swim = sr.swimming_speed || parent?.swimming_speed || 0
  const climb = sr.climbing_speed || parent?.climbing_speed || 0
  const languages = [...new Set([...(parent?.languages ?? []), ...(sr.extra_languages ?? [])])]
  const backHref = editionLink(`/races/${sr.parent_race_id}`, sr)

  return (
    <section className={`book-page race-detail-page subrace-detail-page${world ? ' has-world' : ''}`}>
      {world && <WorldBackdrop art={world.art} />}
      <DetailTopline edition={<ElementEditionToggle resource="subraces" id={sr.id} record={sr} />}>
        <ListBackLink base="/races" to={backHref}>
          <ArrowLeft aria-hidden="true" /> {parent ? `к расе «${parent.race_name}»` : 'к расе'}
        </ListBackLink>
      </DetailTopline>

      <header className="race-detail-hero">
        <div className="race-detail-stage">
          <div className="race-detail-aura" aria-hidden="true" />
          <div className="race-detail-ring" aria-hidden="true" />
          <RaceDetailPortrait src={originImage(parent, sr)} alt={sr.subrace_name} />

          <div className="class-detail-meta race-detail-meta">
            <h1 className="class-detail-name-plate race-detail-name-plate">{sr.subrace_name}</h1>
            <div className="race-detail-tags">
              <span className="race-detail-kind">подраса</span>
              {parent && (
                <Link to={backHref} className="chip chip--link">
                  <VenetianMask aria-hidden="true" /> {parent.race_name}
                </Link>
              )}
              <SourceBadge book={book} />
            </div>
            <RaceBoosts info={boostInfo(sr)} className="race-detail-boosts" />
          </div>
        </div>
      </header>

      <Divider />

      <div className="race-facts">
        <RaceFact icon={Ruler} label="Размер" value={sizeRu(sr.size ?? parent?.size)} />
        <RaceFact icon={Footprints} label="Скорость" value={speed != null ? `${speed} фт.` : null} />
        <RaceFact icon={Eye} label="Тёмное зрение" value={darkvision ? `${darkvision} фт.` : parent ? 'нет' : null} />
        <RaceFact icon={Feather} label="Полёт" value={flight > 0 ? `${flight} фт.` : null} />
        <RaceFact icon={Waves} label="Плавание" value={swim > 0 ? `${swim} фт.` : null} />
        <RaceFact icon={Mountain} label="Лазание" value={climb > 0 ? `${climb} фт.` : null} />
      </div>

      <div className="race-size-row">
        <RaceSizeCard size={sr.size ?? parent?.size} names={[sr.subrace_name, parent?.race_name]} image={originImage(parent, sr)} />
      </div>

      {languages.length > 0 && (
        <div className="race-langs">
          <span className="race-langs-label">
            <Languages aria-hidden="true" /> Языки
          </span>
          <div className="card-chips">
            {languages.map((l) => (
              <Chip key={l} icon={Users}>
                <LanguageText text={l} />
              </Chip>
            ))}
          </div>
        </div>
      )}

      {article && (
        <section className="detail-section">
          <ClassArticle html={article} cutSubclasses={false} backLabel={sr.subrace_name} />
        </section>
      )}
      {sr.description && (
        <DetailSection title="Описание">
          <Rich text={structureTraitText(sr.description)} />
        </DetailSection>
      )}
      {showTraits && (
        <DetailSection title="Черты">
          <Rich text={structureTraitText(sr.traits)} />
        </DetailSection>
      )}

      {others.length > 0 && (
        <DetailSection title={parent ? `Другие подрасы — ${parent.race_name}` : 'Другие подрасы'}>
          <div className="subrace-grid">
            {others.map((o) => (
              <SubraceCard key={o.id} sr={o} parent={parent} href={subraceLink(`/subraces/${o.id}`, o)} />
            ))}
          </div>
        </DetailSection>
      )}

      <ReviewsPanel entity="subraces" id={sr.id} />
    </section>
  )
}
