/** Черновик «Доска»: карточки наборов на столе, связанные линиями. Задел под отдельный инструмент подготовки к игре. Адрес /tools/generators/lab. */
import { useNavigate, useParams } from 'react-router-dom'

import { useCatalog } from '../state'
import { placeOf } from '../tools'
import { Failed, Pending } from '../ui'
import { Board } from './Board'
import './lab.css'

export default function LabPage() {
  const { genId = 'npc' } = useParams()
  const navigate = useNavigate()
  const load = useCatalog()
  const place = load.state === 'ok' ? placeOf(load.data, genId) : null
  return (
    <section className="lab">
      <div className="lab-body lab-board">
        {load.state === 'error' ? (
          <Failed retry={load.retry} />
        ) : load.state === 'loading' ? (
          <Pending />
        ) : place ? (
          <Board catalog={load.data} place={place} id={genId} go={(id) => navigate(`/tools/generators/lab/board/${id}`)} />
        ) : (
          <p className="gen-wait">Такого генератора нет.</p>
        )}
      </div>
    </section>
  )
}
