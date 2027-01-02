/** «Придумать НИП» в комнате мастера: бросок, портрет и строки; готового записывают страницей в базу знаний. */
import { useCallback, useEffect, useState } from 'react'
import { Check, Dices, Loader2 } from 'lucide-react'

import { generateSet, getNamegenCatalog, type GeneratedSet, type SetOption } from '../api/namegen'
import { uploadMedia } from '../api'
import { readTheme } from '../tools/generators/setLinks'
import { Button, Modal, Select } from '../ui/kit'
import { NpcFace } from './NpcFace'
import { npcPage, type NpcPageDraft } from './npcPage'
import { portraitFile } from './portrait'

/** за столом хватает двух вопросов: какой народ и чем занят */
const ASKED = ['people', 'type']

export function NpcMaker({ onClose, onDone, done }: { onClose: () => void; onDone: (page: NpcPageDraft) => Promise<unknown>; done: string }) {
  const [set, setSet] = useState<GeneratedSet | null>(null)
  const [options, setOptions] = useState<SetOption[]>([])
  const [opts, setOpts] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<'roll' | 'save' | null>('roll')
  const [error, setError] = useState<string | null>(null)

  const roll = useCallback((options: Record<string, string>) => {
    setBusy('roll')
    setError(null)
    generateSet('npc', { theme: readTheme(), options }).then(
      (s) => {
        setSet(s)
        setBusy(null)
      },
      () => {
        setError('Не удалось связаться с сервером.')
        setBusy(null)
      },
    )
  }, [])
  useEffect(() => {
    roll({})
    getNamegenCatalog().then(
      (c) => setOptions(c.sets.find((s) => s.id === 'npc')?.options.filter((o) => ASKED.includes(o.key)) ?? []),
      () => undefined,
    )
  }, [roll])

  const save = async () => {
    if (!set) return
    setBusy('save')
    setError(null)
    try {
      const file = set.look?.people && set.face != null ? await portraitFile(set.look, set.face, set.theme, 'npc') : null
      await onDone(npcPage(set, file ? (await uploadMedia(file)).url : null))
      onClose()
    } catch {
      setError('Не записалось, попробуйте ещё раз.')
      setBusy(null)
    }
  }
  const value = (key: string) => String(set?.fields.find((f) => f.key === key)?.value ?? '')
  return (
    <Modal
      open
      onClose={onClose}
      size="drawer"
      title={set ? value('name') : 'НИП'}
      className="npc-card"
      busy={busy === 'save'}
      footer={
        <>
          <Button variant="flat" disabled={!!busy} onClick={() => roll(opts)}>
            {busy === 'roll' ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Ещё
          </Button>
          <Button variant="frame" disabled={!set || !!busy} onClick={() => void save()}>
            {busy === 'save' ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Check aria-hidden="true" />} {done}
          </Button>
        </>
      }
    >
      <div className="npc-maker-opts">
        {options.map((o) => (
          <Select
            key={o.key}
            size="sm"
            label={o.label}
            value={opts[o.key] ?? o.default}
            placeholder={`${o.label}: ${o.choices.find((c) => c.key === o.default)?.label.toLowerCase()}`}
            options={o.choices.map((c) => ({
              value: c.key,
              label: c.key === o.default ? `${o.label}: ${c.label.toLowerCase()}` : c.label,
              group: c.section,
            }))}
            onChange={(v) => {
              const next = { ...opts, [o.key]: v }
              setOpts(next)
              roll(next)
            }}
          />
        ))}
      </div>
      {error && (
        <p className="npc-quests-none" role="alert">
          {error}
        </p>
      )}
      {set?.look?.people && set.face != null && <NpcFace size="plate" name={value('name')} look={set.look} face={set.face} theme={set.theme} />}
      {set && (
        <dl className="gen-sheet">
          {set.fields
            .filter((f) => f.key !== set.title_field)
            .map((f) => (
              <div key={f.key} className="gen-line">
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
        </dl>
      )}
    </Modal>
  )
}
