/** Теги НИП → ползунки портрета. Всё, что здесь выставлено, — обычные имена ползунков, их же сможет крутить редактор */
import { lidOf, moldOf } from './molds.mjs'
import { skullOf } from './skulls.mjs'
import { kinFace, kinLook, kinOf } from './kin.mjs'
import { orcLook } from './orcs.mjs'
import { drakeLook } from './drakes.mjs'
import { KEYS, STOCK } from './stock.mjs'
import { rnd } from './grow.mjs'
import { lips, paintOf, tint } from './oil.mjs'
import { browOf, faceOf, FACES, lipsOf } from './paints.mjs'
import { adorn } from './adorn.mjs'
import { BUILD } from './body.mjs'
import { CREATURES } from './creatures.mjs'
import { breed } from './breeds.mjs'
import { alike, KIN } from './likeness.mjs'
import { FOLDS, moodOf, MOODS } from './faces.mjs'
const SKIN = { 'светлая': '#d09a76', 'смуглая': '#b07f5c', 'загорелая': '#c1906a', 'тёмная': '#60443a', 'бледная': '#cfa68e', 'красноватая': '#cf937c', 'серая': '#83868d', 'пепельная': '#9b9a9a', 'бронзовая': '#a5714a', 'медная': '#a8663f', 'белая': '#dbe2e8', 'голубоватая': '#b4c8d8', 'голубая': '#6d9fbe', 'зеленоватая': '#93b79a', 'синяя': '#4a6ea3', 'чёрная': '#38363f', 'тёмно-серая': '#565761', 'тёмно-лиловая': '#4d3d5a', 'румяная': '#d08c6e', 'зелёная': '#6f8c4c', 'серо-зелёная': '#7c866c', 'оливковая': '#87864f', 'красная': '#a83a38', 'багровая': '#7c2b36', 'лиловая': '#83659c', 'угольно-чёрная': '#3a3231', 'буро-серая': '#8a7c70', 'жёлтая': '#b59a48', 'оранжевая': '#bd743c', 'бурая': '#7c5f43', 'золотистая': '#d9b67c', 'голубовато-серая': '#8d9dab', 'розоватая': '#d39c94', 'серебристая': '#b3bdc7' }
const HAIR = { 'чёрные': '#1c181b', 'тёмные': '#2e221b', 'каштановые': '#54331f', 'русые': '#86663f', 'рыжие': '#87431f', 'светлые': '#c9a35e', 'белые': '#dedcd6', 'седые': '#a3a3a2', 'серебристые': '#bcc3cb', 'серые': '#86878a', 'зелёные': '#3d6b4c', 'синие': '#2e4f86', 'тёмно-синие': '#26305a', 'бордовые': '#5c1a29', 'розовые': '#c47a94', 'золотистые': '#cf9c43' }
const EYES = { 'карие': '#6a4023', 'серые': '#7d8890', 'голубые': '#5487ab', 'зелёные': '#557d45', 'чёрные': '#1d1816', 'белёсые': '#c6ced2', 'красные': '#b8302a', 'золотые': '#c9982c', 'серебряные': '#b9c5d0', 'светлые': '#93b3c4', 'бирюзовые': '#35938c', 'лиловые': '#8359ad', 'жёлтые': '#cbae35', 'янтарные': '#b8761f', 'оранжевые': '#cf6a1c' }
const HIDE = { 'красная': '#8c2f22', 'медная': '#94522e', 'золотая': '#b08a3c', 'бронзовая': '#7a6034', 'синяя': '#31527f', 'зелёная': '#4a6d38', 'чёрная': '#303036', 'белая': '#bcc6c8', 'серебряная': '#89939a', 'латунная': '#a08746', 'бурая': '#6b4a30', 'серая': '#6b706c', 'рыжая': '#b5652f', 'пятнистая': '#bd9258', 'полосатая': '#9a7244', 'чёрно-бурая': '#3a3331', 'серебристая': '#8f969c', 'оливковая': '#6d703a', 'жёлтая': '#b39a3a', 'бледная': '#cfc4ae', 'лиловатая': '#a594ae' }
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')
const G = { cloth: ['#6b5a45', '#5b4634', '#4f5a4a', '#5a4a52', '#475262', '#73614a', '#6a3f34', '#54503f', '#7a5a34'], linen: ['#cfc3a8', '#bdb096', '#d8cdb6', '#a89a80'], leather: ['#5a3c26', '#4a3222', '#6b4a2c', '#3b2a20'], rich: ['#5a2230', '#27365a', '#2d4a3a', '#4a2a55', '#6b2f22'] }
/** Народы: форма, уши, возрастные и телесные поправки. h — рост головы в кадре */
const P = {
  'человек': {},
  'дварф': { muscle: .85, weight: .72, m: { 'head-scale-horiz': .55, 'head-square': .5, 'nose-volume': .7, 'nose-scale-horiz': .5, 'nose-width2': .5, 'eyebrows-trans:forward': .6, 'chin-width': .6, 'chin-bones': .4, 'cheek-volume': .4, 'neck-scale-horiz': .8, 'neck-scale-vert': -.8, 'forehead-trans:forward': .3, 'eye-trans:out': .15 } },
  'серый дварф': { like: 'дварф', weight: .45, m: { 'cheek-volume': -.5, 'cheek-inner': -.5, 'eye-push1:out': -.4, 'eyebrows-angle:up': -.4, 'eye-bag': .6 }, bald: 1 },
  'эльф': { muscle: .4, weight: .35, young: 1, m: { 'ear-elf': 1, 'head-scale-horiz': -.45, 'head-invertedtriangular': .45, 'cheek-bones': .8, 'cheek-inner': -.35, 'eye-corner1:up': -.1, 'eye-corner2:up': .75, 'eye-scale': .35, 'nose-scale-horiz': -.45, 'nose-width1': -.4, 'nose-flaring': -.3, 'chin-width': -.35, 'neck-scale-horiz': -.35, 'neck-scale-vert': .3, 'eyebrows-angle:up': .6, 'head-scale-vert': .15 } },
  'дроу': { like: 'эльф', m: { 'eyebrows-angle:up': .5, 'cheek-bones': 1, 'chin-prominent': .3 } },
  'полуэльф': { muscle: .5, weight: .45, m: { 'ear-elf': .38, 'cheek-bones': .4, 'eye-corner2:up': .3, 'head-scale-horiz': -.15 } },
  'полурослик': { child: .05, muscle: .45, weight: .55, m: { 'ear-shape-pointed': .9, 'head-round': .3, 'cheek-volume': .25, 'v-eyes': .15, 'v-tip': .4, 'v-mid': -.4, 'v-crown': -.3, 'mouth-angles:up': .3 } },
  'гном': { child: .07, muscle: .35, weight: .5, m: { 'ear-elf': .30, 'ear-scale': .7, 'v-nose': 1, 'nose-volume': .6, 'nose-scale-vert': .4, 'v-eyes': .3, 'v-crown': .6, 'forehead-scale-vert': .3, 'v-chin': .3, 'head-invertedtriangular': .5, 'm-elvs_bulbous_nose_1': .5 } },
  'глубинный гном': { like: 'гном', weight: .3, bald: 1, m: { 'cheek-inner': -.5, 'eye-push2:out': .6, 'eye-scale': .3 } },
  'полуорк': { beast: 'orc', muscle: 1, weight: .62, tusks: 1, race: [.45, .35, .2], m: { 'ear-shape-pointed': 1, 'head-square': .6, 'eyebrows-trans:forward': .7, 'eyebrows-trans:up': -.6, 'eyebrows-angle:up': -.3, 'forehead-trans:forward': -.6, 'nose-scale-horiz': .8, 'nose-flaring': .8, 'nose-hump': -.5, 'nose-scale-depth': -.35, 'nose-compression': -.4, 'chin-prognathism': .7, 'chin-jaw-drop': .3, 'chin-width': .8, 'chin-bones': .7, 'mouth-lowerlip-height': .5, 'mouth-scale-horiz': .4, 'neck-scale-horiz': .9, 'eye-scale': -.2, 'ear-wing': .3 } },
  'тифлинг': { muscle: .5, weight: .4, m: { 'ear-elf': .55, 'cheek-bones': .7, 'eyebrows-angle:up': .6, 'eye-corner2:up': .5, 'chin-triangle': .4, 'nose-hump': .3 }, whole: 1 },
  'голиаф': { muscle: 1, weight: .55, bald: 1, m: { 'head-rectangular': .7, 'head-scale-vert': .3, 'eyebrows-trans:forward': .9, 'chin-width': .7, 'chin-bones': .6, 'chin-prominent': .4, 'neck-scale-horiz': 1, 'cheek-bones': .5, 'eye-push1:out': -.3 } },
  'гоблин': { child: .12, muscle: .45, weight: .30, beast: 'goblin', m: { 'ear-goblin': 1, 'cheek-inner': -.5, 'eyebrows-angle:up': .2, 'neck-scale-horiz': -.2 } },
  'фирболг': { muscle: .8, weight: .7, m: { 'ear-goblin': .55, 'nose-volume': 1, 'nose-scale-horiz': 1, 'nose-width1': .8, 'nose-width2': .8, 'nose-point-width': .8, 'nose-flaring': .6, 'cheek-volume': .4, 'mouth-philtrum-volume': .5, 'eye-corner2:up': -.3, 'neck-scale-horiz': .6, 'm-elvs_bulbous_nose_1': .6 } },
  'сатир': { muscle: .5, weight: .4, horns: 'short', m: { 'ear-goblin': .55, 'm-culturalibre_faun_face': .5, 'cheek-bones': .5, 'mouth-angles:up': .5, 'nose-point:up': .3, 'chin-triangle': .3, 'eyebrows-angle:up': .4 }, slit: 1 },
  'фея': { child: .14, muscle: .3, weight: .3, young: 1, m: { 'ear-elf': .55, 'eye-scale': .9, 'eye-corner2:up': .5, 'nose-scale-vert': -.5, 'nose-scale-horiz': -.5, 'nose-point:up': .4, 'chin-triangle': .5, 'head-invertedtriangular': .6, 'mouth-scale-horiz': -.2 } },
  'тритон': { muscle: .55, weight: .35, young: 1, m: { 'ear-scale': -.6, 'ear-wing': -.6, 'cheek-bones': .7, 'nose-scale-depth': -.5, 'nose-flaring': -.5, 'eye-scale': .5, 'eye-trans:out': .3, 'forehead-scale-vert': .3 }, fins: 1 },
  'драконорождённый': { beast: 'dragon', muscle: .9, weight: .55, m: {} },
  'кобольд': { beast: 'kobold', child: .10, muscle: .4, weight: .3, marking: 6, scale: [11, 14], horns: 'short', m: { 'neck-scale-horiz': -.4 } },
  'ящеролюд': { beast: 'lizard', muscle: .9, weight: .55, marking: 6, scale: [7, 9], m: { 'neck-scale-horiz': 1 } },
  'лягушачий народ': { beast: 'frog', muscle: .4, weight: .6, marking: 5, m: { 'neck-scale-horiz': .8, 'neck-scale-vert': -.5 } },
  'кошачий народ': { beast: 'cat', muscle: .55, weight: .4, m: {} },
  'лисий народ': { beast: 'fox', muscle: .45, weight: .35, marking: 3, m: {} },
  'черепаший народ': { beast: 'turtle', muscle: .7, weight: .5, marking: 4, m: { 'neck-scale-vert': .5 } },
  'грибной народ': { beast: 'mushroom', muscle: .3, weight: .5, m: { 'neck-scale-horiz': .8 } },
  'генази огня': { muscle: .6, weight: .4, m: { 'cheek-bones': .5, 'eyebrows-angle:up': .4 }, fire: 1 },
}
for (const [k, l] of [['лесной эльф', 'эльф'], ['снежный эльф', 'эльф'], ['морской эльф', 'эльф'], ['лесной гном', 'гном'], ['полуорк / орк', 'полуорк']]) P[k] = { like: l }
/** Чьё лицо — человеческое в основе */
const SAT = /^(человек|полуэльф|полурослик|дварф|серый дварф|тифлинг|дроу|гном|голиаф)$|эльф$/
export const drawable = t => !!P[t.people]
const folk = n => { const p = P[n] || {}, b = p.like ? folk(p.like) : {}; const m = { ...b.m }; for (const k in p.m) m[k] = (m[k] || 0) + p.m[k]; return { ...b, ...p, m } }
/** Насколько гуляет ползунок у обычных лиц */
const VARY = { 'head-scale-horiz': .22, 'head-fat': .25, 'forehead-scale-vert': .3, 'forehead-temple': .3, 'eyebrows-angle:up': .35, 'eyebrows-trans:up': .35, 'eye-scale': .20, 'eye-corner1:up': .3, 'eye-corner2:up': .4, 'eye-height2': .75, 'eye-height3': .4, 'eye-eyefold:up': .5, 'eye-eyefold-angle:up': .4, 'eye-push1:out': .3, 'eye-bag': .3, 'eye-trans:out': .18, 'nose-hump': .55, 'nose-scale-vert': .35, 'nose-scale-horiz': .35, 'nose-width1': .35, 'nose-width2': .35, 'nose-point-width': .4, 'nose-point:up': .4, 'nose-curve': .35, 'nose-greek': .3, 'nose-base:up': .3, 'nose-volume': .3, 'mouth-scale-horiz': .3, 'nose-scale-depth': .3, 'eye-trans:up': .2, 'head-scale-vert': .2, 'mouth-upperlip-height': .45, 'mouth-lowerlip-height': .45, 'mouth-cupidsbow': .5, 'mouth-trans:up': .25, 'mouth-philtrum-volume': .3, 'chin-width': .35, 'chin-height': .35, 'chin-prominent': .4, 'chin-cleft': .35, 'chin-bones': .35, 'cheek-bones': .4, 'cheek-volume': .35, 'cheek-inner': .35, 'ear-wing': .4, 'ear-scale': .3, 'ear-lobe': .4, 'neck-scale-horiz': .2, 'neck-scale-vert': .2 }
/** Глубину циркулем спереди не снять — профиль носа, лба и подбородка гуляет сам по себе, и заметно */
const DEEP = /^(nose-(hump|point|curve|greek|base|volume|scale-depth)|chin-(prominent|cleft|bones)|eye-corner|eye-height|eye-eyefold|cheek-|ear-|mouth-cupidsbow|forehead-temple)/
/** Среднее по полу: смесь лиц всегда ближе к нему, поэтому отличия от среднего потом немного усиливаются */
const MEAN = Object.fromEntries(['f', 'm'].map(s => { const l = STOCK.filter(e => e[0] === s); return [s, KEYS.map((_, i) => l.reduce((a, e) => a + e[5][i], 0) / l.length)] }))
/** Смесь трёх согласованных лиц: главное задаёт типаж, два других уводят от него. race — желаемая, ближние попадают чаще */
function blend(f, r, race) {
  const s = f ? 'f' : 'm', pool = STOCK.filter(e => e[0] === s).map(e => [e, r() ** (1 / Math.exp(-2.2 * e[1].reduce((a, v, i) => a + Math.abs(v - race[i]), 0) / 2))]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => e[0])
  const a = .46 + .14 * r(), b = (1 - a) * (.5 + .2 * r()), w = [a, b, 1 - a - b], mix = g => pool.reduce((v, e, i) => v + g(e) * w[i], 0), gain = 1.18, m = {}
  KEYS.forEach((k, i) => { const c = MEAN[s][i]; m[k] = (c + (mix(e => e[5][i]) - c) * gain) / 100 })
  return { m, race: [0, 1, 2].map(i => mix(e => e[1][i])), iris: mix(e => e[2]) / 100, thick: mix(e => e[3]) / 100, line: [0, 1, 2, 3, 4].map(i => mix(e => e[4][i]) / 1000) }
}
/** Откуда человек (тег origin, на сервере — npc/origins.json): доли трёх основ головы и черты сверху. Разброс внутри края остаётся за смесью лиц */
const EPI = { 'eye-epicanthus:out': -.75, 'eye-eyefold:up': -.35, 'v-ridge': -.10 }
export const ORIGIN = {
  north: { race: [1, 0, 0] }, west: { race: [1, 0, 0] }, slavic: { race: [.94, 0, .06], m: { 'cheek-bones': .15, 'nose-point:up': .10 } }, south: { race: [.92, .08, 0], m: { 'nose-hump': .15 } },
  highland: { race: [1, 0, 0], m: { 'nose-hump': .35, 'nose-scale-vert': .15 } }, desert: { race: [.88, .12, 0], m: { 'nose-hump': .30, 'nose-scale-vert': .10, 'v-lips': .10 } }, india: { race: [.80, .15, .05], m: { 'v-lips': .15, 'v-eyes': .12 } },
  steppe: { race: [.15, 0, .85], m: { ...EPI, 'cheek-bones': .40, 'head-scale-horiz': .20 } }, east: { race: [0, 0, 1], m: EPI }, southeast: { race: [0, .08, .92], m: { ...EPI, 'eye-epicanthus:out': -.45, 'nose-width3': .15, 'v-lips': .15 } },
  africa: { race: [0, 1, 0], m: { 'nose-width3': .15, 'v-lips': .15 }, wool: 1 }, horn: { race: [.40, .60, 0], wool: 1 },
  americas: { race: [.15, 0, .85], m: { 'cheek-bones': .35, 'nose-hump': .35, 'eye-epicanthus:out': -.25 } }, islands: { race: [.10, .25, .65], m: { 'nose-width3': .25, 'v-lips': .20, 'head-scale-horiz': .15 } },
}
/** «Смуглая» у каждого края своя */
const SWARTHY = { horn: '#83593f', india: '#956848', islands: '#96683f', southeast: '#a87a55', americas: '#a06c47', desert: '#a87852' }
/** Лёгкая кривизна: живых зеркальных лиц не бывает */
const ASYM = ['a-asym-eye-1-l', 'a-asym-eye-4-l', 'a-asym-brown-1-l', 'a-asym-brown-2-l', 'a-asym-mouth-1-l', 'a-asym-mouth-2-l', 'a-asym-nose-2-l', 'a-asym-nose-4-l', 'a-asym-jaw-1-l', 'a-asym-jaw-2-l', 'a-asym-cheek-1-l']
/** Пределы для мужских лиц после добавки формы */
export const LIMIT = { 'v-long': [-.6, .55], 'nose-scale-vert': [-.3, .50], 'v-hollow': [-.6, .55], 'v-bone': [-.5, .60], 'v-jaw': [-.55, .85], 'v-side': [-.70, .35], 'head-scale-vert': [-.9, .40], 'chin-width': [-.45, .60], 'v-mid': [-.6, .5], 'v-chin': [-.38, .5], 'v-raise': [-.4, .38], 'cheek-inner': [-.42, 1], 'head-invertedtriangular': [-.6, .62], 'chin-bones': [-.3, .5], 'v-eyes': [.10, 1.0], 'nose-scale-horiz': [-.35, .35] } // дальше начинается карикатура
/** Поправка всем людям, замерена по портретам */
const SETTLE = { 'v-brow': -.22, 'nose-scale-vert': -.14, 'chin-height': .22, 'mouth-scale-horiz': .10, 'eye-scale': .10 }
/** Разрез глаз: наборы ползунков */
export const EYE_SHAPES = { almond: {}, round: { 'eye-height1': .4, 'eye-height3': .4, 'eye-scale': .15 }, narrow: { 'eye-height1': -.5, 'eye-height2': -.4 }, slanted: { 'eye-corner2:up': .7, 'eye-corner1:up': -.3 }, mono: { 'eye-epicanthus:out': -.8, 'eye-eyefold:up': -.6 }, droopy: { 'eye-corner2:up': -.6 }, hooded: { 'eye-eyefold:up': -1, 'eye-eyefold': .7, 'eye-height3': -.4 } }
/** Фон по краю НИП; без края — таверна или улица */
const SCENES = { city: 1, forest: 2, elven: 2, swamp: 2, mountain: 3, north: 3, desert: 3, coast: 3, east: 3, underdark: 4 }
export const sceneOf = (theme, seed = 1) => SCENES[theme] ?? seed % 2
/** Человек маслом: своя роспись, тон кожи и губ, мягкий боковой свет */
function oilLook(d, t, seed, f, old, mood) {
  const name = faceOf(seed, f, t.paint, t.age === 'молодой'), face = d.face = { ...FACES[f ? 'f' : 'm'][name], name }, q = d.oils = paintOf(seed, f, face.skin), skin = t.skin || ''
  if (/красн|румян/.test(skin)) q.rosy *= .5, q.warm = Math.min(old ? -.35 : .2, q.warm)
  if (/бледн/.test(skin)) q.stub *= .7, q.gold = Math.max(.1, q.gold)
  if (d.brows) d.brows = browOf(face, d.brows, /grin|laugh|smile/.test(mood) ? 1 : 0, f)
  d.skinColor = tint(d.skinColor, q); d.lipColor = lipsOf(face, d.skinColor, lips(d.skinColor, d.lipColor || '#9a4744', q), f); if (/тёмная|чёрная/.test(skin)) d.lipColor = mix(d.lipColor, '#5a2a26', f ? .6 : .7); d.lipstick = .8; q.rosy *= .55; q.nose *= .6; q.ring *= .5; d.brush = .36
  if (!f && !t.beard && t.age !== 'молодой' && !/брит/.test(t.face || '')) d.stubble = Math.max(d.stubble || 0, Math.min(1, q.stub * 1.25)) // у кого в росписи тень на челюсти, у того и щетина
  d.cam.dusk = .65 + .35 * q.sun[0]; d.cam.fill = .30 + .42 * q.sun[1]
  if (!old) d.browColor = mix(d.browColor || d.hairColor, '#1f150f', (f ? .25 : .30) + .45 * q.brow2)
  if (/сед|серые|белые/.test(t.hair || '')) d.hairColor = mix(d.hairColor, '#a08c70', .30) // под тёплым светом чистая серая седина на висках кажется синей
  d.calm = (f ? .55 : .85) + (/stern|scowl|sneer/.test(mood) ? .2 : 0); d.flush = .15; d.rosy = .1; d.under = .2
}
/** Шрам словами → рубец (scars.mjs) */
const SCAR = [[/рук/, undefined], [/когт/, 'claw'], [/глаз/, 'eye'], [/крест/, 'cross'], [/щек/, 'cheek'], [/нос/, 'nose'], [/губы/, 'lips'], [/губ/, 'lip'], [/бров/, 'brow'], [/вс[её] лиц/, 'slash'], [/угл.* рта/, 'smile'], [/челюст/, 'jaw'], [/подбород/, 'chin'], [/зашит/, 'sewn'], [/лбу|лоб/, 'forehead']]
/** Форма бороды и усов. Свой счётчик случайного: остальное лицо от выбора бороды не меняется */
const BEARD = {
  'щетина': ['trim'], 'короткая': ['trim', 'short', 'boxed'], 'окладистая': ['full', 'garibaldi', 'square'], 'длинная': ['long', 'wizard', 'long'], 'растрёпанная': ['wild'], 'раздвоенная': ['fork'], 'с косой': ['braid', 'braids'], 'эспаньолка': ['goatee', 'vandyke', 'circle'], 'бакенбарды': ['chops'], 'без усов': ['strap'], 'усы': ['moustache'],
}
const beardOf = (seed, dwarf, f, old, style) => {
  const q = rnd(seed * 31 + 17), one = L => L[Math.floor(q() * L.length)], beard = one(BEARD[style] || (dwarf ? f ? ['short', 'trim', 'boxed'] : ['long', 'long', 'garibaldi', 'square', 'wizard', 'fork', 'braid', 'braids', 'full', 'wild']
    : old ? ['full', 'boxed', 'long', 'wizard', 'garibaldi', 'strap', 'circle', 'short', 'wild'] : ['trim', 'trim', 'short', 'short', 'boxed', 'boxed', 'full', 'full', 'garibaldi', 'goatee', 'vandyke', 'circle', 'strap', 'wild', 'fork']))
  const mous = beard === 'moustache' ? one(['natural', 'chevron', 'walrus', 'pencil', 'handlebar', 'droop', 'horseshoe']) : f ? null : /^(full|garibaldi|long|square|wild|fork)$/.test(beard) && q() < .5 ? one(['natural', 'chevron', 'walrus', 'handlebar', 'droop']) : undefined
  return { beard, ...(mous === undefined ? {} : { mous }), beardLen: .8 + .4 * q() }
}
export function fromTags(t, seed = 1) {
  const r = rnd(seed * 2654435761 | 0), pick = a => a[Math.floor(r() * a.length)], gauss = () => (r() + r() + r() - 1.5) / 1.5, f = t.sex === 'f', F = folk(t.people), m = {}
  const old = t.age === 'старый', young = t.age === 'молодой', add = (k, v) => { m[k] = (m[k] || 0) + v }, dark = /тёмная|чёрная|угольно/.test(t.skin || ''), land = t.people === 'человек' ? ORIGIN[t.origin] : null, wool = land ? !!land.wool : dark && !/эльф|дроу|тифлинг|генази|тритон/.test(t.people), mid = /смугл|бронз|медн|загор/.test(t.skin || '')
  for (const k in VARY) if (!F.beast || k !== 'eye-height3') { const v = gauss() * VARY[k]; if (F.beast) add(k, v * (k === 'eye-height2' ? .35 : .75)); else if (DEEP.test(k)) add(k, v * (/^(ear|chin-cleft)/.test(k) ? .9 : .3)) }
  if (F.beast) { for (let i = 0; i < 6; i++) r(); const e = EYE_SHAPES[pick(Object.keys(EYE_SHAPES))]; for (const k in e) add(k, e[k] * (.3 + .5 * r())) }
  for (const k in F.m) add(k, F.m[k] * (.8 + .4 * r()) * (F.beast || /^(ear|neck)-/.test(k) ? 1 : .95) * (f && /chin-(width|bones)|neck-scale-horiz|eyebrows-trans|square|nose-(vol|scale-h|width|fl)|m-/.test(k) ? .55 : 1))
  const b = t.build || ''; let w = F.weight ?? .5, mu = F.muscle ?? .5
  if (/худ|тощ|поджар|жилист/.test(b)) w -= .25, add('cheek-inner', -.4), add('v-hollow', .15); if (/истощ/.test(b)) w -= .4, add('m-elvs_sunken_cheeks_1', .7); if (/полн/.test(b)) w += .34, add('head-fat', .3), add('neck-double', .3), add('v-jaw', .2), add('v-face', .15); if (/широк|огром|мускул|крепк|статн/.test(b)) mu += .3; if (/огром/.test(b)) w += .15
  // нрав лица: ползунки мимики
  const mood = /зуб/.test(t.teeth || '') ? 'grin' : moodOf(t, pick), X = MOODS[mood]; if (!F.beast) { for (let i = 0; i < 3; i++) { const k = pick(ASYM); add(k, (.1 + .25 * r()) * (/mouth/.test(k) ? .4 : 1)) }; if (mood === 'grin' || mood === 'laugh') m['a-asym-mouth-1-l'] = m['a-asym-mouth-2-l'] = 0 }
  if (F.beast) for (const k in X) add(k, X[k]); for (const k in m) m[k] = Math.max(k.startsWith('v-') ? -.7 : -1, Math.min(k === 'v-eyes' ? 1.25 : k === 'v-hood' ? 1 : k === 'v-smile' || k === 'v-corner' ? 1.2 : k === 'v-hollow' ? .9 : k.startsWith('v-') ? .7 : k.startsWith('ear-') ? 1.3 : k === 'eyebrows-trans:forward' ? .6 : 1.05, m[k]))
  const odd = !/светл|бледн|румян|загор|смугл|тёмная|бронз|медн|красноват/.test(t.skin || 'светлая')
  const race = F.race || (land ? [...land.race] : dark && !odd ? [.15, .85, .0] : mid ? pick([[.6, .3, .1], [.7, 0, .3], [.4, .5, .1], [.3, .1, .6]]) : pick([[1, 0, 0], [.8, .05, .15], [.7, .1, .2], [.6, 0, .4], [.35, 0, .65]]))
  let own = null
  if (!F.beast) {
    own = blend(f, r, race); for (const k in own.m) add(k, own.m[k]); if (!f) { const M = moldOf(seed, t.mold), kin = t.people === 'человек' ? 1 : .5; for (const k in M.m) add(k, M.m[k] * kin); for (const k in LIMIT) if (m[k]) m[k] = Math.max(LIMIT[k][0], Math.min(LIMIT[k][1], m[k])); own.thick = Math.max(.74, own.thick + .12 + M.thick); add('v-cover', .10); add('b-orb', /squint|stern|scowl|sneer/.test(mood) ? 0 : .14); add('b-mid', -.10) } // у мужчин бровь густая и лежит низко
    for (const k in land?.m) add(k, land.m[k] * (.75 + .5 * r()))
    if (!F.race && !land) for (let i = 0; i < 3; i++) race[i] = dark && !odd ? race[i] : own.race[i] * .6 + race[i] * .4
    if (dark && !odd && !land) add('nose-width3', .15), add('v-lips', f ? .2 : .12)
    if (old) add('v-lips', -.3), add('v-hood', .35), add('v-cover:out', .12), add('b-mid', .22), add('nose-scale-vert', .12), add('v-jaw', .08)
    add('neck-scale-horiz', f ? -.35 : -.05); if (mood === 'grin' || mood === 'laugh') for (const k in m) if (/^v-(dip|peak|up2|low|full|bow|seam|pout)$/.test(k)) m[k] *= .25 // улыбка растягивает губы, их рисунок почти пропадает
    if (m['v-hood']) add('v-cover', m['v-hood']), m['v-hood'] = 0; m['v-cover'] = Math.max(0, Math.min(f ? 1.25 : /squint|smi|grin|laugh/.test(mood) ? 1.0 : 1.20 - .5 * Math.max(0, .45 - (m['v-eyes'] || 0)), m['v-cover'] || 0)) // тяжёлое веко — это масса брови, а не опущенная складка
    for (const k of ['b-in', 'b-mid', 'b-out', 'b-corr']) { const e = /grin|laugh/.test(mood) ? .35 : 1; add(k, gauss() * .16 * e); add(k + (r() < .5 ? ':l' : ':r'), Math.abs(gauss()) * .14 * e) } // брови в покое тоже не пустые и не зеркальные
    // наборы сняты с позирующих людей, взгляд у них строгий. Кто не сердится, у того сводящая мышца отпущена, а начало брови чуть выше
    if (!/stern|scowl|squint|sneer/.test(mood)) add('b-in', /grin|laugh|smile/.test(mood) ? .06 : f ? .16 : .26), add('b-corr', f ? -.12 : -.35), add('b-mid', f ? 0 : .04), add('v-corner', f ? .05 : .08)
  }
  // миловидность 0..1: черты ближе к среднему по полу, лицо ровнее, признаки пола яснее. Не тянет r(), поэтому остальное лицо то же
  const luck = ((seed * .7548777) % 1 + 1) % 1, fair = F.beast ? 0 : t.fair ?? (/урод|страшн/.test(t.face || '') ? 0 : (old ? .15 : young ? .35 : .25) + .4 * luck)
  if (fair) {
    KEYS.forEach((k, i) => { const c = MEAN[f ? 'f' : 'm'][i] / 100; if (k in m) m[k] = c + (m[k] - c) * (1 - .32 * fair) }); for (const k of ASYM) if (m[k]) m[k] *= 1 - .75 * fair; for (const k in m) if (/^b-.*:[lr]$/.test(k)) m[k] *= 1 - .6 * fair; for (const k of ['eye-bag', 'v-hollow', 'v-hump', 'nose-hump', 'v-crook', 'v-askew']) if (m[k] > 0) m[k] *= 1 - .6 * fair
    const X = f ? { 'v-eyes': .42, 'v-lips': .22, 'v-jaw': -.42, 'v-face': -.18, 'v-bone': .22, 'v-nose': -.42, 'v-tip': .18, 'v-wing': .35, 'v-corner': .16, 'v-chin': -.12, 'b-mid': .10, 'b-out': .18, 'b-corr': -.25, 'b-in': -.10 } : { 'v-eyes': .12, 'v-lips': -.28, 'v-jaw': .06, 'v-chin': .16, 'v-ridge': .18, 'v-bone': .20, 'v-nose': -.24, 'v-corner': .12, 'b-corr': -.15, 'b-in': -.28, 'b-mid': -.08 }; for (const k in X) add(k, X[k] * fair)
  }
  // веко у каждой формы лица бывает и спрятанным под бровью, и открытым; старику масса брови ложится на глаз всё равно
  if (!f && !F.beast) {
    const o = lidOf(seed, t.mold, t.lids) * (old ? .55 : 1)
    if (o) {
      const k = m['v-cover'] || 0; m['v-cover'] = Math.max(0, k + ((k - 1.05) * .5 + .18 - k) * o); for (const q of ['v-cover:in', 'v-cover:out']) if (m[q] > 0) m[q] *= 1 - .8 * o
      m['v-mass'] = (m['v-mass'] || 0) * (1 - .8 * o); m['v-crease'] = (m['v-crease'] || 0) * (1 - o) + .10 * o; add('b-orb', -.14 * o); add('b-mid', .08 * o); add('v-brow', .22 * o); for (const q of ['v-lid1', 'v-lid2', 'v-lid3']) add(q, -.30 * o) // край века опускается на радужку, иначе взгляд испуганный
    }
  }
  const kin = kinOf(t.people); if (kin) kinFace(m, kin, f, seed, old)
  if (!F.beast) { const K = skullOf(seed, f, t.skull), w = kin && kin !== 'half' ? .7 : 1; for (const k in K) add(k, K[k] * w) } // череп сам по себе, лицо само по себе
  // лица с портретов: бровь лежит ниже, нос короче, подбородок длиннее, а главная разница между людьми — в глазах и ширине рта
  if (t.people === 'человек') { for (const k in SETTLE) add(k, SETTLE[k]); const g = rnd(seed * 97 + 41), n = () => g() + g() + g() - 1.5; add('mouth-scale-horiz', n() * .30); add('eye-scale', n() * .26); add('v-lid3', n() * .22); add('v-lips', n() * .22) }
  // за широкой улыбкой брови не хмурятся, каким бы строгим ни было лицо. Само выражение (MOODS) прибавится ниже, рот здесь не трогать: улыбка сложится вдвое
  if (!F.beast && /grin|laugh/.test(mood)) {
    const hold = (k, a, b) => { m[k] = Math.max(a, Math.min(b, m[k] || 0)) }
    // начало брови не выше середины: иначе вместо радости выходит мольба
    if (f) hold('b-in', -.02, .08), hold('b-mid', .10, .22), hold('b-corr', -.20, 0); else hold('b-in', .18, .28), hold('b-mid', .14, .26), hold('b-corr', -.45, -.25)
    hold('b-out', .06, .20); hold('b-orb', -.2, 0)
  }
  const fam = dark && !odd ? 'dark' : race[2] > .5 ? 'asian' : 'light'
  const d = { seed, sex: f ? 0 + r() * .08 : 1 - r() * .08, age: Math.max(.2, (old ? .84 + r() * .16 : young ? .46 + r() * .04 : .55 + r() * .16) - (F.child || 0) * (old ? .35 : .75)), race, smile: mood === 'grin' ? 1 : mood === 'laugh' ? 2 : 0, folds: FOLDS[mood], muscle: Math.max(0, Math.min(1, mu + gauss() * .15 - (f ? .12 : 0))), weight: Math.max(0, Math.min(1, w + gauss() * .12)), m, mood, people: t.people }
  if (F.young && old) d.age = .66
  if (!F.beast) d.act = { ...X }
  d.skin = `${fam}-${f ? 'female' : 'male'}-${old && !F.young ? 'old' : young || f ? 'young' : r() < .5 ? 'young' : 'middleage'}`; d.skinColor = t.people === 'серый дварф' ? { 'серая': '#5b5d66', 'пепельная': '#6d6b6e' }[t.skin] || '#5b5d66' : t.people === 'человек' && t.skin === 'чёрная' ? '#4c352b' : t.people === 'человек' && t.skin === 'тёмная' ? '#6e4c3a' : t.skin === 'смуглая' && SWARTHY[t.origin] || SKIN[t.skin] || '#d09a76'; d.skinSat = odd ? .55 : fam === 'dark' ? .45 : .85; d.skinCon = fam === 'dark' ? .8 : odd ? 1.1 : 1
  if (!old) d.grain = f ? .7 : young ? .8 : 1.1, d.flush = f ? .42 : .5
  d.lipColor = odd ? undefined : fam === 'dark' ? '#7c3f3a' : '#9a4744'; d.lipstick = f && !odd ? .3 + r() * .3 : 0; if (!f && !odd) d.lipColor = fam === 'dark' ? mix(d.lipColor, '#5e332c', .6) : mix(d.lipColor, d.skinColor, .54); if (f && fair) d.lashes = 1 + .5 * fair
  d.eyeColor = EYES[t.eyes] || '#6a4023'; if (t.eyes === 'белёсые' || (F.whole && r() < .6)) d.eyeWhite = d.eyeColor, d.pupil = F.whole ? 0 : .5; if (F.slit) d.slit = 1; if (t.eyes_note) d.eyeGlow = 1
  if (t.left_eye === 'слепой') d.blind = t.right_eye ? 'both' : 'l'; if (t.left_eye === 'повязка') d.patch = 1
  // волосы
  const h = t.hair || '', bald = /лыс|брит/.test(h) || !h; d.hairColor = HAIR[h] || (old ? '#a3a3a2' : '#2e221b')
  if (F.fire) { d.hair = 'fire'; d.noBrow = 1 } else if (/брит/.test(h)) d.scalp = .55, d.stubbleColor = t.beard ? undefined : '#2e2622'; else if (bald) d.scalp = r() < .4 ? .25 : 0
  else {
    const L = t.hair_style === 'коса' ? f ? ['plait', 'pairs', 'plait', 'braidCrown'] : ['plait']
      : t.hair_style === 'длинные' ? f ? wool ? ['fulani', 'fulani', 'twists', 'afro', 'bun'] : old ? ['updo', 'silk', 'bun', 'lob', 'highTail'] : ['sirens', 'silk', 'overShoulder', 'curtainLong', 'sirens', 'silk', 'updo', 'highTail', 'lob', 'braidCrown'] : wool ? ['curlLong', 'curlBack', 'topBun'] : old ? ['elder', 'elder', 'longStraight', 'tieBack'] : ['lobMen', 'longStraight', 'curlLong', 'elder', 'waveMane', 'waveShag', 'topBun', 'tieBack', 'waveMane']
        : t.hair_style === 'кудри' ? f ? wool ? ['afro', 'afro', 'wolfCurly'] : ['wolfCurly', 'wolfCurly', 'rachel'] : wool ? ['curlCrop', 'curlBack', 'coilShort'] : ['curlCrop', 'sideWave', 'softCrop', 'curlBack', 'curlLong', 'wavesBack']
          : f ? wool ? ['twists', 'afro', 'twists', 'bun'] : old ? ['glassBob', 'rachel', 'frenchBob'] : ['lob', 'glassBob', 'lob', 'asymBob', 'updo', 'frenchBob']
            : wool ? ['coilShort', 'lineup', 'coilShort', 'lineup', 'curlCrop', 'crew'] : young ? ['wolf', 'mop', 'sweepFringe', 'curtain', 'choppy', 'messyBack', 'waveTop', 'fringeCrop', 'shortWave', 'combOver', 'crew', 'wavesBack', 'curlCrop', 'sleekPart', 'wetPart', 'sweptLight', 'splitFringe', 'sweptGold', 'neatPart', 'softCrop'] : old ? ['thinBack', 'thinBack', 'thinBack', 'neatPart', 'brushUp', 'combOver', 'backNape', 'crew'] : ['slickWet', 'sideWave', 'sweptLight', 'sweptGold', 'neatPart', 'brushUp', 'wispyShort', 'softCrop', 'combOver', 'backNape', 'shortWave', 'waveTop', 'crew', 'wavesBack', 'messyBack', 'curtain', 'wolf', 'fringeCrop']
    d.hair = pick(L)
  }
  if (/лыс/.test(h) && !f && !F.beast && !F.bald && r() < .65) d.hair = 'wreath'
  if (!f && !F.beast && !/эльф|дроу|фея/.test(t.people)) d.temples = t.beard ? 6.86 : 6.94 + .26 * ((seed * .618034) % 1) // виски: ниже или выше, у бородатых сходятся с бородой
  if (f && r() < .75) d.loose = r() < .6 ? 2 : 1
  d.earTuck = !!kin || (m['ear-elf'] || 0) > .3 || (m['ear-goblin'] || 0) > .3 || (m['ear-wing'] || 0) < -.3
  if (F.beast && d.hair && d.hair !== 'fire') d.hair = t.hair_style === 'коса' ? 'topknot' : t.hair_style === 'длинные' ? pick(['mane', 'mane', 'slick']) : t.hair_style === 'кудри' ? 'curly' : pick(['crop', 'crop', 'mohawk', 'curly']) // причёски лепных голов — в crown.mjs
  if (t.beard) { const c = { 'рыжая': 'рыжие', 'седая': 'седые', 'белая': 'белые' }[t.beard] || t.beard.replace(/яя$/, 'ие').replace(/ая$/, 'ые'); d.beardColor = HAIR[c] || d.hairColor; const dw = /дварф/.test(t.people); d.beard = dw ? (f ? 'short' : pick(['long', 'long', 'full'])) : pick(['short', 'full', 'goatee', 'trim', 'trim', 'moustache', 'full']); if (!F.beast && !/орк/.test(t.people)) { const B = beardOf(seed, dw, f, old, t.beard_style); Object.assign(d, B.beard === 'chops' && !t.beard_style && t.hair_style === 'длинные' ? beardOf(seed, dw, f, old, 'короткая') : B) } /* бакенбарды из-под длинных волос торчат клочьями */; if (!d.hair) d.browColor = d.beardColor } else if (!f && !young && !/эльф|дроу|гоблин|фея|тритон|голиаф|генази/.test(t.people) && r() < .45) d.stubble = .35 + r() * .4
  if (!d.noBrow && !t.brows) d.brow = f ? pick(['brow01', 'brow01', 'brow08', 'brow04']) : pick(['brow09', 'brow08', 'brow12', 'brow08', 'brow01']); if (!F.beast) d.brows = { thick: Math.max(.45, Math.min(f ? 1.05 : 1.2, own.thick * (f ? 1 : .88) + gauss() * .18 + (f ? .10 : .30) * fair)), gap: gauss() * .014 + .003, tilt: gauss() * .025, arch: gauss() * .015, tail: 1 + gauss() * .14, line: own.line }, d.iris = Math.max(.30, Math.min(.36, own.iris)); if (f) d.lash = pick(['lash1', 'lash1', 'lash3']); else d.lash = r() < .4 ? 'lash1' : undefined
  // лёгкая проседь: цвет, названный в описании, должен читаться; выгоревшие концы
  if (!F.beast && !old && !young && r() < .3) d.grey = (.06 + .14 * r()) * (/чёрн|тёмн/.test(h) ? .45 : 1)
  if (f && !old && !wool && /каштан|рус|тёмн/.test(h) && r() < .25) d.hairTip = pick(['#8f7050', '#7d6148', '#6b4e38'])
  // приметы
  const s = t.scar || ''; d.scar = SCAR.find(([q]) => q.test(s))?.[1]; if (t.face === 'веснушки') d.freckles = 1; if (t.face === 'остатки грима') d.makeup = '#6b2f63', d.lipstick = .8, d.lipColor = '#a02436'; if (t.nose === 'красный') d.redNose = 1; if (t.nose === 'сломан') m['nose-hump'] = .9, m['a-asym-nose-1-l'] = 1, m['a-asym-nose-3-l'] = 1; if (t.burn === 'половина лица') d.burn = 1; if (t.dirt === 'сажа') d.dirt = 1
  if (F.beast && /святой знак/.test(t.tattoo || '')) d.tattoo = 'holy'; if (F.beast && /светящ/.test(t.tattoo || '')) d.tattoo = 'runes', d.tattooColor = '#8fe9ff', d.glow = 1.6; if (t.skin_marks) d.marks = 'goliath', d.tattooColor = '#33343c'; if (F.beast && t.ear === 'серьга') d.earring = 1; if (t.glasses) d.glasses = pick([1, 1, { shape: 'oval' }, { shape: 'oval', color: '#2a2320' }, { color: '#33261c' }, { shape: 'square', color: '#4a2f1c' }]); if (t.teeth === 'нет переднего зуба') d.teeth = 'teeth_gap'
  if (t.horns) d.horns = /назад/.test(t.horns) ? 'back' : /корот|козь|малень/.test(t.horns) ? 'short' : /вит/.test(t.horns) ? 'curled' : /слом/.test(t.horns) ? 'broken' : 'cut'; else if (F.horns) d.horns = F.horns
  if (d.horns) d.hornColor = pick(['#4a3d34', '#2f2927', '#6b5a48', '#5a4038']); if (F.tusks) d.tusks = f ? .7 : 1 + r() * .3; if (t.wings) d.wings = pick(['#9fd6c8', '#cfa4dc', '#e2bd6a']); if (F.fins) d.fins = 1
  if (F.beast) beast(d, t, F, r, gauss, pick)
  { const b = CREATURES[F.beast]?.body || BUILD[t.people] || BUILD[P[t.people]?.like] || {}, x = d.breedBody || {}, big = (d.muscle - .5) * .10 + (d.weight - .5) * .08; d.body = { k: (b.k || 1) * (x.k || 1), w: (b.w || 1) * (x.w || 1) * (1 + big + gauss() * .03), d: (b.d || 1) * (1 + (d.weight - .5) * .14), slope: (b.slope || 0) * (x.slope || 1), lift: (b.lift || 0) * (x.lift ?? 1), back: b.back || 0, ...(b.hump ? { hump: b.hump * (x.lift ?? 1) } : {}), ...(b.hunch ? { hunch: b.hunch * (x.hunch ?? 1) } : {}) } }
  const side = r() < .72 || d.patch || d.scar || d.blind === 'l' ? -1 : 1, view = CREATURES[F.beast]?.view || [.16, .52]; d.cam = { yaw: side * (view[0] + r() * (view[1] - view[0])), pitch: (r() - .5) * .14, roll: F.beast ? 0 : (r() - .5) * .16, fill: F.beast ? 0 : r() < .8 ? .55 + .25 * r() : .25 + .2 * r() }
  if (/grin|laugh/.test(mood) && !F.beast) d.cam.yaw *= .6 // улыбаются собеседнику, а не через плечо
  if (!F.beast) { const away = r() < .3 ? (r() < .5 ? -1 : 1) * (.08 + .08 * r()) : 0; d.gaze = [Math.sin(d.cam.yaw * -.85) + away, mood === 'haughty' ? -.14 : mood === 'sad' || mood === 'tired' ? -.10 : 0, 1]; d.level = 1; d.rest = { in: .42, mid: .30 } }
  if (kin) kinLook(d, kin, t, f, old)
  if (t.people === 'человек') oilLook(d, t, seed, f, old, mood)
  if (SAT.test(t.people)) { // человеческое лицо целиком из библиотеки, народ — поверх него
const folk = {}; if (!kin) for (const k in F.m) if (!/^(ear|neck)-/.test(k)) folk[k] = F.m[k] * (f && /chin-(width|bones)|square|nose-(vol|scale-h|width)/.test(k) ? .45 : .9)
    if (d.act) for (const k in d.act) delete m[k]
    d.cam.yaw *= .78; d.cam.pitch = .12 + d.cam.pitch * .5 - (mood === 'haughty' ? .07 : 0) // камера чуть выше глаз: снизу у всех тяжелеет челюсть и нос кажется курносым
    alike(d, m, { seed, f, age: old && !F.young ? 2 : young ? 0 : 1, dark: dark && !odd, thin: /истощ/.test(b) ? 2 : /худ|тощ|поджар|жилист/.test(b) ? 1 : 0, fat: /полн/.test(b) ? 1 : 0, folk, odd, side: d.cam.yaw > 0 ? 1 : -1, mood, kin: KIN[t.people === 'человек' && t.origin] || KIN[dark && !odd ? 'africa' : mid ? ['south', 'desert', 'india', 'americas'][seed % 4] : ['north', 'west', 'slavic', 'south'][seed % 4]] }); if (kin) kinFace(m, kin, f, seed, old, .58)
  }
  if (!F.beast) adorn(d, t, seed, { dark, old, f, rich: /бархат|шёлк|камзол|богат|нарядн|мех/.test(t.clothes || '') })
  d.cloth = dress(t.clothes || '', f, r, pick); if (/ряса|облачен|плащ/.test(t.clothes || '') && !d.horns && !d.horn && !F.fire && !F.beast && !d.tattoos && !d.piercings && r() < (SAT.test(t.people) ? .15 : .5)) d.hood = 'hood', d.hoodColor = d.cloth.at(-1).color, m['ear-elf'] = m['ear-goblin'] = m['ear-wing'] = 0, d.ear = undefined, d.cam.yaw *= .4; d.bg = pick([['#4a3b30', '#14110f'], ['#37404a', '#0f1215'], ['#3f4438', '#11130f'], ['#4a3438', '#140e10'], ['#54452f', '#15110c']])
  return d
}
/** Одежда по описанию: слои снизу вверх */
function dress(c, f, r, pick) {
  const L = { cut: f ? pick(['wide', 'vee', 'square']) : pick(['vee', 'crew', 'vee']), mat: 0, color: pick(G.linen), t: .035, puff: .04 }; if (L.cut === 'vee' && r() < .7) L.lace = 5.35, L.color2 = '#5a4630'; if (L.cut === 'vee' && r() < .55) L.collar = .17
  const cloth = pick(G.cloth), lea = pick(G.leather), trim = pick(['#b08a4a', '#8a6a3a', '#a59a80', '#7a4a2a'])
  if (/фартук|передник|полотенце|нарукавник/.test(c)) return [L, { cut: 'bib', mat: /кожан/.test(c) ? 1 : 0, color: /кожан/.test(c) ? lea : /чист/.test(c) ? '#c9c2b0' : '#8f8268', t: .07 }]
  if (/доспех|кольчуг|кираса|латы/.test(c)) return [{ cut: 'high', mat: 3, color: '#858a90', t: .06 }, { cut: 'deep', mat: 4, color: pick(['#8d9298', '#7a7d82', '#8f8066']), t: .15, trim: .06, color2: '#6b5a3a' }]
  if (/стёган|солдат|мундир|форм|стражн/.test(c)) return [{ cut: 'stand', mat: 2, color: pick(['#5b3a34', '#4d5a46', '#475262', '#6b5f45']), t: .09, flare: .03 }]
  if (/мех|шкур|шуб/.test(c)) return [L, { cut: 'open', mat: 1, color: lea, t: .09 }, { cut: 'mantle', mat: 5, color: pick(['#5c5048', '#6e6256', '#453a34']), t: .17, puff: .05 }]
  if (/кож|куртк/.test(c)) return [L, { cut: 'open', mat: 1, color: lea, t: .10, collar: .24 }]
  if (/бархат|дорог|нарядн|наряд|сюртук|камзол|шёлк|богат/.test(c)) return f ? [{ cut: pick(['wide', 'square']), mat: 6, color: pick(G.rich), color2: '#c4a050', flowers: 1, t: .05, trim: .09 }] : r() < .5 ? [{ cut: 'stand', mat: 6, color: pick(G.rich), color2: '#c4a050', flowers: r() < .5 ? 1 : 0, t: .08, trim: .07, flare: .04 }] : [{ cut: 'vee', mat: 0, color: '#d8cdb6', t: .035, collar: .15 }, { cut: 'open', mat: 6, color: pick(G.rich), color2: '#c4a050', flowers: 0, t: .10, collar: .26, trim: .035 }]
  if (/ряса|облачен|мант|роб/.test(c)) return [{ cut: 'crew', mat: 0, color: pick(['#4a3626', '#3b3a40', '#5a4a38', '#6a5a4a']), t: .08, puff: .07 }, { cut: 'mantle', mat: 0, color: pick(['#3f2e20', '#33323a', '#4d3e2f']), t: .15, puff: .05, flare: .10 }]
  if (/плащ|накидк/.test(c)) return [L, { cut: 'crew', mat: 0, color: cloth, t: .07 }, { cut: 'open', mat: 0, color: pick(['#39423c', '#3d3830', '#4a3a34', '#33394a']), t: .17, puff: .07, flare: .10 }]
  if (/ярк|пёстр|лоскут|трико|вышит|узор/.test(c)) return [{ cut: 'vee', mat: 0, color: pick(['#a8622e', '#8a3b2c', '#3f6a5e', '#a08530']), t: .06, trim: .12, zig: 3.2, color2: '#e0c890', color3: '#6a2a1a' }]
  if (/жилет/.test(c)) return [{ ...L, cut: 'crew' }, { cut: 'deep', mat: 0, color: pick(G.rich.concat(G.cloth)), t: .08, trim: .05, color2: trim }]
  if (/матрос|просмол|вязан|шерст/.test(c)) return [{ cut: 'stand', mat: 0, color: pick(['#2f4258', '#5a5a52', '#6b5a42']), t: .09, puff: .04, flare: .06 }]
  if (/рубах|холщ|латан|робот|рабоч|плать/.test(c)) return r() < .5 ? [L] : [L, { cut: 'deep', mat: 0, color: cloth, t: .07, trim: r() < .5 ? .06 : 0, color2: trim }]
  return [L, { cut: pick(['deep', 'open']), mat: r() < .3 ? 1 : 0, color: cloth, t: .08, ...(r() < .5 ? { collar: .2 } : { trim: r() < .5 ? .07 : 0, color2: trim }) }]
}
/** Морда: окраска по тегам и личные отличия — длина морды, ширина челюсти, посадка глаз */
function beast(d, t, F, r, gauss, pick) {
  d.beast = F.beast; d.brow = d.lash = d.hood = undefined; const C = CREATURES[d.beast]
  // свой череп: порода и личные отличия внутри неё
  const kin = breed(d.beast, t.scales || t.fur || t.skin || '', t.sex === 'f', r, t.breed), w = kin.own; d.breed = kin.n; d.shape = { ...kin.s, sac: t.throat ? 1 : 0 }; if (t.eyes !== 'белёсые') d.eyeWhite = mix(d.eyeColor, '#0c0806', .45); if (!C.skin) d.hair = d.beard = undefined, d.noBrow = 1
  const c = t.scales || t.fur || t.skin || 'бурая', base = C.skin ? SKIN[c] || '#6d8046' : HIDE[c] || SKIN[c] || '#6b4a30', tone = mix(base, r() < .5 ? '#1c1410' : '#e8dcc0', r() * .16); d.skinColor = t.age === 'старый' ? mix(tone, '#8f8c88', .28) : tone
  d.belly = mix(tone, t.scales ? '#e2bf78' : '#e9dcbc', c === 'чёрная' ? .28 : .66); d.markColor = mix(tone, '#0c0806', .66); d.marking = F.marking || 0; if (F.scale) d.scale = F.scale[0] + r() * (F.scale[1] - F.scale[0])
  if (d.beast === 'cat') { d.marking = c === 'пятнистая' ? 2 : c === 'полосатая' ? 1 : /рыж|сер/.test(c) && r() < .6 ? 1 : 0; d.markColor = mix(tone, '#1a0e08', c === 'полосатая' || c === 'пятнистая' ? .8 : .5); d.belly = mix(tone, '#f0e8da', c === 'чёрная' ? .12 : .75) }
  if (d.beast === 'fox') d.belly = c === 'чёрно-бурая' ? '#b9b2a8' : '#e8dfd2'
  if (d.beast === 'turtle') d.markColor = pick(['#c8b84c', '#b86a3a', '#c9c08a']), d.beak = pick(['#4a4030', '#6b5a38', '#2f2b26']), d.shellColor = pick(['#5a4a2c', '#4a4a30', '#6a4a30']), d.moss = /мшел/.test(t.shell || '') ? 1 : 0, d.shellPaint = /распис/.test(t.shell || '') ? '#c4502c' : '#a08a4a'
  if (d.beast === 'mushroom') { const k = t.cap || ''; d.belly = mix(tone, '#ffffff', .15); if (t.eyes !== 'белёсые') d.eyeWhite = d.eyeColor = '#17120f'; d.capW = /широк/.test(k) ? 1.45 : 1.05 + r() * .2; d.capH = .9 + r() * .7; d.capColor = /красн/.test(k) ? '#a03324' : /свет/.test(k) ? '#35566e' : pick(['#7a5636', '#6a4a34', '#8a6a44']); d.capDots = /красн|свет/.test(k) ? 1 : 0; if (/свет/.test(k)) d.capSpots = '#8fe9ff', d.capGlow = 1.1 }
  if (t.crest) d.crest = /высок/.test(t.crest) ? 'high' : /облом/.test(t.crest) ? 'broken' : 'spiky'; else if (d.beast === 'lizard') d.crest = r() < .5 ? 'low' : undefined
  d.crestColor = d.beast === 'lizard' ? pick(['#8a4a2a', '#6a3a3a', '#7a7a34', d.markColor]) : mix(tone, '#1a0c08', .35)
  if (C.skin) { // гоблин, полуорк: кожа, волосы, зубы
    d.eyeWhite = t.eyes === 'белёсые' ? '#c8c4b4' : pick(['#cfc49c', '#d6c98f', '#c9b98a']); d.belly = mix(tone, '#e6cfa0', .35); d.markColor = mix(tone, '#1c120e', .62); d.nose = mix(tone, pick(['#a8483a', '#8f3f4a', '#9a5a3a']), .55); d.earIn = mix(tone, '#a8584a', .35); d.toothColor = pick(['#cdbb93', '#bfa878', '#d8ccae']); d.scarColor = mix(tone, '#f0d8c4', .5)
    d.shape.fold = (t.age === 'старый' ? 1.05 : t.age === 'зрелый' ? .55 : .18) * (.8 + .5 * r()); d.shape.warts = (d.beast === 'goblin' ? .75 : .22) * r() * 1.4; d.noBrow = d.beast === 'goblin' && r() < .6 ? 1 : 0
    if (d.beast === 'orc') orcLook(d, t, r, pick); else if (/слом/.test(t.tusk || '')) d.tuskCut = 1; if (/золот/.test(t.teeth || '')) d.goldTooth = 1
    if (d.hair === undefined && d.stubble) d.stubble = 0; if (d.beast === 'goblin' && d.hair === 'curly') d.hair = 'crop'
  }
  // детали породы; что названо в тегах, важнее
  for (const k in w) if (k === 'scale') d.scale *= w.scale; else if (k === 'horns') { if (!t.horns) d.horns = w.horns || undefined } else if (k === 'crest') { if (!t.crest) d.crest = w.crest || undefined } else if (k === 'tuskK') d.tusks *= w.tuskK; else if (!['plain', 'smooth', 'tone', 'pits', 'body'].includes(k)) d[k] = w[k]
  d.breedBody = w.body || d.breedBody; if (w.plain && c !== 'полосатая' && c !== 'пятнистая') d.marking = 0; if (w.nape) d.mane = .45; d.fluff = (w.fluff || 1) * (.85 + .3 * r()); d.hornK = (w.hornK || 1) * (.8 + .4 * r()); if (d.ear) { const e = 1 + gauss() * .10; d.ear = { ...d.ear, t: d.ear.t.map((v, i) => { const b = (d.ear.b || CREATURES[d.beast].cup.b)[i]; return b + (v - b) * e }) } }
  if (w.tone && !/чёрн|бел|сер/.test(c)) d.skinColor = mix(d.skinColor, w.tone, .75), d.belly = mix(w.tone, '#f3ece0', .8); if (d.mane && !w.nape) d.markColor = pick(['#3a2014', '#6a3a1c', '#8a5426']); if (w.nape) d.markColor = '#1c1412'
  if (w.pits && !d.capGlow) d.capDots = 1, d.capSpots = '#33231a'
  if (w.vivid) d.markColor = '#14110f', d.skinColor = pick([d.skinColor, '#c8a01e', '#b8401e', '#2f6fae']), d.belly = mix(d.skinColor, '#101010', .12)
  if (!C.skin) d.earIn = c === 'чёрная' ? '#5a4442' : '#b08074'
  if (d.beast === 'dragon') drakeLook(d, t)
}
