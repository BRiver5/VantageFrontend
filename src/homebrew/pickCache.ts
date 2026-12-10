/** Свои записи для вставки в текст: один запрос на сеанс, сбрасывается при создании новой записи */
import { listHomebrew, type Homebrew } from '../api'

let cached: Promise<Homebrew[]> | null = null

export const myHomebrewCards = () => (cached ??= listHomebrew({ card: true }).catch((e: unknown) => ((cached = null), Promise.reject(e))))

/** Список устарел (создали новую запись) — перечитать при следующем открытии */
export const forgetPickList = () => {
  cached = null
}
