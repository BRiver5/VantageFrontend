/** Тема dice-box для броска по дизайну игрока: свой набор или набор того, кто бросил в комнате */
import { fetchDesign } from './api'
import { prepareDesignTheme } from './theme'

export interface RollTheme {
  theme: string
  /** цвет рёбер — dice-box красит им всё, что не покрыто текстурой */
  color: string
}

/** null — дизайна нет или он не загрузился: катим базовый набор Vantage */
export async function designRollTheme(id: string | null | undefined): Promise<RollTheme | null> {
  if (!id) return null
  const rec = await fetchDesign(id)
  if (!rec) return null
  try {
    const theme = await prepareDesignTheme(rec.id, rec.data, rec.updated_at)
    return { theme, color: rec.data.edge }
  } catch {
    return null
  }
}
