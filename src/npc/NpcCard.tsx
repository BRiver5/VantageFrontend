/** НИП целиком в боковом окне: портрет, характер, тайна и задания с ним. Открывается с любого лица на сайте. */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ExternalLink, ScrollText } from 'lucide-react'

import { generateSet, type GeneratedSet, type NpcRef } from '../api/namegen'
import { NpcPortrait } from '../tools/generators/NpcPortrait'
import { Button, Modal } from '../ui/kit'
import { buttonClass } from '../ui/kit/buttonClass'
import { NpcQuests } from './NpcQuests'
import { npcHref } from './npcRef'

export function NpcCard({ npc, name, onClose }: { npc: NpcRef; name: string; onClose: () => void }) {
  const [set, setSet] = useState<GeneratedSet | null>(null)
  const [failed, setFailed] = useState(false)
  const [quests, setQuests] = useState(false)
  const key = JSON.stringify(npc)
  useEffect(() => {
    let live = true
    setFailed(false)
    generateSet('npc', npc).then(
      (s) => live && setSet(s),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const rest = set?.fields.filter((f) => f.key !== set.title_field) ?? []
  return (
    <Modal
      open
      onClose={onClose}
      onEscape={quests ? () => setQuests(false) : undefined}
      size="drawer"
      level="over"
      title={name}
      className="npc-card"
      footer={
        <>
          {quests ? (
            <Button variant="flat" onClick={() => setQuests(false)}>
              <ArrowLeft aria-hidden="true" /> К НИП
            </Button>
          ) : (
            <Button variant="flat" onClick={() => setQuests(true)}>
              <ScrollText aria-hidden="true" /> Задание
            </Button>
          )}
          <Link className={buttonClass({ variant: 'flat' })} to={npcHref(npc)} target="_blank" rel="noopener">
            <ExternalLink aria-hidden="true" /> В генераторе
          </Link>
        </>
      }
    >
      {quests ? (
        <NpcQuests npc={npc} />
      ) : failed ? (
        <p className="npc-quests-none">Не удалось связаться с сервером.</p>
      ) : (
        <>
          {set?.look?.people && set.face != null && <NpcPortrait look={set.look} face={set.face} theme={set.theme} label={`Портрет: ${name}`} />}
          <dl className="gen-sheet">
            {rest.map((f) => (
              <div key={f.key} className="gen-line">
                <dt>{f.label}</dt>
                <dd>{Array.isArray(f.value) ? f.value.join('; ') : f.value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Modal>
  )
}
