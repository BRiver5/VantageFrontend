/**
 * Попап листа: заклинание, умение, черта. Шапка с картинкой-знаком, фактами
 * жетонами и описанием; внизу — свои действия (сотворить, бросить, закрыть).
 */
import { type ReactNode } from 'react'
import { Modal } from '../ui/kit'

export function SheetModal({
  title,
  kicker,
  visual,
  facts,
  actions,
  tone,
  onClose,
  children,
}: {
  title: string
  kicker?: string
  /** знак слева от заголовка: иконка школы, картинка предмета */
  visual?: ReactNode
  facts?: ReactNode
  actions?: ReactNode
  /** оттенок рамки: магия, умение класса, раса… */
  tone?: string
  onClose: () => void
  children?: ReactNode
}) {
  // Escape и клик мимо — у Modal; открытая поверх панель снаряжения перехватывает Escape сама
  return (
    <Modal open onClose={onClose} bare flush label={title} level="sheet" className={`cw-modal cw-smodal${tone ? ` cw-smodal--${tone}` : ''}`} footer={actions}>
      <div className="cw-modal-scroll cw-smodal-scroll">
        <header className="cw-smodal-head">
          {visual && <span className="cw-smodal-visual">{visual}</span>}
          <div className="cw-smodal-titles">
            {kicker && <span className="cw-smodal-kicker">{kicker}</span>}
            <h3 className="cw-modal-title gold-text">{title}</h3>
            {facts && <div className="cw-card-chips">{facts}</div>}
          </div>
        </header>
        <div className="cw-smodal-body">{children}</div>
      </div>
    </Modal>
  )
}
