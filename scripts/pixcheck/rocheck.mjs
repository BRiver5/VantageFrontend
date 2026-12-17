/**
 * Сверка частей комнаты на двух версиях кода: стенд scripts/pixcheck/ro-harness рисует компонент в настоящем
 * RoomProvider; снимок комнаты подставляется здесь, сокет комнаты поддельный (как в atcheck). Справочники и каталог —
 * GET из прода через общий кэш; все не-GET обрываются, кроме отмеченных в сценарии (они записываются и отвечаются здесь).
 *
 * Состояние — разметка body (с порталами), журнал стенда (#log), последний Markdown (#md) и тела не-GET запросов.
 * Сценарии (?c=):
 *   live — живой редактор заметки: каждый пункт меню «/» (фильтр, стрелки, Esc), окна выбора страницы и каталога,
 *          «[[» со старой и новой страницей, всплывающее меню выделения и ссылка, Enter в конце тайны, вставка и
 *          перетаскивание разметки, щелчок по ссылке и раскрытие тайны.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> CHROME=<путь к Chrome> node scripts/pixcheck/rocheck.mjs <старый> <новый> [сценарий…]
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [OLD, NEW, ...ONLY] = process.argv.slice(2)

const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })
const user = (id) => ({
  id,
  email: id + '@example.com',
  nickname: id,
  display_name: id,
  avatar_url: null,
  bio: '',
  role: 'user',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  last_login_at: null,
  preferences: {},
})
const baseState = (dm) => ({
  seq: 5,
  room: {
    id: 'r1',
    name: 'Комната',
    description: '',
    cover_url: null,
    dm_id: 'u-dm',
    status: 'active',
    settings: {},
    seq: 5,
    active_combat_id: null,
    active_map_id: null,
    audio: {},
  },
  me: { user_id: dm ? 'u-dm' : 'u-pl', role: dm ? 'dm' : 'player', room_character_id: dm ? null : 'c1' },
  members: [],
  characters: [],
  table: [],
  creatures: [],
  combat: null,
  online: [],
})
const INIT = `(() => {
  let s = 12345
  Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
  try { localStorage.setItem('vantage-access-token', 'test-token') } catch {}
  const Real = window.WebSocket
  class FakeWS {
    constructor(url) { this.url = url; this.readyState = 0; window.__ws = this; setTimeout(() => { this.readyState = 1; this.onopen && this.onopen({}) }, 5) }
    reply(m) { setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify(m) }), 5) }
    send(s) {
      const m = JSON.parse(s)
      if (m.type === 'auth') return this.reply({ type: 'hello', seq: 5, role: 'x', user_id: 'x' })
      if (m.type === 'sync') return this.reply({ type: 'sync.done', seq: 5, has_more: false })
      if (m.type === 'ping') return this.reply({ type: 'pong' })
    }
    close() { this.readyState = 3 }
  }
  window.__emit = (m) => window.__ws && window.__ws.onmessage && window.__ws.onmessage({ data: JSON.stringify({ v: 1, ...m }) })
  FakeWS.CONNECTING = 0; FakeWS.OPEN = 1; FakeWS.CLOSING = 2; FakeWS.CLOSED = 3
  window.WebSocket = function (url, p) { return String(url).includes('/rooms/') ? new FakeWS(url) : new Real(url, p) }
  Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 })
})()`
const cache = new Map()
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=metal', '--disable-accelerated-2d-canvas'],
})

const rolled = (total, faces = [total]) => ({
  expression: '1d20',
  dice: [{ sides: 20, sign: 1, rolls: faces }],
  modifier: 0,
  total,
  mode: null,
  discarded_total: null,
})
const heroCard = {
  id: 'c1',
  name: 'Герой',
  avatar_url: null,
  user_id: 'u-pl',
  level: 3,
  hp: { current: 9, max: 12, temp: 0 },
  ac: 14,
  conditions: [],
  effects: [],
  effect_codes: [],
  passive_perception: 13,
  passive_insight: 11,
  passive_investigation: null,
}
const allyCard = {
  ...heroCard,
  id: 'c2',
  name: 'Союзник',
  user_id: 'u-al',
  level: 7,
  hp: { current: 2, max: 40, temp: 5 },
  effects: ['Отравлен', 'Своё'],
  effect_codes: ['poisoned', null],
  passive_perception: 9,
}
const gob = { id: 'cr1', name: 'Гоблин', hp: { current: 7, max: 7 }, conditions: [], revealed: true, snapshot: {}, actions: [] }
const ogre = { id: 'cr2', name: 'Огр', hp: { current: 59, max: 59 }, conditions: [], revealed: true, snapshot: { size: 'Large' }, actions: [] }
const unit = (id, kind, ref, side, slot, extra) => ({
  id,
  kind,
  ref_id: ref,
  side,
  slot,
  initiative: 10 + slot,
  initiative_bonus: 0,
  defeated: false,
  hidden: false,
  ...extra,
})
const battleState = ({ dm, status = 'active', current = 'cb-hero' }) => ({
  ...baseState(dm),
  room: { ...baseState(dm).room, active_combat_id: 'cb1' },
  characters: [heroCard, allyCard],
  creatures: [gob, ogre],
  combat: {
    id: 'cb1',
    status,
    round: 2,
    revision: 1,
    map_id: null,
    current_combatant_id: status === 'setup' ? null : current,
    combatants: [
      unit('cb-hero', 'character', 'c1', 'party', 0, { card: heroCard, initiative: status === 'setup' ? null : 15 }),
      unit('cb-ally', 'character', 'c2', 'party', 1, { card: allyCard }),
      unit('cb-gob', 'creature', 'cr1', 'enemies', 0, { creature: gob }),
      unit('cb-ogre', 'creature', 'cr2', 'enemies', 1, { creature: ogre, surprised: true }),
    ],
  },
})
const okCombat = (p) => (p.startsWith('/api/rooms/r1/combat') ? json({}) : null)
// кости не катаем: без анимации playForcedRoll сцена идёт сразу к итогу
const HIDDEN = `Object.defineProperty(document, 'visibilityState', { get: () => 'hidden' })
document.addEventListener('DOMContentLoaded', () => document.documentElement.setAttribute('data-room', ''))`

async function battleSteps(page, snap, { dm, player }) {
  let seq = 5
  const emit = (type, payload) => page.evaluate(([m]) => window.__emit(m), [{ seq: ++seq, type, payload }])
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const tryClick = async (loc, label) => {
    if (!(await loc.count())) return snap(label + ': нет')
    const ok = await loc
      .first()
      .click({ timeout: 5000 })
      .then(() => true)
      .catch(() => false)
    await snap(label + (ok ? '' : ': не нажать'))
  }
  await snap('открыта', 1500)
  // фигура без команды — карточка
  await page.locator('.bt-row.is-enemies .bt-fig-hit').first().click()
  await snap('карточка существа', 1500)
  await page.keyboard.press('Escape')
  await snap('карточка закрыта')
  await page.locator('.bt-row.is-party .bt-fig-hit').first().click()
  await snap('карточка героя', 1500)
  await page.keyboard.press('Escape')
  await snap('карточка героя закрыта', 1000)
  // команды и цели
  for (const cmd of ['Атака', 'Реакция', 'Магия', 'Другое']) {
    const b = page.locator('.bt-cmds button').filter({ hasText: cmd })
    if (!(await b.count())) continue
    await b.first().click()
    await snap(cmd, 1200)
    await page.locator('.bt-row.is-enemies .bt-fig-hit').nth(0).click()
    await page.locator('.bt-row.is-enemies .bt-fig-hit').nth(1).click()
    await snap(cmd + ': две цели', 800)
    await page.locator('.bt-row.is-enemies .bt-fig-hit').nth(0).click()
    await snap(cmd + ': цель снята')
    await b.first().click()
    await snap(cmd + ': закрыта')
  }
  // события боя: удар с попаданием, промах, лечение, спасбросок, эффект
  const hero = 'cb-hero'
  await emit('combat.action', {
    action_id: 'a1',
    actor_combatant_id: hero,
    kind: 'attack',
    label: 'Меч',
    secret: false,
    targets: [
      {
        combatant_id: 'cb-gob',
        hit: true,
        crit: false,
        saved: false,
        attack: rolled(17),
        save: null,
        damage: [{ roll: rolled(6), type: 'slashing', amount: 6 }],
        healed: null,
        effect: null,
        creature: { ...gob, hp: { current: 1, max: 7 } },
      },
      {
        combatant_id: 'cb-ogre',
        hit: false,
        crit: false,
        saved: false,
        attack: rolled(5),
        save: null,
        damage: [{ roll: rolled(4), type: 'slashing' }],
        healed: null,
        effect: null,
      },
    ],
  })
  await snap('удар: сразу', 150, true)
  await snap('удар: потом', 3000)
  await emit('combat.action', {
    action_id: 'a2',
    actor_combatant_id: 'cb-ally',
    kind: 'spell',
    label: 'Заклинание',
    secret: false,
    targets: [
      {
        combatant_id: 'cb-gob',
        hit: false,
        crit: true,
        saved: false,
        attack: null,
        save: rolled(4),
        damage: [{ roll: rolled(9), type: 'fire', taken: 9 }],
        healed: null,
        effect: 'Горит',
        creature: { ...gob, hp: { current: 0, max: 7 } },
      },
      {
        combatant_id: hero,
        hit: false,
        crit: false,
        saved: false,
        attack: null,
        save: null,
        damage: [],
        healed: 3,
        effect: null,
        card: { ...heroCard, hp: { current: 12, max: 12, temp: 0 } },
      },
      { combatant_id: 'cb-ogre', hit: false, crit: false, saved: true, attack: null, save: rolled(18), damage: [], healed: null, effect: null },
    ],
  })
  await snap('заклинание: сразу', 150, true)
  await snap('заклинание: потом', 3000)
  await emit('combat.action', { action_id: 'a3', actor_combatant_id: 'cb-ogre', kind: 'attack', label: 'Тайно', secret: true, targets: [] })
  await snap('тайное действие', 600)
  // концентрация
  await emit('combat.concentration_check', { combatant_id: hero, character_id: 'c1', dc: 12, damage: 9 })
  await snap('просьба о концентрации')
  await emit('combat.concentration_check', { combatant_id: 'cb-ally', character_id: 'c2', dc: 10, damage: 4 })
  await snap('две просьбы')
  await tryClick(page.locator('.bt-conc .tb-goldbtn'), 'бросить концентрацию')
  await tryClick(page.locator('.bt-conc .tb-card-x'), 'скрыть просьбу')
  await emit('combat.concentration_save', { combatant_id: hero, dc: 12, roll: rolled(14), success: true, lost: [] })
  await snap('концентрация удержана', 600)
  await emit('combat.concentration_save', { combatant_id: 'cb-ally', dc: 12, roll: rolled(3), success: false, lost: ['Щит'] })
  await snap('концентрация потеряна', 600)
  await emit('combat.save_ends', { combatant_id: 'cb-ogre', effect: 'Отравлен', roll: rolled(15), dc: 12, success: true })
  await snap('стряхивает', 600)
  await emit('combat.save_ends', { combatant_id: 'cb-gob', effect: 'Ослеплён', roll: rolled(2), dc: 12, success: false })
  await snap('всё ещё', 600)
  await emit('combat.concentration_check', { combatant_id: hero, character_id: 'c1', dc: 15, damage: 30 })
  await snap('просьба снова')
  await snap('всё улеглось', 3000)
  // служебное мастера и ход
  if (dm) {
    await tryClick(page.getByRole('button', { name: 'Отменить последнее действие' }), 'отменить действие')
    await tryClick(page.getByRole('button', { name: 'Вернуть ход назад' }), 'ход назад')
    await tryClick(page.getByRole('button', { name: 'Добавить участников' }), 'добавить участников')
    await snap('окно добавления', 1500)
    await tryClick(page.getByRole('button', { name: 'Добавить участников' }), 'добавить: закрыть')
    page.once('dialog', (d) => d.dismiss())
    await tryClick(page.getByRole('button', { name: 'Закончить бой' }), 'закончить: нет')
    page.once('dialog', (d) => d.accept())
    await tryClick(page.getByRole('button', { name: 'Закончить бой' }), 'закончить: да')
  }
  await tryClick(page.getByRole('button', { name: 'Отложить ход' }), 'отложить ход')
  await tryClick(page.locator('.bt-endturn .bt-cmd'), 'конец хода')
  // ошибка сервера показывается
  await page.evaluate(() => (window.__fail = true))
  await tryClick(page.locator('.bt-endturn .bt-cmd'), 'конец хода: ошибка')
  await tryClick(page.locator('.bt-fig-surprise'), 'врасплох')
  const init = page.locator('input.bt-fig-init')
  if (await init.count()) {
    await init.first().fill('17')
    await init.first().press('Tab')
    await snap('инициатива вручную')
  }
  await tryClick(page.getByRole('button', { name: 'группами' }), 'группами')
  await tryClick(btn('Бросить за всех'), 'бросить за всех')
  await tryClick(page.getByRole('button', { name: 'Инициатива' }), 'инициатива')
  await tryClick(page.getByRole('button', { name: 'Начать бой' }), 'начать бой')
  await emit('combat.ended', {})
  await snap('бой окончен', 600)
  void player
}

// ширма: тайные броски и кости ловушек отвечаются по очереди, имена — подставные
function screenPost() {
  let n = 0
  return (p, req) => {
    if (p === '/api/rooms/r1/rolls') {
      n++
      const body = JSON.parse(req.postData() ?? '{}')
      if (body.character_id === 'c2' && n > 4) return json({ detail: 'нет' }, 500)
      const nat = [20, 1, 7, 12, 15, 3, 9][n % 7]
      return json({ seq: 5 + n, total: nat + n, dice: [{ sides: 20, sign: 1, rolls: [nat] }], expression: body.expression, label: body.label })
    }
    if (p === '/api/namegen/generate') {
      const body = JSON.parse(req.postData() ?? '{}')
      n++
      return n % 5 === 0
        ? json({ detail: 'нет' }, 500)
        : json({ items: Array.from({ length: body.count ?? 8 }, (_, i) => ({ text: `${body.id}-${n}-${i}` })), seed: n })
    }
    return null
  }
}
async function screenSteps(page, snap) {
  await snap('открыта', 2500)
  for (const ed of ['2014', '2024', '2014']) {
    await page.locator('.tp-edition button').filter({ hasText: ed }).click()
    await snap('редакция ' + ed)
  }
  for (const label of ['Внимательность', 'Проницательность', 'Анализ', 'Внимательность']) {
    await page.locator('.tp-secret button').filter({ hasText: label }).click()
    await snap('тайно: ' + label, 800)
  }
  const dies = page.locator('.tp-die')
  for (const i of [0, 5, 11]) {
    await dies.nth(i).click()
    await snap('кость ловушки ' + i, 600)
  }
  // имена
  await page.getByRole('button', { name: 'Ещё имена' }).click()
  await snap('ещё имена', 800)
  const name = page.locator('.tp-names-list button').first()
  if (await name.count()) {
    await name.click()
    await snap('скопировано')
    await snap('скопировано: прошло', 1500)
  }
  await page.getByLabel('Какие имена').fill('эльф')
  await snap('поиск генератора', 1500)
  const opt = page.locator('.tp-names .tp-list .tp-row').nth(1)
  if (await opt.count()) {
    await opt.click()
    await snap('другой генератор', 1500)
  }
  await page.getByLabel('Какие имена').fill('зззззз')
  await snap('ничего не нашли', 1500)
  await page.getByRole('button', { name: 'Очистить' }).click()
  await snap('очищено', 800)
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'Ещё имена' }).click()
    await snap('ещё имена ' + i, 800)
  }
  // часы
  const clockName = page.locator('.tp-screen input').filter({ hasNot: page.locator('[aria-label]') })
  void clockName
  await page.keyboard.press('Escape')
  await snap('Esc')
}

// карточка сотворения: предпросмотр собирается из тела запроса (что выбрано — то и видно)
function spellPost(p, req) {
  if (p.endsWith('/cast/preview')) {
    const b = JSON.parse(req.postData() ?? '{}')
    const ids = b.target_ids ?? []
    const plan = {
      slot_level: b.slot_level ?? null,
      pool: b.pool ?? null,
      dc: 14,
      attack_bonus: 6,
      attack: /луч|снаряд/i.test(b.spell_name) ? 'ranged_spell' : null,
      save: /шар/i.test(b.spell_name) ? { ability: 'dex', dc: 14, half_on_success: true } : null,
      damage: /шар/i.test(b.spell_name) ? [{ dice: '8d6', type: 'choice' }] : /Ведьмин/.test(b.spell_name) ? [{ dice: '1d12', type: 'lightning' }] : [],
      projectiles: /стрела|луч/i.test(b.spell_name)
        ? { count: 3, dice: /луч/i.test(b.spell_name) ? '2d6' : '1d4+1', type: 'force', attack: /луч/i.test(b.spell_name), shared_roll: false }
        : null,
      heal_dice: /Лечение/.test(b.spell_name) ? '2d8+3' : null,
      temp_hp_dice: null,
      effect: b.advantage ? { label: 'с преимуществом' } : null,
      self_effect: b.ritual ? { label: 'ритуал' } : null,
      rider_damage: b.repeat ? [{ dice: '1d6', type: 'fire' }] : [],
      max_targets: /Ведьмин/.test(b.spell_name) ? 1 : null,
      notes: b.damage_type ? 'урон: ' + b.damage_type : null,
    }
    return json({
      spell: plan,
      targets: ids.map((id, i) => ({
        combatant_id: id,
        kind: ['attack', 'save', 'auto'][i % 3],
        chance: [0.8, 0.5, 0.2][i % 3],
        ac: i % 2 ? 15 : undefined,
        high_ground: i === 2,
      })),
    })
  }
  if (p.endsWith('/cast')) return json({})
  return null
}
async function spellSteps(page, snap) {
  const pick = (id) => page.locator('#pick button[data-id="' + id + '"]').click()
  const tryDo = async (loc, label, fn = (l) => l.first().click()) => {
    if (!(await loc.count())) return snap(label + ': нет')
    const ok = await fn(loc)
      .then(() => true)
      .catch(() => false)
    await snap(label + (ok ? '' : ': не вышло'), 700)
  }
  await snap('открыта', 1500)
  await pick('cb-ogre')
  await snap('две цели', 900)
  await pick('cb-ally')
  await snap('три цели', 900)
  await tryDo(page.getByRole('button', { name: 'Больше' }), 'снаряд больше')
  await tryDo(page.getByRole('button', { name: 'Меньше' }), 'снаряд меньше')
  await tryDo(page.getByRole('button', { name: 'Больше' }).nth(1), 'снаряд второй цели')
  await pick('cb-gob')
  await snap('первая цель снята', 900)
  await tryDo(page.getByRole('radio', { name: 'холодом' }), 'вид урона')
  await tryDo(page.getByRole('radio', { name: 'Преимущество' }), 'преимущество')
  await tryDo(page.getByRole('radio', { name: 'Помеха' }), 'помеха')
  await tryDo(page.getByText('ритуалом — без ячейки'), 'ритуал')
  await tryDo(page.getByText('повтор длящегося — без ячейки'), 'повтор')
  await tryDo(page.locator('.sp-count input'), 'сколько призвать', (l) => l.fill('4'))
  await tryDo(page.getByLabel('Форма призыва'), 'форма: поиск', (l) => l.fill('волк'))
  await snap('форма: найдено', 1500)
  await tryDo(page.locator('.sp-form li button'), 'форма выбрана')
  await tryDo(page.getByRole('button', { name: 'сменить' }), 'форма сменить')
  await tryDo(page.getByText('скрыто от игроков'), 'скрыто')
  await tryDo(page.getByRole('radio', { name: /ввожу сам/ }), 'ручной режим')
  const inputs = page.locator('.sp-manual input')
  const n = await inputs.count()
  for (let i = 0; i < n; i++) await inputs.nth(i).fill(String(((i * 7) % 25) + 1))
  await snap('грани вписаны', 700)
  if (n) {
    await inputs.first().fill('')
    await snap('одна грань пуста', 700)
    await inputs.first().fill('19')
  }
  await page.evaluate(() => (window.__fail = true))
  await tryDo(page.locator('.tb-goldbtn'), 'сотворить: ошибка')
  await page.evaluate(() => (window.__fail = false))
  await tryDo(page.getByRole('radio', { name: /бросает сервер/ }), 'снова сервер')
  await tryDo(page.locator('.tb-goldbtn'), 'сотворить', (l) => l.first().click({ timeout: 5000 }))
}

/** Сценарии: { view?, dm, state?, init?, viewport?, post?(path) → ответ или null, steps(page, snap, settle) } */
const SCENARIOS = {
  live: {
    dm: true,
    // документ растёт; высокое окно — чтобы страница не прокручивалась и меню (position: fixed) не уезжало
    viewport: { width: 1200, height: 9000 },
    async steps(page, snap, settle) {
      await snap('открыта', 2500)
      const ed = page.locator('.ProseMirror')
      let typed = 0
      // курсор в конец документа: выделение DOM, ProseMirror подхватывает его сам
      const toEnd = async () => {
        await page.evaluate(() => {
          const el = document.querySelector('.ProseMirror')
          el.focus()
          const r = document.createRange()
          r.selectNodeContents(el.lastElementChild)
          r.collapse(true)
          getSelection().removeAllRanges()
          getSelection().addRange(r)
        })
        await settle(300)
        if (process.env.HEIGHTS) await snap('до ввода ' + ++typed, 0)
        await page.keyboard.press('End')
        await page.waitForTimeout(100)
      }
      // меню «/»: фильтр, стрелки, Esc
      await page.evaluate(() => document.fonts.ready)
      await toEnd()
      await page.keyboard.type(' /')
      await snap('меню /')
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('ArrowDown')
      await snap('стрелки вниз')
      await page.keyboard.press('ArrowUp')
      await page.keyboard.press('ArrowUp')
      await page.keyboard.press('ArrowUp')
      await snap('стрелка вверх по кругу')
      await page.keyboard.type('заг')
      await snap('фильтр «заг»')
      await page.keyboard.type('qqq')
      await snap('фильтр без совпадений')
      for (let i = 0; i < 6; i++) await page.keyboard.press('Backspace')
      await page.keyboard.type('чек')
      await snap('фильтр по «also»')
      await page.keyboard.press('Escape')
      await snap('Esc')
      for (let i = 0; i < 4; i++) await page.keyboard.press('Backspace')
      await toEnd()
      await page.keyboard.type(' /')
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Enter')
      await snap('Enter по третьему пункту')
      await toEnd()
      await page.keyboard.type('x /')
      await page.keyboard.press('ArrowUp')
      await page.keyboard.press('Tab')
      await snap('Tab по последнему пункту', 1500)
      await page.mouse.click(5, 5)
      await snap('щелчок мимо')
      // каждый пункт по очереди
      const n = await page
        .locator('.kb-live-menu [role="option"]')
        .count()
        .then(async () => {
          await toEnd()
          await page.keyboard.type('x /')
          const k = await page.locator('.kb-live-menu [role="option"]').count()
          await page.keyboard.press('Escape')
          return k
        })
      for (let i = 0; i < n; i++) {
        await toEnd()
        await page.keyboard.type('x /')
        await page.waitForTimeout(150)
        const opts = page.locator('.kb-live-menu [role="option"]')
        if ((await opts.count()) <= i) {
          await snap('пункт ' + i + ': меню не открылось')
          continue
        }
        const label = (await opts.nth(i).textContent()) ?? String(i)
        if (label === 'Картинка') {
          // окно выбора файла: отвечаем пустым списком — картинки нет, а фокус не уходит в системный диалог
          const [chooser] = await Promise.all([page.waitForEvent('filechooser'), opts.nth(i).click()])
          await chooser.setFiles([])
        } else await opts.nth(i).click()
        await snap('пункт ' + label, 600)
        if (label === 'Страница целиком') {
          await page.locator('.kb-picker input[type="search"]').fill('мел')
          await snap('окно страниц: поиск')
          await page.locator('.kb-picker-list button').first().click()
          await snap('страница вставлена', 800)
        } else if (label === 'Существо') {
          await page.keyboard.type('гоблин')
          await snap('каталог: поиск', 2500)
          const first = page.locator('.kb-live-menu .kb-picker-list button').first()
          if (await first.count()) await first.click()
          await snap('существо вставлено', 2000)
        } else if (label === 'Заклинание' || label === 'Из мастерской') {
          await snap('окно выбора', 1500)
          await page.keyboard.press('Escape')
          await snap('окно закрыто Esc')
        } else if (label === 'Предмет') {
          await page.mouse.click(5, 5)
          await snap('окно закрыто щелчком мимо')
        } else if (label === 'Снаряжение') {
          await ed.press('Escape').catch(() => {})
          await page
            .locator('.kb-live-menu')
            .evaluate((el) => el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })))
            .catch(() => {})
          await snap('щелчок внутри окна')
        }
        if (await page.locator('.kb-live-menu').count()) await page.mouse.click(5, 5)
      }
      // «[[»
      await toEnd()
      await page.keyboard.type('к [[мел')
      await snap('[[ поиск')
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Enter')
      await snap('[[ выбрано')
      await page.keyboard.type('и [[Новая страница')
      await snap('[[ новая')
      await page.keyboard.press('ArrowUp')
      await page.keyboard.press('Tab')
      await snap('[[ новая выбрана')
      await page.keyboard.type('[[')
      await snap('[[ пусто')
      await page.keyboard.press('Escape')
      await snap('[[ Esc')
      // выделение
      await ed.getByText('Последний абзац').first().dblclick()
      await snap('выделение')
      await page.getByRole('button', { name: 'Жирный' }).click()
      await snap('жирный')
      await page.getByRole('button', { name: 'Курсив' }).click()
      await page.getByRole('button', { name: 'Зачеркнуть' }).click()
      await snap('курсив и зачёркнутый')
      await page.getByRole('button', { name: 'Ссылка' }).click()
      await snap('ссылка')
      await page.keyboard.type('https://example.com')
      await page.keyboard.press('Enter')
      await snap('ссылка поставлена')
      await ed.getByText('Впечатление').first().dblclick()
      await page.keyboard.press('ControlOrMeta+k')
      await snap('Mod-k')
      await page.keyboard.press('Escape')
      await snap('Mod-k Esc')
      // Enter в конце тайны
      await ed.getByText('Скрыто.').first().click()
      await page.keyboard.press('End')
      await page.keyboard.press('Enter')
      await snap('тайна: новая строка')
      await page.keyboard.press('Enter')
      await snap('тайна: выход вниз')
      await page.keyboard.type('после тайны')
      await snap('после тайны')
      // вставка
      const paste = (text, html) =>
        page.evaluate(
          ([text, html]) => {
            const dt = new DataTransfer()
            dt.setData('text/plain', text)
            if (html) dt.setData('text/html', html)
            document.querySelector('.ProseMirror').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
          },
          [text, html],
        )
      await toEnd()
      await paste('## Вставка\n- а\n- б\n\n[[Злодей]] и **жирно**')
      await snap('вставка разметки', 800)
      await paste('просто строка')
      await snap('вставка текста')
      await paste('## не разметка', '<b>html</b>')
      await snap('вставка html')
      // перетаскивание
      const drop = (text, sel) =>
        page.evaluate(
          ([text, sel]) => {
            const el = document.querySelector(sel)
            const r = el.getBoundingClientRect()
            const dt = new DataTransfer()
            dt.setData('text/plain', text)
            el.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + 4, clientY: r.top + r.height / 2, bubbles: true, cancelable: true }))
          },
          [text, sel],
        )
      await drop('[[Злодей]]', '.ProseMirror h2')
      await snap('перетащена ссылка', 800)
      await drop('@Embed[page:p2]', '.ProseMirror ul')
      await snap('перетащено встраивание', 1200)
      await drop('просто текст', '.ProseMirror h2')
      await snap('перетащен текст')
      // ссылки и тайны
      await page.locator('.kb-wiki').first().click()
      await snap('щелчок по ссылке')
      const eye = page.locator('.ProseMirror [class*="secret"] button').first()
      if (await eye.count()) {
        await eye.click()
        await snap('кнопка тайны')
      }
    },
  },
  'battle-dm': {
    viewport: { width: 1400, height: 900 },
    view: 'battle',
    dm: true,
    init: HIDDEN,
    state: () => battleState({ dm: true }),
    post: okCombat,
    steps: (p, s) => battleSteps(p, s, { dm: true }),
  },
  'battle-setup': {
    viewport: { width: 1400, height: 900 },
    view: 'battle',
    dm: true,
    init: HIDDEN,
    state: () => battleState({ dm: true, status: 'setup' }),
    post: okCombat,
    steps: (p, s) => battleSteps(p, s, { dm: true }),
  },
  'battle-pl': {
    viewport: { width: 1400, height: 900 },
    view: 'battle',
    dm: false,
    init: HIDDEN,
    state: () => battleState({ dm: false, current: 'cb-gob' }),
    post: okCombat,
    steps: (p, s) => battleSteps(p, s, { player: true }),
  },
  'battle-pl-turn': {
    viewport: { width: 1400, height: 900 },
    view: 'battle',
    dm: false,
    init: HIDDEN,
    state: () => battleState({ dm: false, status: 'setup' }),
    post: okCombat,
    steps: (p, s) => battleSteps(p, s, { player: true }),
  },
  'screen-dm': {
    view: 'screen',
    dm: true,
    viewport: { width: 1600, height: 1000 },
    state: () => ({ ...battleState({ dm: true }), combat: null }),
    makePost: screenPost,
    steps: screenSteps,
  },
}
for (const sp of ['missile', 'ray', 'fireball', 'bolt', 'summon', 'heal']) {
  for (const dm of [true, false])
    SCENARIOS['spell-' + sp + (dm ? '-dm' : '')] = {
      view: 'spell&v=' + sp,
      dm,
      state: () => battleState({ dm }),
      post: spellPost,
      steps: spellSteps,
    }
}

function snapshotScript(posted) {
  // id из useId перенумерованы; тег скрипта стенда вырезан (после правки стенда Vite дописывает ?t=)
  const out = document.body.innerHTML
    .replace(/_r_[\w]+_/g, (m) => {
      const map = (window.__ids ??= new Map())
      if (!map.has(m)) map.set(m, '_id' + map.size + '_')
      return map.get(m)
    })
    .replace(/<script\b[^>]*><\/script>/g, '')
  return out + '\n' + (document.getElementById('log')?.textContent ?? '') + '\n' + posted.join('\n')
}

async function run(base, name) {
  const sc = SCENARIOS[name]
  const ctx = await browser.newContext({ viewport: sc.viewport ?? { width: 1200, height: 1400 } })
  await ctx.addInitScript(INIT)
  if (sc.init) await ctx.addInitScript(sc.init)
  const posted = []
  const post = sc.makePost ? sc.makePost() : sc.post
  let inflight = 0
  await ctx.route('**/*', async (route) => {
    inflight++
    try {
      return await handle(route)
    } finally {
      inflight--
    }
  })
  const handle = async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    if (!u.pathname.startsWith('/api') && !u.pathname.startsWith('/media')) return route.continue()
    const p = u.pathname
    if (p === '/api/auth/me') return route.fulfill(json(user(sc.dm ? 'u-dm' : 'u-pl')))
    if (p === '/api/rooms/r1/state') return route.fulfill(json(sc.state ? sc.state(sc.dm) : baseState(sc.dm)))
    if (!['GET', 'HEAD'].includes(req.method())) {
      posted.push(req.method() + ' ' + p + ' ' + (req.postData() ?? ''))
      const fail = await route
        .request()
        .frame()
        .evaluate(() => !!window.__fail)
        .catch(() => false)
      const r = fail ? json({ detail: 'Сервер недоступен' }, 503) : post?.(p, req)
      return r ? route.fulfill(r) : route.abort()
    }
    if (p.startsWith('/api/me') || p.startsWith('/api/rooms')) return route.fulfill(json({ detail: 'нет' }, 404))
    const key = p + u.search
    if (!cache.has(key)) {
      const r = await route.fetch({ headers: { ...req.headers(), authorization: '' } })
      cache.set(key, { status: r.status() === 401 ? 404 : r.status(), headers: r.headers(), body: await r.body() })
    }
    const c = cache.get(key)
    return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
  }
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const out = {}
  // снимок — когда ответы пришли (кэш прода у первой версии наполняется медленнее) и прошло ms
  const settle = async (ms) => {
    await page.waitForTimeout(ms)
    for (let i = 0; i < 300 && inflight > 0; i++) await page.waitForTimeout(50)
    if (inflight === 0) await page.waitForTimeout(300)
    // шрифты и картинки догружаются отдельно от ответов API и сдвигают строки
    await page.evaluate(() =>
      Promise.race([
        document.fonts.ready.then(() =>
          Promise.all(
            [...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => i.addEventListener('load', r) || i.addEventListener('error', r))),
          ),
        ),
        new Promise((r) => setTimeout(r, 5000)),
      ]),
    )
    await page.waitForTimeout(100)
  }
  // quick — без ожидания ответов: то, что живёт доли секунды (числа над фигурами, тряска)
  const snap = async (label, ms = 400, quick = false) => {
    if (quick) await page.waitForTimeout(ms)
    else await settle(ms)
    out[name + ': ' + label] = await page.evaluate(snapshotScript, posted)
    if (process.env.HEIGHTS)
      out[name + ': ' + label + ' высоты'] = await page.evaluate(() =>
        [...(document.querySelector('.ProseMirror')?.children ?? [])]
          .map((e, i) => i + ':' + e.tagName + '.' + e.className + ':' + e.getBoundingClientRect().height + ' ' + e.getBoundingClientRect().top)
          .join('\n'),
      )
  }
  await page.goto(base + '/scripts/pixcheck/ro-harness/index.html?c=' + (sc.view ?? name), { waitUntil: 'load', timeout: 120000 })
  // без анимаций: высота блоков и место меню не зависят от того, когда снят снимок
  await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' })
  await page.waitForTimeout(1500)
  try {
    await sc.steps(page, snap, settle)
  } catch (e) {
    out['сбой сценария'] = String(e).split('\n')[0]
    if (process.env.DEBUG) {
      console.log(String(e))
      await page.screenshot({ path: process.env.DEBUG + '-' + name + '.png' })
    }
  }
  out['ошибки ' + name] = errors.join('\n')
  await ctx.close()
  return out
}

let total = 0
let diff = 0
for (const name of ONLY.length ? ONLY : Object.keys(SCENARIOS)) {
  const A = await run(OLD, name)
  const B = await run(NEW, name)
  for (const k of Object.keys({ ...A, ...B })) {
    total++
    if (A[k] === B[k]) continue
    diff++
    const [x, y] = [A[k] ?? '', B[k] ?? '']
    let i = 0
    while (i < x.length && x[i] === y[i]) i++
    console.log('РАЗЛИЧИЕ', k, '…' + x.slice(Math.max(0, i - 80), i + 160), '\n   против …' + y.slice(Math.max(0, i - 80), i + 160))
  }
  console.log(
    name,
    'состояний',
    Object.keys(A).length,
    '| сбой:',
    A['сбой сценария'] ?? 'нет',
    '/',
    B['сбой сценария'] ?? 'нет',
    '| ошибки:',
    A['ошибки ' + name] || 'нет',
    '/',
    B['ошибки ' + name] || 'нет',
  )
  if (process.env.DUMP) {
    const fs = await import('node:fs')
    fs.writeFileSync(process.env.DUMP + '-' + name + '.json', JSON.stringify(B, null, 1))
    fs.writeFileSync(process.env.DUMP + '-' + name + '.old.json', JSON.stringify(A, null, 1))
  }
}
console.log('всего', total, 'различий', diff)
await browser.close()
