/**
 * Удобства стола одним узлом: действия палитры Ctrl+K, статьи для чтения,
 * листы героев в отдельных окнах и свежие сообщения ленты у игрока.
 */
import { useEffect } from 'react'
import { PopOutWindow, PopoutNotice } from '../../popout/PopOutWindow'
import { closeAllPopouts, usePopouts } from '../../popout/store'
import { ArticlePopouts, ArticleReader } from '../article/ArticleView'
import { RoomCommands } from '../palette/RoomCommands'
import { RoomHero } from '../RoomCharacter'
import { useRoom } from '../RoomProvider'
import { FeedToasts } from '../table/FeedToasts'

/** Листы героев в отдельных окнах: живут, пока открыта комната, а не только лист */
function SheetPopouts() {
  const { data } = useRoom()
  const list = usePopouts().filter((e) => e.kind === 'sheet' && data?.characters.some((c) => c.id === e.id))
  return (
    <>
      {list.map((e) => (
        <PopOutWindow key={e.key} entry={e}>
          <div className="po-sheet">
            <RoomHero characterId={e.id} inWindow />
          </div>
        </PopOutWindow>
      ))}
    </>
  )
}

export function RoomUx() {
  const { isDm } = useRoom()
  // ушли из комнаты — окна закрываются
  useEffect(() => () => closeAllPopouts(), [])
  return (
    <>
      <RoomCommands />
      {!isDm && <FeedToasts />}
      <SheetPopouts />
      {/* у мастера статьи живут в ширме, рядом с его кодексом */}
      {!isDm && <ArticlePopouts />}
      {!isDm && <ArticleReader />}
      <PopoutNotice />
    </>
  )
}
