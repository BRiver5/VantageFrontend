/** Задание глазами игрока: объявление, метки и ссылка для мастера. Сюжет открывают отдельной кнопкой. */
import { Eye, Link2 } from 'lucide-react'
import type { Quest } from '../../api/quests'
import { Button } from '../../ui/kit'
import { Notice } from './Notice'
import { noticeOf, wishLabels } from './wish'

export function TagLine({ quest }: { quest: Pick<Quest, 'tags' | 'foes' | 'loot'> }) {
  const all = [...(quest.tags ?? []).map((t) => t.label), ...wishLabels(quest)]
  return all.length ? <p className="qb-tags">{all.join(' · ')}</p> : null
}

/** onShare нет — страница показывает ссылку сама (Мастерская) */
export function QuestTeaser({ quest, onOpen, onShare }: { quest: Quest; onOpen: () => void; onShare?: () => void }) {
  const meta = [
    quest.hard ? 'Сложный ваншот' : null,
    quest.terrain_label,
    `уровень ${quest.level}`,
    `героев: ${quest.size}`,
    quest.theme ? quest.theme_label : null,
    `правила ${quest.edition}`,
  ].filter(Boolean)
  return (
    <div className="qb-top">
      <Notice n={noticeOf(quest)} />
      <div className="qb-gm">
        {onShare && <h1 className="qb-title">{quest.notice.title}</h1>}
        <p className="qb-meta">{meta.join(' · ')}</p>
        <TagLine quest={quest} />
        <div className="qb-teaser-actions">
          {onShare && (
            <Button variant="frame" onClick={onShare}>
              <Link2 aria-hidden="true" /> Скопировать ссылку для мастера
            </Button>
          )}
          <Button variant="flat" onClick={onOpen}>
            <Eye aria-hidden="true" /> Открыть сюжет: спойлеры
          </Button>
        </div>
      </div>
    </div>
  )
}
