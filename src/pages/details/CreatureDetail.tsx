/**
 * Страница существа (/bestiary/:id): сцена и панель из src/creature/, разделы статблока с бросками,
 * мир кампании книги, обсуждение.
 * В том же облике — свой монстр из Мастерской.
 */
import { ReviewsPanel } from '../../reviews/Reviews'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Landmark,
} from 'lucide-react'
import {
  formatCR,
  realImage,
  sizeRu,
  creatureTypeRu,
  settingPictureUrl,
  splitTitle,
} from '../../api'
import type {
  Book,
  Creature,
  Setting,
} from '../../api'
import { Divider } from '../../ornaments'
import { SourceBadge } from '../catalog/shared'
import { DieChipIcon } from '../../dice/diceAssets'
import { CreatureBoard } from '../../creature/CreatureBoard'
import { StatblockSections } from '../../creature/StatblockSections'
import { CreatureStage, WorldBackdrop } from '../../creature/CreatureStage'
import { useBookPortrait } from '../../creature/useBookPortrait'
import { Chip, FoldSection, Rich, DetailTopline, ListBackLink, type DetailFrame } from './shared'
import { ElementEditionToggle } from '../../editions/EditionControls'
import { useBookRef, useOne } from './hooks'

/** Мир кампании книги — кроме «родного» для 5e Фаэруна, где живёт большинство существ */
function useCreatureWorld(book: Book | undefined) {
  const { data: setting } = useOne<Setting>('settings', book?.settings_id ?? undefined)
  if (!setting || setting.id !== book?.settings_id) return null
  const { ru, en } = splitTitle(setting.settings_title)
  if (en === 'Forgotten Realms') return null
  return { id: setting.id, name: ru, art: settingPictureUrl(setting, 1600, 720) }
}

/** record и frame — запись сообщества в облике страницы бестиария */
export function CreatureDetailPage({ record, frame }: { record?: Creature; frame?: DetailFrame }) {
  const { id } = useParams<{ id: string }>()
  const one = useOne<Creature>('creatures', record ? undefined : id)
  const c = record ?? one.data
  const error = record ? null : one.error
  const book = useBookRef(c?.book_source_id)
  const world = useCreatureWorld(book)
  const image = c ? (realImage(c.image_gallery) ?? realImage(c.image_url)) : null
  const portrait = useBookPortrait(c && !image ? c.id : null)
  if (error) return <p className="status-line is-error">Существо не найдено: {error}</p>
  if (!c) return <p className="status-line">Выслеживаем существо…</p>

  const kind = [sizeRu(c.size) ?? c.size, creatureTypeRu(c.creature_type) ?? c.creature_type, c.alignment]
    .filter(Boolean)
    .join(' · ')

  return (
    <section className={`book-page beast-page${world ? ' has-world' : ''}`}>
      {world && <WorldBackdrop art={world.art} />}
      {frame ? (
        frame.back
      ) : (
        <DetailTopline edition={<ElementEditionToggle resource="creatures" id={c.id} record={c} />} favorite={{ kind: 'creatures', id: c.id, title: c.name, subtitle: kind, image }}>
          <ListBackLink base="/bestiary">
            <ArrowLeft aria-hidden="true" /> к бестиарию
          </ListBackLink>
        </DetailTopline>
      )}
      <CreatureStage
        c={c}
        image={image ?? portrait}
        kicker={kind || 'существо'}
        cr={formatCR(c.challenge_rating)}
        chips={
          <>
            <SourceBadge book={book} link />
            {world && (
              <Link to={`/settings/${world.id}`} className="chip chip--link">
                <Landmark aria-hidden="true" /> {world.name}
              </Link>
            )}
            {c.proficiency_bonus != null && <Chip icon={<DieChipIcon type={20} />}>бонус мастерства +{c.proficiency_bonus}</Chip>}
          </>
        }
      />
      <Divider />

      <CreatureBoard c={c} image={image} />

      <StatblockSections c={c} />
      {(c.description || c.creature_description) && (
        <FoldSection title="Описание">
          <Rich text={c.description ?? c.creature_description} />
        </FoldSection>
      )}
      {frame?.after}
      {frame ? frame.reviews : <ReviewsPanel entity="creatures" id={c.id} />}
    </section>
  )
}
