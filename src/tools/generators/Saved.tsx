/** Генераторы: отложенное — наборы целиком и имена; панель справа поверх страницы. */
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, Copy, Trash2 } from 'lucide-react'

import type { NamegenCatalog } from '../../api/namegen'
import { useCopy } from '../../hooks/useCopy'
import { NpcFace } from '../../npc/NpcFace'
import { Button, CloseButton, Modal } from '../../ui/kit'
import { clearSaved, removeSaved, useSavedNames } from './kit'
import { removeKept, useKept } from './rolls'
import { readSheet, titleOfSet } from './sheet'
import { setValueText } from './setLinks'
import { genHref, placeOf } from './tools'

export function Saved({ catalog, onClose }: { catalog: NamegenCatalog; onClose: () => void }) {
  const navigate = useNavigate()
  const names = useSavedNames()
  const sets = useKept()
  const { copied, copy } = useCopy()
  const [sure, setSure] = useState(false)
  return (
    <Modal
      open
      onClose={onClose}
      size="drawer"
      title="Отложенные"
      bodyClassName="gen-page"
      footer={
        names.length > 0 && (
          <>
            <Button variant="flat" danger={sure} onClick={() => (sure ? (clearSaved(), setSure(false)) : setSure(true))} onBlur={() => setSure(false)}>
              <Trash2 aria-hidden="true" /> {sure ? 'Точно убрать все имена?' : 'Убрать все имена'}
            </Button>
            <Button variant="flat" onClick={() => copy(names.map((n) => n.text).join('\n'), 'all')}>
              {copied === 'all' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать имена
            </Button>
          </>
        )
      }
    >
      {sets.length > 0 && (
        <ul className="gen-saved is-sets">
          {sets.map((r) => {
            const title = titleOfSet(r.set)
            const s = readSheet(r.set)
            const what = [placeOf(catalog, r.set.kind)?.tool.label ?? r.set.title, ...s.sub.map((f) => setValueText(f.value)), s.place]
              .filter(Boolean)
              .join(' · ')
            return (
              <li key={r.id}>
                <Button
                  variant="bare"
                  className="gen-saved-set"
                  onClick={() => {
                    navigate(genHref(r.set.kind), { state: { rolled: r } })
                    onClose()
                  }}
                >
                  {r.set.look?.people && <NpcFace size="sm" name={title} look={r.set.look} face={r.set.face} theme={r.set.theme} />}
                  <span>
                    <b>{title}</b>
                    <small>{what}</small>
                  </span>
                </Button>
                <CloseButton size="sm" label={`Убрать «${title}»`} onClick={() => removeKept(r.id)} />
              </li>
            )
          })}
        </ul>
      )}
      {names.length > 0 && (
        <ul className="gen-saved">
          {names.map((n) => (
            <li key={n.text}>
              <button type="button" className="gen-name" onClick={() => copy(n.text, n.text)} title="Скопировать">
                <span className="gen-name-given">{n.text}</span>
                {copied === n.text && <Check className="gen-name-done" aria-label="скопировано" />}
              </button>
              <Link to={genHref(n.gen)} onClick={onClose} title="Открыть генератор">
                {n.genTitle}
              </Link>
              <CloseButton size="sm" label={`Убрать «${n.text}»`} onClick={() => removeSaved(n.text)} />
            </li>
          ))}
        </ul>
      )}
      {!sets.length && !names.length && <p className="gen-short">Пока пусто.</p>}
    </Modal>
  )
}
