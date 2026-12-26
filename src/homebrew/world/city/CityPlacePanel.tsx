/** Карта города: выбранное место — таверна, лавка, храм, житель, доска объявлений — в правой панели. */
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Dices, ExternalLink, Loader2 } from 'lucide-react'

import { generateSet, rerollSet, type GeneratedSet } from '../../../api/namegen'
import { getQuestBoard, getQuestMeta, type QuestBoard, type QuestLocal, type QuestNotice } from '../../../api/quests'
import type { CityPlace } from '../../../api/worldCities'
import { useGlobalEdition } from '../../../editions/useEdition'
import { clampInt } from '../../../lib/math'
import { readJson } from '../../../lib/storage'
import { HARD, HUB, questQuery } from '../../../tools/quests/link'
import { wishOf, wishQuery } from '../../../tools/quests/wish'
import { WishBar, type TagGroup } from '../../../tools/quests/WishBar'
import { Button, IconButton, NumberStepper, Segmented, TextArea, TextField } from '../../../ui/kit'
import { DeleteBtn } from '../map/PanelParts'
import { SetHost } from '../../../npc/SetHost'
import { SET_OF } from './populate'
import type { CityProfile } from './profile'

/** Место: набор генератора по зерну места — пересобирается одинаково при каждом открытии */
export function PlacePanel({
  place,
  editable,
  profile,
  local,
  patch,
  onNamed,
  remove,
}: {
  place: CityPlace
  editable: boolean
  profile: CityProfile
  /** город и округа — для доски объявлений */
  local: QuestLocal | undefined
  patch: (p: Partial<CityPlace>, key?: string) => void
  /** имя пришло с набором: это не правка мастера */
  onNamed: (name: string) => void
  remove: () => void
}) {
  const kind = SET_OF[place.kind]
  const [set, setSet] = useState<GeneratedSet | null>(null)
  const [busy, setBusy] = useState(false)
  const nameRef = useRef(place.name)
  nameRef.current = place.name
  useEffect(() => {
    if (!kind || place.seed == null) return
    let live = true
    setBusy(true)
    generateSet(kind, {
      seed: place.seed,
      fixed: place.fixed ?? {},
      ...(place.options ? { options: place.options } : {}),
      ...(place.theme ? { theme: place.theme } : {}),
    })
      .then((s) => {
        if (!live) return
        setSet(s)
        const title = s.fields.find((f) => f.key === s.title_field)?.value
        if (!nameRef.current && typeof title === 'string') onNamed(title)
      })
      .catch(() => live && setSet(null))
      .finally(() => live && setBusy(false))
    return () => {
      live = false
    }
    // patch меняется каждый рендер — набор зависит только от зерна и закреплённого
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, place.seed, place.theme, JSON.stringify(place.fixed ?? {}), JSON.stringify(place.options ?? {})])
  const reroll = async (field: string) => {
    if (!set) return
    const next = await rerollSet(set, field)
    // переброшенное поле закрепляется: зерно то же, набор повторится
    const v = next.fields.find((f) => f.key === field)?.value
    if (typeof v === 'string') patch({ fixed: { ...(place.fixed ?? {}), [field]: v }, ...(field === next.title_field ? { name: v } : {}) })
  }
  return (
    <>
      {set && <SetHost set={set} fixed={place.fixed} />}
      <div className="wm-field">
        <span>Имя</span>
        <div className="wm-name-row">
          <TextField
            look="plain"
            size="sm"
            aria-label="Имя"
            value={place.name}
            maxLength={200}
            disabled={!editable}
            onChange={(e) => patch({ name: e.target.value }, `name-${place.id}`)}
          />
          {set && editable && (
            <IconButton label="Предложить название" onClick={() => void reroll(set.title_field)}>
              <Dices aria-hidden="true" />
            </IconButton>
          )}
        </div>
      </div>
      {kind && editable && (
        <Button
          variant="flat"
          size="sm"
          onClick={() => patch({ seed: Math.floor(Math.random() * 2 ** 31), fixed: {}, name: '' })}
          title="Собрать заново: другое имя, хозяева, товары"
        >
          <Dices aria-hidden="true" /> Другой вариант
        </Button>
      )}
      {place.kind === 'board' && <BoardQuests place={place} profile={profile} local={local} editable={editable} patch={patch} />}
      {place.kind === 'board' && editable && (
        <Button variant="flat" size="sm" onClick={() => patch({ seed: Math.floor(Math.random() * 2 ** 31) })} title="Другие объявления">
          <Dices aria-hidden="true" /> Сменить объявления
        </Button>
      )}
      {busy && <Loader2 className="spin" aria-hidden="true" />}
      {set && (
        <dl className="wc-set">
          {set.fields
            .filter((f) => f.key !== set.title_field)
            .map((f) => (
              <div key={f.key}>
                <dt>
                  {f.label}
                  {editable && typeof f.value === 'string' && (
                    <IconButton className="wc-reroll" label="Перебросить это поле" onClick={() => void reroll(f.key)}>
                      <Dices aria-hidden="true" />
                    </IconButton>
                  )}
                </dt>
                <dd>{Array.isArray(f.value) ? f.value.join(' · ') : f.value}</dd>
              </div>
            ))}
        </dl>
      )}
      <div className="wm-field wc-notes">
        <span>Заметка</span>
        <TextArea
          aria-label="Заметка"
          value={place.note ?? ''}
          maxLength={20000}
          disabled={!editable}
          rows={3}
          onChange={(e) => patch({ note: e.target.value }, `note-${place.id}`)}
        />
      </div>
      {editable && (
        <div className="wm-acts">
          <DeleteBtn onClick={remove} />
        </div>
      )}
    </>
  )
}

const LEVELS = [
  { value: 'plain', label: 'Обычные' },
  { value: HARD, label: 'Сложные' },
] as const

/**
 * Доска объявлений: задания из генератора квестов (/api/quests) в духе города. Названия — с карты: сам город, его
 * таверны и лавки, соседи и руины. Отбор мастера хранится у доски (fixed). Объявление ведёт на полный квест.
 */
function BoardQuests({
  place,
  profile,
  local,
  editable,
  patch,
}: {
  place: CityPlace
  profile: CityProfile
  local: QuestLocal | undefined
  editable: boolean
  patch: (p: Partial<CityPlace>) => void
}) {
  const [globalEdition] = useGlobalEdition()
  const party = readJson('vantage.quests.party') as { level?: number; size?: number } | null
  const level = clampInt(Number(place.fixed?.level ?? party?.level ?? 3), 1, 20)
  const size = clampInt(Number(place.fixed?.size ?? party?.size ?? 4), 1, 8)
  const theme = place.theme && place.theme !== 'none' ? place.theme : (profile.theme ?? 'none')
  const seed = place.seed ?? 1
  const hard = place.fixed?.k === HARD
  const wish = wishOf(new URLSearchParams(place.fixed ?? {}))
  const [groups, setGroups] = useState<TagGroup[]>([])
  useEffect(() => {
    if (!editable) return
    let live = true
    getQuestMeta().then(
      (m) => live && setGroups(m.tags ?? []),
      () => {},
    )
    return () => {
      live = false
    }
  }, [editable])
  const ask = { level, size, theme, edition: globalEdition, seed, spirit: profile.local, hard, ...wish, local }
  const key = JSON.stringify(ask)
  const [board, setBoard] = useState<QuestBoard | null>(null)
  const [state, setState] = useState<'busy' | 'ok' | 'error'>('busy')
  useEffect(() => {
    let live = true
    setState('busy')
    // название города или таверны правят по букве: ждём, пока допишут
    const t = setTimeout(
      () =>
        getQuestBoard(ask).then(
          (b) => live && (setBoard(b), setState('ok')),
          () => live && setState('error'),
        ),
      board ? 300 : 0,
    )
    return () => {
      live = false
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const link = (n: QuestNotice) => `${HUB}/${n.id}?${questQuery({ ...n, local }, { hard })}`
  /** Отбор и партия — в fixed доски; обычное не храним */
  const setFixed = (next: Record<string, string | null>) => {
    const all = Object.entries({ ...place.fixed, ...next }).filter((x): x is [string, string] => x[1] !== null)
    patch({ fixed: Object.fromEntries(all) })
  }
  return (
    <div className="wc-board">
      <div className="wc-board-party">
        <div className="wm-field">
          <span>Уровень партии</span>
          <NumberStepper
            label="Уровень партии"
            value={level}
            min={1}
            max={20}
            editable
            disabled={!editable}
            onChange={(v) => setFixed({ level: String(clampInt(v, 1, 20)) })}
          />
        </div>
        <div className="wm-field">
          <span>Героев</span>
          <NumberStepper
            label="Героев"
            value={size}
            min={1}
            max={8}
            editable
            disabled={!editable}
            onChange={(v) => setFixed({ size: String(clampInt(v, 1, 8)) })}
          />
        </div>
      </div>
      {editable && <Segmented label="Сложность" value={hard ? HARD : 'plain'} options={LEVELS} onChange={(v) => setFixed({ k: v === HARD ? HARD : null })} />}
      {editable && groups.length > 0 && <WishBar wish={wish} groups={groups} onChange={(w) => setFixed({ g: null, f: null, r: null, ...wishQuery(w) })} />}
      {state === 'busy' && <Loader2 className="spin" aria-hidden="true" />}
      {state === 'error' && <span className="wc-dim">Объявления не загрузились</span>}
      {board && (
        <>
          {board.theme_label && <span className="wc-dim">Край: {board.theme_label}</span>}
          {board.notices.length === 0 && <span className="wc-dim">Под этот отбор заданий нет</span>}
          <ul className="wc-notices">
            {board.notices.map((n) => (
              <li key={n.id}>
                <b>{n.title}</b>
                <span>{n.goal}</span>
                <span className="wc-dim">
                  {n.client ? `${n.client.name}, ${n.client.title} · ` : ''}
                  {n.reward.text}
                  {n.deadline ? ` · ${n.deadline}` : ''}
                </span>
                {!!n.tags?.length && <span className="wc-dim">{n.tags.map((t) => t.label).join(' · ')}</span>}
                <Link to={link(n)} target="_blank" rel="noopener">
                  <ExternalLink aria-hidden="true" /> Полный квест
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
