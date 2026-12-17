/**
 * Сверка обсуждения (reviews/Reviews.tsx, Stars, CommentParts, CommentItem) на двух версиях кода: деталь черты /feats/:id
 * (оценки и обсуждение), пост /posts/:id (только обсуждение), каталог /feats (RatingMark в карточках), обсуждение без
 * сервера (404 — панели нет). Обсуждение подставное: ответы /reviews и все записи (оценка, комментарий, правка, «нравится»,
 * жалоба, удаление) скрипт отдаёт сам через page.route — в прод ничего не уходит (pagelib и так обрывает записи).
 * Ветки: средняя и раскладка, своя оценка и наведение, снять оценку, ответы (первые и «показать ещё»), удалённый,
 * скрытый модерацией, изменённый, свой; сортировка, «ещё комментарии», ответ, правка (Escape, сохранить), жалоба,
 * удалить (confirm «нет»), ошибки 401/404/409/429 и их закрытие, счётчик длинного текста, Ctrl+Enter. Гость, игрок, админ.
 * Общая часть — pagelib.mjs (кэш ответов, обрыв записей, снимок DOM).
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/reviewcheck.mjs <старый> <новый>
 */
import { me, runCheck, T } from './pagelib.mjs'

const FEAT = '52dab38d-1974-404c-8e30-7f5bd858431c'
const POST = '3f6ab8ff-7877-451d-a705-e63c9cbcbd5d'
const ME = '11111111-1111-4111-8111-111111111111'

const user = (n, extra = {}) => ({ id: `u${n}`, nickname: `user${n}`, display_name: `Игрок ${n} Тестов`, avatar_url: null, ...extra })
const comment = (id, extra = {}) => ({
  id,
  entity: 'feats',
  entity_id: FEAT,
  reply_to: null,
  text: `Комментарий ${id}: Огненный шар и Скрытность.`,
  created_at: '2026-01-02T10:00:00',
  edited_at: null,
  user: user(id.length),
  rating: null,
  likes: 0,
  liked_by_me: false,
  is_mine: false,
  deleted: false,
  ...extra,
})
const reply = (id, parent, extra = {}) => comment(id, { reply_to: parent, text: `Ответ ${id}`, ...extra })
const SUMMARY = { average: 3.7, count: 7, histogram: { 1: 1, 2: 0, 3: 2, 4: 1, 5: 3 }, mine: null }
const ALL = [
  comment('c1', {
    rating: 5,
    likes: 3,
    liked_by_me: true,
    replies: [reply('r1', 'c1'), reply('r2', 'c1', { is_mine: true, user: user(9, { id: ME, nickname: 'stend' }) }), reply('r3', 'c1', { deleted: true })],
    replies_total: 5,
  }),
  comment('c2', {
    is_mine: true,
    edited_at: '2026-01-03T10:00:00',
    user: user(9, { id: ME, nickname: 'stend', avatar_url: '/media/x.png#vantage=face:0.5,0.5,0.5,hex' }),
  }),
  comment('c3', { hidden: true, text: 'Скрытый модерацией' }),
  comment('c4', { deleted: true }),
  comment('c5', { rating: 2, user: user(5, { nickname: null }) }),
  ...Array.from({ length: 22 }, (_, i) => comment(`d${i}`, { likes: i % 3, rating: (i % 5) + 1 })),
]
const THREAD = [reply('r1', 'c1'), reply('r2', 'c1'), reply('r3', 'c1', { deleted: true }), reply('r4', 'c1'), reply('r5', 'c1', { hidden: true })]

const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })

// обсуждение подставное; errs — какие записи отвечают ошибкой (метод:путь → статус)
async function fakeReviews(page, { mine = null, errs = {}, off = false } = {}) {
  const state = { summary: { ...SUMMARY, mine } }
  await page.route(/\/api\/(feats|posts)\/[^/]+\/(reviews|rating|comments)/, (r) => {
    const req = r.request()
    const u = new URL(req.url())
    if (off) return r.fulfill(json({ detail: 'нет' }, 404))
    const err = errs[`${req.method()}:${u.pathname.split('/').pop()}`]
    if (err) return r.fulfill(json({ detail: 'ошибка ' + err }, err))
    if (req.method() === 'GET') {
      if (u.searchParams.get('reply_to')) return r.fulfill(json({ summary: state.summary, total: THREAD.length, items: THREAD }))
      const items = u.searchParams.get('sort') === 'top' ? [...ALL].sort((a, b) => b.likes - a.likes) : ALL
      return r.fulfill(json({ summary: state.summary, total: ALL.length, items: items.slice(0, Number(u.searchParams.get('limit') ?? 20)) }))
    }
    if (req.method() === 'PUT') {
      state.summary = { ...state.summary, mine: JSON.parse(req.postData()).value, count: 8 }
      return r.fulfill(json(state.summary))
    }
    if (req.method() === 'DELETE') {
      state.summary = { ...state.summary, mine: null, count: 7 }
      return r.fulfill(json(state.summary))
    }
    if (req.method() === 'POST') return r.fulfill(json(comment('new', { text: JSON.parse(req.postData()).text, is_mine: true })))
    return r.abort()
  })
  await page.route(/\/api\/comments\//, (r) => {
    const req = r.request()
    const u = new URL(req.url())
    const err = errs[`${req.method()}:${u.pathname.split('/').pop()}`]
    if (err) return r.fulfill(json({ detail: 'ошибка ' + err }, err))
    if (u.pathname.endsWith('/like')) return r.fulfill(json({ id: 'x', likes: 7, liked_by_me: true }))
    if (u.pathname.endsWith('/report')) return r.fulfill(json({ ok: true }))
    if (req.method() === 'PATCH') return r.fulfill(json(comment('c2', { text: JSON.parse(req.postData()).text, is_mine: true })))
    if (req.method() === 'DELETE') return r.fulfill({ status: 204, body: '' })
    return r.abort()
  })
}

const rv = (page) => page.locator('section.rv')
const item = (page, i) => rv(page).locator('.rv-list > .rv-item').nth(i)

const guest = async ({ page, go, step }) => {
  await fakeReviews(page)
  await go(`/feats/${FEAT}`, 'черта')
  await step('к обсуждению', () => rv(page).scrollIntoViewIfNeeded(T))
  await step('лучшие', () => rv(page).locator('.rv-sort button').nth(1).click(T))
  await step('новые', () => rv(page).locator('.rv-sort button').nth(0).click(T))
  await step('ещё комментарии', () => rv(page).locator('.rv-more').click(T))
  await step('ветка: показать ещё', () => rv(page).locator('.rv-thread').first().click(T))
  await step('нравится гостем', () => item(page, 4).locator('.rv-like').click(T), 1500)
  await go('/feats', 'каталог с оценками')
}

const player = async ({ page, go, step }) => {
  await fakeReviews(page, { errs: { 'POST:like': 429, 'POST:report': 404 } })
  await go(`/feats/${FEAT}`, 'черта')
  await step('наведение на звезду', () => rv(page).locator('.rv-mine .rv-stars button').nth(2).focus(T))
  await step('оценить 4', () => rv(page).locator('.rv-mine .rv-stars button').nth(3).click(T))
  await step('убрать оценку', () => rv(page).locator('.rv-mine .rv-link').click(T))
  await step('комментарий: ввод', () => rv(page).locator('.rv-new textarea').fill('Хорошая черта', T))
  await step('комментарий: длинный', () => rv(page).locator('.rv-new textarea').fill('я'.repeat(1800), T))
  await step('комментарий: слишком длинный', () => rv(page).locator('.rv-new textarea').fill('я'.repeat(2100), T))
  await step('комментарий: снова', () => rv(page).locator('.rv-new textarea').fill('Отличная черта', T))
  await step('комментарий: Ctrl+Enter', () => rv(page).locator('.rv-new textarea').press('Control+Enter', T), 1200)
  await step('комментарий: кнопкой', async () => {
    await rv(page).locator('.rv-new textarea').fill('Ещё один', T)
    await rv(page).locator('.rv-new .rv-send').click(T)
  })
  await step('нравится: ошибка 429', () => item(page, 0).locator('.rv-like').first().click(T))
  await step('закрыть ошибку', () => rv(page).locator('.rv-error button').click(T))
  await step('ответить', () => item(page, 0).locator('.rv-actions').first().locator('button').nth(1).click(T))
  await step('ответ: ввод', () => item(page, 0).locator('.rv-compose textarea').fill('Согласен', T))
  await step('ответ: отправить', () => item(page, 0).locator('.rv-compose .rv-send').click(T), 1200)
  await step('ответить на ответ', () => item(page, 0).locator('.rv-replies .rv-item').first().locator('.rv-actions button').nth(1).click(T))
  await step('ответ на ответ: отмена', () => item(page, 0).locator('.rv-replies .rv-compose .rv-ghost').click(T))
  await step('изменить свой', () => item(page, 1).locator('.rv-actions button', { hasText: 'Изменить' }).click(T))
  await step('правка: Escape', () => item(page, 1).locator('.rv-compose textarea').press('Escape', T))
  await step('изменить снова', () => item(page, 1).locator('.rv-actions button', { hasText: 'Изменить' }).click(T))
  await step('правка: сохранить', async () => {
    await item(page, 1).locator('.rv-compose textarea').fill('Исправлено', T)
    await item(page, 1).locator('.rv-compose .rv-send').click(T)
  })
  await step('удалить свой (нет)', () => item(page, 1).locator('.rv-actions .is-danger').click(T))
  await step('пожаловаться', () => item(page, 4).locator('.rv-report-btn').click(T))
  await step('жалоба: причина', () => item(page, 4).locator('.rv-report input').fill('спам', T))
  await step('жалоба: отправить (404)', () => item(page, 4).locator('.rv-report .rv-send').click(T))
  await step('жалоба: отмена', () => item(page, 4).locator('.rv-report .rv-ghost').click(T))
  await step('нравится другому', () => item(page, 4).locator('.rv-like').first().click(T))
  await go(`/posts/${POST}`, 'пост: только обсуждение')
}

const reporter = async ({ page, go, step }) => {
  await fakeReviews(page, { mine: 3, errs: { 'PUT:rating': 401, 'PATCH:c2': 409 } })
  await go(`/feats/${FEAT}`, 'своя оценка 3')
  await step('жалоба', async () => {
    await item(page, 4).locator('.rv-report-btn').click(T)
    await item(page, 4).locator('.rv-report input').fill('оскорбление', T)
    await item(page, 4).locator('.rv-report .rv-send').click(T)
  })
  await step('ветка', () => rv(page).locator('.rv-thread').first().click(T))
  await step('правка: 409', async () => {
    await item(page, 1).locator('.rv-actions button', { hasText: 'Изменить' }).click(T)
    await item(page, 1).locator('.rv-compose .rv-send').click(T)
  })
  // 401 разлогинивает клиент — последним шагом
  await step('оценить: 401', () => rv(page).locator('.rv-mine .rv-stars button').nth(4).click(T))
}

const admin = async ({ page, go, step }) => {
  await fakeReviews(page)
  await go(`/feats/${FEAT}`, 'админ')
  await step('удалить чужой (нет)', () => item(page, 4).locator('.rv-actions .is-danger').click(T))
}

const off = async ({ page, go }) => {
  await fakeReviews(page, { off: true })
  await go(`/feats/${FEAT}`, 'без обсуждения')
}

// у части черт в каталоге — оценки (RatingMark)
const patch = (path, body) => {
  if (path === '/api/feats' && Array.isArray(body?.items))
    return { ...body, items: body.items.map((x, i) => (i % 3 === 0 ? { ...x, rating: { average: 3 + (i % 20) / 10, count: i + 1 } } : x)) }
}

await runCheck({
  patch,
  runs: [
    { name: 'гость', steps: guest },
    { name: 'игрок', user: me(ME), steps: player },
    { name: 'ошибки', user: me(ME), steps: reporter },
    { name: 'админ', user: me('22222222-2222-4222-8222-222222222222', 'admin'), steps: admin },
    { name: 'нет обсуждения', steps: off },
  ],
})
