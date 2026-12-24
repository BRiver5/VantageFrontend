/**
 * Разделы мастера (только компьютер) в столбце справа, под лентой и комнатой (TopBar).
 * Раздел открывается панелью рядом, карта под ней остаётся живой.
 *
 * Разделы: существа (строку тащат на стол), заметки кампании, карты, карта мира с туманом (rooms/world), звуки и
 * ширма во весь стол (отряд, тайные проверки, справочник, имена, часы). Внизу — «В бой».
 */
import { useEffect, useState, type ReactNode } from 'react'
import { BookOpen, CloudSun, Dices, Globe2, LayoutList, Map as MapIcon, Music, Skull, Swords } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { KnowledgeProvider } from '../kb/KnowledgeProvider'
import { useKnowledge } from '../kb/context'
import { useRoom } from '../RoomProvider'
import { useMusic } from '../audio/musicStore'
import { ArticlePopouts } from '../article/ArticleView'
import { emitRoomCommand, useRoomCommand } from '../commands'
import { SoundPanel } from '../sound/SoundDeck'
import { Panel } from './Panel'
import { BattleSetup } from './dm/BattleSetup'
import { LeafCreatures } from './dm/LeafCreatures'
import { LeafMaps } from './dm/LeafMaps'
import { ScreenPanel } from './dm/LeafScreen'
import { WorldLensHost } from '../world/WorldLens'
import { RailButton } from './RailButton'

type Leaf = 'creatures' | 'notes' | 'maps' | 'world' | 'sound' | 'screen' | 'fight'

const LEAVES: { id: Exclude<Leaf, 'fight'>; label: string; icon: LucideIcon }[] = [
  { id: 'creatures', label: 'Существа', icon: Skull },
  { id: 'notes', label: 'Заметки', icon: BookOpen },
  { id: 'maps', label: 'Карты', icon: MapIcon },
  { id: 'world', label: 'Карта мира', icon: Globe2 },
  { id: 'sound', label: 'Звуки', icon: Music },
  { id: 'screen', label: 'Ширма', icon: LayoutList },
]

export function DmRail(p: { onAsk: () => void; asking: boolean }) {
  return (
    <KnowledgeProvider>
      <DmRailIn {...p} />
    </KnowledgeProvider>
  )
}

function DmRailIn({ onAsk, asking }: { onAsk: () => void; asking: boolean }) {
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

  useRoomCommand('rail.opened', (cmd) => {
    if (cmd.by === 'dm') return
    kb?.close()
    setLeaf(null)
  })
  useEffect(() => {
    if (active) emitRoomCommand({ type: 'rail.opened', by: 'dm' })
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
      <span className="bh-rail-gap" data-tour="gm-screen" />
      <RailButton icon={Dices} label="Проверка" on={asking} onClick={onAsk} />
      {LEAVES.map(({ id, label, icon }) => (
        <RailButton key={id} icon={icon} label={label} live={id === 'sound' && playing} on={active === id} tour={`gm-leaf-${id}`} onClick={() => open(id)} />
      ))}
      {data?.activeMap && <RailButton icon={CloudSun} label="Время и погода" onClick={() => emitRoomCommand({ type: 'map.sky' })} />}
      {!inCombat && <RailButton icon={Swords} label="В бой" danger on={active === 'fight'} tour="gm-fight" onClick={() => open('fight')} />}
      {active === 'screen' && <ScreenPanel onClose={() => setLeaf(null)} />}
      {active === 'world' && <WorldLensHost onClose={() => setLeaf(null)} />}
      {active && active !== 'notes' && active !== 'screen' && active !== 'world' && (
        <Panel side="right" title={body[active].title} onClose={() => setLeaf(null)} className={`is-${active}`}>
          {body[active].node}
        </Panel>
      )}
      <ArticlePopouts dmNotes={kb?.notes ?? null} />
    </>
  )
}
