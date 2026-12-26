/** Кто встречает в этом месте — трактирщик, лавочник, главарь, правитель или сам житель: лицо, имя и роль. По нажатию — весь НИП. */
import { useState } from 'react'

import type { GeneratedSet, NpcRef, SetPerson } from '../api/namegen'
import { Button } from '../ui/kit'
import { NpcCard } from './NpcCard'
import { NpcFace } from './NpcFace'
import { personRef, setRef } from './npcRef'

type Host = Pick<SetPerson, 'name' | 'look' | 'face' | 'role'>

function hostOf(set: GeneratedSet, fixed?: Record<string, string>): { person: Host; npc: NpcRef | null } | null {
  if (set.kind !== 'npc') {
    const person = set.fields.flatMap((f) => f.persons ?? [])[0]
    return person ? { person, npc: personRef(person, set.theme) } : null
  }
  const text = (key: string) => String(set.fields.find((f) => f.key === key)?.value ?? '')
  return { person: { name: text('name'), role: text('occupation'), look: set.look, face: set.face }, npc: setRef(set, fixed ? { fixed } : {}) }
}

export function SetHost({ set, fixed }: { set: GeneratedSet; fixed?: Record<string, string> }) {
  const [open, setOpen] = useState(false)
  const host = hostOf(set, fixed)
  if (!host?.npc) return null
  const { person, npc } = host
  return (
    <>
      <Button variant="bare" className="npc-host" onClick={() => setOpen(true)}>
        <NpcFace name={person.name} look={person.look} face={person.face} theme={set.theme} size="lg" />
        <span>
          <b>{person.name}</b>
          {person.role}
        </span>
      </Button>
      {open && <NpcCard npc={npc} name={person.name} onClose={() => setOpen(false)} />}
    </>
  )
}
