/** Свои наборы кубиков в профиле витриной: крутить и листать; бросать, видимость, файлы .dce */
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { ACCESS_NOT_SAVED, accessApplied, createDesign, listDesigns, setDesignAccess, type DesignRecord, type DesignVisibility } from './api'
import DesignAccess from './DesignAccess'
import { DceError, decodeDce, downloadDce, pickDceFile } from './dce'
import DiceShelf from './DiceShelf'

/** onChanged — после смены видимости или нового набора (профиль обновляет коллекцию) */
export default function MyDiceSets({ onChanged }: { onChanged?: () => void } = {}) {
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
      onChanged?.()
      say(`Набор «${dce.name}» добавлен`)
    } catch (e) {
      say(e instanceof DceError ? e.message : 'Не удалось добавить набор')
    }
  }

  const changeAccess = async (r: DesignRecord, access: { visibility?: DesignVisibility; copyable?: boolean }) => {
    const next = await setDesignAccess(r.id, access).catch(() => null)
    if (next) {
      setSets((list) => list?.map((x) => (x.id === next.id ? next : x)) ?? null)
      if (!accessApplied(next, access)) say(ACCESS_NOT_SAVED)
      onChanged?.()
    } else say('Не удалось изменить')
  }

  const author = user ? { nickname: user.nickname, name: user.display_name || undefined } : null

  return (
    <div className="pf-sets">
      <span className="pf-materials-title">
        Коллекция кубиков {sets && sets.length > 0 && <small>{sets.length}</small>}
      </span>
      {sets && sets.length > 0 && (
        <DiceShelf
          items={sets}
          startId={active}
          label="Мои наборы кубиков"
          info={(r) => (
            <span className="shelf-row">
              {r.origin && <span className="shelf-tag">набор класса</span>}
              {r.id === active ? (
                <span className="shelf-tag is-gold">бросаю этим</span>
              ) : (
                <button type="button" className="shelf-btn" onClick={() => void updateMe({ preferences: { dice: { design_id: r.id } } })}>
                  Бросать этим
                </button>
              )}
              <DesignAccess rec={r} onChange={(a) => void changeAccess(r, a)} />
              <Link to={`/dice?design=${r.id}`}>Править</Link>
              {/* набор с сайта файлом не уносится — иначе его раздали бы мимо страницы, где он выдаётся */}
              {!r.origin && (
                <button type="button" onClick={() => void downloadDce(r.data, author)} title="Скачать файлом .dce">
                  .dce
                </button>
              )}
            </span>
          )}
        />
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
