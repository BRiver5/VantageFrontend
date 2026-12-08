/** Контекст правки печатного листа: режим, правки и сохранение одной правки */
import { createContext } from 'react'
import type { PrintEdits } from './printLayout'

interface EditCtx {
  editing: boolean
  edits: PrintEdits
  save: (key: string, original: string, text: string) => void
}

export const PrintEditContext = createContext<EditCtx>({ editing: false, edits: {}, save: () => {} })
