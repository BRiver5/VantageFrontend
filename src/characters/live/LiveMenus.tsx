/**
 * Шапка и меню живого листа. На компьютере — шапка над листом: назад, редакция, владелец,
 * видимость, сохранение, отдых и меню «Ещё действия». В HUD (телефон) те же пункты — в меню
 * HUD (HudMenu). Что доступно, решает страница: владелец, админ, лист в комнате, свой ли герой.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronLeft, Coffee, Copy, Download, GraduationCap, Link2, Loader2, Moon, PencilLine, Printer, ScrollText, WalletCards } from 'lucide-react'
import type { Character } from '../../types/character'
import type { CharacterVisibility } from '../../types/auth'
import { UserLink } from '../../users/UserLink'
import { downloadCharacterBackup } from '../backup'
import { EditionBadge } from '../EditionBadge'
import { SheetMenu } from '../SheetMenu'
import { VISIBILITY, VisibilityPicker } from '../VisibilityPicker'

/** Что можно сделать с листом из меню; флаги считает страница */
export interface LiveMenuActions {
  character: Character
  owner: boolean
  /** герой действительно мой (не просто доступен админу) */
  mine: boolean
  inRoom: boolean
  canCopy: boolean
  canEditSheet: boolean
  /** лист не «Только вы»: ссылку можно переслать */
  shared: boolean
  busy: boolean
  /** уровень 20 — нового нет */
  maxLevel: boolean
  hasSpells: boolean
  copying: boolean
  copyError: string | null
  linkCopied: boolean
  onCopyToMe: () => void
  onCopyLink: () => void
  onLevelUp: () => void
  onEdit: () => void
  onJournal: () => void
  onPrint: (what: 'print' | 'spell-cards') => void
  onVisibility: (v: CharacterVisibility) => void
}

/** Меню HUD: копия, уровень, правка, ссылка, файл, печать и видимость листа */
export function HudMenu({ a }: { a: LiveMenuActions }) {
  const { character, owner, inRoom } = a
  const shareItems = owner && !inRoom && (
    <>
      {a.shared && (
        <button type="button" className="hud-menu-item" onClick={a.onCopyLink}>
          {a.linkCopied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
          {a.linkCopied ? 'Ссылка скопирована' : 'Скопировать ссылку'}
        </button>
      )}
      {a.mine && (
        <button type="button" className="hud-menu-item" onClick={a.onCopyToMe} disabled={a.copying}>
          {a.copying ? <Loader2 className="cw-spin" aria-hidden="true" /> : <Copy aria-hidden="true" />} Сделать копию
        </button>
      )}
      <button type="button" className="hud-menu-item" onClick={() => downloadCharacterBackup(character)}>
        <Download aria-hidden="true" /> Скачать копию (файл)
      </button>
    </>
  )
  /** Печать — своя вёрстка A4 в новой вкладке, окно печати открывается само; доступна и по ссылке */
  const printItems = !inRoom && (
    <>
      <button type="button" className="hud-menu-item" onClick={() => a.onPrint('print')}>
        <Printer aria-hidden="true" /> Печать листа
      </button>
      {a.hasSpells && (
        <button type="button" className="hud-menu-item" onClick={() => a.onPrint('spell-cards')}>
          <WalletCards aria-hidden="true" /> Карточки заклинаний
        </button>
      )}
    </>
  )
  return (
    <>
      {a.canCopy && (
        <>
          <button type="button" className="hud-menu-item" onClick={a.onCopyToMe} disabled={a.copying}>
            {a.copying ? <Loader2 className="cw-spin" aria-hidden="true" /> : <Copy aria-hidden="true" />}
            Скопировать себе
          </button>
          {a.copyError && <span className="cw-save cw-save--error">{a.copyError}</span>}
        </>
      )}
      {owner && !inRoom && (
        <button type="button" className="hud-menu-item" onClick={a.onLevelUp} disabled={a.busy || a.maxLevel}>
          <GraduationCap aria-hidden="true" /> Новый уровень
        </button>
      )}
      {a.canEditSheet && (
        <button type="button" className="hud-menu-item" onClick={a.onEdit}>
          <PencilLine aria-hidden="true" /> Правка листа
        </button>
      )}
      {shareItems}
      {printItems}
      {owner && !inRoom && (
        <>
          <div className="hud-menu-vis" role="group" aria-label="Кто видит лист">
            <span>Кто видит лист</span>
            <div>
              {(Object.keys(VISIBILITY) as CharacterVisibility[]).map((v) => {
                const Icon = VISIBILITY[v].icon
                return (
                  <button
                    key={v}
                    type="button"
                    className={character.visibility === v ? 'is-on' : ''}
                    aria-pressed={character.visibility === v}
                    onClick={() => a.onVisibility(v)}
                  >
                    <Icon aria-hidden="true" /> {VISIBILITY[v].label}
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}
    </>
  )
}

/** Шапка листа на компьютере: назад, редакция и владелец, видимость, сохранение, отдых, меню */
export function LiveHeader({
  a,
  backTo,
  status,
  longRestHint,
  onShortRest,
  onLongRest,
}: {
  a: LiveMenuActions
  backTo?: { to: string; label: string }
  /** подпись сохранения (SaveBadge) */
  status: ReactNode
  longRestHint: string
  onShortRest: () => void
  onLongRest: () => void
}) {
  const { character, owner, mine, inRoom } = a
  return (
    <header className="cw-live-top">
      <span className="cw-live-nav">
        <Link to={backTo?.to ?? '/characters'} className="back-link back-link--btn">
          <ChevronLeft aria-hidden="true" /> {inRoom ? backTo?.label : 'к персонажам'}
        </Link>
      </span>
      <span className="cw-live-meta">
        <EditionBadge edition={character.edition} className="ed-badge--sheet" />
        {!mine && !inRoom && character.owner && (
          <span className="cw-owner">
            игрок{' '}
            <UserLink nickname={character.owner.nickname} className="cw-owner-name">
              {character.owner.display_name}
            </UserLink>
          </span>
        )}
        {owner && !inRoom && <VisibilityPicker value={character.visibility} onChange={a.onVisibility} />}
      </span>
      <div className="cw-live-actions">
        {status}
        {a.copyError && <span className="cw-save cw-save--error">{a.copyError}</span>}
        {owner && (
          <span className="cw-live-group" role="group" aria-label="Отдых" data-tour="sheet-rest">
            <button type="button" className="cw-mini-btn" onClick={onShortRest} disabled={a.busy} title="Кости хитов, ресурсы короткого отдыха">
              <Coffee aria-hidden="true" /> короткий отдых
            </button>
            <button type="button" className="cw-mini-btn" onClick={onLongRest} disabled={a.busy} title={`Х${longRestHint.slice(1)}`}>
              <Moon aria-hidden="true" /> продолжительный отдых
            </button>
          </span>
        )}
        <SheetMenu>
          {(close) => (
            <>
              {a.canCopy && (
                <button type="button" role="menuitem" className="cw-burger-item" onClick={a.onCopyToMe} disabled={a.copying}>
                  {a.copying ? <Loader2 className="cw-spin" aria-hidden="true" /> : <Copy aria-hidden="true" />} Скопировать себе
                </button>
              )}
              {owner && (
                <button
                  type="button"
                  role="menuitem"
                  className="cw-burger-item"
                  onClick={() => {
                    close()
                    a.onJournal()
                  }}
                >
                  <ScrollText aria-hidden="true" /> Журнал действий
                </button>
              )}
              {owner && !inRoom && (
                <button type="button" role="menuitem" className="cw-burger-item" onClick={a.onLevelUp} disabled={a.busy || a.maxLevel}>
                  <GraduationCap aria-hidden="true" /> Новый уровень
                </button>
              )}
              {owner && a.canEditSheet && (
                <button
                  type="button"
                  role="menuitem"
                  className="cw-burger-item"
                  onClick={() => {
                    close()
                    a.onEdit()
                  }}
                >
                  <PencilLine aria-hidden="true" /> Правка листа
                </button>
              )}
              {owner && !inRoom && (
                <>
                  <hr className="cw-burger-sep" />
                  {a.shared && (
                    <button type="button" role="menuitem" className="cw-burger-item" onClick={a.onCopyLink} title="Ссылка открывается и без входа">
                      {a.linkCopied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />} {a.linkCopied ? 'Ссылка скопирована' : 'Скопировать ссылку'}
                    </button>
                  )}
                  {a.mine && (
                    <button
                      type="button"
                      role="menuitem"
                      className="cw-burger-item"
                      onClick={a.onCopyToMe}
                      disabled={a.copying}
                      title="Новый герой — точная копия этого листа (только для вас)"
                    >
                      {a.copying ? <Loader2 className="cw-spin" aria-hidden="true" /> : <Copy aria-hidden="true" />} Сделать копию
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    className="cw-burger-item"
                    onClick={() => {
                      close()
                      downloadCharacterBackup(character)
                    }}
                    title="Файл-копия: восстановить можно на странице «Мои персонажи»"
                  >
                    <Download aria-hidden="true" /> Скачать копию (файл)
                  </button>
                </>
              )}
              {!inRoom && (
                <>
                  <hr className="cw-burger-sep" />
                  <button
                    type="button"
                    role="menuitem"
                    className="cw-burger-item"
                    onClick={() => {
                      close()
                      a.onPrint('print')
                    }}
                    title="Лист A4 для печати или сохранения в PDF"
                  >
                    <Printer aria-hidden="true" /> Печать листа
                  </button>
                  {a.hasSpells && (
                    <button
                      type="button"
                      role="menuitem"
                      className="cw-burger-item"
                      onClick={() => {
                        close()
                        a.onPrint('spell-cards')
                      }}
                      title="Карточки заклинаний 63 × 88 мм, по 9 на лист"
                    >
                      <WalletCards aria-hidden="true" /> Карточки заклинаний
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </SheetMenu>
      </div>
    </header>
  )
}
