/**
 * Колонка мастера (только компьютер): узкий столбец значков у левого края стола.
 * Раздел открывается панелью рядом, карта сдвигается вправо и остаётся видна.
 *
 * Разделы: существа (строку тащат на стол), заметки кампании, карты, карта мира с туманом (rooms/world), звуки и
 * ширма во весь стол (отряд, тайные проверки, справочник, имена, часы). Внизу — «В бой».
 */
import { useEffect, useState, type ReactNode } from 'react'
import { BookOpen, Globe2, LayoutList, Map as MapIcon, Music, Skull, Swords } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { KnowledgeProvider } from '../kb/KnowledgeProvider'
import { useKnowledge } from '../kb/context'
import { useRoom } from '../RoomProvider'
import { useMusic } from '../audio/musicStore'
import { ArticlePopouts } from '../article/ArticleView'
import { useRoomCommand } from '../commands'
import { SoundPanel } from '../sound/SoundDeck'
import { Panel } from './Panel'
import { BattleSetup } from './dm/BattleSetup'
import { LeafCreatures } from './dm/LeafCreatures'
import { LeafMaps } from './dm/LeafMaps'
import { ScreenPanel } from './dm/LeafScreen'
import { WorldLensHost } from '../world/WorldLens'

type Leaf = 'creatures' | 'notes' | 'maps' | 'world' | 'sound' | 'screen' | 'fight'

const LEAVES: { id: Exclude<Leaf, 'fight'>; label: string; icon: LucideIcon }[] = [
  { id: 'creatures', label: 'Существа', icon: Skull },
  { id: 'notes', label: 'Заметки', icon: BookOpen },
  { id: 'maps', label: 'Карты', icon: MapIcon },
  { id: 'world', label: 'Карта мира', icon: Globe2 },
  { id: 'sound', label: 'Звуки', icon: Music },
  { id: 'screen', label: 'Ширма', icon: LayoutList },
]

export function DmRail() {
  return (
    <KnowledgeProvider>
      <DmRailIn />
    </KnowledgeProvider>
  )
}

function DmRailIn() {
  const { data, roomId } = useRoom()
  const kb = useKnowledge()
  const { view } = useMusic(roomId)
  const [leaf, setLeaf] = useState<Leaf | null>(null)
  const inCombat = !!data?.combat && data.combat.status !== 'ended'
  const playing = !!view?.pack_id && !!view.playing && !view.paused_at
  // заметки открывает и метка на карте: тогда колонка показывает их раздел
  const active: Leaf | null = kb?.isOpen ? 'notes' : leaf

  const open = (id: Leaf) => {
    if (id === 'notes') {
      if (kb?.isOpen) kb.close()
      else {
        setLeaf(null)
        kb?.open()
      }
      return
    }
    kb?.close()
    setLeaf((l) => (l === id ? null : id))
  }
  useRoomCommand('kb.open', (cmd) => (setLeaf(null), kb?.open(cmd.id ?? null)))
  useRoomCommand('article.open', (cmd) => (setLeaf(null), kb?.open(cmd.id)))
  useRoomCommand('screen.leaf', (cmd) => (kb?.close(), setLeaf(cmd.leaf)))

  // поле стола сдвигается за открытую панель
  useEffect(() => {
    const root = document.documentElement
    root.dataset.dmRail = active ? 'open' : 'closed'
    return () => {
      delete root.dataset.dmRail
    }
  }, [active])
  useEffect(() => {
    if (inCombat && leaf === 'fight') setLeaf(null)
  }, [inCombat, leaf])

  const body: Record<Exclude<Leaf, 'notes' | 'screen' | 'world'>, { title: string; node: ReactNode }> = {
    creatures: { title: 'Существа', node: <LeafCreatures /> },
    maps: { title: 'Карты', node: <LeafMaps /> },
    sound: { title: 'Звуки', node: <SoundPanel /> },
    fight: { title: 'Кто вступает в бой', node: <BattleSetup inPanel onClose={() => setLeaf(null)} /> },
  }

  return (
    <>
      <nav className="tp-rail" aria-label="Колонка мастера" data-tour="gm-screen">
        {LEAVES.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`tp-rail-btn${active === id ? ' is-on' : ''}${id === 'sound' && playing ? ' is-live' : ''}`}
            aria-pressed={active === id}
            aria-label={label}
            title={label}
            data-tour={`gm-leaf-${id}`}
            onClick={() => open(id)}
          >
            <Icon aria-hidden="true" />
          </button>
        ))}
        <span className="tp-rail-gap" />
        {!inCombat && (
          <button
            type="button"
            className={`tp-rail-btn is-fight${active === 'fight' ? ' is-on' : ''}`}
            aria-pressed={active === 'fight'}
            aria-label="В бой"
            title="В бой"
            data-tour="gm-fight"
            onClick={() => open('fight')}
          >
            <Swords aria-hidden="true" />
          </button>
        )}
      </nav>
      {active === 'screen' && <ScreenPanel onClose={() => setLeaf(null)} />}
      {active === 'world' && <WorldLensHost onClose={() => setLeaf(null)} />}
      {active && active !== 'notes' && active !== 'screen' && active !== 'world' && (
        <Panel side="left" title={body[active].title} onClose={() => setLeaf(null)} className={`is-${active}`}>
          {body[active].node}
        </Panel>
      )}
      <ArticlePopouts dmNotes={kb?.notes ?? null} />
    </>
  )
}
