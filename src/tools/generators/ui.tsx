/** Генераторы: баннер инструмента, загрузка, ошибка. */
import { useNavigate } from 'react-router-dom'
import { Loader2, RotateCcw, Star } from 'lucide-react'

import { Button, IconButton, Tabs } from '../../ui/kit'
import type { NamegenCatalog } from '../../api/namegen'
import { lastIn, titleOf, type Fav } from './state'
import { ToolArt } from './ToolArt'
import { firstName, genHref, type Place } from './tools'

export function Pending() {
  return (
    <p className="gen-wait" role="status" aria-label="Загружаем">
      <Loader2 className="gen-spin" aria-hidden="true" />
    </p>
  )
}

export function Failed({ retry, text = 'Не удалось связаться с сервером.' }: { retry: () => void; text?: string }) {
  return (
    <div className="gen-wait" role="alert">
      <p>{text}</p>
      <Button variant="flat" onClick={retry}>
        <RotateCcw aria-hidden="true" /> Повторить
      </Button>
    </div>
  )
}

/** Картина раздела с названием инструмента; здесь же режим «целиком или только названия» и избранное */
export function Banner({ catalog, place, id, fav }: { catalog: NamegenCatalog; place: Place; id: string; fav: Fav }) {
  const navigate = useNavigate()
  const { tool } = place
  const names = lastIn(catalog, tool, 'names') ?? firstName(tool)
  const on = fav.isFav(id)
  const what = place.gen && place.gen.title !== tool.label ? place.gen.title : ''
  return (
    <header className="gen-banner">
      <ToolArt id={tool.art} />
      <div className="gen-banner-text">
        <h1>{tool.label}</h1>
        {what && <p>{what}</p>}
      </div>
      <div className="gen-banner-acts">
        {tool.set && names && (
          <Tabs
            inline
            label="Что создать"
            value={place.set ? 'set' : 'names'}
            options={[
              { value: 'set', label: tool.modes[0] },
              { value: 'names', label: tool.modes[1] },
            ]}
            onChange={(v) => navigate(genHref(v === 'set' ? tool.set!.id : names), { replace: true, state: { keepScroll: true } })}
          />
        )}
        <IconButton
          shape="bare"
          on={on}
          label={on ? 'Убрать из избранного' : 'В избранное'}
          title={on ? 'Убрать из избранного' : 'В избранное'}
          onClick={() => fav.toggle(id, titleOf(place) ?? tool.label)}
        >
          <Star aria-hidden="true" />
        </IconButton>
      </div>
    </header>
  )
}
