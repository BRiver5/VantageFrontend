/** Портрет как иллюстрация из книги: готовый кадр пересобирается мазками, тон — ступенями, силуэт и складки обводятся чернилами,
 *  вместо размытой сцены — живописная заливка со светом за головой. */
import { SVS } from './gl.mjs'

const VS = `#version 300 es
out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(q*2.-1.,0,1);}`
const HEAD = `#version 300 es
precision highp float;precision highp sampler2D;in vec2 q;out vec4 o;uniform float uP,uU;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+7.1;a*=.5;}return s;}
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 lab(vec3 c){c=pow(c,vec3(2.2));vec3 m=pow(max(vec3(0),mat3(.4122,.2119,.0883,.5363,.6807,.2817,.0514,.1074,.6300)*c),vec3(1./3.));return mat3(.2105,1.9780,.0259,.7936,-2.4286,.7828,-.0041,.4506,-.8087)*m;}
vec3 unlab(vec3 l){vec3 m=mat3(1.,1.,1.,.3963,-.1056,-.0895,.2158,-.0639,-1.2914)*l;m=m*m*m;return pow(clamp(mat3(4.0767,-1.2684,-.0042,-3.3077,2.6098,-.7034,.2310,-.3413,1.7076)*m,0.,1.),vec3(1./2.2));}
`
/** Силуэт: класс части в красном, глубина — в текстуре глубины */
const MASK = `#version 300 es
precision highp float;in vec2 vUV;uniform sampler2D uT;uniform int uTex;uniform float uCls;out vec4 o;void main(){if(uTex>0&&texture(uT,vUV).a<.5)discard;o=vec4(uCls,0,0,1);}`
/** Кадр с маской в прозрачности: верхний уровень уменьшения даёт средний тон фигуры */
const PREP = HEAD + `uniform sampler2D uSrc,uMask;void main(){float m=0.;for(int i=0;i<9;i++)m+=texture(uMask,q+vec2(i%3-1,i/3-1)/uP).a;m/=9.;o=vec4(texture(uSrc,q).rgb*m,m);}`
/** Направление формы: куда ложится мазок */
const FLOW = HEAD + `uniform sampler2D uSrc;void main(){vec2 e=vec2(1./uP,0);vec3 s=vec3(0);float w=0.;
 for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++){vec2 p=q+vec2(i,j)*uU*1.2/uP;float g=exp(-float(i*i+j*j)/6.);
  float x=lum(texture(uSrc,p+e.xy*uU).rgb)-lum(texture(uSrc,p-e.xy*uU).rgb),y=lum(texture(uSrc,p+e.yx*uU).rgb)-lum(texture(uSrc,p-e.yx*uU).rgb);s+=g*vec3(x*x,y*y,x*y);w+=g;}
 s/=w;float d=sqrt((s.x-s.y)*(s.x-s.y)+4.*s.z*s.z),a=.5*atan(2.*s.z,s.x-s.y)+1.5708;o=vec4(cos(2.*a)*.5+.5,sin(2.*a)*.5+.5,d/(s.x+s.y+.0004),1);}`
/** Мазок: из восьми секторов вокруг точки берётся самый ровный (анизотропный фильтр Кувахары) */
const DAUB = HEAD + `uniform sampler2D uSrc,uMask,uFlow;uniform float uR;void main(){vec4 f=texture(uFlow,q);vec2 v=f.xy*2.-1.;float a=.5*atan(v.y,v.x),A=f.z;
 float k=floor(texture(uMask,q).r*5.+.5),R=uR*uU*(k==1.?.62:k==2.?.34:k==3.?1.:k==5.?.36:1.15);
 float x=1.+A*.9;mat2 T=mat2(cos(a),sin(a),-sin(a),cos(a));vec2 S=vec2(R*x,R/x);
 vec4 m[8];vec3 s[8];for(int i=0;i<8;i++){m[i]=vec4(0);s[i]=vec3(0);}
 for(int j=-6;j<=6;j++)for(int i=-6;i<=6;i++){vec2 p=vec2(i,j)/6.;float r=dot(p,p);if(r>1.)continue;vec4 t=texture(uSrc,q+T*(p*S)/uP);if(t.a<.02)continue;vec3 c=t.rgb/t.a;
  float g=exp(-3.*r)*t.a,an=atan(p.y,p.x);for(int n=0;n<8;n++){float d=abs(mod(an-float(n)*.7854+3.14159,6.28318)-3.14159);float w=r<.001?.125:max(0.,1.-d/.7854);w*=w*g;m[n]+=vec4(c*w,w);s[n]+=c*c*w;}}
 vec4 z=vec4(0);for(int n=0;n<8;n++){if(m[n].a<1e-5)continue;vec3 c=m[n].rgb/m[n].a,d=abs(s[n]/m[n].a-c*c);float w=1./(1.+pow(900.*(d.r+d.g+d.b),4.));z+=vec4(c*w,w);}
 float m0=texture(uSrc,q).a;o=z.a>0.?vec4(z.rgb/z.a*m0,m0):vec4(0);}`
/** Объём из глубины: нормаль, сглаженная до крупных форм, — для своего бокового света */
const FORM = HEAD + `uniform sampler2D uDepth;uniform float uView;
float Z(vec2 p){float d=texture(uDepth,p).r;return d>.9999?-9.:-(240./(20.-d*14.));}
void main(){vec3 s=vec3(0);float w=0.,r=uU*2.;for(int j=-5;j<=5;j++)for(int i=-5;i<=5;i++){vec2 p=q+vec2(i,j)*uU*1.7/uP;float z=Z(p);if(z<-20.||z>-1.&&z>0.)continue;if(z==-9.)continue;
  float x1=Z(p+vec2(r/uP,0)),x0=Z(p-vec2(r/uP,0)),y1=Z(p+vec2(0,r/uP)),y0=Z(p-vec2(0,r/uP));if(x1==-9.||x0==-9.||y1==-9.||y0==-9.)continue;vec2 g=vec2(x1-x0,y1-y0)/(2.*r/uP*uView);if(dot(g,g)>40.)continue;
  float k=exp(-float(i*i+j*j)/14.);s+=k*normalize(vec3(-g,1.));w+=k;}
 vec3 n=w>0.?normalize(s):vec3(0,0,1);o=vec4(n*.5+.5,1);}`
const FINAL = HEAD + `uniform sampler2D uSrc,uMask,uDepth,uFlow,uDaub,uForm;uniform vec3 uBg1,uBg2,uInk;uniform float uS,uLine;uniform vec2 uKey;
float Z(vec2 p){float d=texture(uDepth,p).r;return d>.9999?-9.:-(240./(20.-d*14.));}
float M(vec2 p){return texture(uSrc,p).a;}
vec3 D(vec2 p){vec4 t=texture(uDaub,p);return t.rgb/max(t.a,.03);}
void main(){vec2 px=vec2(1./uP);vec4 f=texture(uFlow,q);vec2 v=f.xy*2.-1.;float a=.5*atan(v.y,v.x);vec2 T=vec2(cos(a),sin(a)),N=vec2(-T.y,T.x);
 float m=M(q),k=floor(texture(uMask,q).r*5.+.5);vec4 mean=textureLod(uSrc,vec2(.5),12.);
 float grain=0.;for(int i=-6;i<=6;i++){vec2 p=(q*uP+T*float(i)*uU*1.5)/uU;grain+=n2(p*.42)+.6*n2(p*.17+5.);}grain=(grain/13.-.8)*2.2;grain*=k==1.?.16:k==2.?0.:k==5.?.25:.75;float tooth=n2(q*uP/(uU*.9))-.5;
 // --- фигура
 vec3 c=lab(D(q));float mid=lab(mean.rgb/max(mean.a,.01)).x,lift=pow(.53/clamp(mid,.2,.9),.55);
 float l=c.x*lift;l=clamp((l-.50)*1.30+.50+(k==2.?.06:0.),0.,1.);l=mix(l,l*l*(3.-2.*l),.35);
 vec3 nf=normalize(texture(uForm,q).xyz*2.-1.),K=normalize(vec3(uKey*.92,.50));float key=dot(nf,K)+grain*.10,shade=1.-smoothstep(.06,.52,key);l=l*mix(1.03,k==2.?.95:.54,shade);l=l>.80?.80+(l-.80)*(k==1.?.45:.75):l;
 float n=7.,x=l*n+grain*.55,s=(floor(x)+smoothstep(.30,.70,fract(x)))/n;l=mix(l,s,k==2.?.35:.78);
 float sh=smoothstep(.55,.12,l),hi=smoothstep(.62,.95,l);
 c.yz*=lift*((k==1.?1.14:1.26)+.25*sh);c.yz+=sh*vec2(.010,-.022)+hi*vec2(.004,.012);c.yz=mix(c.yz,c.yz*.85+lab(uBg2).yz*.45+vec2(.006,-.018),shade*.55);
 // контровой свет цветом фона по теневому краю
 vec2 g=vec2(0);for(int i=0;i<12;i++){float t=float(i)*.5236;vec2 d=vec2(cos(t),sin(t));g+=d*(1.-M(q+d*px*uU*uLine*4.2));}g/=6.;
 float rim=max(smoothstep(.30,.85,dot(g,-uKey)),.8*smoothstep(.62,.90,dot(nf.xy,-uKey)))*(1.-hi)*smoothstep(-.35,.15,grain+.1);vec3 B=lab(uBg1);l=mix(l,max(l,.84),rim*.80);c.yz=mix(c.yz,B.yz*1.2,rim*.6);
 vec3 fig=unlab(vec3(l*.94+.045,c.yz));
 // --- чернила: складки формы и перепады глубины
 float e=0.,w=0.;for(int i=-3;i<=3;i++){vec2 p=q+T*float(i)*uU*.9*px;float A=0.,C=0.,aw=0.,cw=0.;for(int j=-4;j<=4;j++){float d=float(j)*.62,L=lum(D(p+N*d*uU*uLine*px)),g1=exp(-d*d/.72),g2=exp(-d*d/3.6);A+=L*g1;aw+=g1;C+=L*g2;cw+=g2;}float g3=exp(-float(i*i)/5.);e+=g3*(A/aw-C/cw);w+=g3;}
 e/=w;float ink=smoothstep(-.012,-.050,e)*(k==3.?.45:.85);
 float z=Z(q),dz=0.,hr=0.;for(int i=0;i<8;i++){float t=float(i)*.7854;vec2 p=q+vec2(cos(t),sin(t))*px*uU*uLine*.75;float w=Z(p)-z;if(w>dz){dz=w;hr=floor(texture(uMask,p).r*5.+.5);}}ink=max(ink,smoothstep(.10,.24,dz)*(k==3.?.2:hr==3.?.4:.9));if(k==2.)ink*=.4;
 fig=mix(fig,uInk*mix(vec3(1),fig*2.2+.2,.4),clamp(ink,0.,1.)*.86);
 // --- фон
 float st=.5+.35*uS;mat2 R=mat2(cos(st),sin(st),-sin(st),cos(st));vec2 b=q*vec2(1.)+.05*(vec2(fbm(q*3.+uS),fbm(q*3.+uS+9.))-.5);
 float str=fbm(R*b*vec2(2.2,7.)+uS)*.8+fbm(R*b*vec2(5.,26.)+uS*2.)*.2;
 float gl=exp(-dot((q-vec2(.5+.16*uKey.x,.60))*vec2(1.15,1.),(q-vec2(.5+.16*uKey.x,.60))*vec2(1.15,1.))*4.6)+(str-.5)*1.1;
 float y=gl*5.;y=(floor(y)+smoothstep(.2,.8,fract(y)))/5.;vec3 bg=unlab(mix(lab(uBg2),lab(uBg1),clamp(y,0.,1.)));bg*=1.+.10*(str-.5);
 // --- внешний контур: толще с теневой стороны
 float near=0.;float lw=uLine*(.85+.45*smoothstep(-.6,.6,dot(normalize(q-vec2(.5,.5)+1e-4),-uKey))+.5*(fbm(q*9.+uS)-.5));
 for(int i=0;i<20;i++){float t=float(i)*.31416;vec2 d=vec2(cos(t),sin(t))*px*uU*lw;near=max(near,max(M(q+d),M(q+d*.55)));}
 float line=smoothstep(.35,.65,near);
 vec3 col=mix(mix(bg,uInk,line*.95),fig,smoothstep(.45,.75,m));
 col*=1.+.03*tooth;col*=1.-.30*smoothstep(.52,.86,length((q-.5)*vec2(1.,1.05)));o=vec4(col,1);}`

/** Заливки по сценам: свет за головой и тон по краям. 0 таверна, 1 улица, 2 лес, 3 горы, 4 подземелье */
const WASH = [
  [['#e8b566', '#5a2c17'], ['#d98f78', '#4b1d2a'], ['#d8cf9a', '#4c4a26'], ['#a9c3bd', '#234043']],
  [['#a9bcd0', '#2c3a5c'], ['#e0b48a', '#4a3158'], ['#9fc4c0', '#1f3f55'], ['#cfa9bd', '#43284f']],
  [['#c6cf86', '#2c4a2f'], ['#a8cdb0', '#1f4440']],
  [['#b9d3de', '#2f5570'], ['#e6c9a0', '#6a4a44']],
  [['#a78fc6', '#2a1f45'], ['#7fb6bd', '#1d2f45']],
]
const INK = '#1b0f0d'
const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255)
/** Классы частей для кисти: 1 кожа, 2 глаза и зубы, 3 волосы, 4 одежда и рога, 5 шкура и чешуя */
const HAIR = new Set([1, 7, 10, 11, 13])
const CLASS = { 0: 1, 2: 2, 9: 2, 6: 5 }
const classOf = (p) => (HAIR.has(p.kind) ? 3 : (CLASS[p.kind] ?? 4))

export class Plate {
  constructor(gl, size) {
    this.gl = gl
    this.size = size
    const g = gl.g
    this.mask = gl.prog(SVS, MASK)
    for (const [k, f] of Object.entries({ prep: PREP, flow: FLOW, daub: DAUB, form: FORM, final: FINAL })) this[k] = gl.prog(VS, f)
    const tex = (format, w = size) => {
      const t = g.createTexture()
      g.bindTexture(g.TEXTURE_2D, t)
      if (format) g.texStorage2D(g.TEXTURE_2D, format === g.RGBA8 ? Math.floor(Math.log2(w)) + 1 : 1, format, w, w)
      const smooth = format === g.DEPTH_COMPONENT24 ? g.NEAREST : g.LINEAR
      for (const [k, v] of [[g.TEXTURE_MIN_FILTER, smooth], [g.TEXTURE_MAG_FILTER, smooth], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v)
      return t
    }
    const target = (t, depth) => {
      const f = g.createFramebuffer()
      g.bindFramebuffer(g.FRAMEBUFFER, f)
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0)
      if (depth) g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, depth, 0)
      return f
    }
    this.t = { raw: tex(null), mask: tex(g.RGBA8), depth: tex(g.DEPTH_COMPONENT24), src: tex(g.RGBA8), flow: tex(g.RGBA8), daub: tex(g.RGBA8), daub2: tex(g.RGBA8), form: tex(g.RGBA8) }
    this.f = { mask: target(this.t.mask, this.t.depth), src: target(this.t.src), flow: target(this.t.flow), daub: target(this.t.daub), daub2: target(this.t.daub2), form: target(this.t.form) }
    g.bindFramebuffer(g.FRAMEBUFFER, null)
  }

  pass(name, to, tex, set = {}) {
    const g = this.gl.g, { p, u } = this[name]
    g.bindFramebuffer(g.FRAMEBUFFER, to)
    g.viewport(0, 0, this.size, this.size)
    g.useProgram(p)
    Object.entries(tex).forEach(([k, t], i) => {
      g.activeTexture(g.TEXTURE0 + i)
      g.bindTexture(g.TEXTURE_2D, t)
      g.uniform1i(u[k], i)
    })
    for (const [k, v] of Object.entries({ uP: this.size, uU: this.unit, ...set })) if (u[k]) typeof v === 'number' ? g.uniform1f(u[k], v) : g[`uniform${v.length}fv`](u[k], v)
    g.bindVertexArray(this.gl.evao)
    g.drawArrays(g.TRIANGLES, 0, 3)
  }

  /** Перерисовать то, что сейчас на холсте. unit — толщина мазка и линии в точках: мелкому снимку нужны крупнее */
  paint(parts, { unit = 1.6, line = 2.2, daub = 5, scene = 0, seed = 1 } = {}) {
    const { gl, t, f } = this, g = gl.g, v = gl.view
    this.unit = unit
    g.activeTexture(g.TEXTURE0)
    g.bindFramebuffer(g.FRAMEBUFFER, null)
    g.bindTexture(g.TEXTURE_2D, t.raw)
    g.copyTexImage2D(g.TEXTURE_2D, 0, g.RGB, 0, 0, gl.raw.width, gl.raw.width, 0)
    // силуэт
    g.bindFramebuffer(g.FRAMEBUFFER, f.mask)
    g.viewport(0, 0, this.size, this.size)
    g.depthMask(true)
    g.enable(g.DEPTH_TEST)
    g.clearColor(0, 0, 0, 0)
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT)
    const { p, u } = this.mask
    g.useProgram(p)
    g.uniformMatrix4fv(u.uLP, false, v.VP)
    g.uniformMatrix3fv(u.uM, false, v.M)
    g.uniform3fv(u.uC, v.center)
    g.uniform3f(u.uTilt, ...v.tilt)
    g.uniform1i(u.uT, 0)
    for (const x of parts) {
      if (!x.buf.n || (x.noShadow && CLASS[x.kind] !== 2)) continue
      g.uniform1i(u.uTex, x.tex && x.kind !== 0 ? 1 : 0)
      g.uniform1f(u.uCls, classOf(x) / 5)
      g.bindTexture(g.TEXTURE_2D, x.tex || gl.white)
      g.bindVertexArray(x.buf.vao)
      g.drawElements(g.TRIANGLES, x.cast ?? x.buf.n, x.buf.type, 0)
    }
    g.disable(g.DEPTH_TEST)
    this.pass('prep', f.src, { uSrc: t.raw, uMask: t.mask })
    g.bindTexture(g.TEXTURE_2D, t.src)
    g.generateMipmap(g.TEXTURE_2D)
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR)
    this.pass('flow', f.flow, { uSrc: t.src })
    this.pass('daub', f.daub, { uSrc: t.src, uMask: t.mask, uFlow: t.flow }, { uR: daub })
    this.pass('daub', f.daub2, { uSrc: t.daub, uMask: t.mask, uFlow: t.flow }, { uR: daub }) // второй раз — пятна крупнее и чище
    this.pass('form', f.form, { uDepth: t.depth }, { uView: v.height })
    const wash = WASH[scene] ?? WASH[0], [a, b] = wash[(Math.imul(seed, 2654435761) >>> 16) % wash.length]
    const key = Math.hypot(v.key[0], v.key[1]) || 1
    this.pass('final', null, { uSrc: t.src, uMask: t.mask, uDepth: t.depth, uFlow: t.flow, uDaub: t.daub2, uForm: t.form }, { uBg1: rgb(a), uBg2: rgb(b), uInk: rgb(INK), uS: seed % 89, uLine: line, uKey: [v.key[0] / key, v.key[1] / key] })
    g.enable(g.DEPTH_TEST)
  }
}
