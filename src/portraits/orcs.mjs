/** Теги полуорка → его внешность: череп, кожа, волосы, клыки */
import { orcShape } from './orc.mjs'
import { rnd } from './grow.mjs'
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')
/** [кожа, тёплое пятно, тень в складках, кровь под кожей] */
const SKINS = {
  'зелёная': [['#696f4a', '#8c8450', '#2b2f16', '#7d4a34'], ['#5d6846', '#7f7c4c', '#222c14', '#7a4434'], ['#747549', '#968652', '#33330f', '#8a5036']],
  'серо-зелёная': [['#69715a', '#8a8462', '#2a2f22', '#7c4c42'], ['#626a52', '#82805e', '#232b22', '#744640']],
  'оливковая': [['#7d7448', '#9a8450', '#38300f', '#8c5036'], ['#6e6a40', '#8e7a48', '#2e2a10', '#80482e']],
  'серая': [['#6f6c68', '#8c8070', '#2c2a2a', '#84504a'], ['#5f6266', '#7d7870', '#24262b', '#76484a']],
  'бурая': [['#846954', '#9c7f60', '#36231a', '#93493c'], ['#745a49', '#8f7355', '#2d1b10', '#863f34'], ['#95725a', '#a88660', '#432a1c', '#9c5044']],
}
const HAIR = { long: ['elfBack', 'orcTail', 'slickWet', 'orcTail', 'wavesBack'], braid: ['orcBraids'], short: ['orcCrest', 'backNape', 'orcCrest', 'orcBun', 'slickWet'], curl: ['curlBack', 'wavesBack'], f: { long: ['elfBack', 'orcLow', 'orcTail', 'elfBack', 'wavesBack'], braid: ['orcPlait', 'orcBraids'], short: ['elfBob', 'orcCrest', 'orcLow'], curl: ['elfWave', 'curlBack'] } }
export function orcLook(d, t, r, pick) {
  const f = t.sex === 'f', old = t.age === 'старый', g = rnd(d.seed * 41 + 7), one = l => l[Math.floor(g() * l.length)], fold = d.shape.fold
  d.shape = { ...orcShape(d.seed, f, t.skull), fold: old ? 1.15 : t.age === 'зрелый' ? f ? .22 : .55 : f ? 0 : .12 }; if (/выступ/.test(t.tusks || '')) d.shape.tk = Math.max(d.shape.tk, .27) * 1.25, d.shape.tr *= 1.1
  const S = one(SKINS[t.skin] || SKINS['зелёная']), k = g() * .22, dark = g() < .5 ? '#14140c' : '#c8b890', tint = c => mix(c, dark, dark === '#14140c' ? k : k * .5); d.skinColor = tint(S[0]); d.belly = tint(S[1]); d.markColor = S[2]; d.nose = S[3]; if (old) d.skinColor = mix(d.skinColor, '#8a867a', .18)
  d.eyeWhite = one(['#93815f', '#9c8a64', '#857457']); d.toothColor = one(['#cfc09a', '#c2ae80', '#d8ccae']); d.stubble = f ? 0 : .3 + .7 * g(); d.noBrow = !f && g() < .18 ? 1 : 0
  if (/слом/.test(t.tusk || '')) d.tuskCut = g() < .5 ? 1 : -1; if (/золот/.test(t.teeth || '')) d.goldTooth = g() < .5 ? 1 : -1
  const H = f ? HAIR.f : HAIR, h = `${t.hair || ''} ${t.hair_style || ''}`; d.hair = /лыс|брит/.test(h) ? undefined : one(/кос/.test(h) ? H.braid : /длин/.test(h) ? H.long : /кудр/.test(h) ? H.curl : H.short); d.temples = 7.32; d.line = [.10 * g() * g(), .07 * g()]
  d.beard = t.beard && !f ? one(['short', 'full', 'goatee']) : undefined; if (f) d.breedBody = { k: .93, w: .90 }
}
