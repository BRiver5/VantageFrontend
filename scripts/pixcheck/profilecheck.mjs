/**
 * Сверка публичного профиля /u/:nickname (users/PublicProfilePage.tsx, ProfileStudio, profileLook) на двух версиях кода,
 * на данных прода. Ответы подменены, чтобы были все ветки: у cbibop — закреплённая запись, «Обо мне» с картинкой,
 * звание, записи нескольких видов (табы видов) и скрытая; у briver — герои и комментарии.
 * Гость: все вкладки, ?tab=dice, нет такого ника, пустой профиль. Владелец: «Оформить профиль» — имя, обложка и кадр,
 * цвет, звание, роли, «о себе», булавки (до предела 6), кости, «Отмена», пустое имя → ошибка, «Настроить кости».
 * Админ — ссылка на модерацию. Телефон 390.
 * Общая часть — pagelib.mjs (кэш ответов, обрыв записей, снимок DOM).
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/profilecheck.mjs <старый> <новый>
 */
import { me, runCheck, T } from './pagelib.mjs'

const CBIBOP = '6ee02d5a-daee-4036-af9d-6db98f4e044d'
const BRIVER = 'c9dfd1c7-3e7b-4039-bb23-5319312212f4'
const KINDS = ['spell', 'creature', 'item', 'race', 'book', 'quest']

const patch = (path, json) => {
  if (path === '/api/users/cbibop/homebrew' && json.items?.length) {
    const base = json.items[0]
    const extra = KINDS.flatMap((kind, i) => [
      { ...base, id: `00000000-0000-4000-8000-00000000000${i}`, kind, name: `${base.name} ${kind}`, likes: i },
      { ...base, id: `00000000-0000-4000-8000-00000000010${i}`, kind, name: `${base.name} ${kind} 2`, likes: 2 * i },
    ])
    const hidden = { ...base, id: '00000000-0000-4000-8000-000000000999', name: 'скрытая', hidden: true }
    return { ...json, items: [...json.items, ...extra, hidden], total: json.items.length + extra.length + 1 }
  }
  if (path === '/api/users/cbibop')
    return {
      ...json,
      profile: {
        ...json.profile,
        title: 'Хранитель',
        about: 'Пишу мир Элиантис.\nВожу по выходным.',
        about_image: json.profile?.cover_url ?? null,
        pinned: ['00000000-0000-4000-8000-000000000001', 'нет-такой'],
      },
    }
}

const tabs = async ({ page, step }) => {
  const n = await page.locator('.pv-tabs [role="tab"]').count()
  for (let i = 0; i < n; i++) {
    const label = await page.locator('.pv-tabs [role="tab"]').nth(i).innerText()
    await step(`вкладка ${label}`, () => page.locator('.pv-tabs [role="tab"]').nth(i).click(T), 1200)
  }
}

const guest = async (ctx) => {
  const { page, go, step } = ctx
  await go('/u/cbibop', 'cbibop')
  await step('кость в колонке', () => page.locator('.pv-die-name').click(T), 1500)
  await tabs(ctx)
  await go('/u/briver', 'briver')
  await tabs(ctx)
  await go('/u/cbibop?tab=dice', '?tab=dice')
  await go('/u/briver?tab=dice', 'briver ?tab=dice')
  await go('/u/net-takogo-nika-xyz', 'нет ника')
  await step('на главную', () => page.click('.pf-text-btn', T), 1500)
}

const studio = async ({ page, go, step }) => {
  await go('/u/cbibop', 'свой профиль')
  await step('оформить', () => page.click('.pv-own .cmty-btn', T))
  await step('имя', () => page.locator('.pv-studio label.pv-field input').nth(0).fill('Новое имя', T))
  await step('кадр обложки', () => page.locator('.pv-studio input[type="range"]').fill('20', T))
  await step('цвет', () => page.locator('.pv-swatches button').nth(3).click(T))
  await step('звание', () => page.locator('.pv-studio label.pv-field input').nth(1).fill('Летописец', T))
  await step('роль снять', () => page.locator('.pv-studio .pv-check input').nth(0).click(T))
  await step('роль поставить', () => page.locator('.pv-studio .pv-check input').nth(1).click(T))
  await step('о себе', () => page.locator('.pv-studio textarea').nth(0).fill('Коротко', T))
  await step('обо мне пусто', () => page.locator('.pv-studio textarea').nth(1).fill('', T))
  await step('убрать картинку', () => page.locator('.pv-studio .pv-pick').last().locator('.is-quiet').click(T))
  await step('убрать обложку', () => page.locator('.pv-studio .pv-pick').first().locator('.is-quiet').click(T))
  // в закреплённых уже два id (один — несуществующей записи): после четырёх булавок предел 6, остальные выключены
  for (let i = 0; i < 4; i++) await step(`булавка ${i}`, () => page.locator('.pv-pin:not(.is-on):not([disabled])').first().click(T), 300)
  await step('открепить', () => page.locator('.pv-pin.is-on').first().click(T))
  await step('кости', () => page.locator('.pv-studio .pv-check input').last().click(T))
  await step('вкладка вида в оформлении', () => page.locator('.pv-tabs [role="tab"]').nth(2).click(T))
  await step('отмена', () => page.locator('.pv-studio footer .is-quiet').click(T))
  await step('снова оформить', () => page.click('.pv-own .cmty-btn', T))
  await step('пустое имя', () => page.locator('.pv-studio label.pv-field input').nth(0).fill('  ', T))
  await step('готово → ошибка', () => page.locator('.pv-studio footer .is-solid').click(T), 1000)
  await step('настроить кости', () => page.locator('.pv-studio .pv-studio-row .cmty-btn.is-quiet').last().click(T), 1500)
  await step('вкладка записи', () => page.locator('.pv-tabs [role="tab"]').first().click(T), 1500)
  await step('настройки', () => page.locator('.pv-own .cmty-btn.is-quiet').first().click(T), 1000)
}

const admin = async ({ page, go, step }) => {
  await go('/u/briver', 'свой, админ')
  await step('оформить', () => page.click('.pv-own .cmty-btn', T))
  await step('вкладка герои', () => page.locator('.pv-tabs [role="tab"]', { hasText: 'Герои' }).click(T), 1500)
  await go('/u/cbibop', 'чужой при входе')
}

const phone = async (ctx) => {
  await ctx.go('/u/cbibop', 'cbibop')
  await tabs(ctx)
  await ctx.go('/u/briver', 'briver')
  await ctx.step('герои', () => ctx.page.locator('.pv-tabs [role="tab"]', { hasText: 'Герои' }).click(T), 1500)
}

await runCheck({
  patch,
  // летающая кость ставится по замеру гнезда (getBoundingClientRect), доли пикселя зависят от момента загрузки картинок
  clean: (s) => s.replace(/(class="pv-flyer[^"]*" style="[^"]*?)transform: translate\([^)]*\)/g, '$1transform: translate(…)'),
  runs: [
    { name: 'гость', steps: guest },
    { name: 'владелец', user: { ...me(CBIBOP), nickname: 'cbibop' }, steps: studio },
    { name: 'админ', user: { ...me(BRIVER, 'admin'), nickname: 'briver' }, steps: admin },
    { name: 'телефон', phone: true, steps: phone },
  ],
})
