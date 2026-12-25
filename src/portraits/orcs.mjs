/** Теги полуорка → его внешность: череп, кожа, волосы, клыки */
import { orcShape } from './orc.mjs'
import { rnd } from './grow.mjs'
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')
/** [кожа, тёплое пятно, тень в складках, кровь под кожей] */
const SKINS = {
  'зелёная': [['#86925a', '#a59a5c', '#333a1a', '#8a5236'], ['#74875a', '#93925c', '#28351a', '#865038'], ['#929659', '#b09f5e', '#3d3d16', '#96593a']],
  'серо-зелёная': [['#848d72', '#b0876c', '#33392a', '#94584a'], ['#7a8568', '#9a9670', '#2c3628', '#885244']],
  'оливковая': [['#99905a', '#b89c62', '#43390f', '#9a5a3c'], ['#878350', '#a88f58', '#383310', '#8e5234']],
  'серая': [['#8a8782', '#a39686', '#363334', '#96605a'], ['#777b80', '#96908a', '#2c2e34', '#86565a']],
  'бурая': [['#a5836a', '#bd9878', '#432a1e', '#a4513f'], ['#90705a', '#ad8b69', '#38241a', '#964738'], ['#b08a70', '#c49f7c', '#503424', '#ac5a48']],
}
/** Женщинам — своя палитра: розовато-смуглая, тёмно-медная, пепельная */
const SKINF = { 'бурая': [['#a5877a', '#b58d80', '#48302a', '#9a5a4c'], ['#94583a', '#b06a40', '#35180e', '#8c3a24'], ['#8c6a56', '#ad8468', '#3a261c', '#964738']], 'серая': [['#a09a84', '#a8907c', '#3a352c', '#96604e'], ['#8a8782', '#a39686', '#363334', '#96605a']] }
const HAIR = { long: ['elfBack', 'orcTail', 'slickWet', 'orcTail'], braid: ['orcBraids'], short: ['orcCrest', 'backNape', 'orcCrest', 'orcBun', 'slickWet'], curl: ['curlBack', 'wavesBack'], f: { long: ['orcVeil', 'orcWar', 'orcSide', 'orcVeil', 'orcTail', 'elfBack'], braid: ['orcDreads', 'orcWar', 'orcDreads', 'orcPlait'], short: ['orcSide', 'elfBob', 'orcCrest', 'orcLow'], curl: ['orcSide', 'elfWave', 'curlBack'] } }
/** Голова чуть наклонена: взгляд исподлобья */
const PITCH = .12
export function orcLook(d, t, r, pick) {
  const f = t.sex === 'f', old = t.age === 'старый', g = rnd(d.seed * 41 + 7), one = l => l[Math.floor(g() * l.length)], fold = d.shape.fold
  d.shape = { ...orcShape(d.seed, f, t.skull), fold: old ? 1.15 : t.age === 'зрелый' ? f ? .22 : .55 : f ? 0 : .12 }; if (/выступ/.test(t.tusks || '')) d.shape.tk *= 1.22
  const S = one(f && SKINF[t.skin] || SKINS[t.skin] || SKINS['зелёная']), k = g() * .22, dark = g() < .5 ? '#14140c' : '#c8b890', tint = c => mix(c, dark, dark === '#14140c' ? k : k * .5); d.skinColor = tint(S[0]); d.belly = tint(S[1]); d.markColor = S[2]; d.nose = S[3]; if (old) d.skinColor = mix(d.skinColor, '#8a867a', .18)
  d.eyeWhite = one(f ? ['#b3a78e', '#aea08a', '#b8aa94'] : ['#83765e', '#8a7c62', '#766a54']); d.toothColor = one(['#d6ccb2', '#c9bc9a', '#e0d9c6']); d.stubble = f ? 0 : .7 * g(); d.noBrow = !f && g() < .18 ? 1 : 0
  if (/слом/.test(t.tusk || '')) d.tuskCut = g() < .5 ? 1 : -1; if (/золот/.test(t.teeth || '')) d.goldTooth = g() < .5 ? 1 : -1
  const H = f ? HAIR.f : HAIR, h = `${t.hair || ''} ${t.hair_style || ''}`; d.hair = /лыс|брит/.test(h) ? undefined : one(/кос/.test(h) ? H.braid : /длин/.test(h) ? H.long : /кудр/.test(h) ? H.curl : H.short); if (f && d.hair === 'orcPlait' && /мех|шкур/.test(t.clothes || '')) d.hair = 'orcWar'; /* коса по плечу утонула бы в мехе */ d.temples = 7.32; d.line = [.10 * g() * g() - .03, .05 * g()]; if (d.cam) d.cam.pitch = PITCH + (g() - .5) * .08
  // кольца и раскраска: у каждого третьего
  if (t.skull !== undefined || g() < .38) d.rings = [0, 1].map(() => Array.from({ length: Math.floor(g() * 3.4) }, (_, i) => i ? [.30 + .22 * i + .05 * g(), .045] : [1, .05 + .05 * g()]))
  if (!f && g() < .30) { d.paint = one([1, 2, 3, 4]); d.paintColor = one(['#15161a', '#d9d5c8', '#7a1f18', '#15161a']); d.paintSide = d.paint === 2 && g() < .4 ? 1 : 0 }
  if (f) { if (g() < .34) { d.paint = one([5, 5, 6, 4]); d.paintColor = d.paint === 6 ? one(['#a3161a', '#a3161a', '#15161a']) : one(['#d9d5c8', '#d9d5c8', '#7a1f18', '#15161a']); d.paintSide = g() < .5 ? 1 : -1 } if (g() < .18) d.septum = 1; if (g() < .45) d.charm = one(['claws', 'beads']) }
  if (!f && g() < .16) d.septum = 1; if (!f && g() < .18) d.tuskRing = g() < .5 ? 1 : -1; d.ringColor = one(['#8d8a86', '#8d8a86', '#a98238'])
  d.beard = t.beard && !f ? one(['short', 'full', 'goatee']) : undefined; if (f) d.breedBody = { k: .90, w: .86, lift: .62, hunch: 0 }
}
