/**
 * Поля страниц-квестов, НИП и лавок: вид для чтения (игрокам — то, что прислал
 * сервер) и правка у мастера. Сам текст страницы остаётся в markdown.
 */
import { useRef } from 'react'
import { Check, Dices, Eye, EyeOff, ImagePlus, Plus, ScrollText, Trash2, X } from 'lucide-react'
import { uploadMedia } from '../../api'
import { Img } from '../../media'
import type { NpcAttitude, NpcFields, QuestFields, QuestStatus, ScreenNote, SharedNote, ShopFields } from '../../types/rooms'
import { CatalogPicker } from './CatalogPicker'
import { EmbedCard } from './EmbedCard'
import { ShopPanel } from './ShopPanel'
import { ATTITUDE, NPC_DEFAULT, QUEST_DEFAULT, QUEST_STATUS, SHOP_DEFAULT, newObjectiveId, pageTypeOf } from './pageKinds'
import { Button, Checkbox, IconButton, Select, TextArea, TextField } from '../../ui/kit'

type AnyNote = ScreenNote | SharedNote
export interface PageRef {
  id: string
  title: string
}

interface Props {
  note: AnyNote
  /** мастер правит поля; нет — только чтение */
  onPatch?: (patch: Partial<ScreenNote>) => void
  /** страницы, на которые можно сослаться (зрителю — только видимые) */
  pages: (PageRef & { page_type?: string })[]
  onOpenPage: (id: string) => void
  onMakeNpc?: () => void
}

function PageLink({ id, pages, onOpenPage, empty }: { id: string | null; pages: PageRef[]; onOpenPage: (id: string) => void; empty?: string }) {
  const p = id ? pages.find((x) => x.id === id) : null
  if (!p) return empty ? <i className="kb-hint">{empty}</i> : null
  return (
    <button type="button" className="kb-wiki" onClick={() => onOpenPage(p.id)}>
      {p.title}
    </button>
  )
}

function PageSelect({
  value,
  pages,
  onChange,
  empty,
  label,
}: {
  value: string | null
  pages: PageRef[]
  onChange: (id: string | null) => void
  empty: string
  label: string
}) {
  return (
    <Select
      size="sm"
      label={label}
      value={value ?? ''}
      placeholder={empty}
      options={[{ value: '', label: empty }, ...pages.map((p) => ({ value: p.id, label: p.title }))]}
      onChange={(v) => onChange(v || null)}
    />
  )
}

const STATUS_OPTIONS = (Object.keys(QUEST_STATUS) as QuestStatus[]).map((s) => ({ value: s, label: QUEST_STATUS[s] }))
const ATTITUDE_OPTIONS = (Object.keys(ATTITUDE) as NpcAttitude[]).map((a) => ({ value: a, label: ATTITUDE[a] }))

/* ---------- квест ---------- */

function QuestPanel({
  q,
  onPatch,
  pages,
  onOpenPage,
}: {
  q: QuestFields
  onPatch?: (q: QuestFields) => void
  pages: Props['pages']
  onOpenPage: (id: string) => void
}) {
  const set = (patch: Partial<QuestFields>) => onPatch?.({ ...q, ...patch })
  const setObj = (id: string, patch: Partial<QuestFields['objectives'][number]>) =>
    set({ objectives: q.objectives.map((o) => (o.id === id ? { ...o, ...patch } : o)) })
  const npcs = pages.filter((p) => p.page_type === 'npc')
  const done = q.objectives.filter((o) => o.done).length
  return (
    <section className={`kb-typed kb-quest is-${q.status}`} aria-label="Квест">
      <header className="kb-typed-head">
        <ScrollText aria-hidden="true" />
        {onPatch ? (
          <Select size="sm" label="Состояние квеста" value={q.status} options={STATUS_OPTIONS} onChange={(status) => set({ status })} />
        ) : (
          <b className="kb-quest-status">{QUEST_STATUS[q.status]}</b>
        )}
        {q.objectives.length > 0 && (
          <span className="kb-hint">
            {done} из {q.objectives.length}
          </span>
        )}
        <span className="kb-typed-giver">
          дал:{' '}
          {onPatch ? (
            <PageSelect label="Кто дал квест" value={q.giver_page_id} pages={npcs} onChange={(id) => set({ giver_page_id: id })} empty="никто" />
          ) : (
            <PageLink id={q.giver_page_id} pages={pages} onOpenPage={onOpenPage} empty="неизвестно" />
          )}
        </span>
      </header>
      {q.status === 'hidden' && onPatch && <p className="kb-hint">Скрытый квест игроки не видят, даже если страница им открыта.</p>}
      <ul className="kb-objectives">
        {q.objectives.map((o) => (
          <li key={o.id} className={`${o.done ? 'is-done' : ''}${o.visible === false ? ' is-hidden' : ''}`}>
            {onPatch ? (
              <>
                <Checkbox checked={o.done} onChange={() => setObj(o.id, { done: !o.done })} aria-label={o.done ? 'Снять отметку' : 'Отметить выполненной'} />
                <TextField
                  look="plain"
                  size="sm"
                  className="kb-objective-text"
                  value={o.text}
                  placeholder="Цель"
                  onChange={(e) => setObj(o.id, { text: e.target.value })}
                />
                <IconButton
                  label={o.visible === false ? 'Цель видит только мастер' : 'Цель видят игроки'}
                  aria-label={undefined}
                  onClick={() => setObj(o.id, { visible: o.visible === false })}
                >
                  {o.visible === false ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </IconButton>
                <IconButton danger label="Удалить цель" title={undefined} onClick={() => set({ objectives: q.objectives.filter((x) => x.id !== o.id) })}>
                  <Trash2 aria-hidden="true" />
                </IconButton>
              </>
            ) : (
              <>
                <span className="kb-objective-mark" aria-hidden="true">
                  {o.done ? <Check /> : null}
                </span>
                <span>{o.text}</span>
              </>
            )}
          </li>
        ))}
        {onPatch && (
          <li>
            <Button
              variant="quiet"
              icon={<Plus aria-hidden="true" />}
              onClick={() => set({ objectives: [...q.objectives, { id: newObjectiveId(), text: '', done: false, visible: true }] })}
            >
              цель
            </Button>
          </li>
        )}
      </ul>
      {onPatch ? (
        <label className="ui-field ui-field--plain kb-typed-field">
          <span>Награда</span>
          <TextArea
            rows={2}
            value={q.rewards}
            maxLength={2000}
            placeholder="100 зм и благосклонность гильдии"
            onChange={(e) => set({ rewards: e.target.value })}
          />
        </label>
      ) : (
        q.rewards && (
          <p className="kb-typed-field">
            <span>Награда</span> {q.rewards}
          </p>
        )
      )}
    </section>
  )
}

/* ---------- НИП ---------- */

function NpcPanel({
  n,
  onPatch,
  pages,
  onOpenPage,
  onMake,
}: {
  n: NpcFields
  onPatch?: (n: NpcFields) => void
  /** придумать НИП целиком: имя, портрет и текст страницы */
  onMake?: () => void
  pages: Props['pages']
  onOpenPage: (id: string) => void
}) {
  const set = (patch: Partial<NpcFields>) => onPatch?.({ ...n, ...patch })
  const file = useRef<HTMLInputElement>(null)
  return (
    <section className={`kb-typed kb-npc is-${n.attitude}`} aria-label="НИП">
      <div className="kb-npc-portrait">
        {n.portrait ? <Img src={n.portrait} alt="" /> : <span aria-hidden="true">🧙</span>}
        {onPatch && (
          <span className="kb-npc-portrait-tools">
            {onMake && (
              <IconButton label="Придумать НИП" onClick={onMake}>
                <Dices aria-hidden="true" />
              </IconButton>
            )}
            <IconButton label="Загрузить портрет" title={undefined} onClick={() => file.current?.click()}>
              <ImagePlus aria-hidden="true" />
            </IconButton>
            {n.portrait && (
              <IconButton danger label="Убрать портрет" title={undefined} onClick={() => set({ portrait: null })}>
                <X aria-hidden="true" />
              </IconButton>
            )}
            <input
              ref={file}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) set({ portrait: (await uploadMedia(f).catch(() => null))?.url ?? n.portrait })
              }}
            />
          </span>
        )}
      </div>
      <dl className="kb-npc-facts">
        <dt>Отношение</dt>
        <dd>
          {onPatch ? (
            <Select size="sm" label="Отношение" value={n.attitude} options={ATTITUDE_OPTIONS} onChange={(attitude) => set({ attitude })} />
          ) : (
            <b className="kb-npc-attitude">{ATTITUDE[n.attitude]}</b>
          )}
        </dd>
        <dt>Роль</dt>
        <dd>
          {onPatch ? (
            <TextField
              look="plain"
              size="sm"
              aria-label="Роль"
              value={n.role}
              maxLength={200}
              placeholder="трактирщик, глава гильдии…"
              onChange={(e) => set({ role: e.target.value })}
            />
          ) : (
            n.role || '—'
          )}
        </dd>
        <dt>Где найти</dt>
        <dd>
          {onPatch ? (
            <>
              <PageSelect
                label="Где найти: страница"
                value={n.location_page_id}
                pages={pages.filter((p) => p.page_type !== 'npc')}
                onChange={(id) => set({ location_page_id: id })}
                empty="страница места…"
              />
              <TextField
                look="plain"
                size="sm"
                aria-label="Где найти: словами"
                value={n.location}
                maxLength={200}
                placeholder="или словами"
                onChange={(e) => set({ location: e.target.value })}
              />
            </>
          ) : (
            <>
              <PageLink id={n.location_page_id} pages={pages} onOpenPage={onOpenPage} /> {n.location}
              {!n.location && !n.location_page_id && '—'}
            </>
          )}
        </dd>
      </dl>
      {onPatch && (
        <div className="kb-npc-creature">
          <span className="kb-hint">Статблок (видит только мастер):</span>
          {n.creature_id ? (
            <span className="kb-npc-creature-card">
              <EmbedCard key={n.creature_id} kind="creature" id={n.creature_id} />
              <IconButton danger label="Отвязать существо" title={undefined} onClick={() => set({ creature_id: null })}>
                <X aria-hidden="true" />
              </IconButton>
            </span>
          ) : (
            <CatalogPicker entities={['creatures']} placeholder="Существо из бестиария…" onPick={(h) => set({ creature_id: h.id })} />
          )}
        </div>
      )}
    </section>
  )
}

/* ---------- лавка ---------- */

function ShopFieldsPanel({
  s,
  pageId,
  onPatch,
  pages,
  onOpenPage,
}: {
  s: ShopFields
  pageId: string
  onPatch?: (s: ShopFields) => void
  pages: Props['pages']
  onOpenPage: (id: string) => void
}) {
  const set = (patch: Partial<ShopFields>) => onPatch?.({ ...s, ...patch })
  const mult = (v: string) => Math.min(100, Math.max(0, Number(v.replace(',', '.')) || 0))
  return (
    <section className="kb-typed kb-shopfields" aria-label="Лавка">
      <header className="kb-typed-head">
        {onPatch ? (
          <>
            <Checkbox checked={s.open} onChange={() => set({ open: !s.open })}>
              открыта
            </Checkbox>
            <TextField
              look="plain"
              size="sm"
              className="kb-typed-mult"
              label="цены ×"
              type="number"
              step={0.1}
              min={0}
              max={100}
              defaultValue={s.buy_multiplier}
              onBlur={(e) => set({ buy_multiplier: mult(e.target.value) })}
              aria-label="Множитель цены покупки"
            />
            <TextField
              look="plain"
              size="sm"
              className="kb-typed-mult"
              label="скупает ×"
              type="number"
              step={0.1}
              min={0}
              max={100}
              defaultValue={s.sell_multiplier}
              onBlur={(e) => set({ sell_multiplier: mult(e.target.value) })}
              aria-label="Множитель цены продажи"
            />
            <span className="kb-typed-giver">
              торгует:{' '}
              <PageSelect
                label="Кто торгует"
                value={s.merchant_page_id}
                pages={pages.filter((p) => p.page_type === 'npc')}
                onChange={(id) => set({ merchant_page_id: id })}
                empty="никто"
              />
            </span>
          </>
        ) : (
          s.merchant_page_id && (
            <span className="kb-typed-giver">
              торгует: <PageLink id={s.merchant_page_id} pages={pages} onOpenPage={onOpenPage} empty="хозяин" />
            </span>
          )
        )}
      </header>
      <ShopPanel pageId={pageId} />
    </section>
  )
}

/** Поля страницы по её типу; обычная страница — ничего */
export function TypedPanel({ note, onPatch, pages, onOpenPage, onMakeNpc }: Props) {
  const kind = pageTypeOf(note)
  if (kind === 'quest')
    return <QuestPanel q={note.quest ?? QUEST_DEFAULT} onPatch={onPatch && ((quest) => onPatch({ quest }))} pages={pages} onOpenPage={onOpenPage} />
  if (kind === 'npc')
    return (
      <NpcPanel
        n={note.npc ?? NPC_DEFAULT}
        onPatch={onPatch && ((npc) => onPatch({ npc }))}
        pages={pages}
        onOpenPage={onOpenPage}
        onMake={onPatch && onMakeNpc}
      />
    )
  if (kind === 'shop')
    return (
      <ShopFieldsPanel
        s={note.shop ?? SHOP_DEFAULT}
        pageId={note.id}
        onPatch={onPatch && ((shop) => onPatch({ shop }))}
        pages={pages}
        onOpenPage={onOpenPage}
      />
    )
  return null
}

/* ---------- журнал квестов ---------- */

const STATUS_ORDER: QuestStatus[] = ['active', 'completed', 'failed', 'hidden']

/** Все квесты списком: игроку — видимые ему, мастеру — все со статусами */
export function QuestLog({ notes, onOpen, empty }: { notes: AnyNote[]; onOpen?: (id: string) => void; empty: string }) {
  const quests = notes.filter((n) => pageTypeOf(n) === 'quest')
  if (quests.length === 0) return <p className="kb-hint">{empty}</p>
  return (
    <div className="kb-questlog">
      {STATUS_ORDER.map((status) => {
        const group = quests.filter((n) => (n.quest?.status ?? 'active') === status)
        if (group.length === 0) return null
        return (
          <section key={status}>
            <h4>
              {QUEST_STATUS[status]} <em>{group.length}</em>
            </h4>
            <ul>
              {group.map((n) => {
                const q = n.quest ?? QUEST_DEFAULT
                const done = q.objectives.filter((o) => o.done).length
                return (
                  <li key={n.id} className={`kb-questlog-item is-${status}`}>
                    <button type="button" className="kb-questlog-title" onClick={() => onOpen?.(n.id)} disabled={!onOpen}>
                      {n.title || 'Без названия'}
                      {q.objectives.length > 0 && (
                        <i>
                          {done}/{q.objectives.length}
                        </i>
                      )}
                    </button>
                    {q.objectives.length > 0 && (
                      <ul className="kb-objectives is-compact">
                        {q.objectives.map((o) => (
                          <li key={o.id} className={`${o.done ? 'is-done' : ''}${o.visible === false ? ' is-hidden' : ''}`}>
                            <span className="kb-objective-mark" aria-hidden="true">
                              {o.done ? <Check /> : null}
                            </span>
                            <span>{o.text}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {q.rewards && <p className="kb-hint">Награда: {q.rewards}</p>}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
