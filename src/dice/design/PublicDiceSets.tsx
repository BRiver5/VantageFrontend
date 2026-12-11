/** Наборы кубиков, которые пользователь вынес в профиль сообщества */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listPublicDesigns, type DesignRecord } from './api'
import { downloadDce } from './dce'
import DesignThumb from './DesignThumb'

export default function PublicDiceSets({ nickname, name }: { nickname: string; name?: string }) {
  const [data, setData] = useState<{ items: DesignRecord[]; activeId: string | null } | null>(null)
  useEffect(() => {
    let alive = true
    listPublicDesigns(nickname)
      .then((d) => alive && setData(d))
      .catch(() => alive && setData(null))
    return () => {
      alive = false
    }
  }, [nickname])
  if (!data?.items.length) return null
  return (
    <section className="side-box pv-sets">
      <header className="sec-head">
        <h3>Наборы кубиков</h3>
      </header>
      <ul>
        {data.items.map((r) => (
          <li key={r.id}>
            <DesignThumb design={r.data} size={44} />
            <span className="pv-set-text">
              <b>{r.name}</b>
              {r.id === data.activeId && <small>бросает этим</small>}
            </span>
            <span className="pv-set-actions">
              <Link to={`/dice?design=${r.id}`} title="Открыть копию на столе алхимика">
                на стол
              </Link>
              <button type="button" onClick={() => void downloadDce(r.data, { nickname, name })} title="Скачать файлом .dce">
                .dce
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
