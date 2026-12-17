// Стенд сверки списка-каталога (scripts/pixcheck/dircheck.mjs): DirectoryList на данных в памяти.
// Полный список (папки, все действия, «Создать», свои кнопки), второй — compact без папок (renderItem, rowActions, свои значки),
// третий — поиск снаружи и скрытие пустых папок. ?confirm=1 — confirm отвечает «да». Всё, что просит список, пишется в #log.
import '../../../src/domGuard'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Star } from 'lucide-react'
import '../../../src/index.css'
import { DirectoryList } from '../../../src/ui/directory/DirectoryList'
import type { DirFolder, DirItem } from '../../../src/ui/directory/model'
import type { FolderOps } from '../../../src/ui/directory/types'
import { installSettings } from '../../../src/settings/apply'

installSettings()
const opt = new URLSearchParams(location.search)
if (opt.get('confirm')) window.confirm = () => true

type Item = DirItem & { tag?: string }
const folder = (id: string, name: string, parentId: string | null, order: number, extra: Partial<DirFolder> = {}): DirFolder => ({
  id,
  name,
  color: null,
  parentId,
  order,
  sort: null,
  ...extra,
})
const FOLDERS: DirFolder[] = [
  folder('f1', 'Город', null, 2, { color: '#d9b45a' }),
  folder('f2', 'Таверны', 'f1', 0, { sort: 'manual' }),
  folder('f3', 'Подземелье', null, 1),
  folder('f4', 'Пустая', null, 0),
  folder('f5', 'Глубины', 'f3', 0, { sort: 'alpha' }),
  folder('f6', 'Из путей', null, 3, { virtual: true }),
]
const ITEMS: Item[] = [
  { id: 'i1', name: 'Бармен', folderId: 'f2', sortOrder: 2, tag: 'нпс' },
  { id: 'i2', name: 'Вышибала', folderId: 'f2', sortOrder: 1 },
  { id: 'i3', name: 'Арфистка', folderId: 'f2', sortOrder: 0, tag: 'нпс' },
  { id: 'i4', name: 'Стражник', folderId: 'f1', sortOrder: 0 },
  { id: 'i5', name: 'Гоблин', folderId: 'f3', sortOrder: 1 },
  { id: 'i6', name: 'Кобольд', folderId: 'f3', sortOrder: 0 },
  { id: 'i7', name: 'Дракон', folderId: 'f5', sortOrder: 0 },
  { id: 'i8', name: 'Ящер', folderId: 'f5', sortOrder: 1 },
  { id: 'i9', name: 'Заметка', folderId: null, sortOrder: 1 },
  { id: 'i10', name: 'Алтарь', folderId: null, sortOrder: 0 },
  { id: 'i11', name: 'Карта', folderId: 'f6', sortOrder: 0 },
]

const logEl = () => document.getElementById('log')!
const log = (...a: unknown[]) => {
  logEl().textContent += JSON.stringify(a) + '\n'
}

function Full() {
  const [folders, setFolders] = useState(FOLDERS)
  const [items, setItems] = useState(ITEMS)
  const [selected, setSelected] = useState<string | null>(opt.get('sel'))
  const [n, setN] = useState(0)
  const ops: FolderOps = {
    createFolder: async (parentId, name) => {
      const id = `nf${n}`
      setN(n + 1)
      log('createFolder', parentId, name)
      setFolders((f) => [...f, folder(id, name, parentId, 9)])
      return id
    },
    patchFolder: async (id, patch) => {
      log('patchFolder', id, patch)
      if (opt.get('fail')) throw new Error('Сервер недоступен')
      setFolders((f) => f.map((x) => (x.id === id ? { ...x, ...patch } : x)))
    },
    deleteFolder: async (id) => {
      log('deleteFolder', id)
      setFolders((f) => f.filter((x) => x.id !== id).map((x) => (x.parentId === id ? { ...x, parentId: f.find((y) => y.id === id)?.parentId ?? null } : x)))
    },
    move: async (req) => {
      log('move', req)
      setItems((list) =>
        list.map((x) => ({
          ...x,
          folderId: req.itemIds.includes(x.id) ? req.targetId : x.folderId,
          sortOrder: req.order?.includes(x.id) ? req.order.indexOf(x.id) : x.sortOrder,
        })),
      )
      setFolders((list) =>
        list.map((x) => ({
          ...x,
          parentId: req.folderIds.includes(x.id) ? req.targetId : x.parentId,
          order: req.order?.includes(x.id) ? req.order.indexOf(x.id) : x.order,
        })),
      )
    },
  }
  return (
    <DirectoryList<Item>
      listId="dl-full"
      label="Полный список"
      items={items}
      folders={folders}
      ops={ops}
      selectedId={selected}
      actions={{
        open: (it) => (log('open', it.id), setSelected(it.id)),
        rename: async (it, name) => (log('rename', it.id, name), setItems((l) => l.map((x) => (x.id === it.id ? { ...x, name } : x)))),
        duplicate: async (it) => (log('duplicate', it.id), setItems((l) => [...l, { ...it, id: it.id + 'c', name: it.name + ' (копия)' }])),
        exportJson: (it) => (log('export', it.id), { id: it.id }),
        remove: async (it) => (log('remove', it.id), setItems((l) => l.filter((x) => x.id !== it.id))),
        extra: (it) => [
          { id: 'table', label: 'На стол', run: () => log('extra', it.id) },
          { id: 'off', label: 'Нельзя', disabled: true, run: () => log('off', it.id) },
          { id: 'bad', label: 'Опасно', danger: true, run: () => log('bad', it.id) },
        ],
      }}
      onCreate={(f) => log('create', f)}
      createLabel="Запись"
      toolbar={<button type="button">Своя</button>}
      onItemDragStart={(it) => log('dragstart', it.id)}
      onItemDragEnd={(it, _e, p) => log('dragend', it.id, !!p)}
      empty={<p>Пусто</p>}
      className="dl-full"
    />
  )
}

function Compact() {
  return (
    <DirectoryList<Item>
      listId="dl-compact"
      label="Второй список"
      items={ITEMS.slice(0, 5)}
      folders={[]}
      ops={null}
      actions={{ open: (it) => log('open2', it.id) }}
      compact
      renderItem={(it) => <span className="dl-render">{it.name.toUpperCase()}</span>}
      rowActions={(it) => (
        <button type="button" onClick={() => log('row', it.id)}>
          ★
        </button>
      )}
      icon={() => <Star />}
    />
  )
}

function Outside() {
  const [q, setQ] = useState('')
  return (
    <>
      <button type="button" className="dl-tag" onClick={() => setQ('#нпс')}>
        #нпс
      </button>
      <DirectoryList<Item>
        listId="dl-outside"
        label="Третий список"
        items={ITEMS}
        folders={FOLDERS}
        ops={null}
        actions={{}}
        query={q}
        onQueryChange={setQ}
        match={(it, query) => (query.startsWith('#') ? it.tag === query.slice(1) : it.name.toLowerCase().includes(query.toLowerCase()))}
        hideEmptyFolders
        defaultSort="manual"
        searchPlaceholder="Поиск или #тег"
        createInHeader={false}
        onCreate={(f) => log('create3', f)}
        createActive
        empty={<p>Совсем пусто</p>}
      />
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <div style={{ display: 'flex', gap: 24, padding: 16 }}>
      <div style={{ width: 340 }}>
        <Full />
      </div>
      <div style={{ width: 300 }}>
        <Compact />
      </div>
      <div style={{ width: 300 }}>
        <Outside />
      </div>
    </div>
    <pre id="log" />
  </BrowserRouter>,
)
