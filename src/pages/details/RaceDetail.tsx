import { RaceSizeCard } from '../../creature/HeightChart'
import { darkvisionLabel } from '../../raceDarkvision'
import { LanguageText } from '../../languages/LanguageLinks'
import { isRaceText2024, parseRaceText } from './raceText'
import { useEffect, useMemo, useState } from 'react'
import { ReviewsPanel } from '../../reviews/Reviews'
import type { CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  Feather,
  Footprints,
  Hourglass,
  Landmark,
  Languages,
  Mountain,
  Ruler,
  Users,
  VenetianMask,
  Waves,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  getSubraces,
  isFramedArt,
  originImage,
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
import { TermDesc } from '../../terms/terms'
import { RaceBoosts, boostInfo } from '../../raceBoosts'
import { ClassArticle, OpenLinksInNewTab } from '../../classArticle'
import { isHtmlDescription } from '../../classArticleHtml'
import { WorldBackdrop } from '../../creature/CreatureStage'
import { useBookWorld, type BookWorld } from '../../worldArt'
import { splitRaceArticle } from '../../raceArticle'
import { Img } from '../../media'
import { Chip, DetailSection, Rich, DetailTopline, ListBackLink } from './shared'
import { useBookRef, useOne } from './hooks'
import { countLabel, plural } from '../../lib/plural'
import { ElementEditionToggle } from '../../editions/EditionControls'
import { useEditionLink, useRecordEdition } from '../../editions/useEdition'

function RaceDetailPortrait({ src, alt }: { src: string | null; alt: string }) {
  const [broken, setBroken] = useState(false)
  const framed = isFramedArt(src)
  return (
    <div className={`class-detail-portrait race-detail-portrait${framed ? ' is-framed' : ''}`}>
      {src && !broken ? (
        <Img
          src={src}
          alt={alt}
          full
          style={{ viewTransitionName: 'class-hero-img' } as CSSProperties}
          onError={() => setBroken(true)}
        />
      ) : (
        <VenetianMask className="class-detail-fallback" aria-hidden="true" />
      )}
    </div>
  )
}

/**
 * Карточка подрасы: фигура в полный рост в золотом ореоле, под ней — плашка
 * с названием, прибавками и началом описания. Без арта подрасы — арт расы.
 */
function SubraceCard({ sr, parent, href }: { sr: Subrace; parent: Race | null; href?: string }) {
  const [broken, setBroken] = useState(false)
  const art = originImage(parent, sr)
  const framed = isFramedArt(art)
  const speed = sr.speed_bonus > 0 ? `+${sr.speed_bonus} фт.` : sr.speed != null && sr.speed !== parent?.speed ? `${sr.speed} фт.` : null
  const body = (
    <>
      <div className={`subrace-card-visual${framed ? ' is-framed' : ''}`}>
        <span className="subrace-card-aura" aria-hidden="true" />
        <span className="subrace-card-ring" aria-hidden="true" />
        {art && !broken ? (
          <Img src={art} alt={sr.subrace_name} loading="lazy" onError={() => setBroken(true)} />
        ) : (
          <VenetianMask className="subrace-card-fallback" aria-hidden="true" />
        )}
      </div>
      <div className="subrace-card-panel">
        <h3 className="subrace-card-name">{sr.subrace_name}</h3>
        <RaceBoosts info={boostInfo(sr)} />
        {(sr.darkvision_override != null || speed) && (
          <div className="card-chips subrace-card-chips">
            {speed && <Chip icon={Footprints}>скорость {speed}</Chip>}
            {sr.darkvision_override != null && <Chip icon={Eye}>тьма {sr.darkvision_override} фт.</Chip>}
          </div>
        )}
        <TermDesc text={sr.traits ?? sr.description} className="card-desc subrace-card-desc" />
        {href && (
          <span className="subrace-card-go">
            подробнее <ArrowRight aria-hidden="true" />
          </span>
        )}
      </div>
    </>
  )
  return href ? (
    <Link to={href} className="subrace-card">
      {body}
    </Link>
  ) : (
    <div className="subrace-card">{body}</div>
  )
}

/** Прибавки характеристик расы — золотые жетоны «ЛОВ +2» */
/** Плитка факта о расе: гекс с иконкой, подпись и значение */
function RaceFact({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string | null }) {
  if (!value) return null
  return (
    <div className="race-fact">
      <span className="race-fact-icon"><Icon aria-hidden="true" /></span>
      <span className="race-fact-body">
        <i>{label}</i>
        <b>{value}</b>
      </span>
    </div>
  )
}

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
    if (sr?.parent_race_id) getSubraces(sr.parent_race_id, edition).then(setSiblings).catch(() => {})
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
        <Link to={backHref} className="back-link">
          <ArrowLeft aria-hidden="true" /> {parent ? `к расе «${parent.race_name}»` : 'к расе'}
        </Link>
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
            {languages.map((l) => <Chip key={l} icon={Users}><LanguageText text={l} /></Chip>)}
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

const words = (s: string) =>
  s
    .toLocaleLowerCase('ru')
    .replace(/ё/g, 'е')
    .split(/[^\p{L}]+/u)
    .filter((w) => w.length >= 3)

/** «Высшие эльфы» ≈ «Высший эльф», «Инфернальное наследие» = «Инфернальное наследие» */
function sameName(a: string, b: string): boolean {
  const wa = words(a)
  const wb = words(b)
  if (!wa.length || !wb.length) return false
  const near = (x: string, y: string) => x.slice(0, Math.max(3, Math.min(x.length, y.length) - 2)) === y.slice(0, Math.max(3, Math.min(x.length, y.length) - 2))
  return wa.every((x) => wb.some((y) => near(x, y))) && wb.every((y) => wa.some((x) => near(x, y)))
}

/** Короткая строка без точки в конце — подзаголовок рассказа («Инфернальное наследие», «Дроу») */
const isHeading = (line: string) => line.length <= 60 && !/[.!?:;…,]$/.test(line) && line.split(/\s+/).length <= 6

/** Описание вида 2024: параметры, особенности карточками (варианты — внутри), рассказ */
function RaceText2024({
  text,
  hideParams = [],
  hideTraits = [],
  subraces = [],
  subraceHref,
}: {
  text: string
  hideParams?: string[]
  hideTraits?: string[]
  subraces?: Subrace[]
  subraceHref?: (sr: Subrace) => string
}) {
  const r = useMemo(() => parseRaceText(text), [text])
  const params = r.params.filter(([k]) => !hideParams.includes(k))
  const traits = r.traits.filter((t) => !hideTraits.includes(t.name) || t.options.length > 0 || t.body.length > 1)
  const lore = r.lore.split('\n').map((l) => l.trim()).filter(Boolean)
  return (
    <>
      <DetailSection title="Особенности вида">
        <div className="race-text">
          {params.length > 0 && (
            <dl className="race-text-params">
              {params.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>
                    <Rich text={v} />
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {traits.map((t) => (
            <section key={t.name} className="race-trait">
              <h4 className="race-trait-name">{t.name}</h4>
              <Rich text={t.body.join('\n')} />
              {t.options.length > 0 && (
                <div className="race-trait-options">
                  {t.options.map((o) => (
                    <div key={o.name} className="race-trait-option">
                      <b>{o.name}</b>
                      <Rich text={o.body} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
          {r.variants && (
            <p className="race-text-variants">
              <b>Варианты:</b> {r.variants} — подробности на карточках ниже.
            </p>
          )}
        </div>
      </DetailSection>
      {lore.length > 0 && (
        <DetailSection title="О виде">
          <div className="race-lore">
            {lore.map((line, i) => {
              if (!isHeading(line)) return <Rich key={i} text={line} />
              const sr = subraces.find((s) => sameName(s.subrace_name, line))
              return (
                <h4 key={i} className="race-lore-h">
                  {sr && subraceHref ? (
                    <Link to={subraceHref(sr)} title="Подробнее о подрасе">
                      {line}
                    </Link>
                  ) : (
                    line
                  )}
                </h4>
              )
            })}
          </div>
        </DetailSection>
      )}
    </>
  )
}
