/**
 * Окружение для отражений кубиков: нарисованные «студии» в развёртке equirectangular
 * (тёмный зал со светлыми софтбоксами, хромовая и жемчужная). Металл и лак выглядят
 * собой, только когда в них что-то отражается. Берут наборы из редактора кубиков (theme.ts).
 */

let envUrl: string | null = null

/** Студия в развёртке 2:1: сверху светлее, внизу тёмный пол, по кругу софтбоксы */
export function studio(): string {
  if (envUrl) return envUrl
  const W = 1024
  const H = 512
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  if (!g) return ''
  // контраст светлого и тёмного — то, по чему глаз узнаёт полированный металл
  const sky = g.createLinearGradient(0, 0, 0, H)
  // камера dice-box смотрит сверху: верхние грани отражают зенит, он светлый
  sky.addColorStop(0, '#d4d7dc')
  sky.addColorStop(0.28, '#8e929a')
  sky.addColorStop(0.47, '#45484e')
  sky.addColorStop(0.5, '#26282c')
  sky.addColorStop(1, '#111214')
  g.fillStyle = sky
  g.fillRect(0, 0, W, H)
  g.filter = 'blur(6px)'
  const box = (x: number, y: number, w: number, h: number, a: number) => {
    g.fillStyle = `rgba(255,255,255,${a})`
    g.fillRect(x * W, y * H, w * W, h * H)
  }
  // софтбоксы по кругу, чтобы блик был на любой грани
  box(0.04, 0.08, 0.14, 0.2, 1)
  box(0.3, 0.12, 0.04, 0.3, 0.95)
  box(0.47, 0.04, 0.12, 0.14, 1)
  box(0.7, 0.14, 0.05, 0.28, 0.9)
  box(0.86, 0.1, 0.1, 0.16, 1)
  box(0, 0.46, 1, 0.02, 0.5) // полоса горизонта
  g.filter = 'none'
  envUrl = c.toDataURL('image/jpeg', 0.9)
  return envUrl
}

let chromeUrl: string | null = null
/**
 * Окружение для хрома: резкий горизонт (светлое небо над чёрным полом), длинные
 * софтбоксы и тёмные «флаги» между ними. Жидкий хром узнают по таким резким
 * переходам белого в чёрное, которые текут по изгибам формы.
 */
export function chromeStudio(): string {
  if (chromeUrl) return chromeUrl
  const W = 1024
  const H = 512
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  if (!g) return ''
  const sky = g.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#f4f6fa')
  sky.addColorStop(0.2, '#c9ced8')
  sky.addColorStop(0.4, '#7d8492')
  // светлая кромка горизонта и сразу тёмный пол; полоса не тоньше нескольких процентов высоты,
  // иначе на изгибах трубок она рвётся в пунктир
  sky.addColorStop(0.45, '#dfe3ea')
  sky.addColorStop(0.49, '#e9ecf1')
  sky.addColorStop(0.53, '#101115')
  sky.addColorStop(0.7, '#17191e')
  sky.addColorStop(1, '#050506')
  g.fillStyle = sky
  g.fillRect(0, 0, W, H)
  g.filter = 'blur(4px)'
  // тёмные флаги по кругу — без них зеркало выглядит просто серым
  g.fillStyle = 'rgba(8,9,12,0.92)'
  for (const [x, w] of [
    [0.12, 0.05],
    [0.36, 0.08],
    [0.62, 0.04],
    [0.8, 0.07],
  ])
    g.fillRect(x * W, 0.06 * H, w * W, 0.4 * H)
  // софтбоксы: длинные белые полосы
  g.fillStyle = '#ffffff'
  for (const [x, y, w, h] of [
    [0.02, 0.1, 0.08, 0.3],
    [0.22, 0.04, 0.1, 0.12],
    [0.47, 0.12, 0.03, 0.32],
    [0.68, 0.08, 0.09, 0.1],
    [0.9, 0.14, 0.05, 0.28],
  ])
    g.fillRect(x * W, y * H, w * W, h * H)
  // холодный и тёплый отсвет на полу — «жидкость» переливается
  g.filter = 'blur(18px)'
  g.fillStyle = 'rgba(120,150,200,0.35)'
  g.fillRect(0.05 * W, 0.56 * H, 0.3 * W, 0.08 * H)
  g.fillStyle = 'rgba(210,170,120,0.25)'
  g.fillRect(0.55 * W, 0.58 * H, 0.3 * W, 0.07 * H)
  g.filter = 'none'
  chromeUrl = c.toDataURL('image/jpeg', 0.92)
  return chromeUrl
}

let pearlUrl: string | null = null
/**
 * Окружение для перламутра: светлая студия, по кругу переливается пастельная радуга
 * (розовый → персик → мята → голубой → сирень). Отражается оно по Френелю — к краям граней,
 * поэтому в лоб кубик своего цвета, а по краям переливается, как раковина.
 */
export function pearlStudio(): string {
  if (pearlUrl) return pearlUrl
  const W = 1024
  const H = 512
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  if (!g) return ''
  const hue = g.createLinearGradient(0, 0, W, 0)
  const stops = ['#ffc9de', '#ffe0c2', '#d9ffe4', '#c7ecff', '#e2d1ff', '#ffd1ef', '#fff0c9', '#c9fff1', '#d0d9ff', '#ffc9de']
  stops.forEach((col, i) => hue.addColorStop(i / (stops.length - 1), col))
  g.fillStyle = hue
  g.fillRect(0, 0, W, H)
  // к низу темнее: блик сверху, а не со всех сторон
  const shade = g.createLinearGradient(0, 0, 0, H)
  shade.addColorStop(0, 'rgba(255,255,255,0.35)')
  shade.addColorStop(0.45, 'rgba(255,255,255,0)')
  shade.addColorStop(0.55, 'rgba(40,36,48,0.25)')
  shade.addColorStop(1, 'rgba(20,18,26,0.7)')
  g.fillStyle = shade
  g.fillRect(0, 0, W, H)
  // мягкие софтбоксы: на перламутре блики размытые
  g.filter = 'blur(14px)'
  g.fillStyle = 'rgba(255,255,255,0.85)'
  for (const [x, y, w, h] of [
    [0.06, 0.1, 0.1, 0.18],
    [0.42, 0.06, 0.12, 0.14],
    [0.78, 0.12, 0.08, 0.2],
  ])
    g.fillRect(x * W, y * H, w * W, h * H)
  g.filter = 'none'
  pearlUrl = c.toDataURL('image/jpeg', 0.9)
  return pearlUrl
}
