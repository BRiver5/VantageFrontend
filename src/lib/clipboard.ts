/**
 * Скопировать текст в буфер. Сначала Clipboard API; если его нет или он отказал
 * (http, старый браузер, вкладка без фокуса) — через временное поле и execCommand.
 * Возвращает, получилось ли: при false покажи текст, чтобы его скопировали руками.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch {
      return false
    }
  }
}
