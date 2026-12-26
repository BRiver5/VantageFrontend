/** Лицо человека из набора, задания или города; по нажатию — весь НИП в боковом окне. */
import { useState } from 'react'

import type { NpcRef } from '../api/namegen'
import { IconButton } from '../ui/kit'
import { NpcCard } from './NpcCard'
import { NpcFace, type NpcFaceProps } from './NpcFace'

export function PersonFace({ person, npc, size = 'sm' }: { person: Pick<NpcFaceProps, 'name' | 'look' | 'face'>; npc: NpcRef; size?: NpcFaceProps['size'] }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <IconButton shape="bare" className="npc-face-btn" title={person.name} label={`Кто это: ${person.name}`} onClick={() => setOpen(true)}>
        <NpcFace name={person.name} look={person.look} face={person.face} theme={npc.theme === 'none' ? null : npc.theme} size={size} />
      </IconButton>
      {open && <NpcCard npc={npc} name={person.name} onClose={() => setOpen(false)} />}
    </>
  )
}
