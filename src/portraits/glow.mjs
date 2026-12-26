/** Настоящий мягкий свет для живой кожи: 24 направления, у каждого своя карта теней → освещённость на экране → рассеяние под кожей (красный уходит дальше всех).
 *  Ничего не нарисовано: повернётся лампа или голова — тени лягут заново. */
export const NL = 24, SIDE = 768
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** Лампа-пятно (8 точек) и купол (16): сверху холоднее и ярче, снизу тёплый отсвет. dusk — вечер: купол слабее */
export function lamps(kd, dusk = 0, wide = .30) {
  const X = unit(cross([0, 1, 0], kd)), Y = cross(kd, X), D = [], C = []
  for (let i = 0; i < 8; i++) { const a = i * 2.39996, r = wide * Math.sqrt((i + .5) / 8); D.push(unit(kd.map((v, k) => v + (X[k] * Math.cos(a) + Y[k] * Math.sin(a)) * r))); C.push([1.62, 1.50, 1.34].map(v => v * (1.02 + .25 * dusk) / 8)) }
  for (let i = 0; i < 16; i++) { const y = 1 - (i + .5) / 16 * 1.45, r = Math.sqrt(1 - y * y), a = i * 2.39996 + .7, d = [Math.cos(a) * r, y, Math.sin(a) * r], up = Math.max(0, Math.min(1, y * .5 + .5)), front = .55 + .45 * d[2]; D.push(d); C.push([.28 + .18 * up, .27 + .20 * up, .25 + .26 * up].map(v => v * front * (1 - .55 * dusk) / 16 * 3.1)) }
  return { D, C }
}
export const LIVE = `
uniform highp sampler2D uRel;
vec2 rq(vec3 r){return vec2(r.x*.5+.5,(8.6-r.y)/2.6);}
float jawed(vec3 r){return max(smoothstep(6.8,7.0,r.y),smoothstep(.72,.92,r.z+.55*smoothstep(.54,.64,abs(r.x))));}
vec3 rn(vec3 r,float hurt){return hurt>.5&&jawed(r)<.5?vec3(-r.x,r.yz):r;} // карта смотрит спереди: шея за челюстью берёт кожу с другой стороны, иначе рубец с челюсти отпечатается и на ней
float rk(vec3 r){return smoothstep(.02,.45,r.z)*smoothstep(6.0,6.12,r.y);}
`
/** Освещённость и блик в две картинки; третья величина — глубина, по ней рассеяние не перетекает через край щеки */
export const LFS = `
in vec3 vN,vP,vR,vM,vO,vT;in vec2 vUV;in float vA;in vec4 vS;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;
uniform highp sampler2DArrayShadow uSa;uniform mat4 uLm[${NL}];uniform vec3 uLd[${NL}],uLc[${NL}],uCam;uniform vec4 uSk;uniform highp sampler3D uN;` + LIVE + `
float fine(vec3 r){return texture(uN,r*2.3).r*.5+texture(uN,r*4.1+.3).r*.5;}
void main(){vec3 G=normalize(vN),V=normalize(uCam-vP);float k=rk(vR);
 vec3 dx=dFdx(vP),dy=dFdy(vP),rx=dFdx(vR),ry=dFdy(vR);vec3 r0=rn(vR,uSk.z),fx=vec3(r0.x!=vR.x?-1.:1.,1.,1.);vec4 m=texture(uRel,rq(r0));float h0=m.r,sc=clamp((-m.a*k-1.)/3.,0.,1.);
 float hx=(texture(uRel,rq(r0+rx*fx)).r-h0)*k,hy=(texture(uRel,rq(r0+ry*fx)).r-h0)*k;
 float p0=fine(vR),pk=(1.-.85*sc)*uSk.x*.0023*smoothstep(5.6,6.4,vR.y);hx+=(fine(vR+rx)-p0)*pk;hy+=(fine(vR+ry)-p0)*pk;
 vec3 a=cross(dy,G),b=cross(G,dx);float dt=dot(dx,a);vec3 N=normalize(abs(dt)*G-sign(dt)*(hx*a+hy*b));
 vec3 I=vec3(0),S=vec3(0);float r2=uSk.y*uSk.y*mix(1.,.62,sc),nv=max(.05,dot(N,V));r2*=r2;
 for(int i=0;i<${NL};i++){vec3 L0=uLd[i];float nl=dot(N,L0),gl0=dot(G,L0);if(gl0<-.25)continue;
  vec4 s=uLm[i]*vec4(vP+G*(.014+.020*(1.-max(0.,gl0)))+L0*.006,1.);vec3 q=s.xyz*.5+.5;float sh=1.;
  if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float e=.8/${SIDE}.;sh=(texture(uSa,vec4(q.xy+vec2(e,e*.4),i,q.z))+texture(uSa,vec4(q.xy+vec2(-e*.4,e),i,q.z))+texture(uSa,vec4(q.xy+vec2(-e,-e*.4),i,q.z))+texture(uSa,vec4(q.xy+vec2(e*.4,-e),i,q.z)))*.25;}
  sh*=smoothstep(-.10,.16,gl0);
  I+=uLc[i]*max(0.,nl)*sh;
  vec3 H=normalize(L0+V);float nh=max(0.,dot(N,H)),d=nh*nh*(r2-1.)+1.;S+=uLc[i]*max(0.,nl)*sh*r2/(d*d)*(.028+.972*pow(1.-max(0.,dot(V,H)),5.))/(4.*mix(nv,1.,.35));}
 // жирнее всего спинка и кончик носа, потом лоб; под глазом и у носогубки кожа матовая, иначе складки блестят как мокрые
 float ax=abs(vR.x),yy=vR.y,oil=.60+1.5*exp(-pow(ax/.050,2.))*smoothstep(6.88,6.95,yy)*smoothstep(7.44,7.28,yy)+.45*exp(-pow(ax/.30,2.)-pow((yy-7.74)/.16,2.))+.35*exp(-pow((ax-.44)/.11,2.)-pow((yy-7.10)/.07,2.))+.35*smoothstep(6.72,6.66,yy)*smoothstep(6.45,6.5,yy)*smoothstep(.30,.2,ax);
 oil*=1.-.55*exp(-pow((ax-.27)/.12,2.)-pow((yy-7.02)/.17,2.));o0=vec4(I,vP.z+10.);o1=vec4(S*(oil*step(.5,vR.z)+1.-step(.5,vR.z))*(1.-.6*sc),1.);}`
export const QVS = `#version 300 es
out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(q*2.-1.,0.,1);}`
/** Рассеяние под кожей за два прохода. uDir — шаг на единицу головы */
export const SFSS = `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D uI;uniform vec2 uDir;uniform float uW;
void main(){vec4 c=texture(uI,q);if(c.a<.5){o=c;return;}vec3 s=vec3(0),w=vec3(0),sg=vec3(.034,.018,.011)*uW;
 for(int i=-12;i<=12;i++){float x=float(i)*abs(float(i))/144.*.13*uW;vec4 t=texture(uI,q+uDir*x);if(t.a<.5)continue;float st=.12+abs(float(i));vec3 g=(.35*exp(-x*x/(sg*sg*.05))/.224+exp(-x*x/(sg*sg)))*st*exp(-pow((t.a-c.a)/.10,2.));s+=t.rgb*g;w+=g;}
 o=vec4(s/w,c.a);}`
/** Свой набор ламп: list — [x, y, z, сила], любое число; сводится к NL ближайшим и к обычной яркости лица */
export function rig(list, like, tint = [1.05, 1, .93]) {
  const L = [...list].sort((a, b) => b[3] - a[3]), G = []; for (const [x, y, z, w] of L) { if (w <= 0) continue; let g = G.length < NL ? null : G.reduce((m, q) => { const d = (q[0] * x + q[1] * y + q[2] * z) / Math.hypot(q[0], q[1], q[2]); return !m || d > m[1] ? [q, d] : m }, null)[0]; if (g) g[0] += x * w, g[1] += y * w, g[2] += z * w, g[3] += w; else G.push([x * w, y * w, z * w, w]) }
  while (G.length < NL) G.push([0, 1, 0, 0]); const D = G.map(q => unit(q.slice(0, 3))), sum = (D, C) => D.reduce((s, d, i) => s + C[i][1] * Math.max(0, d[2] * .9 + d[1] * .3), 0), k = sum(like.D, like.C) / (D.reduce((s, d, i) => s + G[i][3] * Math.max(0, d[2] * .9 + d[1] * .3), 0) || 1)
  return { D, C: G.map(q => tint.map(t => t * q[3] * k)) }
}
/** Матрица лампы: параллельный пучок вокруг середины кадра */
export function beam(d, R, look, mul) { const up = Math.abs(d[1]) > .93 ? [0, 0, 1] : [0, 1, 0]; return mul(new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / 6, 0, 0, 0, -1, 1]), look(d.map(x => x * 6), [0, 0, 0], up)) }
/** Буферы света: заводятся при первой живой коже, чудищам не нужны */
export class Glow {
  constructor(gl, W, prog, vs, common) {
    const g = this.g = gl; this.W = W; this.wide = !!g.getExtension('EXT_color_buffer_float') || !!g.getExtension('EXT_color_buffer_half_float'); if (!this.wide) return
    this.lit = prog(vs, common + LFS); this.sss = prog(QVS, SFSS); this.vao = g.createVertexArray()
    this.sa = g.createTexture(); g.bindTexture(g.TEXTURE_2D_ARRAY, this.sa); g.texStorage3D(g.TEXTURE_2D_ARRAY, 1, g.DEPTH_COMPONENT16, SIDE, SIDE, NL); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_COMPARE_FUNC, g.LEQUAL], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D_ARRAY, k, v)
    this.sf = g.createFramebuffer(); const pic = () => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA16F, W, W); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); return t }
    this.irr = pic(); this.tmp = pic(); this.spe = pic(); this.zb = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, this.zb); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, W, W)
    const fb = (...c) => { const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); c.forEach((t, i) => g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0 + i, g.TEXTURE_2D, t, 0)); g.drawBuffers(c.map((_, i) => g.COLOR_ATTACHMENT0 + i)); return f }
    this.fl = fb(this.irr, this.spe); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, this.zb); this.ft = fb(this.tmp); this.fi = fb(this.irr); g.bindFramebuffer(g.FRAMEBUFFER, null)
  }
  /** cast(program, матрица) рисует всё, что бросает тень; skin(uniforms) — саму кожу; bind(uniforms) ставит общие матрицы кадра */
  run({ L, look, mul, cast, skin, bind, noise, px, sk }) {
    const g = this.g, M = L.D.map(d => beam(d, 2.35, look, mul))
    g.bindFramebuffer(g.FRAMEBUFFER, this.sf); g.viewport(0, 0, SIDE, SIDE); g.depthMask(true); g.enable(g.DEPTH_TEST); g.disable(g.BLEND)
    M.forEach((m, i) => { g.framebufferTextureLayer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, this.sa, 0, i); if (!i) g.drawBuffers([g.NONE]); g.clear(g.DEPTH_BUFFER_BIT); cast(m, !i) })
    g.bindFramebuffer(g.FRAMEBUFFER, this.fl); g.viewport(0, 0, this.W, this.W); for (let i = 0; i < 2; i++) g.clearBufferfv(g.COLOR, i, [0, 0, 0, 0]); g.clear(g.DEPTH_BUFFER_BIT); g.useProgram(this.lit.p); const u = this.lit.u; bind(u)
    g.uniformMatrix4fv(u['uLm[0]'], false, new Float32Array(M.flatMap(m => [...m]))); g.uniform3fv(u['uLd[0]'], L.D.flat()); g.uniform3fv(u['uLc[0]'], L.C.flat()); g.uniform4fv(u.uSk, sk); g.uniform1i(u.uSa, 6); g.activeTexture(g.TEXTURE6); g.bindTexture(g.TEXTURE_2D_ARRAY, this.sa); g.uniform1i(u.uRel, 7); g.uniform1i(u.uN, 4); g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_3D, noise); skin()
    g.disable(g.DEPTH_TEST); g.useProgram(this.sss.p); g.uniform1i(this.sss.u.uI, 8); g.uniform1f(this.sss.u.uW, 1); g.activeTexture(g.TEXTURE8); g.bindVertexArray(this.vao)
    for (const [f, t, x, y] of [[this.ft, this.irr, px, 0], [this.fi, this.tmp, 0, px]]) { g.bindFramebuffer(g.FRAMEBUFFER, f); g.bindTexture(g.TEXTURE_2D, t); g.uniform2f(this.sss.u.uDir, x, y); g.drawArrays(g.TRIANGLES, 0, 3) }
    g.enable(g.DEPTH_TEST); g.bindFramebuffer(g.FRAMEBUFFER, null)
  }
}
/** Карта рельефа flesh.mjs → картинка с дробными числами */
export function field(g, D, w, h) { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, w, h, 0, g.RGBA, g.FLOAT, D); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); return t }
