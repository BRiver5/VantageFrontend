/**
 * Живой лист на телефоне — экран героя в духе мобильных RPG. Только в
 * горизонтальном положении: на вертикальном экране вместо него просьба
 * повернуть устройство.
 *
 * На самом экране — то, что нужно за столом постоянно: фигура героя, хиты, КД,
 * характеристики, атаки, ресурсы и ячейки. Всё остальное открывается окнами с
 * панели справа (бой, навыки, сумка, магия, умения, герой), а служебное —
 * круглыми кнопками в шапке и меню за шевроном.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Bell, ChevronRight, Dices, ListChecks, Moon, ScrollText } from 'lucide-react'
import { Button } from '../ui/kit'
import type { SheetEffect, SheetResource, SheetView } from '../types/character'
import { type StageEngine } from './HeroStage'
import { type FaceCrop } from './portrait'
import type { SheetRoller } from './sheetPlay'
import { bgUrl } from '../media'
import { HudWindow, RoundButton } from './hud/HudChrome'
import { HpDialog } from './hud/HpDialog'
import { HudCenter } from './hud/HudCenter'
import { HudLeft } from './hud/HudLeft'
import { HudPop, HudSideMenu } from './hud/HudPops'
import { RAIL, type HudControls, type HudTab, type Pop } from './hud/hudTypes'
import { useKeybinding } from '../input/useKeybinding'

export type { HudControls, HudExtra, HudTab } from './hud/hudTypes'

/* ---------- экран ---------- */
export function GameHud({
  sheet,
  roller,
  stage,
  portrait,
  face,
  fallbackPortrait,
  controls,
  hotbar,
  hotbarMore,
  resources,
  activeKeys,
  activeLabels,
  effects = [],
  onEndEffect,
  onOpenAbility,
  slots,
  rollLog,
  rollCount,
  windows,
  tab,
  onTab,
}: {
  sheet: SheetView
  roller: SheetRoller
  stage?: StageEngine
  portrait: string | null
  face: FaceCrop | null
  fallbackPortrait: string | null
  controls?: HudControls
  /** самые нужные атаки — всегда на экране */
  hotbar: ReactNode
  /** сколько атак не поместилось: они в окне «Бой» */
  hotbarMore: number
  resources: SheetResource[]
  activeKeys: Set<string>
  /** включённые состояния: ярость, песнь клинка */
  activeLabels: string[]
  /** эффекты на герое: благословение, цвет панциря три-крина */
  effects?: SheetEffect[]
  /** снять эффект; без него чипы только показывают */
  onEndEffect?: (e: SheetEffect) => void
  onOpenAbility: (slug: string) => void
  slots: { circle: number; max: number; used: number }[]
  rollLog: ReactNode
  rollCount: number
  windows: Partial<Record<HudTab, ReactNode>>
  tab: HudTab | null
  onTab: (t: HudTab | null) => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  // окно комнаты («Партия», «Стол»): живёт отдельно от вкладок листа
  const [extraTab, setExtraTab] = useState<string | null>(null)
  const extra = controls?.extra
  const extraMeta = extra?.windows.find((w) => w.id === extraTab) ?? null
  const [hpOpen, setHpOpen] = useState(false)
  const [inspOpen, setInspOpen] = useState(false)
  const [pop, setPop] = useState<Pop>(null)
  const togglePop = (p: Exclude<Pop, null>) => setPop((cur) => (cur === p ? null : p))

  // новое уведомление не должно пройти незамеченным: окно открывается само
  const noticeKey = controls?.noticeKey ?? ''
  const seenNotice = useRef('')
  useEffect(() => {
    if (noticeKey && noticeKey !== seenNotice.current) setPop('notices')
    seenNotice.current = noticeKey
  }, [noticeKey])

  useKeybinding('dialog.close', () => {
    if (document.querySelector('.ui-modal-layer')) return
    setMenuOpen(false)
    setHpOpen(false)
    setInspOpen(false)
    setPop(null)
  })

  const info = sheet.basic_info
  const cls = info.classes[0] ?? { name: '—', level: info.total_level }
  const race = info.subrace?.name ?? info.race.name
  const classes = info.classes.map((c) => (info.classes.length > 1 ? `${c.name} ${c.level}` : c.name)).join(' / ')
  const noticeCount = controls?.notices.length ?? 0
  const decisionCount = controls?.decisionCount ?? 0
  const canRest = !!stage?.onShortRest || !!controls?.onLongRest
  const windowMeta = tab ? RAIL.find((r) => r.id === tab) : null

  return (
    <div className={`ghud${windows.magic ? '' : ' no-magic'}`}>
      {controls?.background && <span className="ghud-world" style={{ backgroundImage: `url("${bgUrl(controls.background)}")` }} aria-hidden="true" />}
      <span className="ghud-vignette" aria-hidden="true" />

      {/* ---------- шапка: меню, герой и круглые кнопки ---------- */}
      <header className="ghud-head">
        <button type="button" className="ghud-round ghud-chevron" onClick={() => setMenuOpen(true)} aria-label="Меню: переходы и настройки" aria-expanded={menuOpen}>
          <span className="ghud-round-ring">
            <ChevronRight aria-hidden="true" />
          </span>
          <i>Меню</i>
        </button>
        <div className="ghud-who">
          <span className="ghud-level" title="Уровень">
            <b>{info.total_level}</b>
          </span>
          <span className="ghud-who-text">
            <b className="gold-text">{info.name}</b>
            <i>{[race, classes, cls.subclass_name].filter(Boolean).join(' · ')}</i>
          </span>
        </div>
        <div className="ghud-rounds">
          {controls && (
            <RoundButton icon={ListChecks} label="Выборы" badge={decisionCount} alert={decisionCount > 0} on={pop === 'decisions'} onClick={() => togglePop('decisions')} />
          )}
          {controls && <RoundButton icon={Bell} label="События" badge={noticeCount} alert={noticeCount > 0} on={pop === 'notices'} onClick={() => togglePop('notices')} />}
          {controls?.onJournal && <RoundButton icon={ScrollText} label="Журнал" onClick={controls.onJournal} />}
          <RoundButton icon={Dices} label="Броски" badge={extra?.rollCount ?? rollCount} on={pop === 'rolls'} onClick={() => togglePop('rolls')} />
          {canRest && <RoundButton icon={Moon} label="Отдых" on={pop === 'rest'} onClick={() => togglePop('rest')} />}
        </div>
      </header>

      {/* ---------- сцена ---------- */}
      <div className="ghud-stage">
        <HudLeft sheet={sheet} roller={roller} stage={stage} inspOpen={inspOpen} setInspOpen={setInspOpen} onHp={() => setHpOpen(true)} />

        <HudCenter
          sheet={sheet}
          portrait={portrait}
          face={face}
          fallbackPortrait={fallbackPortrait}
          activeLabels={activeLabels}
          effects={effects}
          onEndEffect={onEndEffect}
          resources={resources}
          activeKeys={activeKeys}
          onOpenAbility={onOpenAbility}
          slots={slots}
          onTab={onTab}
        />

        <section className="ghud-right" aria-label="Атаки">
          <div className="ghud-hotbar">{hotbar}</div>
          {hotbarMore > 0 && (
            <Button variant="quiet" size="sm" className="ghud-more" onClick={() => onTab('actions')}>
              ещё {hotbarMore} <ChevronRight aria-hidden="true" />
            </Button>
          )}
        </section>
      </div>

      {/* ---------- панель разделов ---------- */}
      <nav className="ghud-rail" aria-label="Разделы героя">
        {RAIL.filter((r) => windows[r.id]).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={tab === id && !extraMeta ? 'is-on' : ''}
            aria-pressed={tab === id && !extraMeta}
            onClick={() => {
              setExtraTab(null)
              onTab(tab === id && !extraMeta ? null : id)
            }}
          >
            <span className="ghud-rail-sign">
              <Icon aria-hidden="true" />
            </span>
            <i>{label}</i>
          </button>
        ))}
        {extra?.windows.map(({ id, label, icon: Icon, badge, onOpen }) => (
          <button
            key={id}
            type="button"
            className={extraTab === id ? 'is-on' : ''}
            aria-pressed={extraTab === id}
            onClick={() => {
              if (onOpen) return onOpen()
              onTab(null)
              setExtraTab(extraTab === id ? null : id)
            }}
          >
            <span className="ghud-rail-sign">
              <Icon aria-hidden="true" />
              {badge ? <em>{badge}</em> : null}
            </span>
            <i>{label}</i>
          </button>
        ))}
      </nav>

      {extraMeta && (
        <HudWindow key={`x-${extraMeta.id}`} id={extraMeta.id} title={extraMeta.label} icon={extraMeta.icon} onClose={() => setExtraTab(null)}>
          {extraMeta.body}
        </HudWindow>
      )}

      {windowMeta && tab && !extraMeta && (
        <HudWindow key={tab} id={tab} title={windowMeta.label} icon={windowMeta.icon} onClose={() => onTab(null)}>
          {windows[tab]}
        </HudWindow>
      )}

      {/* ---------- всплывающее из шапки ---------- */}
      {pop && <HudPop pop={pop} setPop={setPop} controls={controls} stage={stage} rollLog={rollLog} rollCount={rollCount} />}

      {hpOpen && <HpDialog sheet={sheet} roller={roller} stage={stage} onClose={() => setHpOpen(false)} />}

      {/* ---------- меню за шевроном ---------- */}
      {menuOpen && <HudSideMenu controls={controls} onClose={() => setMenuOpen(false)} />}
    </div>
  )
}
