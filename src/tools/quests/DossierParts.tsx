/**
 * Разделы досье задания карточками: люди (личность и лист прямо здесь), места (весь набор генератора),
 * бои (шкала сложности, противники с картинками и статблоками) и награда (предмет с картинкой).
 * Всё, что нужно мастеру за столом, — на одной странице, без переходов.
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Clock, Coins, Handshake, House, Beer, MapPin, ScrollText, Skull, Swords } from 'lucide-react'
import { formatCR, getOne, imageVariant, type Creature } from '../../api'
import type { QuestFight, QuestPerson, QuestPlace, QuestReward, RewardItem } from '../../api/quests'
import type { Edition } from '../../editions/edition'
import { DIFFICULTY_RU, type Difficulty } from '../../rooms/gm/encounter'
import { DIFFICULTY_2024_RU, type Difficulty2024 } from '../encounterRules'
import { addToTracker } from '../trackerBridge'
import { Img } from '../../media'
import { ItemArt } from '../../pages/details/ItemDetail'
import { PersonFace } from '../../npc/PersonFace'
import { personRef } from '../../npc/npcRef'
import { QuestStatblock } from './Statblock'
import { useBookPortrait } from '../../creature/useBookPortrait'
import { Button } from '../../ui/kit'

const RATING_RU: Record<string, string> = { ...DIFFICULTY_RU, ...DIFFICULTY_2024_RU }
export const ratingOf = (r: string) => RATING_RU[r as Difficulty | Difficulty2024] ?? r

/** Кто не нападает первым, того сложностью боя не пугаем */
export const threatOf = (f: QuestFight) => (f.calm ? 'Не нападают' : ratingOf(f.rating))

/** Ступень сложности 0…4 — для цвета: пустяк/низкая → смертельная/выше высокой */
const RATING_STEP: Record<string, number> = { trivial: 0, below: 0, easy: 1, low: 1, medium: 2, moderate: 2, hard: 3, high: 3, deadly: 4, beyond: 4 }
export const stepOf = (r: string) => RATING_STEP[r] ?? 2

/* ---------- люди ---------- */

const PERSON_PROPS: [keyof QuestPerson, string][] = [
  ['appearance', 'Внешность'],
  ['trait', 'Характер'],
  ['mannerism', 'Манера'],
  ['voice', 'Голос'],
  ['want', 'Хочет'],
  ['secret', 'Тайна'],
  ['does', 'Чудачество'],
  ['price', 'Цена сведений'],
]

/** arcs — роль человека по актам кампании */
export function PersonCard({ p, sceneTitle, arcs = [] }: { p: QuestPerson; sceneTitle: (id: string) => string; arcs?: { act: number; text: string }[] }) {
  const [open, setOpen] = useState(false)
  const props = PERSON_PROPS.filter(([k]) => p[k])
  return (
    <li className={`qb-card qb-person is-${p.key}${open ? ' is-open' : ''}`} id={`qb-person-${p.key}`}>
      <header className="qb-card-head">
        {p.npc && p.look ? (
          <PersonFace person={p} npc={p.npc} size="md" />
        ) : (
          <span className="qb-mono" aria-hidden="true">
            {p.name.replace(/[«»"]/g, '').slice(0, 1)}
          </span>
        )}
        <div className="qb-card-title">
          <b>{p.name}</b>
          <span>
            {p.label} · {p.title}
            {p.people && p.people !== p.title ? ` · ${p.people}` : ''}
          </span>
        </div>
      </header>
      {props.length > 0 && (
        <dl className="qb-props">
          {props.map(([k, label]) => (
            <div key={k}>
              <dt>{label}</dt>
              <dd>{String(p[k])}</dd>
            </div>
          ))}
          {arcs.map((a) => (
            <div key={a.act}>
              <dt>Акт {a.act}</dt>
              <dd>{a.text}</dd>
            </div>
          ))}
        </dl>
      )}
      {p.scenes.length > 0 && (
        <p className="qb-card-scenes">
          <MapPin aria-hidden="true" /> {p.scenes.map(sceneTitle).join(' · ')}
        </p>
      )}
      {p.statblock && (
        <>
          <button type="button" className="qb-sb-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <ScrollText aria-hidden="true" />
            <span>
              Лист: {p.statblock.name} <small>ПО {formatCR(p.statblock.cr)}</small>
            </span>
            <ChevronDown className="qb-chev" aria-hidden="true" />
          </button>
          {open && <QuestStatblock id={p.statblock.id} />}
        </>
      )}
    </li>
  )
}

/* ---------- места ---------- */

const PLACE_KIND: Record<QuestPlace['kind'], { label: string; icon: typeof House }> = {
  settlement: { label: 'Поселение', icon: House },
  tavern: { label: 'Таверна', icon: Beer },
  place: { label: 'Место', icon: MapPin },
}

export function PlaceCard({ p, sceneTitle }: { p: QuestPlace; sceneTitle: (id: string) => string }) {
  const kind = PLACE_KIND[p.kind] ?? PLACE_KIND.place
  const Icon = kind.icon
  const fields = (p.fields ?? []).filter((f) => f.key !== 'name')
  return (
    <li className={`qb-card qb-place is-${p.kind}`}>
      <header className="qb-card-head">
        <span className="qb-mono is-icon" aria-hidden="true">
          <Icon />
        </span>
        <div className="qb-card-title">
          <b>{p.name}</b>
          <span>{kind.label}</span>
        </div>
      </header>
      <dl className="qb-props">
        {fields.length === 0 && p.what && (
          <div>
            <dt>Сейчас</dt>
            <dd>{p.what}</dd>
          </div>
        )}
        {fields.map((f) => (
          <div key={f.key}>
            <dt>{f.label}</dt>
            <dd>
              {f.persons?.map((x) => (
                <PersonFace key={x.name} person={x} npc={personRef(x, p.set?.theme ?? null)} />
              ))}
              {Array.isArray(f.value) ? (
                <ul className="qb-list">
                  {f.value.map((v, i) => (
                    <li key={i}>{v}</li>
                  ))}
                </ul>
              ) : (
                f.value
              )}
            </dd>
          </div>
        ))}
      </dl>
      {p.scenes.length > 0 && (
        <p className="qb-card-scenes">
          <MapPin aria-hidden="true" /> {p.scenes.map(sceneTitle).join(' · ')}
        </p>
      )}
    </li>
  )
}

/* ---------- бои ---------- */

/** Шкала сложности: зоны по порогам партии и отметка, где этот бой */
export function DifficultyBar({ f, edition, compact = false }: { f: QuestFight; edition: Edition; compact?: boolean }) {
  const scale = f.scale ?? []
  if (scale.length === 0) return null
  const value = edition === '2014' ? f.adjusted : f.xp
  // бой за «смертельным» заполняет шкалу целиком, чтобы подписи порогов не слипались
  const top = scale[scale.length - 1].xp * 1.25
  const pct = (x: number) => `${Math.min(100, (x / top) * 100).toFixed(2)}%`
  const bounds = [0, ...scale.map((s) => s.xp), top]
  const step = stepOf(f.rating)
  return (
    <div className={`qb-diff${compact ? ' is-compact' : ''}`} data-step={step}>
      <div
        className="qb-diff-track"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={Math.round(top)}
        aria-valuenow={value}
        aria-label={`Сложность: ${ratingOf(f.rating)}`}
      >
        {bounds.slice(0, -1).map((b, i) => (
          <span
            key={i}
            className={`qb-diff-zone is-z${Math.min(4, edition === '2014' ? i : i + 1)}`}
            style={{ left: pct(b), width: `calc(${pct(bounds[i + 1])} - ${pct(b)})` }}
          />
        ))}
        <span className="qb-diff-fill" style={{ width: pct(value) }} />
        <span className="qb-diff-mark" style={{ left: pct(value) }} />
      </div>
      {!compact && (
        <div className="qb-diff-ticks">
          {scale.map((s) => (
            <span key={s.key} style={{ left: pct(s.xp) }}>
              {ratingOf(s.key)}
              <small>{s.xp}</small>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** Картинка из бестиария, у именных НИП без неё — портрет из книги */
function FoeArt({ id, image }: { id: string; image?: string | null }) {
  const portrait = useBookPortrait(image ? null : id)
  if (image) return <Img src={imageVariant(image, 'medium')} alt="" />
  return portrait ? <img src={portrait} alt="" /> : <Skull aria-hidden="true" />
}

/** showFirst — сразу раскрыть статблок первого противника */
export function FightCard({ f, place, edition, showFirst = false }: { f: QuestFight; place: string; edition: Edition; showFirst?: boolean }) {
  const [open, setOpen] = useState<string | null>(showFirst ? (f.creatures[0]?.id ?? null) : null)
  const [note, setNote] = useState<string | null>(null)
  const total = f.creatures.reduce((n, c) => n + c.count, 0)
  const toTracker = async () => {
    setNote('Добавляем…')
    try {
      const ids = [...new Set(f.creatures.map((c) => c.id))]
      const got = await Promise.all(ids.map((id) => getOne<Creature>('creatures', id)))
      const byId = new Map(got.map((c) => [c.id, c]))
      const list = f.creatures.flatMap((c) => Array.from({ length: c.count }, () => byId.get(c.id)).filter((x): x is Creature => !!x))
      addToTracker(list, { rollHp: true })
      setNote(`В трекер добавлено противников: ${list.length}`)
    } catch {
      setNote('Не удалось загрузить противников')
    }
  }
  return (
    <li className={`qb-card qb-fight${open ? ' is-open' : ''}`} data-step={f.calm ? 0 : stepOf(f.rating)}>
      <header className="qb-card-head">
        <span className="qb-mono is-icon" aria-hidden="true">
          <Swords />
        </span>
        <div className="qb-card-title">
          <b>{f.title}</b>
          <span>
            {place} · противников: {total}
          </span>
        </div>
        <span className="qb-rating">{threatOf(f)}</span>
      </header>
      <DifficultyBar f={f} edition={edition} />
      <ul className="qb-foes">
        {f.creatures.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              className={`qb-foe${open === c.id ? ' is-on' : ''}`}
              aria-expanded={open === c.id}
              onClick={() => setOpen(open === c.id ? null : c.id)}
            >
              <span className="qb-foe-art">
                <FoeArt id={c.id} image={c.image} />
                {c.count > 1 && <b className="qb-foe-count">×{c.count}</b>}
              </span>
              <span className="qb-foe-name">{c.name}</span>
              <small>
                ПО {formatCR(c.cr)} · {c.xp * c.count} оп.
              </small>
            </button>
          </li>
        ))}
      </ul>
      {open && <QuestStatblock id={open} />}
      <footer className="qb-fight-foot">
        <span>
          Опыт {f.xp}
          {edition === '2014' && f.adjusted !== f.xp ? ` · с множителем ${f.adjusted}` : ''} · бюджет {f.target}
        </span>
        <Button variant="flat" onClick={() => void toTracker()}>
          <Swords aria-hidden="true" /> В трекер
        </Button>
      </footer>
      {note && (
        <p className="it-added" role="status">
          {note} {note.startsWith('В трекер') && <Link to="/tools/initiative">Открыть трекер →</Link>}
        </p>
      )}
    </li>
  )
}

/* ---------- награда ---------- */

const kickerOf = (it: RewardItem) =>
  it.trophy ? 'Добыча' : it.kind === 'equipment' ? 'Снаряжение' : it.kind === 'scroll' ? 'Свиток' : it.count ? 'Зелье' : 'Магический предмет'

function ItemCard({ it }: { it: RewardItem }) {
  const meta = [it.kind === 'equipment' ? it.type : it.rarity_label, it.kind !== 'equipment' ? it.type : null, it.attune ? 'требует настройки' : null, it.cost]
    .filter(Boolean)
    .join(' · ')
  return (
    <li className={`qb-card qb-reward is-item is-${it.rarity ?? 'gear'}`}>
      <ItemArt src={it.image ? imageVariant(it.image, 'medium') : null} alt={it.name} />
      <div className="qb-reward-body">
        <small className="qb-kicker">{kickerOf(it)}</small>
        <b className="qb-reward-name">
          {it.name}
          {(it.count ?? 1) > 1 && ` × ${it.count}`}
        </b>
        {meta && <span className="qb-reward-meta">{meta}</span>}
        {it.stats && it.stats.length > 0 && <p className="qb-reward-stats">{it.stats.join(' · ')}</p>}
        {it.story && <p className="qb-reward-story">{it.story}</p>}
        {it.desc && <p>{it.desc}</p>}
      </div>
    </li>
  )
}

function TextCard({ icon: Icon, kicker, children, className = '' }: { icon: typeof Coins; kicker: string; children: React.ReactNode; className?: string }) {
  return (
    <li className={`qb-card qb-reward ${className}`}>
      <span className="qb-reward-icon" aria-hidden="true">
        <Icon />
      </span>
      <div className="qb-reward-body">
        <small className="qb-kicker">{kicker}</small>
        {children}
      </div>
    </li>
  )
}

export function RewardCards({ r, deadline }: { r: QuestReward; deadline?: string }) {
  return (
    <ul className="qb-rewards">
      {r.coins > 0 && (
        <TextCard icon={Coins} kicker="Монеты" className="is-coins">
          <b className="qb-reward-big">{r.coins.toLocaleString('ru-RU')} зм</b>
        </TextCard>
      )}
      {[r.item, ...(r.more ?? [])].map((it) => it && <ItemCard key={it.id} it={it} />)}
      {r.document && (
        <TextCard icon={ScrollText} kicker="Документ">
          <b className="qb-reward-name">{r.document}</b>
        </TextCard>
      )}
      {r.favor && (
        <TextCard icon={Handshake} kicker="Услуга">
          <b className="qb-reward-name">{r.favor}</b>
        </TextCard>
      )}
      {deadline && (
        <TextCard icon={Clock} kicker="Срок">
          <b className="qb-reward-name">{deadline}</b>
        </TextCard>
      )}
    </ul>
  )
}
