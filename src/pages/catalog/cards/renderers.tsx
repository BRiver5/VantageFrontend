/**
 * Карточки каталога по разделам: classCard, raceCard, featCard, backgroundCard, spellCard, creatureCard,
 * equipmentCard, terminCard, itemCard. Ими же рисуются записи сообщества в ленте.
 */
import {
  realImage,
  sizeRu,
  formatCR,
  splitTitle,
} from '../../../api'
import type {
  GameClass,
  Race,
  BookMap,
  Feat,
  Background,
  Spell,
  Creature,
  Equipment,
  Termin,
  Item,
} from '../../../api'
import { DIE_NUM_IMAGE_URLS, hitDieType } from '../../../dice/diceAssets'
import { Img } from '../../../media'
import { darkvisionLabel, useRaceSubraces } from '../../../raceDarkvision'
import { ClassCardPortrait, ClassCardStat } from './ClassParts'
import {
  ArrowRight,
  Eye,
  Footprints,
  Ruler,
  VenetianMask,
  Hourglass,
  Star,
  Swords,
  Target,
  Crown,
  Heart,
  Shield,
  Scale,
  Sparkles,
  BookMarked,
} from 'lucide-react'
import { RaceBoosts, boostInfo } from '../../../raceBoosts'
import { RaceRailCell } from './RaceParts'
import { FeatCard } from './FeatParts'
import { BackgroundCard } from './BackgroundParts'
import { RatingMark } from '../../../reviews/Reviews'
import { type ShortRating } from '../../../reviews/api'
import { SpellIcon } from '../../../spellIcon'
import { SpellSchoolMark } from '../../../spellSchools'
import { TermDesc } from '../../../terms/terms'
import { Chip, HexBadge, SourceBadge } from '../shared'
import type { CSSProperties } from 'react'
import { MOVE_MODES, creatureBaseType, dangerTier } from '../creatures'
import { CreaturePortrait } from './CreatureParts'
import { categoryIcon, formatWeight } from '../../../equipment'
import { equipmentFact, equipmentKicker, equipmentNotes, equipmentTone, showsDescription } from '../../../equipmentFacts'
import { PriceMark } from '../../../coins'
import { EquipmentCardArt } from './EquipmentParts'
import { rarityAdjective } from '../../../itemRarity'
import { rarityKeyOf } from '../rarity'
import { type RecRole } from '../ItemSplitView'
import { ItemCardArt, ItemSourceLink } from './ItemParts'

/** Основная характеристика класса (в API нет — каноничные данные PHB). */
const CLASS_PRIMARY_ABILITY: Record<string, string> = {
  Бард: 'Харизма',
  Варвар: 'Сила',
  Воин: 'Сила или Ловкость',
  Волшебник: 'Интеллект',
  Друид: 'Мудрость',
  Жрец: 'Мудрость',
  Изобретатель: 'Интеллект',
  Колдун: 'Харизма',
  Монах: 'Ловкость и Мудрость',
  Паладин: 'Сила и Харизма',
  Плут: 'Ловкость',
  Следопыт: 'Ловкость и Мудрость',
  Чародей: 'Харизма',
}

export function classCard(c: GameClass) {
  const dieType = hitDieType(c.hit_dice)
  return (
    <article className="card card--portrait card--class">
      <div className="class-card-visual">
        <Img
          className="class-card-die"
          src={DIE_NUM_IMAGE_URLS[dieType]}
          alt=""
          aria-hidden="true"
          draggable={false}
        />
        <ClassCardPortrait src={realImage(c.image_gallery)} alt={c.class_name} />
      </div>
      <div className="class-card-lower">
        <div className="class-card-glow" aria-hidden="true" />
        <div className="class-card-panel">
          <dl className="class-card-stats">
            <ClassCardStat label="Кость хитов" value={`к${c.hit_dice}`} />
            {CLASS_PRIMARY_ABILITY[c.class_name] && (
              <ClassCardStat label="Основные характеристики" value={CLASS_PRIMARY_ABILITY[c.class_name]} />
            )}
            <ClassCardStat
              label="Спасброски"
              value={c.saving_throw_proficiencies?.join(', ') || '—'}
            />
          </dl>
        </div>
        <h3 className="class-card-name-plate">{c.class_name}</h3>
      </div>
    </article>
  )
}

/** Тёмное зрение вида на карточке: с учётом подрас (эльф — «60–120 фт.») */
function RaceDarkvisionCell({ r }: { r: Race }) {
  const subraces = useRaceSubraces(r.id)
  return <RaceRailCell icon={Eye} value={darkvisionLabel(r.darkvision, subraces)} label="тьма" />
}

export function raceCard(r: Race) {
  return (
    <article className="card card--portrait card--race">
      <div className="class-card-visual">
        <ClassCardPortrait src={realImage(r.image_gallery)} alt={r.race_name} fallback={VenetianMask} />
      </div>
      <div className="class-card-lower">
        <div className="class-card-glow" aria-hidden="true" />
        <div className="class-card-panel race-card-panel">
          <RaceBoosts info={boostInfo(r)} />
          <div className="race-rail">
            <RaceRailCell icon={Ruler} value={sizeRu(r.size)} label="размер" />
            <RaceRailCell icon={Footprints} value={`${r.speed} фт.`} label="скорость" />
            <RaceDarkvisionCell r={r} />
          </div>
          <span className="bg-card-go race-card-go">
            перейти <ArrowRight aria-hidden="true" />
          </span>
        </div>
        <h3 className="class-card-name-plate">{r.race_name}</h3>
      </div>
    </article>
  )
}

export function featCard(f: Feat, bookMap: BookMap) {
  return (
    <FeatCard
      f={f}
      book={f.book_source_id ? bookMap[f.book_source_id] : undefined}
    />
  )
}

export function backgroundCard(bg: Background, bookMap: BookMap) {
  return (
    <BackgroundCard
      bg={bg}
      book={bg.book_source_id ? bookMap[bg.book_source_id] : undefined}
    />
  )
}

/** «1 бонусное действие» → «бонусное действие»; длинная реакция с условием → «1 реакция» */
const shortCasting = (t: string) => (t.length > 26 ? '1 реакция' : t.replace(/^1 бонусное/i, 'бонусное'))
/** «120 футов» → «120 фт» */
const shortRange = (r: string) => r.replace(/\s*(футов|фута|фут)(?![а-яё])/gi, ' фт')

/** Со значком круг написан рядом со школой; без значка (своё заклинание) — прежний знак школы и гекс круга */
export function spellCard(s: Spell, bookMap: BookMap) {
  const circle = s.spell_level === 0 ? 'заговор' : `${s.spell_level} круг`
  return (
    <article className={`card card--compact card--spell${s.icon_url ? ' has-icon' : ''}`}>
      {!s.icon_url && <SpellSchoolMark school={s.school} />}
      <div className="card-head">
        {s.icon_url ? (
          <SpellIcon spell={s} className="card-spell-icon" />
        ) : (
          <HexBadge value={s.spell_level === 0 ? '◈' : String(s.spell_level)} label={s.spell_level === 0 ? 'заговор' : 'круг'} />
        )}
        <div className="card-head-text">
          <h3 className="card-name">
            {s.spell_name}
            {(s.concentration || s.ritual) && (
              <span className="card-name-flags">
                {s.concentration && <span className="is-conc" title="Концентрация"><Eye aria-label="концентрация" /></span>}
                {s.ritual && <span className="is-ritual" title="Ритуал"><Star aria-label="ритуал" /></span>}
              </span>
            )}
          </h3>
          {(s.icon_url || s.school) && <span className="card-kicker">{s.icon_url ? [circle, s.school].filter(Boolean).join(' · ') : s.school}</span>}
          <RatingMark rating={(s as { rating?: ShortRating }).rating} />
        </div>
      </div>
      <p className="card-meta">
        {s.casting_time && <span><Hourglass aria-hidden="true" />{shortCasting(s.casting_time)}</span>}
        {s.range && <span><Target aria-hidden="true" />{shortRange(s.range)}</span>}
      </p>
      <TermDesc text={s.description} />
      <span className="card-foot card-foot--spell">
        {s.available_classes && s.available_classes.length > 0 && (
          <span className="card-foot-classes">
            <Swords aria-hidden="true" /> {s.available_classes.join(', ')}
          </span>
        )}
        {s.spell_source && bookMap[s.spell_source]?.book_code && (
          <b className="card-foot-src" title={bookMap[s.spell_source]?.title}>{bookMap[s.spell_source]!.book_code}</b>
        )}
      </span>
    </article>
  )
}

export function creatureCard(c: Creature, bookMap: BookMap) {
  return creatureCardOf(c, bookMap)
}

/** Карточка существа; framedArt — картинка с фоном в окне, а не вырезанная фигура (свой монстр) */
export function creatureCardOf(c: Creature, bookMap: BookMap, framedArt?: boolean) {
  const tier = dangerTier(c.challenge_rating)
  const kind = [sizeRu(c.size), creatureBaseType(c)].filter(Boolean).join(' · ')
  const moves = MOVE_MODES.filter((m) => m.get(c))
  // у летающих/плавающих пешая скорость бывает 0 — показываем лучшую из имеющихся
  const speed = c.speed || (moves.length ? Math.max(...moves.map((m) => m.get(c) ?? 0)) : c.speed)
  const book = c.book_source_id ? bookMap[c.book_source_id] : undefined
  const legendary = !!c.legendary_actions?.length
  return (
    <article
      className="card card--portrait card--race card--creature"
      style={tier ? ({ '--threat': tier.color } as CSSProperties) : undefined}
    >
      <div className="class-card-visual">
        <span className="creature-aura" aria-hidden="true" />
        <span className="creature-cr" title={`Показатель опасности ${formatCR(c.challenge_rating)}`}>
          <span className="creature-cr-inner">
            <b>{formatCR(c.challenge_rating)}</b>
            <i>ПО</i>
          </span>
        </span>
        {(legendary || c.is_unique) && (
          <span className="creature-flags">
            {legendary && (
              <span className="creature-flag" title="Легендарные действия">
                <Crown aria-hidden="true" />
              </span>
            )}
            {c.is_unique && (
              <span className="creature-flag" title="Уникальное существо">
                <Star aria-hidden="true" />
              </span>
            )}
          </span>
        )}
        <CreaturePortrait src={realImage(c.image_gallery) ?? realImage(c.image_url)} alt={c.name} framedArt={framedArt} />
      </div>
      <div className="class-card-lower">
        <div className="class-card-glow" aria-hidden="true" />
        <div className="class-card-panel race-card-panel creature-card-panel">
          <div className="creature-kind" title={book?.title}>
            <span>{kind || 'существо'}</span>
          </div>
          <div className="race-rail">
            <RaceRailCell icon={Shield} value={String(c.ac)} label="КД" />
            <RaceRailCell icon={Heart} value={String(c.hp)} label="хиты" />
            <span className="race-rail-cell">
              <span className="creature-moves" aria-hidden="true">
                <Footprints />
                {moves.map(({ key, icon: Icon, label }) => (
                  <Icon key={key} aria-label={label} />
                ))}
              </span>
              <b>{speed != null ? `${speed} фт.` : '—'}</b>
              <i>скорость</i>
            </span>
          </div>
        </div>
        <h3 className="class-card-name-plate">{c.name}</h3>
      </div>
    </article>
  )
}

export function equipmentCard(eq: Equipment, bookMap: BookMap) {
  const weight = formatWeight(eq.weight)
  const fact = equipmentFact(eq)
  const notes = equipmentNotes(eq)
  const book = eq.book_source_id ? bookMap[eq.book_source_id] : undefined
  return (
    <article className="card card--equipment" data-tone={equipmentTone(eq.category)}>
      <EquipmentCardArt
        src={realImage(eq.equipment_image_gallery)}
        alt={eq.equipment_name}
        fallback={categoryIcon(eq.category)}
      />
      <div className="eq-card-info">
        <span className="card-kicker">{equipmentKicker(eq)}</span>
        <h3 className="card-name">{eq.equipment_name}</h3>
        {fact && (
          <p className="eq-card-fact">
            <b>{fact.value}</b> {fact.label}
          </p>
        )}
        {notes.length > 0 && <p className="eq-card-notes">{notes.map((n) => n.replace(/ /g, '\u00a0')).join(' · ')}</p>}
        {showsDescription(eq) && <TermDesc text={eq.description} className="card-desc eq-card-desc" />}
      </div>
      <div className="eq-card-foot">
        <PriceMark cost={eq.cost} costCopper={eq.cost_copper} />
        {weight && (
          <span className="eq-card-weight">
            <Scale aria-hidden="true" /> {weight}
          </span>
        )}
        <RatingMark rating={(eq as { rating?: ShortRating }).rating} />
        {book?.book_code && (
          <span className="eq-card-source" title={splitTitle(book.title).ru}>
            <BookMarked aria-hidden="true" /> {book.book_code}
          </span>
        )}
      </div>
    </article>
  )
}

export function terminCard(t: Termin, bookMap: BookMap) {
  return (
    <article className="card card--compact">
      <h3 className="card-name">{t.name}</h3>
      <div className="card-chips">
        <SourceBadge book={t.book_source_id ? bookMap[t.book_source_id] : undefined} />
      </div>
      <TermDesc text={t.description} />
    </article>
  )
}

export function itemCard(it: Item, bookMap: BookMap, role?: RecRole) {
  const incoming = role === 'incoming'
  const adj = rarityAdjective(it.rarity, it.item_name, it.item_type)
  return (
    <article className="card card--item" data-rarity={rarityKeyOf(it.rarity)}>
      <PriceMark costCopper={it.cost_copper} />
      <ItemSourceLink book={it.item_source ? bookMap[it.item_source] : undefined} />
      <ItemCardArt
        src={realImage(it.item_image_gallery)}
        alt={it.item_name}
        vtName={incoming ? 'incoming-art' : undefined}
      />
      <div
        className="item-card-info"
        style={incoming ? ({ viewTransitionName: 'incoming-info' } as CSSProperties) : undefined}
      >
        <h3 className="card-name">
          {adj && <i className="item-rarity">{adj}</i>}
          {it.item_name}
        </h3>
        {it.item_type && <span className="card-kicker">{it.item_type}</span>}
        <RatingMark rating={(it as { rating?: ShortRating }).rating} />
        {it.attunement_required && (
          <div className="card-chips">
            <Chip icon={Sparkles}>настройка</Chip>
          </div>
        )}
      </div>
    </article>
  )
}
