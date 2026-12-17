/**
 * Импорт героев в лобби «Мои персонажи»: файл экспорта Long Story Short
 * (откроет диалог выбора) и восстановление из своей копии листа.
 */
import { useNavigate } from 'react-router-dom'
import { FileUp, Upload } from 'lucide-react'
import { createCharacter } from '../../api'
import { parseCharacterBackup } from '../../characters/backup'
import { parseLss, type LssHero } from '../../characters/lssImport'

export function LobbyImport({ setLss, reload }: { setLss: (heroes: LssHero[]) => void; reload: () => Promise<void> }) {
  const navigate = useNavigate()
  return (
    <div className="lobby-import" data-tour="chars-import">
      <label className="lobby-import-btn" title="Файл из «Мои персонажи» → экспорт в Long Story Short">
        <FileUp aria-hidden="true" /> Импорт из Long Story Short
        <input
          type="file"
          accept=".json,application/json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              const heroes = parseLss(await f.text())
              if (heroes.length === 0) throw new Error('В файле нет персонажей')
              setLss(heroes)
            } catch (err) {
              alert(`Не похоже на экспорт Long Story Short: ${err instanceof Error ? err.message : 'файл не читается'}`)
            }
          }}
        />
      </label>
      <label className="lobby-import-btn" title="Файл из меню ☰ на листе героя → «Скачать копию (файл)»">
        <Upload aria-hidden="true" /> Восстановить из копии
        <input
          type="file"
          accept=".json,application/json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              const created = await createCharacter(parseCharacterBackup(await f.text()))
              if (created.id) navigate(`/characters/${created.id}`)
              else await reload()
            } catch (err) {
              alert(`Не удалось восстановить: ${err instanceof Error ? err.message : 'файл не читается'}`)
            }
          }}
        />
      </label>
    </div>
  )
}
