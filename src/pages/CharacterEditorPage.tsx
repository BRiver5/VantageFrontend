/**
 * Сохранённый персонаж — тот же лист, что на итоге конструктора, но живой и
 * собранный сервером: все числа приходят из `/sheet`, действия, хиты, отдых и
 * уровень выполняет движок. В шапке — журнал действий, отдых и новый уровень
 * (он открывает тот же пошаговый мастер, что и создание героя). Сам документ (инвентарь, кошелёк, записи,
 * видимость) правится прямо в листе и сохраняется с небольшой задержкой;
 * остальное — в окне «Правка листа». Чужой публичный лист открывается для
 * просмотра: бросать кости можно, менять — нет. В шапке такого листа —
 * «Скопировать персонажа себе»: тот же POST /characters, что и при создании.
 */
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { buttonClass } from '../ui/kit'
import { getOne, originImage, realImage, type Creature } from '../api'
import { useAuth } from '../auth/AuthContext'
import { ActionDialog } from '../characters/ActionDialog'
import CharacterSheet, { type SheetTab } from '../characters/CharacterSheet'
import { JournalDrawer, JournalModal, PendingBanner, ShortRestDialog } from '../characters/EngineDialogs'
import type { EngineView } from '../characters/EnginePanel'
import { parsePortrait } from '../characters/portrait'
import { SheetEditor } from '../characters/SheetEditor'
import { sheetPlayFromServer } from '../characters/sheetPlay'
import { buildSheetView } from '../characters/sheetView'
import { readyToSave } from '../characters/companions'
import { CompanionsTab } from '../characters/sheet/tabs/CompanionsTab'
import { useCharacterEngine } from '../characters/useCharacterEngine'
import { HudMenu, LiveHeader, type LiveMenuActions } from '../characters/live/LiveMenus'
import { EngineBanner, EngineWarnings, OutcomeToast, PrepReminder, SaveBadge } from '../characters/live/LiveNotices'
import { liveSpellPrep, liveStage, saveStatus, sheetCaster } from '../characters/live/sheetRules'
import { useSheetSharing } from '../characters/live/useSheetSharing'
import { useEngineLabels } from '../characters/live/useEngineLabels'
import { syncRoomInventory } from '../rooms/inventorySync'
import type { HudControls, HudExtra } from '../characters/GameHud'
import { useAppShell } from '../shell'
import type { SheetPlay } from '../characters/sheetPlay'
import { useNames } from '../characters/useNames'
import { WorldBackdrop } from '../creature/CreatureStage'
import type { InventoryItemInstance, SheetView } from '../types/character'
import { useDelayedEffect } from '../hooks/useDelayedEffect'
import { useAsync } from '../hooks/useAsync'

/** Сколько держится тост «Сделано · Отменить» */
const TOAST_MS = 7000

/** Лист героя, играемый внутри комнаты */
export interface RoomLiveContext {
  roomId: string
  /** мастер комнаты: действует за любого и правит лист целиком */
  isDm: boolean
  /** id персонажа-источника: по нему каталог движка подписывает способности */
  sourceCharacterId?: string | null
  /** картинка героя, если в комнатной копии её нет (берётся из оригинала) */
  avatarFallback?: string | null
  /** куда ведёт «назад» и как подписана ссылка */
  backTo: { to: string; label: string }
  /** заклинание из книги: комната может забрать его и начать наводить на карте */
  cast?: (plain: NonNullable<SheetPlay['cast']>) => NonNullable<SheetPlay['cast']>
  /** окна и пункты меню экрана героя на телефоне (партия, стол) */
  hudExtra?: HudExtra
  /** действия с предметами и монетами героя: диалоги открывает комната */
  items?: {
    onTransfer: (item: InventoryItemInstance) => void
    onDropToTable: (item: InventoryItemInstance) => void
    onTransferCoins: () => void
  }
}

export interface LiveCharacterProps {
  /** id персонажа или база пути копии в комнате (api.ts, CharacterRef) */
  characterRef: string
  tab: SheetTab
  onTab: (t: SheetTab) => void
  room?: RoomLiveContext
  /** ревизия листа, о которой сообщила комната (character.sheet_changed) */
  roomRev?: number
}

/** Страница /characters/:id: открытая вкладка листа живёт в адресе, чтобы её можно было переслать */
export default function CharacterEditorPage() {
  const { id } = useParams<{ id: string }>()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as SheetTab | null) ?? 'main'
  const setTab = (t: SheetTab) => setParams(t === 'main' ? {} : { tab: t }, { replace: true })
  if (!id) return null
  return <LiveCharacter key={id} characterRef={id} tab={tab} onTab={setTab} />
}

/** memo: лист большой, а в комнате вокруг него всё перерисовывается на каждое событие. Контекст комнаты здесь не читать — только пропсы */
export const LiveCharacter = memo(function LiveCharacter({ characterRef, tab, onTab: setTab, room, roomRev }: LiveCharacterProps) {
  const { user, ready } = useAuth()
  const eng = useCharacterEngine(characterRef)
  const { character, sheet } = eng
  const { names, races, subraces, classes } = useNames(character)
  // словари движка и подписи способностей героя
  const { dict, labels } = useEngineLabels(character, sheet, room)
  const [editOpen, setEditOpen] = useState(false)
  // журнал действий — панель справа из шапки; журнал хитов — окно у шестигранника
  const [journalOpen, setJournalOpen] = useState(false)
  const [hpJournalOpen, setHpJournalOpen] = useState(false)
  const [restOpen, setRestOpen] = useState(false)
  // после продолжительного отдыха — напомнить сменить подготовленные заклинания
  const [prepReminder, setPrepReminder] = useState(false)
  const [prepSignal, setPrepSignal] = useState(0)
  const sharing = useSheetSharing(user)
  const navigate = useNavigate()
  const { app: hudMode } = useAppShell()

  // свой лист — играть и сохранять; админ видит и меняет всё
  // в комнате мастер действует как админ: за любого игрока и с правкой листа
  const admin = user?.role === 'admin' || !!room?.isDm
  const owner = !!character && !!user && (admin || character.player_id === user.id)
  // герой действительно мой (не просто доступен админу) — от этого зависит «Скопировать себе»
  const mine = !!character && !!user && character.player_id === user.id
  // копию в комнате игрок правит ограниченно: числа, уровень и состав способностей — мастер
  const canEditSheet = room ? room.isDm : owner

  // лист изменили на сервере (мастер, другой клиент): комната сообщает новую ревизию
  const { reload } = eng
  const sheetRevision = sheet?.revision ?? 0
  useEffect(() => {
    if (roomRev != null && roomRev > sheetRevision) void reload()
  }, [roomRev, sheetRevision, reload])

  const view = useMemo(
    () =>
      character && sheet
        ? buildSheetView(
            character.avatar_url || !room?.avatarFallback ? character : { ...character, avatar_url: room.avatarFallback },
            sheet,
            names,
            dict,
            labels,
          )
        : null,
    [character, sheet, names, dict, labels, room?.avatarFallback],
  )

  // дикий облик: зверь из листа — его картинка на аватаре, пока облик активен
  const formActive = sheet?.values['form.wild_shape.active'] === true
  const formCreatureId = formActive ? String(sheet?.values['form.wild_shape.creature_id'] ?? '') : ''
  const [creature, setCreature] = useState<Creature | null>(null)
  useAsync(
    [formCreatureId],
    () => {
      if (!formCreatureId) {
        setCreature(null)
        return
      }
      return getOne<Creature>('creatures', formCreatureId)
    },
    setCreature,
    () => setCreature(null),
  )

  // тост с отменой гаснет сам
  const { outcome, clearOutcome } = eng
  useDelayedEffect(TOAST_MS, [outcome, clearOutcome], () => {
    if (outcome) clearOutcome()
  })

  const { patchDoc } = eng
  /** Правки листа (записи, кошелёк) — в документ; числа листа здесь не меняются */
  const sheetPatch = useCallback(
    (fn: (c: SheetView) => SheetView) => {
      if (!view) return
      const next = fn(view)
      patchDoc((c) => ({
        ...(next.personality !== view.personality ? { personality: next.personality } : {}),
        ...(next.backstory !== view.backstory ? { backstory: next.backstory } : {}),
        ...(next.notes !== view.notes ? { notes: next.notes } : {}),
        ...(next.inventory.currency !== view.inventory.currency && (!room || room.isDm)
          ? { inventory: { ...c.inventory, currency: next.inventory.currency } }
          : {}),
      }))
    },
    [view, patchDoc, room],
  )

  /** Инвентарь: монеты из контейнера — в кошелёк; КД и умения предметов пересчитает сервер */
  const onInventory = useCallback(
    (items: InventoryItemInstance[], coins?: Partial<Record<keyof SheetView['inventory']['currency'], number>>) => {
      if (room && character) {
        // копия в комнате: владелец не может править инвентарь через PATCH персонажа,
        // перемещения и «надето» идут на маршруты предметов; сначала показываем сразу
        const before = character.inventory.items
        eng.patchLocal((c) => ({ ...c, inventory: { ...c.inventory, items } }))
        void syncRoomInventory(room.roomId, character.id, before, items, { canRemove: room.isDm }).finally(() => void reload())
        return
      }
      patchDoc((c) => {
        const currency = { ...c.inventory.currency }
        for (const [k, v] of Object.entries(coins ?? {})) currency[k as keyof typeof currency] += v ?? 0
        // атаки удалённого оружия уходят вместе с ним
        const ids = new Set(items.map((it) => it.instance_id))
        const attacks = c.attacks.filter((a) => !a.inventory_instance_id || ids.has(a.inventory_instance_id))
        return {
          inventory: { ...c.inventory, items, currency },
          ...(attacks.length !== c.attacks.length ? { attacks } : {}),
        }
      })
    },
    [patchDoc, room, character, eng, reload],
  )

  const fallbackPortrait = useMemo(() => {
    if (!character) return null
    // как в списке героев: подраса, раса, класс
    const r = races.find((x) => x.id === character.race_id)
    const sr = character.subrace_id ? subraces.find((x) => x.id === character.subrace_id) : null
    const cl = classes.find((x) => x.id === character.classes[0]?.class_id)
    return originImage(r, sr) ?? realImage(cl?.image_gallery)
  }, [character, races, subraces, classes])

  if (eng.loadError) {
    return (
      <section className="cw cw-live">
        <p className="auth-error">{/not found/i.test(eng.loadError) ? 'Лист не найден или закрыт владельцем' : eng.loadError}</p>
        {!room && ready && !user ? (
          <Link to={`/login?next=${encodeURIComponent(`/characters/${characterRef}`)}`} className={buttonClass({ variant: 'primary' })}>
            Войти
          </Link>
        ) : (
          <Link to={room?.backTo.to ?? '/characters'} className={buttonClass({ variant: 'primary' })}>
            {room ? room.backTo.label : 'К списку'}
          </Link>
        )}
      </section>
    )
  }

  if (!character || !sheet || !view) {
    return (
      <section className="cw cw-live">
        <p className="muted cw-live-loading">
          <Loader2 className="cw-spin" aria-hidden="true" /> Загрузка листа…
        </p>
      </section>
    )
  }

  const pic = parsePortrait(character.avatar_url || room?.avatarFallback)
  const master = admin ? eng.master : undefined

  const play = sheetPlayFromServer(view, {
    master,
    // сотворение с листа: сервер тратит ячейку, ставит концентрацию, лечит и вешает эффект на себя
    // в комнате заклинание с целью сначала наводят на карте
    cast: owner || admin ? (room?.cast?.(sheetCaster(characterRef, reload)) ?? sheetCaster(characterRef, reload)) : undefined,
    setSpent: owner
      ? (next) =>
          patchDoc((c) => ({
            spells: c.spells.map((sp) => {
              const snap = (sp.snapshot ?? {}) as Record<string, unknown>
              const spent = next.has(sp.name)
              return !!snap.spent === spent ? sp : { ...sp, snapshot: { ...snap, spent } }
            }),
          }))
      : undefined,
  })

  /** Продолжительный отдых: сервер восстанавливает всё своё, расовую магию — документ */
  /** 2024: продолжительный отдых возвращает все кости хитов, 2014 — половину */
  const longRestHint = `хиты, ячейки, ресурсы и ${character.edition === '2024' ? 'все кости хитов' : 'половина костей хитов'}`
  const longRest = () =>
    eng.longRest(() => {
      if (play.racialUsed.size) play.setRacialUsed(() => new Set())
      if (spellPrep) setPrepReminder(true)
    })

  const engineView: EngineView = {
    sheet,
    labels,
    busy: eng.busy,
    canPlay: owner,
    onAction: (a) => eng.action(a.grant_id, a.key, a.label),
    onEndEffect: (e) => eng.removeEffect(e.id, e.label),
  }

  const stage = liveStage({
    eng,
    sheet,
    character,
    dict,
    owner,
    formActive,
    creatureName: creature?.name,
    onShortRest: () => setRestOpen(true),
    onHpJournal: () => setHpJournalOpen(true),
  })
  const { spellPrep, prepSlug } = liveSpellPrep({ character, sheet, names, view, owner, inRoom: !!room, openSignal: prepSignal, patchDoc })
  // в облике на печати — зверь целиком; картинку отдаёт сам лист
  const formImage = sheet.values['form.wild_shape.image']
  const creatureArt = (typeof formImage === 'string' && formImage) || (creature ? (realImage(creature.image_gallery) ?? realImage(creature.image_url)) : null)
  const portrait = formActive && creatureArt ? creatureArt : pic.src
  const portraitFace = formActive && creatureArt ? { cx: 0.5, cy: 0.3, r: 0.5, shape: 'full' as const } : pic.face

  const save = eng.saveState
  const status = saveStatus(owner, save, eng.saveError)
  const flow = eng.flow
  const banner = eng.conflict ?? eng.notice
  // админ может править чужой лист, но добавить его к себе ему тоже нужно
  const canCopy = ready && !mine && !room

  const companionList = character.companions ?? []

  const menuActions: LiveMenuActions = {
    character,
    owner,
    mine,
    inRoom: !!room,
    canCopy,
    canEditSheet,
    /** Ссылка на лист: открывается и без входа, пока лист не «Только вы» */
    shared: character.visibility !== 'private',
    busy: eng.busy,
    maxLevel: view.basic_info.total_level >= 20,
    hasSpells: view.spellcasting.spells_known.length > 0,
    copying: sharing.copying,
    copyError: sharing.copyError,
    linkCopied: sharing.linkCopied,
    onCopyToMe: () => void sharing.copyToMe(character),
    onCopyLink: () => void sharing.copyLink(character),
    onLevelUp: () => navigate(`/characters/${character.id}/level-up`),
    onEdit: () => setEditOpen(true),
    onJournal: () => setJournalOpen(true),
    /** Печать — своя вёрстка A4 в новой вкладке, окно печати открывается само; доступна и по ссылке */
    onPrint: (what) => window.open(`/characters/${character.id}/${what}?auto=1`, '_blank', 'noopener'),
    onVisibility: (v) => patchDoc(() => ({ visibility: v })),
  }
  const statusNode = status && <SaveBadge status={status} owner={owner} save={save} onRetry={() => void eng.retrySave()} />
  const bannerNode = banner && <EngineBanner key="banner" text={banner} conflict={!!eng.conflict} onDismiss={eng.dismissNotice} />
  // нерешённое видно всем, кто открыл лист; решать (кнопки) — только владельцу.
  // Решённое хранится в самом герое и сюда уже не попадает.
  const decisions = sheet.pending_decisions
  const pendingNode = (
    <PendingBanner
      decisions={decisions}
      canPlay={owner}
      busy={eng.busy}
      onDecide={(d) => eng.decide(d.id, d.label)}
      onDismiss={(d) => void eng.dismiss(d)}
      dismissedCount={character.dismissed_decisions?.length ?? 0}
      onRestore={() => patchDoc(() => ({ dismissed_decisions: [] }))}
    />
  )
  const warningsNode = admin && sheet.warnings.length > 0 && <EngineWarnings key="warnings" warnings={sheet.warnings} />

  // 2024: паладин и следопыт после отдыха меняют одно заклинание, остальные — сколько угодно
  const prepOne = character.edition === '2024' && (prepSlug === 'paladin' || prepSlug === 'ranger')
  const prepReminderNode = prepReminder && spellPrep && (
    <PrepReminder
      key="prep"
      mode={spellPrep.mode}
      one={prepOne}
      onPrepare={() => {
        setTab('magic')
        setPrepSignal((n) => n + 1)
        setPrepReminder(false)
      }}
      onHide={() => setPrepReminder(false)}
    />
  )

  const hudControls: HudControls = {
    background: pic.background,
    notices: [bannerNode, prepReminderNode, save === 'error' && owner ? <div key="save">{statusNode}</div> : null, warningsNode].filter(Boolean),
    noticeKey: [banner, save === 'error' ? eng.saveError : '', prepReminder ? 'prep' : ''].filter(Boolean).join('|'),
    decisions: pendingNode,
    decisionCount: decisions.length,
    onJournal: owner ? () => setJournalOpen(true) : undefined,
    onLongRest: owner ? longRest : undefined,
    longRestHint,
    backTo: room?.backTo,
    extra: room?.hudExtra,
    status: statusNode || undefined,
    menu: <HudMenu a={menuActions} />,
  }

  return (
    <section className={`cw cw-live${pic.background ? ' has-world' : ''}`}>
      {!hudMode && pic.background && <WorldBackdrop key={pic.background} art={pic.background} />}
      {!hudMode && (
        <LiveHeader
          a={menuActions}
          backTo={room?.backTo}
          status={statusNode}
          longRestHint={longRestHint}
          onShortRest={() => setRestOpen(true)}
          onLongRest={longRest}
        />
      )}

      {!hudMode && bannerNode}

      {!hudMode && prepReminderNode}
      {!hudMode && pendingNode}

      {!hudMode && warningsNode}

      <CharacterSheet
        sheet={view}
        portrait={portrait}
        face={portraitFace}
        paged
        tab={tab}
        onTab={setTab}
        fallbackPortrait={fallbackPortrait}
        play={play}
        onPatch={owner ? sheetPatch : undefined}
        onPortraitClick={canEditSheet ? () => setEditOpen(true) : undefined}
        onInventory={owner ? onInventory : () => {}}
        roomMode={room ? { isDm: room.isDm, ...room.items } : undefined}
        engine={engineView}
        stage={stage}
        spellPrep={spellPrep}
        serverLog={eng.outcome}
        onToggleAbility={owner ? (g, on) => void eng.toggle(g, on) : undefined}
        hud={hudControls}
        companions={
          owner || companionList.length > 0
            ? {
                count: companionList.length,
                node: <CompanionsTab list={companionList} onChange={owner ? (list) => patchDoc(() => ({ companions: readyToSave(list) })) : undefined} />,
              }
            : undefined
        }
      />

      {flow && (flow.prompt || flow.message) && <ActionDialog flow={flow} onAnswer={eng.answer} onClose={eng.closeFlow} />}

      <OutcomeToast eng={eng} owner={owner} />

      {restOpen && <ShortRestDialog character={character} sheet={sheet} names={names} onRest={eng.shortRest} onClose={() => setRestOpen(false)} />}
      {journalOpen && (
        <JournalDrawer
          characterId={characterRef}
          revision={sheet.revision}
          canUndo={owner}
          onUndo={(eventId) => void eng.undo(eventId)}
          onClose={() => setJournalOpen(false)}
        />
      )}
      {hpJournalOpen && (
        <JournalModal
          characterId={characterRef}
          revision={sheet.revision}
          canUndo={owner}
          onUndo={(eventId) => void eng.undo(eventId)}
          onClose={() => setHpJournalOpen(false)}
        />
      )}
      {editOpen && (
        <SheetEditor
          character={character}
          view={view}
          sheet={sheet}
          labels={labels}
          abilityActions={{ toggle: eng.toggle, attach: eng.attach, detach: eng.detach }}
          decisionActions={owner ? { change: eng.changeDecision, reset: (d) => void eng.resetDecision(d) } : undefined}
          busy={eng.busy}
          onSave={(patch, overrides) => {
            if (Object.keys(patch).length) patchDoc(() => patch)
            if (overrides && Object.keys(overrides).length) {
              const go = async () => {
                if (Object.keys(patch).length) await eng.retrySave()
                await eng.override(overrides)
              }
              void go()
            }
          }}
          onClose={() => setEditOpen(false)}
        />
      )}
    </section>
  )
})
