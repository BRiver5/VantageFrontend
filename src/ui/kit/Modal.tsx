/**
 * Окно поверх страницы. Закрывается крестиком, Escape и кликом по затемнению;
 * фокус ходит по кругу внутри, прокрутка страницы под окном заперта.
 * Escape закрывает только верхнее из открытых окон кита.
 * size: md — обычное, wide — широкое (лист, таблица), drawer — боковая панель справа во всю высоту.
 * Шапка: title (+ icon, sub), справа от неё actions и крестик. Своя шапка — head; без шапки — bare
 * (крестик в углу, заголовок рисует содержимое). flush — тело без отступов и своей прокрутки:
 * раскладку внутри ведёт содержимое.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap } from '../focusTrap'
import { useKeybinding } from '../../input/useKeybinding'
import { lockScroll } from '../../sidePanel/scrollLock'
import { CloseButton } from './Button'
import { cx } from './cx'
import { skinAt } from './skin'

type BoxAttrs = Omit<HTMLAttributes<HTMLElement>, 'title' | 'children' | 'className'>

export interface ModalProps extends BoxAttrs {
  open: boolean
  onClose: () => void
  /** своё действие по Escape (шаг назад внутри окна); по умолчанию — onClose */
  onEscape?: () => void
  /** заголовок в шапке; без него окну нужна подпись label */
  title?: ReactNode
  /** подпись окна для читалок экрана, когда заголовка нет или он не текст */
  label?: string
  /** значок перед заголовком */
  icon?: ReactNode
  /** строка под заголовком */
  sub?: ReactNode
  /** в шапке между заголовком и крестиком: вкладки, поиск, кнопки */
  actions?: ReactNode
  /** своя шапка вместо заголовка (крестик остаётся справа) */
  head?: ReactNode
  /** без шапки: крестик в правом верхнем углу, заголовок — в содержимом */
  bare?: boolean
  size?: 'md' | 'wide' | 'drawer'
  /** кнопки внизу; выравниваются вправо */
  footer?: ReactNode
  /** не закрывать по клику мимо (форма с несохранённым) */
  sticky?: boolean
  /** идёт работа: крестик выключен, Escape и клик мимо не закрывают */
  busy?: boolean
  /** подпись крестика */
  closeLabel?: string
  /** тело без отступов и прокрутки */
  flush?: boolean
  /** форма: Enter отправляет, onSubmit — на самом окне */
  as?: 'div' | 'form'
  /** слой: modal — окна (--z-modal); sheet — окна листа и создания героя, ниже меню и под летящими кубами
   *  в комнате (--z-sheet); over — поверх читалки и выдвижных карточек (--z-over-page) */
  level?: 'sheet' | 'modal' | 'over'
  /** шкурка окна; по умолчанию — шкурка экрана, из которого окно открыли */
  skin?: string
  className?: string
  bodyClassName?: string
  children: ReactNode
}

/** открытые окна кита по порядку: Escape — только верхнему */
const stack: object[] = []

export function Modal({
  open,
  onClose,
  onEscape,
  title,
  label,
  icon,
  sub,
  actions,
  head,
  bare,
  size = 'md',
  footer,
  sticky,
  busy,
  closeLabel,
  flush,
  as = 'div',
  level = 'modal',
  skin,
  className,
  bodyClassName,
  children,
  ...rest
}: ModalProps) {
  const box = useRef<HTMLElement>(null)
  const titleId = useId()
  const [from, setFrom] = useState<string>()
  const [me] = useState(() => ({}))
  useLayoutEffect(() => {
    if (open) setFrom(skinAt(document.activeElement))
  }, [open])
  useEffect(() => {
    if (!open) return
    stack.push(me)
    return () => void stack.splice(stack.indexOf(me), 1)
  }, [open, me])
  useFocusTrap(box, open)
  useKeybinding(
    'dialog.close',
    () => {
      if (stack[stack.length - 1] === me && !busy) (onEscape ?? onClose)()
    },
    open,
  )
  useEffect(() => (open ? lockScroll() : undefined), [open])
  if (!open) return null
  const Box = as
  const titled = title != null && !head
  return createPortal(
    <div
      className={cx('ui-modal-layer', size === 'drawer' && 'ui-modal-layer--drawer', level !== 'modal' && `ui-modal-layer--${level}`)}
      data-skin={skin ?? from}
      onPointerDown={(e) => {
        if (!sticky && !busy && e.target === e.currentTarget) onClose()
      }}
    >
      <Box
        {...rest}
        ref={box as never}
        className={cx('ui-modal', size !== 'md' && `ui-modal--${size}`, bare && 'ui-modal--bare', className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titled ? titleId : undefined}
        aria-label={titled ? undefined : label}
        tabIndex={-1}
        data-scroll-lock-allow
      >
        {bare ? (
          <CloseButton className="ui-modal-x" onClick={onClose} disabled={busy} label={closeLabel} />
        ) : (
          <header className="ui-modal-head">
            {icon && <span className="ui-modal-icon">{icon}</span>}
            {head ??
              (title != null && (
                <div className="ui-modal-titles">
                  <h2 id={titleId}>{title}</h2>
                  {sub && <p>{sub}</p>}
                </div>
              ))}
            {actions}
            <CloseButton onClick={onClose} disabled={busy} label={closeLabel} />
          </header>
        )}
        <div className={cx('ui-modal-body', flush && 'ui-modal-body--flush', bodyClassName)}>{children}</div>
        {footer && <footer className="ui-modal-foot">{footer}</footer>}
      </Box>
    </div>,
    document.body,
  )
}
