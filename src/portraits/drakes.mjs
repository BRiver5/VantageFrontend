/** Теги драконорождённого → его внешность: морда, чешуя, глаза, рога и всё, что растёт */
import { DRAKES, drakeShape } from './drake.mjs'
import { rnd } from './grow.mjs'
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')
/** [чешуя, второй цвет, брюхо и горло, узор, рог, кончик рога] */
const SCALES = {
  'красная': [['#9a3022', '#d8782c', '#c98a58', '#3a0f0c', '#4a2a22', '#1c1210'], ['#7a241e', '#2a1a1a', '#b56a48', '#240c0c', '#8a7258', '#3a2a20'], ['#b0452c', '#e8a040', '#dca46c', '#4a1610', '#2e2422', '#141010'], ['#6a5450', '#c23a28', '#7a605a', '#2c1c1a', '#4a3a36', '#8a2c20', 3]],
  'медная': [['#a8623a', '#4f8a72', '#d8a67c', '#4a2414', '#6a4c38', '#2c1e18'], ['#8f4f2e', '#d89a5a', '#c8946a', '#3a1c10', '#c0a684', '#5a4430']],
  'золотая': [['#c09440', '#f0d488', '#e8cf96', '#6a4614', '#e0cfa4', '#8a6a3a'], ['#a87c34', '#7a2e1c', '#dcc084', '#4e3210', '#6a5434', '#2a2016']],
  'бронзовая': [['#7d6234', '#3f7f78', '#b89c62', '#33260f', '#4a3e2c', '#1c1812'], ['#92703a', '#c8a050', '#c4a670', '#3e2e14', '#a08a64', '#463a28']],
  'синяя': [['#3a5f92', '#8fb8d8', '#a8b4b8', '#152440', '#3c4048', '#181a20'], ['#2c4a78', '#c89a50', '#8f9eac', '#101c34', '#c4b89c', '#5a5040'], ['#4a7ea6', '#d8e8f0', '#c0c8c4', '#1c3850', '#6a6e74', '#26282c']],
  'зелёная': [['#4a7046', '#b0743c', '#8e9a62', '#1c2e1a', '#5a4a34', '#241c14'], ['#5e8248', '#c8c060', '#b0b478', '#263818', '#a89a74', '#4a4028'], ['#34604e', '#74b088', '#86a07c', '#12281e', '#302e28', '#141412']],
  'чёрная': [['#38383c', '#9c2a1e', '#5a5452', '#0e0e10', '#2e2c2e', '#121112'], ['#2e3034', '#6a7480', '#4c4e50', '#0c0c0e', '#8a8072', '#3a342e'], ['#403c40', '#c87830', '#605850', '#121012', '#1e1c1e', '#5a1c14'], ['#48464a', '#b03026', '#5a5656', '#141214', '#2a282a', '#6a1c16', 3]],
  'белая': [['#c9c5be', '#c08078', '#dccac0', '#6a5c58', '#cabfae', '#a08a78'], ['#d2d0c8', '#6fa8a0', '#d8d2c4', '#5a6664', '#8e9a94', '#3e6460'], ['#bcc6cc', '#5f8cae', '#d0d4d2', '#4a5a68', '#6e7478', '#2c3036']],
  'серебряная': [['#9aa2aa', '#dfe6ea', '#c0c4c4', '#3c444c', '#c8c6bc', '#6c6a64'], ['#868e98', '#5a7aa8', '#b2b6b8', '#30363e', '#4a4c50', '#1c1e22']],
  'латунная': [['#b89a5e', '#8a4a2c', '#dcc898', '#54401c', '#8a744c', '#3a2e1c'], ['#a88c58', '#4a8478', '#ccb888', '#483818', '#d0bf98', '#6a5838']],
}
const EYE = { 'золотые': ['#e8b428', '#d8a020'], 'янтарные': ['#e07a18', '#c86414'], 'красные': ['#d8281c', '#b81c18'], 'зелёные': ['#6ac040', '#4aa860'], 'голубые': ['#2aa4e6'], 'жёлтые': ['#e8c838'] }
/** Девять образцов: чем покрыта и что растёт. Второй цвет: 1 — рёбра, 2 — бороздки, 3 — пятна у глаз и носа, 4 — концы чешуй, 5 — лобные щиты */
export const KINDS = {
  pearl: { scales: 0, edge: 2, plates: .25, gloss: .65, scale: 19, bones: { crown: 'fan', jaw: 'thin', chin: 'fangs' }, s: ['белая', 0], horn: ['#cfc4be', '#b8807a'] },
  ram: { scales: 3, edge: 5, plates: 0, gloss: .45, scale: 13, bones: { crown: 'ram', jaw: 'thorn', chin: 'tuft' }, s: ['белая', 1], horn: ['#a8aaa6', '#2c6e68'] },
  moss: { scales: 1, edge: 1, plates: 1, gloss: .55, scale: 15, bones: { crown: 'fold', jaw: 'leaf', chin: 'beard' }, s: ['зелёная', 0], horn: ['#4a5a38', '#b0743c'] },
  ember: { scales: 1, edge: 3, plates: 0, gloss: .55, scale: 15, bones: { crown: 'gems' }, s: ['красная', 3], horn: ['#4a3a36', '#8a2c20'] },
  thorn: { scales: 0, edge: 0, plates: .9, gloss: .6, scale: 16, bones: { crown: 'tall', jaw: 'thorn', chin: 'spikes', brow: 'ridge', ear: 'fin' }, s: ['чёрная', 1], horn: ['#3e3e42', '#222226'] },
  blaze: { scales: 0, edge: 0, plates: 1, gloss: .5, scale: 11, bones: { crown: 'sweep', jaw: 'slab', chin: 'slab', nose: 'ridge', brow: 'crest', locks: ['nape'] }, s: ['чёрная', 0], horn: ['#36363a', '#5a1c18'] },
  ivory: { scales: 2, edge: 4, plates: 0, gloss: .4, scale: 15, bones: { crown: 'quill', ear: 'small' }, s: ['белая', 2], horn: ['#c4c8cc', '#8a9098'] },
  brute: { scales: 0, edge: 2, plates: .5, gloss: .4, scale: 10, bones: { crown: 'crest', jaw: 'slab', chin: 'slab' }, s: ['белая', 0], horn: ['#cfc8c0', '#8a7a70'] },
  mage: { scales: 0, edge: 3, plates: .4, gloss: .5, scale: 14, bones: { crown: 'short', brow: 'knobs', locks: ['cheek', 'back', 'chin'] }, s: ['медная', 1], horn: ['#8a4a2a', '#e0b080'] },
}
/** Клыки поверх губ: [место на раскладке, направление, длина, толщина] */
const FANGS = { blaze: [[[.24, 6.605], [.04, -1, .05], .17, .036], [[.38, 6.635], [.08, -1, .0], .11, .030]], brute: [[[.27, 6.60], [.16, 1, .0], .24, .056], [[.44, 6.655], [.20, 1, .0], .14, .040]] }
export function drakeLook(d, t) {
  const f = t.sex === 'f', old = t.age === 'старый' || /потуск/.test(t.old || ''), g = rnd(d.seed * 47 + 11), one = l => l[Math.floor(g() * l.length)], who = t.skull, q = d.shape = { ...drakeShape(d.seed, f, who), fold: old ? .9 : .25 }
  // цвета
  const pr = who && KINDS[who], S = pr ? SCALES[pr.s[0]][pr.s[1]] : one(SCALES[t.scales] || SCALES['красная']), dull = c => old ? mix(c, '#8a8680', .34) : c, tw = g() * .16, to = g() < .5 ? '#14100e' : '#e8dcc4', tint = c => dull(mix(c, to, tw)); [d.skinColor, d.edgeColor, d.belly] = [tint(S[0]), dull(S[1]), tint(S[2])]; d.markColor = S[3]; const horn = pr ? pr.horn : g() < .45 ? [mix(S[0], '#1a1412', .18), g() < .5 ? mix(S[0], '#0c0a0a', .7) : mix(S[1], '#1a1210', .3)] : g() < .35 ? one([['#cfc0a0', '#6a543c'], ['#2c2826', '#100e0e'], ['#7a6248', '#2e221a'], [mix(S[0], '#1a1412', .35), mix(S[0], '#0c0a0a', .75)]]) : [S[4], S[5]]; [d.hornColor, d.hornTip] = horn; d.nose = mix(S[0], '#4a1f1a', .5)
  d.eyeColor = one(EYE[t.eyes] || [d.eyeColor]); d.eyeWhite = g() < .55 ? mix(d.eyeColor, '#2a1208', .45) : one(['#c8bca0', '#8a7a5a', '#2a1c14']); d.irisK = .92 + .3 * g(); d.toothColor = one(['#dccfae', '#c8b48a', '#e6decb'])
  // чешуя: своя у морды, но у каждого третьего — чужая
  const K = KINDS[q.kind], X = KINDS[who || (g() < .34 ? one(DRAKES) : q.kind)]; d.scales = X.scales; d.scale = X.scale * (who ? 1 : .85 + .35 * g()); d.edge = who || g() < .55 ? X.edge : one([0, 1, 2, 3, d.scales > 1 ? 4 : 1]); d.plates = who ? X.plates : g() < .7 ? X.plates : g(); d.gloss = X.gloss * (old ? .6 : 1); d.bodyScale = 6 + 2 * g(); d.marking = 0; d.mark = !who && g() < .34 ? one([1, 2, 3, 4]) : 0; d.markK = .45 + .35 * g()
  // что растёт: корона рогов, лоб, челюсть, подбородок, уши, косы
  const B = d.bones = { ...K.bones, k: 1 }; if (!who) {
    const say = `${t.horns || ''}`, crest = `${t.crest || ''}`, alt = (k, p, l) => { if (g() < p) B[k] = one(l) }
    alt('crown', .62, f ? ['fan', 'tall', 'tall', 'back', 'back', 'sweep', 'short', 'gems', 'quill', 'sail', undefined] : ['fan', 'ram', 'ram', 'fold', 'tall', 'sweep', 'sweep', 'back', 'short', 'gems', 'sail', 'crest', undefined]); alt('jaw', .5, f ? ['thin', 'thin', undefined, undefined, 'thorn'] : ['thin', 'thorn', 'leaf', 'slab', undefined]); alt('chin', .5, f ? ['fangs', undefined, undefined, 'spikes'] : ['fangs', 'spikes', 'beard', 'slab', 'tuft', undefined]); alt('brow', .45, ['knobs', 'spikes', 'ridge', 'crest', undefined]); alt('nose', .30, ['horn', 'ridge', 'ridge', undefined]); alt('ear', .35, ['fin', 'small', undefined]); if (B.locks && g() < .45) B.locks = undefined; if (g() < .20) B.locks = one([['nape'], ['back'], ['cheek'], ['back', 'chin'], ['cheek', 'back', 'chin'], ['chin']])
    if (/назад/.test(say)) B.crown = 'back'; if (crest) B.crown = 'sail', B.k = /высок/.test(crest) ? 1.35 : 1; if (/облом/.test(crest + say)) B.broken = g() < .5 ? 1 : -1
    if (B.locks && (B.crown === 'ram' || B.crown === 'fold')) B.crown = 'back'; if (B.locks?.includes('chin')) B.chin = undefined; if (B.locks?.includes('cheek')) { B.jaw = undefined; if (B.ear === 'fin') B.ear = undefined } if (B.ear === 'fin' && ['ram', 'fan', 'gems', 'fold'].includes(B.crown)) B.ear = 'small'; if (B.ear === 'small' && B.jaw) B.jaw = 'thin'
    if (!B.broken && g() < .10) B.broken = g() < .5 ? 1 : -1; B.k *= (f ? .78 : .90) + .28 * g(); B.rings = .6 + .9 * g(); B.thick = (f ? .85 : .92) + .2 * g(); if (g() < .16) B.minor = 0
  }
  d.leafTip = d.edge ? mix(d.skinColor, d.edgeColor, d.edge === 1 ? .45 : .8) : mix(d.skinColor, d.markColor, .35); d.gemColor = who === 'ember' ? '#c23a22' : one([d.edgeColor, '#b8402a', '#5aa8c8', '#c89a3a', '#5a9a5a']); d.finColor = mix(d.skinColor, d.edgeColor, d.edge ? .45 : .12); d.lockTip = mix(d.skinColor, d.edgeColor, .6)
  if (S[6] && !who) d.edge = S[6]; d.lockColor = who === 'blaze' ? '#8b8686' : B.locks?.includes('nape') && g() < .5 ? mix(d.belly, '#e0dcd4', .5) : undefined; if (d.lockColor) d.lockTip = '#cfcac4'
  const F = who ? FANGS[who] : g() < (f ? .10 : .30) ? FANGS[one(['blaze', 'brute'])] : null; q.teeth = F || undefined
  if (!who && g() < .45 && B.crown !== 'sail' || ['thorn', 'ram', 'blaze'].includes(who)) B.spine = 1; q.bones = B; q.seed = d.seed
  // раскраска; метка на лбу и светящиеся знаки — по раскладке морды
  if (!who && g() < .24) { d.paint = one([1, 2, 3, 4, 5, 6]); d.paintColor = one(['#15161a', '#d9d5c8', '#7a1f18', '#2c4a78', '#d9d5c8']); d.paintSide = g() < .5 ? 1 : -1 } else if (!who && g() < .12) { d.paint = one([7, 8]); d.paintColor = one(['#121318', '#d9d5c8', '#7a1f18']) }
  if (d.tattoo) { d.paint = d.tattoo === 'runes' ? 7 : 8; d.paintColor = d.tattooColor || '#14151a'; d.paintGlow = d.tattoo === 'runes' ? 1.1 : 0; d.tattoo = undefined }
  d.scarColor = parseInt(d.skinColor.slice(3, 5), 16) > 150 ? mix(d.skinColor, '#8a3830', .6) : mix(d.skinColor, '#ecc8b4', .62); d.ringColor = one(['#8d8a86', '#a98238']); if (g() < .16) d.charm = 'claws'; d.lashes = f ? .7 : 0
  d.breedBody = f ? { k: .90, w: .86, slope: 1, lift: .60, hunch: 0 } : undefined; /* у драконьего лба надбровье нависает: голову не наклоняем */ if (d.cam) d.cam.pitch = .13 + (g() - .5) * .12 - .24 * (q.brow.blaze || 0)
}
