/** Свои наборы кубиков в профиле: бросать, показывать в профиле сообщества, файлы .dce */
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { createDesign, listDesigns, setDesignPublic, type DesignRecord } from './api'
import { DceError, decodeDce, downloadDce, pickDceFile } from './dce'
import DesignThumb from './DesignThumb'

export default function MyDiceSets() {
  const { user, updateMe } = useAuth()
  const [sets, setSets] = useState<DesignRecord[] | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const active = user?.preferences?.dice?.design_id || ''

  const refresh = useCallback(() => {
    if (!user) return
    listDesigns()
      .then(setSets)
      .catch(() => setSets([]))
  }, [user])
  useEffect(refresh, [refresh])

  const say = (text: string) => {
    setNote(text)
    setTimeout(() => setNote((n) => (n === text ? null : n)), 4000)
  }

  const importFile = async () => {
    const file = await pickDceFile()
    if (!file) return
    try {
      const dce = await decodeDce(file)
      await createDesign(dce.design)
      refresh()
      say(`Набор «${dce.name}» добавлен`)
    } catch (e) {
      say(e instanceof DceError ? e.message : 'Не удалось добавить набор')
    }
  }

  const togglePublic = async (r: DesignRecord) => {
    const next = await setDesignPublic(r.id, !r.public).catch(() => null)
    if (next) setSets((list) => list?.map((x) => (x.id === next.id ? next : x)) ?? null)
  }

  const author = user ? { nickname: user.nickname, name: user.display_name || undefined } : null

  return (
    <div className="pf-sets">
      <span className="pf-materials-title">Свои наборы</span>
      {sets && sets.length > 0 && (
        <ul>
          {sets.map((r) => (
            <li key={r.id} className={r.id === active ? 'is-on' : undefined}>
              <DesignThumb design={r.data} size={40} />
              <Link to={`/dice?design=${r.id}`} className="pf-set-name">
                {r.name}
              </Link>
              {r.id === active ? (
                <span className="pf-set-active">бросаю этим</span>
              ) : (
                <button type="button" onClick={() => void updateMe({ preferences: { dice: { design_id: r.id } } })}>
                  бросать
                </button>
              )}
              <label title="Показывать в профиле сообщества">
                <input type="checkbox" checked={r.public} onChange={() => void togglePublic(r)} /> в профиле
              </label>
              <button type="button" onClick={() => void downloadDce(r.data, author)} title="Скачать файлом .dce">
                .dce
              </button>
            </li>
          ))}
        </ul>
      )}
      {sets && sets.length === 0 && <p className="pf-sets-empty">Нарисуйте свои кубики в редакторе кубиков или откройте чужой файл .dce.</p>}
      <p className="pf-sets-actions">
        <Link to="/dice">Редактор кубиков</Link>
        <button type="button" onClick={() => void importFile()}>
          Открыть .dce
        </button>
        {active && (
          <button type="button" onClick={() => void updateMe({ preferences: { dice: { design_id: '' } } })}>
            Обычные кубики
          </button>
        )}
      </p>
      {note && (
        <p className="pf-sets-note" role="status">
          {note}
        </p>
      )}
    </div>
  )
}
