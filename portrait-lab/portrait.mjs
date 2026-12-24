/** Портрет: описание внешности → части для рисовальщика */
import { Head, loadPack, fit, normals, mesh, eyeball } from './geom.mjs'
import { beard, braid, hair as growHair, STYLES, tube } from './grow.mjs'
import { paint } from './paint.mjs'
import { garment } from './cloth.mjs'
import { GL } from './gl.mjs'
const DATA = import.meta.url.replace(/[^/]*$/, 'data/')
const image = async u => { const b = await (await fetch(u)).blob(); return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) }
export class Studio {
  static async open(size) { const s = new Studio(); const [ix, base] = await Promise.all([fetch(DATA + 'index.json').then(r => r.json()), loadPack(DATA + 'base.bin')]); s.ix = ix; s.head = new Head(base); s.gl = new GL(size); s.items = {}; s.tex = {}; s.scalp = await s.texture('scalp'); return s }
  item(n) { return this.items[n] ||= loadPack(DATA + n + '.bin') }
  texture(n, o) { return this.tex[n] ||= image(DATA + n + '.webp').then(i => this.gl.texture(i, o)) }
  async build(d) {
    const G = this.gl, A = this.head.a, P = this.head.shape(d), N = normals(P, A.vi, A.idx), parts = []
    const wear = async (name, o) => { const [it, tex] = await Promise.all([this.item(name), this.ix.items[name].tex ? this.texture(this.ix.items[name].tex) : null]), Q = fit(it, P); o.warp?.(Q); parts.push({ buf: G.upload(mesh(Q, o.round ? Q.map((v, i) => { const j = i - i % 3, a = Q[j], b = Q[j + 1] - o.round[1], c = Q[j + 2] - o.round[2]; return [a, b, c][i % 3] / (Math.hypot(a, b, c) || 1) }) : normals(Q, it.arrays.vi, it.arrays.idx), it.arrays.vi, it.arrays.uv, it.arrays.idx)), tex, ...o }) }
    let top = -9, chin = 9; for (let i = 0; i < P.length; i += 3) { if (A.pos[i + 1] > 8.2 && Math.abs(A.pos[i]) < .4) top = Math.max(top, P[i + 1]); if (Math.hypot(A.pos[i], A.pos[i + 1] - 6.17, A.pos[i + 2] - 1.38) < .12) chin = Math.min(chin, P[i + 1]) }
    const hh = top - chin; parts.frame = { center: [0, chin + hh * .30, .25], height: hh * 1.95 }
    const skin = d.skin || 'light-female-young'
    const art = paint(d), decal = art && G.texture(art, { pre: true })
    parts.push({ kind: 0, paint: decal, own: decal, buf: G.upload(mesh(P, N, A.vi, A.uv, A.idx, A.pos, A.ao)), tex: await this.texture('skin-' + skin), scalp: await this.scalp, u: { uCol: d.skinColor || '#d9a888', uMean: this.ix.skins[skin], uCol2: d.lipColor || '#a04a48', uHair: d.stubbleColor || d.hairColor || d.beardColor || '#3a281c', uK: [d.skinSat ?? 1, d.skinCon ?? 1, d.scalp ?? (d.hair && !['mohawk', 'topknot', 'tonsure', 'fringe', 'fire'].includes(d.hair) ? 1.5 : 0), Math.max(d.stubble ?? 0, d.beard && d.beard !== 'moustache' && d.beard !== 'goatee' && d.beard !== 'chops' ? .8 : 0)], uK2: [d.lipstick ?? 0, 1, d.shine ?? 1, 0], uK3: [d.glow || 0, 0, 0, 0] } })
    for (const s of d.patch ? 'r' : 'lr') { const blind = d.blind === 'both' || d.blind === s, e = eyeball(P, A['eye_' + s]); parts.push({ kind: 2, buf: G.upload(e), noShadow: true, u: { uCol: blind ? '#aab3b6' : d.eyeColor || '#5a7d92', uCol2: d.eyeWhite || '#ddd4ca', uGaze: d.gaze || [Math.sin((d.cam?.yaw ?? -.38) * -.85), -.02, 1], uK: [d.iris ?? .46, d.slit ? 1 : 0, blind ? .1 : d.pupil ?? 1, .40], uK2: [d.eyeGlow ? 3 : 0, 0, 0, 0] } }) }
    await wear(d.teeth || 'teeth', { kind: 3, noShadow: true, u: { uK: [1, 0, .5, 40], uK2: [0, .75, 0, 0] } })
    const own = (m, o) => parts.push({ buf: G.upload(m), ...o }), seed = d.seed || 1
    const hc = d.hairColor || '#3a281c', hair = { uHair: hc, uCol2: '#888888', uK: [1, 0, .45, 0] }
    if (d.brow) await wear(d.brow, { kind: 1, blend: true, noShadow: true, u: { ...hair, uHair: d.browColor || hc, uK: [.7, 0, 0, 0] } })
    if (d.lash) await wear(d.lash, { kind: 1, blend: true, noShadow: true, u: { ...hair, uHair: '#120c0a', uK: [.6, 0, 0, 0] } })
    for (const w of d.wear || []) await wear(w.name, { kind: 3, u: { uCol: w.color || '#ffffff', uK: [w.color ? 2.2 : 1, w.color ? .8 : 0, .06, 12], uK2: [0, 1, 0, 0] } })
    // одежда слоями: снизу вверх
    let under = P
    for (const c of d.cloth || []) { const g = garment(P, N, A, c, under); under = g.top; own(g, { kind: 4, u: { uCol: c.color, uCol2: c.color2 || '#b89a5a', uHair: c.color3 || '#2a1c14', uK: [c.mat || 0, c.trim || 0, c.zig || 3.2, c.zig ? 1 : 0], uK2: [c.lace ? 1 : 0, c.lace || 5.4, c.flowers || 0, seed % 13] } }) }
    const strands = await this.texture('strands')
    if (d.hood) await wear(d.hood, { kind: 3, u: { uCol: d.hoodColor || '#4a3a2c', uK: [7, .85, .02, 8], uK2: [0, 1, 0, 0] } })
    if (d.hood); // под капюшоном причёски не видно, снаружи остаются только косы
    else if (d.hair === 'fire') own(growHair(P, N, A, 'fire', seed), { kind: 1, soft: true, noShadow: true, tex: strands, u: { uHair: '#e8661a', uCol2: '#ffc24a', uK: [1.3, .35, 0, 0], uK2: [1, 0, 0, 0] } })
    else if (d.hair && STYLES[d.hair]) own(growHair(P, N, A, d.hair, seed, d.front), { kind: 1, soft: true, tex: strands, u: hair })
    else if (d.hair) { // готовая причёска; wave — волна по длине, cutAt — подрезать ниже подбородка
      const y0 = chin + hh * .55, w = d.wave || 0, warp = w ? Q => { for (let i = 0; i < Q.length; i += 3) { const k = Math.max(0, y0 - Q[i + 1]); if (!k) continue; const a = Q[i + 1] * 5.2 + Math.sign(Q[i]) * .7, e = Math.min(1, k * 1.2) * w; Q[i] += Math.sign(Q[i]) * (Math.sin(a) * .11 + .10) * e; Q[i + 2] += Math.cos(a * .9) * .08 * e } } : null
      const afro = d.hair === 'afro01'; await wear(d.hair, { kind: 1, soft: true, warp, round: afro && [0, chin + hh * .62, .2], u: { ...hair, uK: [1, 0, afro ? .15 : .45, afro ? .85 : 0], uK2: [0, d.hair === 'long01' ? .7 : 0, 0, 0] } }) }
    if (d.beard) own(beard(P, N, A, d.beard, seed), { kind: 1, soft: true, tex: strands, u: { ...hair, uHair: d.beardColor || hc } })
    // рога и клыки растут из точек кожи
    const at = (x, y, z) => { let b = 9, q = 0; for (const j of A.vi) { const i = j * 3, e = Math.hypot(A.pos[i] - x, A.pos[i + 1] - y, A.pos[i + 2] - z); if (e < b) b = e, q = i } return [P[q], P[q + 1], P[q + 2]] }
    const off = (p, s, l) => l.map(([x, y, z]) => [p[0] + s * x, p[1] + y, p[2] + z])
    if (d.horns) for (const s of [1, -1]) { const p = at(.40 * s, 8.08, 1.02), H = { back: [[[-.02, -.14, -.08], [.05, .22, .10], [.16, .55, -.10], [.24, .72, -.55], [.24, .66, -1.05]], .15], short: [[[0, -.12, -.06], [.04, .16, .08], [.07, .36, .06], [.05, .52, -.04]], .10], curled: [[[0, -.14, -.10], [.16, .16, .02], [.40, .22, -.30], [.55, -.10, -.62], [.58, -.52, -.55], [.62, -.72, -.18], [.72, -.60, .12]], .165], up: [[[0, -.14, -.08], [.12, .18, .08], [.22, .55, .06], [.16, .95, -.06], [.06, 1.2, -.02]], .13], cut: [[[0, -.12, -.06], [.05, .10, .08], [.08, .24, .10]], .14] }, k = d.horns === 'broken' ? (s > 0 ? 'cut' : 'back') : d.horns, [path, r] = H[k]; own(tube(off(p, s, path), t => r * (k === 'cut' ? (t > .985 ? .02 : 1 - .15 * t) : 1.02 - t ** 1.3), { ring: k === 'cut' ? .02 : .035, n: 60, nu: 18 }), { kind: 3, u: { uCol: d.hornColor || '#4a3d34', uK: [0, 0, .22, 22], uK2: [0, 1, 0, 0] } }) }
    if (d.tusks) for (const s of [1, -1]) { const p = at(.17 * s, 6.60, 1.45), k = d.tusks; own(tube(off(p, s, [[0, -.10, -.14], [0, -.01, .0], [.02, .10 * k, .05], [.025, .21 * k, .035]]), t => .042 * (1.04 - t ** 1.7), { n: 20, nu: 12 }), { kind: 3, u: { uCol: '#cdbb93', uK: [0, 0, .5, 40], uK2: [0, 1, 0, 0] } }) }
    if (d.braid) { const p = at(.62, 6.75, -.2), f = d.braid === 'pair' ? [1, -1] : [1]; for (const s of f) own(braid(off([p[0] * s, p[1], p[2]], s, [[-.12, .25, -.10], [.02, -.10, .10], [.02, -.65, .42], [-.08, -1.15, .85], [-.12, -1.9, 1.05]]), .20, seed + s), { kind: 1, tex: strands, u: hair }) }
    for (const x of ['earring']) if (d[x]) { const p = at(.70, 6.86, .62); own(tube(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * 6.283; return [p[0] + .02 + Math.sin(a) * .012, p[1] - .075 - Math.cos(a) * -.075, p[2] + Math.sin(a) * .07] }), () => .012, { nu: 8, n: 32 }), { kind: 3, u: { uCol: '#b98a34', uK: [0, 0, 1.4, 30], uK2: [1, 1, 0, 0] } }) }
    if (d.glasses) { const gm = { kind: 3, u: { uCol: '#a5803c', uK: [0, 0, 1.1, 30], uK2: [1, 1, 0, 0] } }, C = ['l', 'r'].map(s => eyeball(P, A['eye_' + s]).c), zf = Math.max(C[0][2], C[1][2]) + .42
      C.forEach((c, i) => { const s = i ? -1 : 1; own(tube(Array.from({ length: 25 }, (_, k) => { const a = k / 24 * 6.28319; return [c[0] + Math.cos(a) * .215, c[1] - .03 + Math.sin(a) * .195, zf - .10 * Math.max(0, s * Math.cos(a))] }), () => .013, { nu: 8, n: 60 }), gm); const e = at(.72 * s, 7.22, .55); own(tube([[c[0] + s * .215, c[1], zf - .10], [e[0] + s * .07, c[1] + .02, zf - .45], [e[0] + s * .05, e[1] + .10, e[2]], [e[0], e[1] - .02, e[2] - .22]], () => .011, { nu: 8, n: 24 }), gm) }); own(tube([[C[1][0] + .21, C[1][1], zf], [0, C[0][1] + .05, zf + .04], [C[0][0] - .21, C[0][1], zf]], () => .012, { nu: 8, n: 14 }), gm) }
    if (d.patch) { // повязка: выпуклый лоскут над глазом и ремешок вокруг головы
      const e = eyeball(P, A.eye_l), V = [], I = [], nr = 8, na = 28; for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const a = i / na * 6.28319, q = j / nr, x = Math.cos(a) * .25 * q, y = Math.sin(a) * .21 * q * (Math.sin(a) < 0 ? 1.1 : 1), z = .245 - .20 * q * q - x * .28; V.push(e.c[0] + x + .01, e.c[1] + y, e.c[2] + z + .04, x * 2.6 + .25, y * 2.6, 1, 0, 0, x, y, 0, 1); if (j < nr && i < na) { const b = j * (na + 1) + i; I.push(b, b + na + 1, b + 1, b + 1, b + na + 1, b + na + 2) } }
      own({ V: new Float32Array(V), idx: new Uint16Array(I) }, { kind: 3, u: { uCol: '#241a15', uK: [0, 0, .18, 16], uK2: [0, 1, 0, 0] } })
      const n = v => { const i = v * 3; return [0, 1, 2].map(k => P[i + k] + N[i + k] * .03) }, near = (x, y, z) => { let b = 9, q = 0; for (const j of A.vi) { const i = j * 3, l = Math.hypot(A.pos[i] - x, A.pos[i + 1] - y, A.pos[i + 2] - z); if (l < b) b = l, q = j } return n(q) }
      for (const l of [[[.16, 7.42, 1.36], [0, 7.58, 1.52], [-.2, 7.76, 1.42], [-.42, 7.9, 1.16], [-.6, 7.98, .8]], [[.52, 7.36, 1.2], [.64, 7.42, .95], [.70, 7.48, .7], [.72, 7.55, .4]]]) own(tube(l.flatMap((p, i) => i ? [.33, .66, 1].map(t => p.map((v, k) => l[i - 1][k] + (v - l[i - 1][k]) * t)) : [p]).map(p => near(...p)).filter((p, i, a) => !i || Math.hypot(...p.map((v, k) => v - a[i - 1][k])) > .03), () => .022, { nu: 8, n: 30 }), { kind: 3, u: { uCol: '#2a1f18', uK: [0, 0, .15, 16], uK2: [0, 1, 0, 0] } }) }
    if (d.wings) { const V = [], I = []; for (const s of [1, -1]) for (const [a0, len, k] of [[.85, 2.4, 1], [-.05, 1.8, .8]]) { const b0 = V.length / 12, nu = 16, nv = 12; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, a = a0 + (u - .5) * .95, l = len * v * (.70 + .30 * Math.sin(u * Math.PI)); V.push(s * (.25 + Math.cos(a) * l), 5.7 + Math.sin(a) * l, -.75 - .2 * v, 0, .2, 1, u, v, u, v, 0, 1); if (j < nv && i < nu) { const b = b0 + j * (nu + 1) + i; I.push(b, b + nu + 1, b + 1, b + 1, b + nu + 1, b + nu + 2) } } }
      own({ V: new Float32Array(V), idx: new Uint16Array(I) }, { kind: 5, noShadow: true, blend: true, u: { uCol: d.wings } }) }
    if (d.fins) { const V = [], I = []; for (const s of [1, -1]) { const p = at(.70 * s, 7.15, .55), b0 = V.length / 12, nu = 24, nv = 8; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, a = -1.05 + u * 2.3, l = (.10 + .62 * v) * (1 + .13 * Math.sin(u * 34) * v); V.push(p[0] + s * (.02 + .30 * v), p[1] + Math.sin(a) * l * .95, p[2] + .12 - Math.cos(a) * l * .75, s * .5, .1, .9, u, v, u * 5.4, v, 1, 1); if (j < nv && i < nu) { const b = b0 + j * (nu + 1) + i; I.push(b, b + nu + 1, b + 1, b + 1, b + nu + 1, b + nu + 2) } } }
      own({ V: new Float32Array(V), idx: new Uint16Array(I) }, { kind: 5, u: { uCol: d.skinColor, uK: [1, 0, 0, 0] } }) }
    return parts
  }
}
