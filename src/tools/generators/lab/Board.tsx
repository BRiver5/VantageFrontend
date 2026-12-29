/** Вариант «Доска», как Miro и Milanote: карточки на столе. Из таверны вытаскивается трактирщик, из поселения — лавка, связь видна линией. */
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Dices, Eraser, Loader2, Minus, Plus, Sparkles, UserRoundPlus, Wand2 } from 'lucide-react'

import { generateNames, type NamegenCatalog, type NpcRef, type SetPerson } from '../../../api/namegen'
import { useCopy } from '../../../hooks/useCopy'
import { readJson, writeJson } from '../../../lib/storage'
import { NpcFace } from '../../../npc/NpcFace'
import { personRef } from '../../../npc/npcRef'
import { Button, CloseButton, IconButton, Select } from '../../../ui/kit'
import { cx } from '../../../ui/kit/cx'
import { GoodsList } from '../GoodsList'
import { goodsSource, readTheme } from '../setLinks'
import { ToolArt } from '../ToolArt'
import { placeOf, startOf, toolsOf } from '../tools'
import { Find, Photo, SetActions, peopleOf, readSheet, rerollField, rollSet, type LabProps, type Rolled } from './shared'

interface Card {
  id: string
  x: number
  y: number
  /** от какой карточки вытащена */
  parent?: string
  r?: Rolled
  names?: { gen: string; list: string[] }
}
interface View {
  x: number
  y: number
  k: number
}
const KEY = 'vantage.generators.lab.board'
const W = 300
const GAP = 40
const uid = () => Math.random().toString(36).slice(2, 9)

const SCENES: { label: string; steps: [string, string?][] }[] = [
  { label: 'Вечер в таверне', steps: [['tavern'], ['hook'], ['npc']] },
  { label: 'Новый город', steps: [['settlement'], ['tavern'], ['shop'], ['gang'], ['hook']] },
  { label: 'Морской переход', steps: [['ship'], ['npc'], ['hook']] },
]

/** Место поселения как набор: «Постоялый двор: Сонный Кров» — таверна с этим именем */
const placeKind = (line: string): { kind: string; name: string } | null => {
  const [what, name] = line.split(': ')
  if (!name) return null
  if (/двор|таверн|трактир|корчм|харчевн|кабак|чайн/i.test(what)) return { kind: 'tavern', name }
  if (/лавк|ювелир|рынок|торг|алхим|кузн|мастер|портн|книж|аптек|пекар/i.test(what)) return { kind: 'shop', name }
  return null
}

export function Board({ catalog, id }: LabProps) {
  const [cards, setCards] = useState<Card[]>(() => {
    const v = readJson(KEY)
    return Array.isArray(v) ? (v as Card[]) : []
  })
  const [view, setView] = useState<View>({ x: 40, y: 30, k: 0.85 })
  const [busy, setBusy] = useState(0)
  const [top, setTop] = useState<string | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: string | null; x: number; y: number } | null>(null)
  const cardsRef = useRef(cards)
  cardsRef.current = cards
  const heights = useRef(new Map<string, number>())
  useEffect(() => writeJson(KEY, cards), [cards])

  /** свободное место: у вытащенной — справа от родителя, у новой — первая свободная клетка на виду */
  const spot = (parent?: Card): { x: number; y: number } => {
    const all = cardsRef.current
    const free = (x: number, y: number) =>
      all.every((c) => {
        const h = heights.current.get(c.id) ?? 420
        return x + W + 10 < c.x || c.x + W + 10 < x || y + 380 < c.y || c.y + h + 14 < y
      })
    if (parent)
      for (let col = 1; col < 8; col++)
        for (let y = parent.y; y < parent.y + 560; y += 40) if (free(parent.x + col * (W + GAP * 2), y)) return { x: parent.x + col * (W + GAP * 2), y }
    const left = -view.x / view.k + 10
    const upper = -view.y / view.k + 10
    const right = left + (stage.current?.clientWidth ?? 1200) / view.k - W
    for (let y = upper; y < upper + 6000; y += 60) for (let x = left; x < right; x += W + GAP * 2) if (free(x, y)) return { x, y }
    return { x: left, y: upper }
  }
  const add = (c: Omit<Card, 'x' | 'y' | 'id'>) => {
    const parent = cardsRef.current.find((x) => x.id === c.parent)
    const card = { ...c, id: uid(), ...spot(parent) }
    cardsRef.current = [...cardsRef.current, card]
    setCards(cardsRef.current)
    setTop(card.id)
    return card
  }
  const patch = (cid: string, p: Partial<Card>) => setCards((l) => l.map((c) => (c.id === cid ? { ...c, ...p } : c)))
  const work = async <T,>(p: Promise<T>) => {
    setBusy((n) => n + 1)
    try {
      return await p
    } finally {
      setBusy((n) => n - 1)
    }
  }
  const addSet = async (kind: string, from: Partial<NpcRef> = { theme: readTheme() }, parent?: string) => add({ r: await work(rollSet(kind, from)), parent })
  const addNames = async (gen: string) =>
    add({ names: { gen, list: (await work(generateNames(gen, { count: 6, gender: 'any', family: true }))).items.map((n) => n.text) } })
  const addAny = (gid: string) => void (placeOf(catalog, gid)?.set ? addSet(gid) : addNames(gid))

  // пустая доска начинается с того, что открыто
  useEffect(() => {
    if (!cardsRef.current.length) void scene(SCENES[0].steps, SCENES[0].label)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const seen = useRef(id)
  useEffect(() => {
    if (seen.current === id) return
    seen.current = id
    addAny(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  /** Готовая сцена: первый набор задаёт край, остальные цепляются к нему */
  async function scene(steps: [string, string?][], _label: string) {
    const [first, ...rest] = steps
    const root = await addSet(first[0])
    const theme = root.r?.set.theme ?? 'none'
    // высоту карточки знает только браузер: ставим по одной
    for (const [kind] of rest) {
      await new Promise((ok) => setTimeout(ok, 60))
      await addSet(kind, { theme }, root.id)
    }
  }

  const onDown = (e: PointerEvent, cid: string | null) => {
    if (e.button !== 0 || (e.target as Element).closest('button, a, input, .ui-dd')) return
    e.stopPropagation()
    drag.current = { id: cid, x: e.clientX, y: e.clientY }
    stage.current?.setPointerCapture(e.pointerId)
    if (cid) setTop(cid)
  }
  const onMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    drag.current = { ...d, x: e.clientX, y: e.clientY }
    if (d.id) setCards((l) => l.map((c) => (c.id === d.id ? { ...c, x: c.x + dx / view.k, y: c.y + dy / view.k } : c)))
    else setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }))
  }
  const zoom = (by: number, cx0?: number, cy0?: number) =>
    setView((v) => {
      const box = stage.current?.getBoundingClientRect()
      const px = cx0 != null && box ? cx0 - box.left : (box?.width ?? 0) / 2
      const py = cy0 != null && box ? cy0 - box.top : (box?.height ?? 0) / 2
      const k = Math.min(1.5, Math.max(0.35, v.k * by))
      return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k }
    })
  useEffect(() => {
    const el = stage.current
    if (!el) return
    // колесо двигает стол, с Ctrl или щипком — приближает; слушатель не пассивный, чтобы страница не ехала
    const wheel = (e: WheelEvent) => {
      if ((e.target as Element).closest('.lab-board-list')) return
      e.preventDefault()
      if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY / 300), e.clientX, e.clientY)
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])

  const tools = toolsOf(catalog)
  const sections = [...new Set(tools.map((t) => t.section))]
  const byId = new Map(cards.map((c) => [c.id, c]))
  return (
    <div className="lab-board-wrap">
      <aside className="lab-board-list" aria-label="Что положить на доску">
        <Find catalog={catalog} id="" go={addAny} />
        <section>
          <h3>Сцена целиком</h3>
          {SCENES.map((s) => (
            <Button key={s.label} variant="bare" onClick={() => void scene(s.steps, s.label)}>
              <Wand2 aria-hidden="true" /> {s.label}
            </Button>
          ))}
        </section>
        {sections.map((s) => (
          <section key={s}>
            <h3>{s}</h3>
            {tools
              .filter((t) => t.section === s)
              .map((t) => (
                <Button key={t.id} variant="bare" onClick={() => addAny(startOf(t))}>
                  <Plus aria-hidden="true" /> {t.label}
                </Button>
              ))}
          </section>
        ))}
      </aside>
      <div
        ref={stage}
        className="lab-board-stage"
        style={{ backgroundPosition: `${view.x}px ${view.y}px`, backgroundSize: `${28 * view.k}px ${28 * view.k}px` }}
        onPointerDown={(e) => onDown(e, null)}
        onPointerMove={onMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <div className="lab-board-plane" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
          <svg className="lab-board-lines" aria-hidden="true">
            {cards.map((c) => {
              const a = c.parent && byId.get(c.parent)
              if (!a) return null
              const right = c.x > a.x
              const x1 = right ? a.x + W : a.x
              const x2 = right ? c.x : c.x + W
              const bend = Math.max(30, Math.abs(x2 - x1) / 2) * (right ? 1 : -1)
              return <path key={c.id} d={`M${x1} ${a.y + 60} C${x1 + bend} ${a.y + 60} ${x2 - bend} ${c.y + 60} ${x2} ${c.y + 60}`} />
            })}
          </svg>
          {cards.map((c) => (
            <article
              key={c.id}
              ref={(el) => void (el && heights.current.set(c.id, el.offsetHeight))}
              className={cx('lab-card', top === c.id && 'is-top')}
              style={{ left: c.x, top: c.y, width: W }}
              onPointerDown={(e) => onDown(e, c.id)}
            >
              <CloseButton size="sm" label="Убрать с доски" onClick={() => setCards((l) => l.filter((x) => x.id !== c.id))} />
              {c.r ? (
                <SetCard
                  r={c.r}
                  catalog={catalog}
                  onChange={(r) => patch(c.id, { r })}
                  onPull={(p) => void addSet('npc', personRef(p, c.r!.set.theme), c.id)}
                  onPlace={(kind, name) => void addSet(kind, { theme: c.r!.set.theme ?? 'none', fixed: { name } }, c.id)}
                  onQuest={() => void addSet('hook', { theme: c.r!.set.theme ?? 'none' }, c.id)}
                />
              ) : c.names ? (
                <NamesCard catalog={catalog} names={c.names} onChange={(names) => patch(c.id, { names })} />
              ) : null}
            </article>
          ))}
        </div>
        <div className="lab-board-tools">
          {busy > 0 && <Loader2 className="gen-spin" aria-label="Собираем" />}
          <Button variant="bare" disabled={!cards.length} onClick={() => window.confirm('Убрать с доски все карточки?') && setCards([])}>
            <Eraser aria-hidden="true" /> Очистить
          </Button>
          <IconButton shape="bare" label="Дальше" onClick={() => zoom(0.85)}>
            <Minus aria-hidden="true" />
          </IconButton>
          <span>{Math.round(view.k * 100)}%</span>
          <IconButton shape="bare" label="Ближе" onClick={() => zoom(1.18)}>
            <Plus aria-hidden="true" />
          </IconButton>
        </div>
      </div>
    </div>
  )
}

interface SetCardProps {
  r: Rolled
  catalog: NamegenCatalog
  onChange: (r: Rolled) => void
  onPull: (p: SetPerson) => void
  onPlace: (kind: string, name: string) => void
  onQuest: () => void
}

function SetCard({ r, catalog, onChange, onPull, onPlace, onQuest }: SetCardProps) {
  const [busy, setBusy] = useState<string | null>(null)
  const meta = catalog.sets.find((s) => s.id === r.set.kind)!
  const s = readSheet(r.set)
  const art = placeOf(catalog, r.set.kind)?.tool.art ?? r.set.kind
  const go = (what: string, p: Promise<Rolled>) => {
    setBusy(what)
    p.then(onChange, () => undefined).finally(() => setBusy(null))
  }
  const dice = (key: string, label: string) => (
    <IconButton shape="bare" disabled={!!busy} label={`Перебросить: ${label}`} onClick={() => go(key, rerollField(r, key))}>
      {busy === key ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />}
    </IconButton>
  )
  return (
    <>
      <div className="lab-card-pic">{r.set.look?.people ? <Photo set={r.set} /> : <ToolArt id={art} />}</div>
      <h2>{s.title}</h2>
      <p className="lab-card-sub">{[...s.sub.map((f) => String(f.value)), s.place].filter(Boolean).join(' · ')}</p>
      {s.lead && <p className="lab-card-lead">{s.lead.value}</p>}
      {s.cast.length > 0 && (
        <ul className="lab-people">
          {s.cast.flatMap((f) =>
            peopleOf(f).map((x) => (
              <li key={x.name}>
                <NpcFace size="sm" name={x.name} look={x.person.look} face={x.person.face} theme={r.set.theme} />
                <span>
                  {x.name}
                  <small>{x.role}</small>
                </span>
                <IconButton shape="bare" label={`Вытащить на доску: ${x.name}`} onClick={() => onPull(x.person)}>
                  <UserRoundPlus aria-hidden="true" />
                </IconButton>
              </li>
            )),
          )}
        </ul>
      )}
      <dl>
        {s.facts.map((f) => (
          <div key={f.key}>
            <dt>
              {f.label} {dice(f.key, f.label)}
            </dt>
            <dd>
              {f.items && Array.isArray(f.value) ? (
                <GoodsList values={f.value} items={f.items} source={goodsSource(r.set)} />
              ) : Array.isArray(f.value) ? (
                f.value.map((x) => {
                  const to = placeKind(x)
                  return (
                    <p key={x} className="lab-card-place">
                      {x}
                      {to && (
                        <IconButton shape="bare" label={`Вытащить на доску: ${to.name}`} onClick={() => onPlace(to.kind, to.name)}>
                          <Plus aria-hidden="true" />
                        </IconButton>
                      )}
                    </p>
                  )
                })
              ) : (
                f.value
              )}
            </dd>
          </div>
        ))}
      </dl>
      <footer>
        <SetActions r={r} meta={meta} />
        {r.set.kind !== 'hook' && (
          <IconButton shape="bare" label="Добавить зацепку" onClick={onQuest}>
            <Sparkles aria-hidden="true" />
          </IconButton>
        )}
        <Button
          variant="bare"
          disabled={!!busy}
          onClick={() =>
            go(
              'all',
              rollSet(r.set.kind, { ...r.from, seed: undefined }).then((n) => ({ ...n })),
            )
          }
        >
          {busy === 'all' ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Другой
        </Button>
      </footer>
    </>
  )
}

function NamesCard({
  catalog,
  names,
  onChange,
}: {
  catalog: NamegenCatalog
  names: { gen: string; list: string[] }
  onChange: (n: { gen: string; list: string[] }) => void
}) {
  const { copied, copy } = useCopy()
  const place = placeOf(catalog, names.gen)
  const load = (gen: string) =>
    void generateNames(gen, { count: 6, gender: 'any', family: true }).then((r) => onChange({ gen, list: r.items.map((n) => n.text) }))
  if (!place?.gen) return null
  const { tool, kind } = place
  return (
    <>
      <h3>{tool.label}</h3>
      {tool.kinds.length > 1 && (
        <Select
          size="sm"
          label={tool.kindLabel}
          searchable
          value={kind?.id ?? ''}
          options={tool.kinds.map((k) => ({ value: k.id, label: k.label, group: k.group }))}
          onChange={(v) => load(tool.kinds.find((k) => k.id === v)!.variants[0].id)}
        />
      )}
      <ul className="lab-card-names">
        {names.list.map((n) => (
          <li key={n}>
            <Button variant="bare" title="Скопировать" onClick={() => copy(n, n)}>
              {copied === n ? 'Скопировано' : n}
            </Button>
          </li>
        ))}
      </ul>
      <footer>
        <Button variant="bare" onClick={() => load(names.gen)}>
          <Dices aria-hidden="true" /> Другие
        </Button>
      </footer>
    </>
  )
}
