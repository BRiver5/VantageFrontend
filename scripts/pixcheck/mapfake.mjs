/**
 * Подставной вход и мир w-test для проверок редактора карты: GET, которых тут нет, идут на dev-сервер без токена,
 * запись никуда не уходит — загрузка картинок и PATCH мира отвечаются здесь.
 */
import fs from 'node:fs'
import path from 'node:path'

const NOW = '2026-01-01T00:00:00Z'
const USER = { id: 'u-test', email: 'test@example.com', nickname: 'tester', display_name: 'Тестер', avatar_url: null, bio: '', role: 'user', is_active: true, created_at: NOW, updated_at: NOW, last_login_at: null, preferences: {} }
const TYPES = { '.png': 'image/png', '.webp': 'image/webp' }

/** city — готовый город c-test или null; cityFails — () => true, когда его сохранение должно не удаться; map — карта мира или null; files — папка с её слоями; genre — жанр мира */
export async function fakeSite(ctx, { map = null, files = null, genre = null, mapImage = null, city = null, cityFails = null } = {}) {
  let data = {
    name: 'Тестовый мир',
    genre,
    pages: [{ id: 'p1', title: 'Столица', body: '', tags: [], category: 'place', parent_id: null }],
    map,
    ...(mapImage ? { map_image: mapImage } : {}),
  }
  let saved = null
  const uploads = []
  const blocked = []
  const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })
  const world = () => ({ id: 'w-test', kind: 'setting', name: 'Тестовый мир', visibility: 'private', owner_id: 'u-test', owner_name: 'Тестер', is_mine: true, created_at: NOW, updated_at: NOW, data })
  await ctx.addInitScript(`(() => {
    let s = 12345
    window.__reseed = () => (s = 12345)
    Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
    try { localStorage.setItem('vantage-access-token', 'test-token') } catch {}
  })()`)
  const cache = new Map()
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    const get = req.method() === 'GET' || req.method() === 'HEAD'
    if (u.pathname.startsWith('/media/fx-')) {
      const name = u.pathname.slice('/media/fx-'.length)
      const up = uploads.find((x) => x.url === u.pathname)
      const body = up?.body ?? (files && fs.readFileSync(path.join(files, name)))
      return route.fulfill({ status: 200, contentType: TYPES[path.extname(name)] ?? 'image/png', headers: { 'access-control-allow-origin': '*' }, body })
    }
    if (!u.pathname.startsWith('/api') && !u.pathname.startsWith('/media')) return get ? route.continue() : route.abort()
    if (!get) {
      if (u.pathname.endsWith('/media/upload')) {
        const raw = req.postDataBuffer()
        const head = raw.subarray(0, 600).toString('latin1')
        const start = raw.indexOf('\r\n\r\n') + 4
        const name = /filename="([^"]+)"/.exec(head)?.[1] ?? 'file.png'
        const end = raw.lastIndexOf('\r\n--')
        const up = { name, url: `/media/fx-${uploads.length}-${name}`, body: raw.subarray(start, end) }
        uploads.push(up)
        return route.fulfill(json({ url: up.url, filename: name, content_type: 'image/png', size: up.body.length }))
      }
      if (req.method() === 'PATCH' && u.pathname === '/api/homebrew/w-test') {
        data = JSON.parse(req.postData()).data
        saved = data
        return route.fulfill(json(world()))
      }
      // карта города: создаётся и отдаётся здесь же
      if (req.method() === 'POST' && u.pathname === '/api/homebrew/w-test/cities') {
        const b = JSON.parse(req.postData())
        city = { id: 'c-test', setting_id: 'w-test', pin_id: b.pin_id, name: b.data.name, size: b.data.size, updated_at: NOW, data: { edits: [], places: [], labels: [], ...b.data } }
        return route.fulfill(json(city))
      }
      if (req.method() === 'PUT' && city && u.pathname === '/api/homebrew/w-test/cities/c-test') {
        if (cityFails?.()) return route.fulfill(json({ detail: 'нет' }, 500))
        city = { ...city, data: JSON.parse(req.postData()).data }
        return route.fulfill(json(city))
      }
      blocked.push(req.method() + ' ' + u.pathname)
      return route.abort()
    }
    if (u.pathname === '/api/auth/me') return route.fulfill(json(USER))
    if (u.pathname === '/api/homebrew/w-test') return route.fulfill(json(world()))
    if (city && u.pathname === '/api/homebrew/w-test/cities/c-test') return route.fulfill(json(city))
    // свои коллекции выдуманного пользователя: без токена прод ответил бы 401 и разлогинил
    if (u.pathname.startsWith('/api/me/')) return route.fulfill(json({ detail: 'нет' }, 404))
    const key = u.pathname + u.search
    if (!cache.has(key)) {
      const headers = { ...req.headers() }
      delete headers.authorization
      const r = await route.fetch({ headers }).catch(() => null)
      if (!r) return route.abort()
      cache.set(key, { status: r.status() === 401 ? 404 : r.status(), headers: r.headers(), body: await r.body() })
    }
    return route.fulfill(cache.get(key))
  })
  return { saved: () => saved, city: () => city, uploads, blocked }
}
