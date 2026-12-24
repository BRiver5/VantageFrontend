/** Волосы по волоску. Прядь из locks.mjs здесь только направляющая: её ось лежит в текстуре, а видеокарта сама
 *  разводит вокруг неё десятки тонких нитей. На процессоре считаются сотни прядей, на экране — десятки тысяч волос. */
import { rnd } from './grow.mjs'
export const K = 40 // точек на прядь
const ROW = 25 // прядей в строке текстуры

/** G — пряди {pts, nor, W, tip, body, ao, whole}; dense — волос на единицу ширины; max — не больше стольких нитей */
export function comb(G, seed, { dense = 300, max = 60000, coil } = {}) {
  const r = rnd(seed * 53 + 17), h = Math.ceil(G.length / ROW) * 2, tex = new Float32Array(K * ROW * h * 4)
  let total = 0; const cnt = G.map(g => { const n = Math.max(2, g.W * dense * (g.many || 1)); total += n; return n }), k = Math.min(1, max / total), I = []
  G.forEach((g, i) => {
    const n = g.pts.length - 1, x0 = (i % ROW) * K, y0 = Math.floor(i / ROW) * 2
    for (let j = 0; j < K; j++) {
      const t = j / (K - 1), q = t * n, a = Math.min(n - 1, Math.floor(q)), u = q - a, A = (y0 * K * ROW + x0 + j) * 4, B = A + K * ROW * 4, p = g.pts[a], p1 = g.pts[a + 1], m = g.nor[a], m1 = g.nor[a + 1]
      const e = Math.min(1, t / .22), w = g.W / 2 * (g.whole ? 1 : g.root + .08 + (.92 - g.root) * e * e * (3 - 2 * e)) * (1 - (g.whole ? .25 : .62) * Math.max(0, (t - g.tip * .8) / (1.02 - g.tip * .8)) ** 1.5)
      for (let c = 0; c < 3; c++) { tex[A + c] = p[c] + (p1[c] - p[c]) * u; tex[B + c] = m[c] + (m1[c] - m[c]) * u } tex[A + 3] = g.ao(t); tex[B + 3] = Math.max(.002, w)
    }
    let m = cnt[i] * k; m = Math.floor(m) + (r() < m % 1 ? 1 : 0); for (let j = 0; j < m; j++) I.push(i, (r() * 2 - 1) * 1.12, r(), r() + (g.fade ? 1 : 0) + (g.fine ? 2 : 0))
  })
  const long = Math.max(0, ...G.map(g => { let l = 0; for (let j = 1; j < g.pts.length; j++) l += Math.hypot(...g.pts[j].map((v, c) => v - g.pts[j - 1][c])); return l }))
  return { tex, w: K * ROW, h, inst: new Float32Array(I), n: I.length / 4, segs: coil ? 44 : long > .9 ? 26 : long > .3 ? 16 : 7 }
}

export const HVS = nod => `layout(location=0)in vec4 aI;
uniform highp sampler2D uG;uniform mat4 uVP,uLP;uniform mat3 uM;uniform vec3 uC,uCam;uniform vec4 uS;uniform float uPx;
out vec3 vP,vN,vT;out vec4 vS;out vec4 vD;out float vA;
${nod}
vec4 at(int g,int k,int r){return texelFetch(uG,ivec2(g%${ROW}*${K}+k,g/${ROW}*2+r),0);}
float w1(float x,float s){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(h(vec2(i,s)),h(vec2(i+1.,s)),f)-.5;}
void main(){int g=int(aI.x+.5),k=gl_VertexID>>1;float fl=floor(aI.w),F=step(2.,fl),fd=mod(fl,2.),sd=fract(aI.w)*97.+aI.x*.13,rr=h(vec2(sd,3.1)),fly=step(.965,rr)*(1.-uS.z);
 // F — одиночные волоски: корни вразнобой, концы разной длины, без сбивания в прядки
 float t0=(1.-uS.z)*mix(min(.16,uS.z<.5?.02+.15*h(vec2(sd,4.4))*h(vec2(sd,6.1)):0.),.26*h(vec2(sd,4.4)),F),t=t0+(1.-t0)*float(k)/uS.x*mix(1.,1.-(fd>.5?.65*h(vec2(sd,9.7)):mix(.42*pow(h(vec2(sd,9.7)),2.),.55*h(vec2(sd,9.7)),F)),1.-uS.z),q=t*${K - 1}.;int a=min(int(q),${K - 2});float u=q-float(a);
 vec4 A=at(g,a,0),B=at(g,a+1,0),C=at(g,a,1),D=at(g,a+1,1);vec3 pv=at(g,max(a-1,0),0).xyz,nx=at(g,min(a+2,${K - 1}),0).xyz;
 vec3 T=normalize(mix(B.xyz-pv,nx-A.xyz,u)+1e-5);vec3 N=mix(C.xyz,D.xyz,u);N=normalize(N-T*dot(N,T)+1e-5);vec3 S=cross(T,N);float w=mix(C.w,D.w,u)*mix(1.,1.7,F);
 // волосы собираются в прядки помельче и расходятся к концам
 float cl=floor((aI.y+1.12)*3.5)/3.5-1.12+.143,uu=mix(aI.y,cl,mix(.45,.14,F)*smoothstep(.15,.8,t)*(1.-uS.z)),e=uu*1.2;
 vec3 ax=.5*(2.*A.xyz+(B.xyz-pv)*u+(2.*pv-5.*A.xyz+4.*B.xyz-nx)*u*u+(3.*A.xyz-pv-3.*B.xyz+nx)*u*u*u);
 vec3 p=ax+S*sin(e)/.932*w+N*((cos(e)-.5)*w*2.*uS.y*mix(.25,1.25,aI.z)*mix(1.,.35+.65*smoothstep(0.,.18,t-t0),1.-uS.z)+.004);
 float am=smoothstep(0.,.35,t)*min(1.,w*14.)*(uS.w*(.5+rr)+fly*.055);p+=S*am*w1(t*uS.x*.22+sd,sd)*1.6+N*am*w1(t*uS.x*.19+sd*1.7,sd+5.)*1.3+N*fly*.02;
 mat3 R=nod(p.y);vP=uM*(bow(p)-uC);vT=uM*(R*T);float en=e*mix(.85,.30,F);vN=uM*(R*normalize(N*cos(en)+S*sin(en)));
 vec3 V=normalize(uCam-vP),X=normalize(cross(vT,V)+1e-5);float r0=mix(.0040,.0024,F)*(.7+.6*h(vec2(sd,1.3)))*mix(1.,.35,smoothstep(.55,1.,float(k)/uS.x))*mix(1.,.6,fly),hw=max(r0,uPx*.62);
 vA=min(1.,r0/hw)*mix(mix(.35,.12,F)+mix(.65,.88,F)*smoothstep(0.,mix(.10,.16,F),t-t0),1.,uS.z);vP+=X*hw*(float(gl_VertexID&1)*2.-1.);vD=vec4(t,mix(A.w,B.w,u)*mix(.30,1.18,aI.z*(.45+.55*cos(uu*1.25)))*mix(1.,.98/mix(.60,1.14,smoothstep(0.,.55,t)),F*.8),h(vec2(sd,7.7)),mix(h(vec2(aI.x,cl*3.)),h(vec2(sd,5.3)),F*.65));
 vS=uLP*vec4(vP+vN*.03,1);gl_Position=uVP*vec4(vP,1);}`

export const HFS = `in vec3 vP,vN,vT;in vec4 vS,vD;in float vA;out vec4 o;
uniform sampler2DShadow uSh;uniform vec3 uCam,uKD,uCol,uTip;uniform vec4 uH;uniform float uFill;
void main(){vec3 T=normalize(vT),V=normalize(uCam-vP),N=normalize(vN);float t=vD.x,ao=clamp(vD.y,0.,1.15),r1=vD.z,r2=vD.w;
 // свет гаснет в толще волос постепенно, а не режется тенью
 float a=h(gl_FragCoord.xy)*6.28,tr=0.;vec3 s=vS.xyz*.5+.5;for(int i=0;i<12;i++){float q=float(i)*2.4+a;tr+=texture(uSh,vec3(s.xy+vec2(cos(q),sin(q))*sqrt((float(i)+.5)/12.)*.012,s.z-.002-.022*float(i%4)/3.));}tr/=12.;
 vec3 hc=L(uCol);hc=mix(hc,vec3(dot(hc,vec3(.30,.55,.15))),.18);if(uH.x>0.)hc=mix(hc,L(uTip),smoothstep(.2,.95,t+(r2-.5)*.3+(r1-.5)*.2));
 float dark=1.-smoothstep(.02,.22,dot(hc,vec3(.33)));
 hc*=mix(.72,1.30,r1*.6+r2*.4)*mix(.60,1.14,smoothstep(0.,.55,t));hc=mix(hc,hc*vec3(1.12,1.0,.84),(r2-.3)*.5);
 if(uH.y>0.)hc=mix(hc,vec3(.33,.325,.32)*(.75+.4*r2),uH.y*.22+.62*step(1.-uH.y*(.45+.4*r2),r1)*(1.-.22*uH.y));
 vec3 KC=vec3(1.32,1.11,.86)*mix(vec3(1.),vec3(.62,.66,.74),uFill),RD=normalize(vec3(.75,.45,-.75)),RC=vec3(.42,.56,.90)*mix(vec3(1.),vec3(1.05,.80,.58),uFill),FD=normalize(vec3(.25,.18,1.));
 float lum=dot(hc,vec3(.33))+.01,tk=dot(T,uKD),sk=sqrt(max(0.,1.-tk*tk)),nl=dot(N,uKD),wr=max(0.,(nl+.45)/1.45);
 vec3 col=hc*KC*mix(sk,1.,.25)*wr*mix(.10,1.,tr)*mix(.45,1.,min(1.,ao))*1.22;
 // блики волоса: первый белёсый от поверхности, второй цветной из глубины; сдвиг к корню и к концу
 float j=(r1-.5)*.16+(r2-.5)*.10;for(int i=0;i<2;i++){vec3 D=i==0?uKD:FD,E=i==0?KC*tr*smoothstep(-.1,.5,nl):vec3(.62,.58,.54)*uFill*.55*max(0.,dot(N,FD));vec3 H=normalize(D+V);float c1=dot(normalize(T+N*(.09+j)),H),c2=dot(normalize(T+N*(-.14+j*1.5)),H);
  col+=E*ao*uH.z*(mix(hc/lum*.30,vec3(.42),.6)*pow(max(0.,1.-c1*c1),90.)*mix(.55,.34,dark)+mix(hc,hc/lum*.10,.35)*pow(max(0.,1.-c2*c2),16.)*1.3);}
 float bk=max(0.,dot(-V,RD)*.5+.5);col+=RC*(max(0.,dot(N,RD))*.45+pow(1.-abs(dot(N,V)),3.)*.35*bk)*(hc*1.6+.015)*ao;
 col+=hc*(vec3(.150,.140,.165)*mix(vec3(1.),vec3(1.45,1.12,.86),uFill)*(.8+.3*N.y)+uFill*vec3(.62,.58,.54)*pow(max(0.,dot(N,FD)*.6+.4),1.6)*.9)*ao*ao;
 col*=1.20;col=col*(1.+col/3.2)/(1.+col*.62);col=pow(clamp(col,0.,1.),vec3(1./2.2));col=mix(col,col*col*(3.-2.*col),.28);
 o=vec4(col,vA);}`
