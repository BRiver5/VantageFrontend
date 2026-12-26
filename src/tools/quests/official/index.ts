/** Список официальных кампаний: карточки грузятся сразу, сам сюжет — когда кампанию открыли */
import type { QuestCampaign } from '../../../api/questCampaigns'
import { buildOfficial, type OfficialSource } from './build'

export interface OfficialInfo {
  id: string
  label: string
  about: string
  levels: [number, number]
  acts: number
  /** запись книги на сайте */
  book: string
  load: () => Promise<{ default: OfficialSource }>
  /** ещё в кратком виде: видна только в разработке */
  draft?: true
}

export const OFFICIAL: OfficialInfo[] = [
  {
    id: 'strahd',
    label: 'Проклятие Страда',
    about: 'Туман уводит героев в долину, откуда нет дороги назад. Хозяин долины знает их по именам и зовёт на ужин.',
    levels: [1, 10],
    acts: 11,
    book: 'f30e3d07-baa1-47ed-9392-90ee57f85d13',
    load: () => import('./strahd'),
  },
  {
    id: 'tomb',
    label: 'Гробница Аннигиляции',
    about: 'Мёртвых больше нельзя вернуть, а те, кого возвращали раньше, медленно гниют. След ведёт в джунгли Чульта.',
    levels: [1, 11],
    acts: 7,
    book: '0138ec81-8292-4b27-b455-4909b6013a6f',
    load: () => import('./tomb'),
    draft: true,
  },
  {
    id: 'phandelver',
    label: 'Затерянные рудники Фанделвера',
    about: 'Простая работа, довезти телегу до городка. На дороге лежат две мёртвые лошади, и заказчика нигде нет.',
    levels: [1, 5],
    acts: 4,
    book: '5790183e-25e5-4fc6-8de0-5e6c43d71998',
    load: () => import('./phandelver'),
  },
  {
    id: 'heist',
    label: 'Уотердип: Драконий Куш',
    about: 'Где-то под городом лежат полмиллиона золотых. Дорогу к ним помнит камень, и за ним уже охотятся четверо.',
    levels: [1, 5],
    acts: 5,
    book: '8669bc2f-3a5d-4306-9e3d-1738387ab7ad',
    load: () => import('./heist'),
  },
  {
    id: 'avernus',
    label: 'Врата Балдура: Нисхождение в Авернус',
    about: 'Целый город исчез, и на его месте осталась воронка. Он висит на цепях над первым кругом Ада.',
    levels: [1, 13],
    acts: 14,
    book: 'cd81d4e2-f09e-4db4-a9fb-169211fafde4',
    load: () => import('./avernus'),
    draft: true,
  },
  {
    id: 'tiamat',
    label: 'Тирания драконов',
    about: 'Культ грабит города и собирает клад для пятиглавой богини. От сожжённого Гринеста до кратера, где драконы умирали веками.',
    levels: [1, 15],
    acts: 16,
    book: '883f50ed-5312-487f-b0b8-d841abf9f5f1',
    load: () => import('./tiamat'),
    draft: true,
  },
  {
    id: 'princes',
    label: 'Принцы Апокалипсиса',
    about: 'В долине Дессарин пропали послы. Четыре форта заняли четыре культа, а под фортами лежит город, где готовят конец света.',
    levels: [1, 13],
    acts: 10,
    book: 'aa2829df-7c0e-4edb-af04-ec8cc3e5f3d9',
    load: () => import('./princes'),
    draft: true,
  },
  {
    id: 'frost',
    label: 'Долина Ледяного Ветра: Иней Морозной Девы',
    about: 'Больше двух лет над севером не встаёт солнце. Дварфы куют чёрного дракона, а под ледником спит город волшебников.',
    levels: [1, 12],
    acts: 11,
    book: 'fd148a65-5429-4b9a-bd83-58bc9a17e099',
    load: () => import('./frost'),
    draft: true,
  },
  {
    id: 'abyss',
    label: 'Из Бездны',
    about: 'Герои сидят в клетке у дроу глубоко под землёй. Наверху ждёт солнце, а внизу по тоннелям бродят повелители демонов.',
    levels: [1, 15],
    acts: 16,
    book: 'feb12648-dc15-4bef-a9fd-dde46209fe9c',
    load: () => import('./abyss'),
    draft: true,
  },
  {
    id: 'storm',
    label: 'Гром Короля Бурь',
    about: 'Гиганты вышли из крепостей и ищут каждый своё. Их король пропал, и кто-то при дворе этому очень рад.',
    levels: [1, 11],
    acts: 15,
    book: 'a8fcd717-b77a-4128-90ee-1e3d06f72f1b',
    load: () => import('./storm'),
    draft: true,
  },
]

/** что показывает сайт: краткие кампании ждут, пока их распишут */
export const SHOWN = import.meta.env.DEV ? OFFICIAL : OFFICIAL.filter((o) => !o.draft)

export const officialOf = (id: string) => SHOWN.find((o) => o.id === id)

export const loadOfficial = (o: OfficialInfo): Promise<QuestCampaign> => o.load().then((m) => buildOfficial(m.default, o.levels, o.book))
