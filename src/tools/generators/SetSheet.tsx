/** Лист набора: строки «подпись — значение», у людей лица, у товаров картинки, справа переброс. */
import { useState, type ReactNode } from 'react'
import { ScrollText } from 'lucide-react'

import type { GeneratedSet, NpcRef, SetField } from '../../api/namegen'
import { NpcQuests } from '../../npc/NpcQuests'
import { personRef } from '../../npc/npcRef'
import { PersonFace } from '../../npc/PersonFace'
import { Button, Modal } from '../../ui/kit'
import { GoodsList } from './GoodsList'
import { goodsSource } from './setLinks'

function Value({ f, set }: { f: SetField; set: GeneratedSet }) {
  const faces = (line: number | null) =>
    f.persons
      ?.filter((p) => p.line === line)
      .map((p) => <PersonFace key={p.name} person={p} npc={personRef(p, set.theme)} size={line === null ? 'md' : 'sm'} />)
  if (!Array.isArray(f.value))
    return f.persons?.length ? (
      <span className="gen-who">
        {faces(null)}
        <span>{f.value}</span>
      </span>
    ) : (
      f.value
    )
  if (f.items) return <GoodsList values={f.value} items={f.items} source={goodsSource(set)} />
  return (
    <ul className={f.persons?.length ? 'gen-crew' : 'gen-set-list'}>
      {f.value.map((x, i) => (
        <li key={i}>
          {faces(i)}
          <span>{x}</span>
        </li>
      ))}
    </ul>
  )
}

export function SetSheet({ set, fields, acts }: { set: GeneratedSet; fields: SetField[]; acts: (f: SetField) => ReactNode }) {
  return (
    <dl className="gen-sheet">
      {fields.map((f) => (
        <div key={f.key} className="gen-line">
          <dt>{f.label}</dt>
          <dd>
            <Value f={f} set={set} />
          </dd>
          {acts(f)}
        </div>
      ))}
    </dl>
  )
}

/** Кнопка «Задание» у НИП: выбор заданий с ним в боковом окне */
export function QuestButton({ npc, name }: { npc: NpcRef | null; name: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="flat" disabled={!npc} onClick={() => setOpen(true)}>
        <ScrollText aria-hidden="true" /> Задание
      </Button>
      {npc && (
        <Modal open={open} onClose={() => setOpen(false)} size="drawer" title={`Задание: ${name}`}>
          <NpcQuests npc={npc} />
        </Modal>
      )}
    </>
  )
}
