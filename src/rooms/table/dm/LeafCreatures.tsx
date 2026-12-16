/**
 * Раздел «Существа» колонки мастера: одна строка поиска. Сверху существа комнаты
 * (за ширмой или на столе), ниже — найденные в бестиарии и среди своих монстров.
 * Строку комнаты тащат на стол — существо выходит к игрокам; нажатие раскрывает статблок.
 */
import { useEffect, useMemo, useState, type DragEvent } from 'react'
import { Check, Eye, EyeOff, FilePlus2, Plus, Search, Shield, Skull, Trash2, X } from 'lucide-react'
import { fetchPage, realImage, type Creature } from '../../../api'
import { listHomebrew, type HomebrewOf } from '../../../api/userContent'
import { toCreature } from '../../../homebrew/model'
import type { AnyCreature, RoomCreature } from '../../../types/rooms'
import { isFullCreature } from '../../../types/rooms'
import { useRoom } from '../../RoomProvider'
import { addCreatures, removeRoomCreature, revealCreature } from '../../roomsApi'
import { CardEffects, CreatureBack, HpControls, STAT_RU, statsOf } from '../Cards'
import { creatureArt, creatureHp, creatureName, errText, Hex, HpVessel, SIZE_RU } from '../parts'
import { Img } from '../../../media'
import { HomebrewCreature } from './HomebrewCreature'

type Mine = HomebrewOf<'creature'>

/** Страница бестиария: всё про выбранное существо на одном развороте */
function BeastPage({ c, onFlip }: { c: RoomCreature; onFlip: () => void }) {
  const { roomId } = useRoom()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hp = creatureHp(c)
  const art = creatureArt(c)
  const s = c.snapshot
  const meta = [s.creature_type, s.size ? (SIZE_RU[s.size] ?? s.size) : null, s.challenge_rating != null ? `ПО ${s.challenge_rating}` : null]
    .filter(Boolean)
    .join(' · ')
  const stats = statsOf(c).filter(([, v]) => v != null)
  const actionText = (name: string, text: string) => (text.startsWith(name) ? text.slice(name.length).replace(/^[.\s:]+/, '') : text)
  return (
    <article className="sc-page">
      <div className="sc-page-art">{art ? <Img src={art} alt="" draggable={false} /> : <Skull aria-hidden="true" />}</div>
      <div className="sc-page-main">
        <header>
          <div>
            <h3>{c.display_name}</h3>
            {meta && <p>{meta}</p>}
          </div>
          {c.on_screen_only ? (
            <button
              type="button"
              className="tb-goldbtn"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                setError(null)
                try {
                  await revealCreature(roomId, c.id)
                } catch (e) {
                  setError(errText(e))
                } finally {
                  setBusy(false)
                }
              }}
            >
              <Eye aria-hidden="true" /> На стол
            </button>
          ) : (
            <span className="sc-page-state">
              <Eye aria-hidden="true" /> на столе
            </span>
          )}
        </header>

        <div className="sc-page-vitals">
          <span className="tb-ac" title="Класс доспеха">
            <Shield aria-hidden="true" />
            <b>{s.ac}</b>
          </span>
          <HpVessel ratio={hp.ratio} current={hp.current} max={hp.max} temp={hp.temp} />
          <HpControls c={c} />
        </div>
        <CardEffects target={{ creature: c }} title={c.display_name} />
        <dl className="sc-page-stats">
          {stats.map(([k, v]) => (
            <div key={k}>
              <dt>{STAT_RU[k] ?? k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <button type="button" className="tb-linkbtn" onClick={onFlip}>
          <EyeOff aria-hidden="true" /> что видят игроки
        </button>
        {error && <p className="tb-err">{error}</p>}
      </div>
      {(s.actions?.length ?? 0) > 0 && (
        <ul className="sc-page-acts">
          {s.actions?.map((a, i) => {
            const name = String(a.name ?? a.title ?? '')
            return (
              <li key={i}>
                <b>{name}</b> {actionText(name, String(a.description ?? a.text ?? ''))}
              </li>
            )
          })}
        </ul>
      )}
    </article>
  )
}

/** Найденное в бестиарии или в своих монстрах: «+» кладёт за ширму */
type Found = { key: string; name: string; art: string | null; meta: string; add: () => Promise<unknown> }

const metaOf = (type?: string | null, cr?: string | number | null) => [type, cr != null ? `ПО ${cr}` : null].filter(Boolean).join(' · ')

function FoundRow({ f }: { f: Found }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  return (
    <li>
      <button
        type="button"
        className="tp-row tp-beast"
        disabled={state === 'busy'}
        title="За ширму"
        onClick={() => {
          setState('busy')
          setError(null)
          f.add().then(
            () => {
              setState('done')
              window.setTimeout(() => setState('idle'), 900)
            },
            (e: unknown) => {
              setError(errText(e))
              setState('idle')
            },
          )
        }}
      >
        <Hex plain={f.art} name={f.name} tone="enemy" />
        <span className="tp-beast-text">
          <b>{f.name}</b>
          {f.meta && <i>{f.meta}</i>}
        </span>
        {state === 'done' ? <Check className="tp-row-end" aria-hidden="true" /> : <Plus className="tp-row-end" aria-hidden="true" />}
      </button>
      {error && <p className="tb-err">{error}</p>}
    </li>
  )
}

function useBestiary(q: string): Creature[] | null {
  const [found, setFound] = useState<Creature[] | null>(null)
  useEffect(() => {
    const s = q.trim()
    if (s.length < 2) {
      setFound(null)
      return
    }
    let alive = true
    const t = window.setTimeout(() => {
      fetchPage<Creature>('creatures', { q: s, limit: 20 }).then(
        (r) => alive && setFound(r.items),
        () => alive && setFound([]),
      )
    }, 250)
    return () => {
      alive = false
      window.clearTimeout(t)
    }
  }, [q])
  return found
}

function useMine(): Mine[] {
  const [items, setItems] = useState<Mine[]>([])
  useEffect(() => {
    let alive = true
    listHomebrew({ kind: 'creature' }).then(
      (list) => alive && setItems(list.filter((h): h is Mine => h.kind === 'creature')),
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [])
  return items
}

export function LeafCreatures() {
  const { data, roomId } = useRoom()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [back, setBack] = useState(false)
  const [own, setOwn] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const list = useMemo(() => (data?.creatures ?? []) as AnyCreature[], [data?.creatures])
  const needle = q.trim().toLowerCase()
  const shown = needle ? list.filter((c) => creatureName(c).toLowerCase().includes(needle)) : list
  const bestiary = useBestiary(q)
  const mine = useMine()

  const run = (p: Promise<unknown>) => {
    setError(null)
    p.catch((e: unknown) => setError(errText(e)))
  }
  const found: Found[] =
    needle.length >= 2
      ? [
          ...mine
            .filter((h) => h.data.name.toLowerCase().includes(needle))
            .map((h) => ({
              key: `h:${h.id}`,
              name: h.data.name,
              art: h.data.image ?? null,
              meta: metaOf(h.data.creature_type, h.data.challenge_rating),
              add: () => addCreatures(roomId, { snapshot: toCreature(h.id, h.data), image_url: h.data.image ?? null, on_screen_only: true }),
            })),
          ...(bestiary ?? []).map((c) => ({
            key: `c:${c.id}`,
            name: c.name,
            art: realImage(c.image_gallery) ?? realImage(c.image_url),
            meta: metaOf(c.creature_type, c.challenge_rating),
            add: () => addCreatures(roomId, { catalog_ref: c.id, on_screen_only: true }),
          })),
        ]
      : []

  // отпустили строку над столом, правее панели — существо выходит к игрокам
  const dropOut = (c: AnyCreature, e: DragEvent) => {
    const panel = (e.currentTarget as HTMLElement).closest('.tp-panel')?.getBoundingClientRect()
    if (panel && e.clientX > panel.right && isFullCreature(c) && c.on_screen_only) run(revealCreature(roomId, c.id))
  }

  return (
    <div className="tp-creatures">
      <div className="tp-names-head">
        <label className="tp-search">
          <Search aria-hidden="true" />
          <input type="search" value={q} placeholder="Найти существо" onChange={(e) => setQ(e.target.value)} aria-label="Найти существо" autoFocus />
          {q && (
            <button type="button" onClick={() => setQ('')} aria-label="Очистить">
              <X aria-hidden="true" />
            </button>
          )}
        </label>
        <button
          type="button"
          className={`tp-iconbtn${own ? ' is-on' : ''}`}
          aria-pressed={own}
          onClick={() => setOwn((v) => !v)}
          aria-label="Своё существо"
          title="Своё существо"
        >
          <FilePlus2 aria-hidden="true" />
        </button>
      </div>
      {error && <p className="tb-err">{error}</p>}
      {own && <HomebrewCreature count={1} onDone={() => setOwn(false)} />}

      {shown.length > 0 && (
        <ul className="tp-list">
          {shown.map((c) => {
            const hidden = isFullCreature(c) && c.on_screen_only
            const hp = creatureHp(c)
            const open = sel === c.id && isFullCreature(c)
            return (
              <li key={c.id} className={open ? 'is-open' : undefined}>
                <div className={`tp-row tp-beast${hidden ? ' is-hidden' : ''}${hp.ratio === 0 ? ' is-down' : ''}`} draggable onDragEnd={(e) => dropOut(c, e)}>
                  <button
                    type="button"
                    className="tp-beast-main"
                    onClick={() => (setSel((s) => (s === c.id ? null : c.id)), setBack(false))}
                    aria-expanded={open}
                  >
                    <Hex plain={creatureArt(c)} name={creatureName(c)} tone="enemy" />
                    <span className="tp-beast-text">
                      <b>{creatureName(c)}</b>
                      {isFullCreature(c) && <i>{metaOf(c.snapshot.creature_type, c.snapshot.challenge_rating)}</i>}
                    </span>
                    {hp.current != null && (
                      <small className="tp-beast-hp">
                        {hp.current}/{hp.max}
                      </small>
                    )}
                  </button>
                  {hidden ? (
                    <button
                      type="button"
                      className="tp-iconbtn"
                      onClick={() => run(revealCreature(roomId, c.id))}
                      aria-label={`На стол: ${creatureName(c)}`}
                      title="За ширмой. На стол"
                    >
                      <EyeOff aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="tp-iconbtn is-quiet" title="На столе">
                      <Eye aria-hidden="true" />
                    </span>
                  )}
                  <button
                    type="button"
                    className="tp-iconbtn is-danger"
                    onClick={() => confirm(`Убрать «${creatureName(c)}»?`) && run(removeRoomCreature(roomId, c.id))}
                    aria-label={`Убрать: ${creatureName(c)}`}
                    title="Убрать"
                  >
                    <Trash2 aria-hidden="true" />
                  </button>
                </div>
                {open && isFullCreature(c) && (back ? <CreatureBack c={c} onFlip={() => setBack(false)} /> : <BeastPage c={c} onFlip={() => setBack(true)} />)}
              </li>
            )
          })}
        </ul>
      )}
      {found.length > 0 && (
        <>
          <h3 className="tp-sub">Добавить</h3>
          <ul className="tp-list">
            {found.map((f) => (
              <FoundRow key={f.key} f={f} />
            ))}
          </ul>
        </>
      )}
      {needle.length >= 2 && bestiary && found.length === 0 && shown.length === 0 && <p className="tp-empty">Никого не нашли</p>}
    </div>
  )
}
