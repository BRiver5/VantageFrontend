/** WebGL-рисовальщик портретов: тень от ключевого света, кожа, волосы, ткань. Один холст на все портреты. */
import { STRIDE } from './geom.mjs'
import { EDGE, glsl, TOP } from './beard.mjs'
import { Glow, lamps, LIVE, rig } from './glow.mjs'
const COMMON = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return n2(p)*.5+n2(p*2.03+7.)*.27+n2(p*4.1+3.)*.15+n2(p*8.3)*.08;}
vec3 L(vec3 c){return pow(c,vec3(2.2));}
`
/** Наклон и поворот головы на шее: плечи остаются, длинные волосы ниже шеи свисают прямо */
const NOD = `uniform vec3 uTilt;mat3 nod(float y){vec2 a=uTilt.xy*smoothstep(uTilt.z-.75,uTilt.z-.08,y);float c=cos(a.x),s=sin(a.x),e=cos(a.y),f=sin(a.y);return mat3(c,s,0,-s,c,0,0,0,1)*mat3(e,0,-f,0,1,0,f,0,e);}
vec3 bow(vec3 p){vec3 q=vec3(0,uTilt.z-.15,0);return nod(p.y)*(p-q)+q;}
`
const VS = COMMON + NOD + `
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aUV;layout(location=3)in vec3 aR;layout(location=4)in float aA;layout(location=5)in vec3 aT;
uniform mat4 uVP,uLP;uniform mat3 uM;uniform vec3 uC;out vec3 vN,vP,vR,vM,vO,vT;out vec2 vUV;out float vA;out vec4 vS;
void main(){mat3 K=nod(aP.y);vec3 p=uM*(bow(aP)-uC);vP=p;vT=uM*(K*aT);vN=uM*(K*aN);vO=aN;vUV=aUV;vR=aR;vM=aP;vA=aA;vS=uLP*vec4(p+vN*.012,1);gl_Position=uVP*vec4(p,1);}`
const FS = COMMON + `
in vec3 vN,vP,vR,vM,vO,vT;in vec2 vUV;in float vA;in vec4 vS;out vec4 o;
uniform mat3 uM;uniform int uKind,uPass;uniform sampler2D uT,uPaint,uScalp,uOil;uniform highp sampler3D uN;uniform sampler2DShadow uSh;uniform vec3 uCam,uCol,uMean,uCol2,uHair,uGaze,uBeard,uDeep;uniform vec4 uOd,uHn,uK,uK2,uK3,uWr,uWb,uHr,uHs,uHl,uBd,uRl;uniform float uFill,uDusk;uniform vec3 uKD;uniform sampler2D uIrr,uSpe;uniform float uLive,uPx;uniform sampler2D uEye,uTone,uInk;uniform vec4 uE1,uE2,uIk;
` + LIVE + `
const vec3 FD=normalize(vec3(.9,.05,.55)),RD=normalize(vec3(.75,.45,-.75));
#define KD uKD
#define KC (vec3(1.32,1.11,.86)*mix(vec3(1.),vec3(.62,.66,.74),uFill))
const vec3 FC=vec3(.07,.09,.15),RC=vec3(.42,.56,.90),AC=vec3(.150,.140,.165);
float shadow(){vec3 s=vS.xyz/vS.w*.5+.5;float r=0.,a=h(gl_FragCoord.xy)*6.28;mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
 for(int i=0;i<12;i++){float t=float(i)*2.4;vec2 q=m*vec2(cos(t),sin(t))*sqrt((float(i)+.5)/12.)*.0085*(1.+uDusk*1.2);r+=texture(uSh,vec3(s.xy+q,s.z-.0022));}return r/12.;}
vec3 bump(vec3 N,float hgt,float k){vec3 dx=dFdx(vP),dy=dFdy(vP);float hx=dFdx(hgt),hy=dFdy(hgt);vec3 a=cross(dy,N),b=cross(N,dx);float d=dot(dx,a);return normalize(abs(d)*N-k*sign(d)*(hx*a+hy*b));}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float o=0.;for(int k=0;k<8;k++){vec3 g=vec3(k&1,(k>>1)&1,k>>2),w=mix(1.-f,f,g);o+=w.x*w.y*w.z*h3(i+g).x;}return o;}
// ячейки чешуи: x — до центра, y — до границы, z — номер
// плоские ячейки: ближайшая, расстояние до границы, номер
vec3 cel(vec2 p,float j){vec2 i=floor(p),f=p-i;float a=9.,b=9.,k=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),o=vec2(h(i+g),h(i+g+37.))-.5;o.x=o.x*j+(mod(i.y+g.y,2.)-.5)*.5;o.y*=j;vec2 r=g+.5+o-f;float q=dot(r,r);if(q<a){b=a;a=q;k=h(i+g+11.);}else if(q<b)b=q;}return vec3(sqrt(a),sqrt(b)-sqrt(a),k);}
// внахлёст, острым концом вверх по y: [до края, вдоль чешуи, номер]
vec3 shing(vec2 p,float n0){float r=floor(p.y);for(int k=2;k>=0;k--){float i=r-float(k),t=(p.y-i)/2.4;if(t<0.||t>1.)continue;float q=p.x+.5*mod(i,2.),c=floor(q),j=h(vec2(c,i)+n0),f=q-c-.5+(j-.5)*.10,w=.56*pow(1.-t,.62)*(.92+.16*j),e=w-abs(f);if(e>0.)return vec3(e,t,j);}return vec3(0.,1.,.5);}
vec3 cell(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),q=h3(i+g),r=g+q*.8+.1-f;float d=dot(r,r);if(d<a){b=a;a=d;id=q.x+q.y;}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b)-sqrt(a),fract(id*7.3));}
// шум, усреднённый вдоль T
/* татуировка: краска под кожей. Развёртки — в ink.mjs; uIk — [есть, возраст, свечение]. Старая краска расплылась, выцвела и ушла в синеву, рубец её рвёт */
vec3 inked(vec3 c,float keep,float man,out vec3 e){e=vec3(0);vec3 r=vR;vec2 j=(vec2(n3(r*46.),n3(r*46.+5.))-.5)*.0042;float x=abs(r.x),ear=smoothstep(.735,.775,x)*step(6.78,r.y)*step(r.y,7.50)*step(r.z,.66);
 vec2 q=vec2(((r.x+j.x)/.85*.5+.5)/3.,(8.5-r.y+j.y)/2.55),w=vec2((1.+2.*((atan(r.x,r.z-.3)+j.x)/2.9*.5+.5))/3.,(8.9-r.y+j.y)/4.);float b=uIk.y*1.6,f=smoothstep(.10,.34,r.z)*jawed(r)*smoothstep(.76,.72,x);
 vec4 a=texture(uInk,q,b)*f,d=texture(uInk,w,b)*(1.-ear),k=a+d*(1.-a.a);k*=keep*man;
 if(uIk.z>0.){vec4 h=textureLod(uInk,q,4.2)*f+textureLod(uInk,w,4.2)*(1.-ear);e=L(k.rgb/max(k.a,.001))*(k.a*uIk.z*1.05)+pow(max(h.rgb,vec3(0.)),vec3(1.7))*keep*uIk.z*.55;}
 if(k.a<.004)return c;vec3 p=L(k.rgb/k.a);float dk=1.-smoothstep(.02,.20,dot(p,vec3(.33)));p+=vec3(.004,.020,.026)*uIk.y*dk;
 float t=k.a*mix(.99,.93,uIk.y)*mix(1.,.66+.40*n3(r*13.)+.16*n3(r*70.),uIk.y*uIk.y);return mix(c,p*.80+c*mix(.02,.10,uIk.y),clamp(t,0.,1.));}
float lic(vec3 p,vec3 T,float f,float st,float gain){float r=0.;for(int i=-7;i<=7;i++)r+=texture(uN,(p+T*st*float(i))*f/32.).r*(.5+.5*cos(float(i)*.3927));return clamp((r/8.-.5)*gain*.86+.5,0.,1.);}
// мазок: у каждой ячейки свой небольшой наклон
vec3 dab(vec3 p){vec3 i=floor(p),f=fract(p),b=vec3(0);float a=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),q=h3(i+g),r=g+q-f;float d=dot(r,r);if(d<a){a=d;b=q;}}return b-.5;}
// окрас шкуры: uCol спина, uCol2 брюхо, uMean рисунок; маски m посчитаны при лепке — брюхо, рисунок, тёмное
// губы: края по точкам разметки лица, от середины к уголку через .045; между ними плавная кривая
const float LU[9]=float[9](6.703,6.681,6.704,6.711,6.699,6.677,6.649,6.611,6.585),LD[9]=float[9](6.496,6.495,6.496,6.504,6.521,6.545,6.575,6.609,6.640);
float curve(float a,float b,float c,float d,float u){return .5*(2.*b+(c-a)*u+(2.*a-5.*b+4.*c-d)*u*u+(3.*b-a-3.*c+d)*u*u*u);}
vec2 lipEdge(float x){float k=min(x/.045,5.999);int i=int(k);float u=k-float(i);return vec2(curve(LU[i],LU[i+1],LU[i+2],LU[i+3],u),curve(LD[i],LD[i+1],LD[i+2],LD[i+3],u));}
vec3 coat(vec3 m){return mix(mix(L(uCol),L(uMean),clamp(m.y,0.,1.)),L(uCol2),clamp(m.x,0.,1.));}
// цвет волос по силе мазка: тёмная прожилка — свой цвет — кремовый гребень
vec3 strand(vec3 hc,float s){float l=dot(hc,vec3(.30,.55,.15));vec3 dk=hc*mix(vec3(.20,.17,.15),vec3(.30,.24,.20),smoothstep(.05,.4,l)),lt=mix(vec3(l),hc,.80)*1.35+vec3(.075,.064,.050)*(.34+l*2.8);hc=mix(vec3(l),hc,.88);return s<.5?mix(dk,hc,smoothstep(.0,.5,s)):mix(hc,lt,smoothstep(.5,1.,s));}
// короткие волоски на коже: s — место, w — густота, hb — цвет, ln — длина, lean — наклон. Корни просвечивают тенью, часть волос светлее
vec3 whisk(vec3 c,vec2 s,float w,vec3 hb,float ln,float lean){if(w<.01)return c;c=mix(c,c*vec3(.70,.74,.80),clamp(w*.62,0.,.80));float gr=smoothstep(.10,.35,dot(hb,vec3(.33)));
 for(int k=0;k<4;k++){float f=float(k);vec2 p=s*vec2(80.+15.*f,46./ln+7.*f)+f*7.3;p.x+=p.y*lean*ln*(1.+.3*f);p.y+=h(vec2(floor(p.x),f+3.));vec2 i=floor(p),q=fract(p)-.5;float r1=h(i+f),r2=h(i+31.+f);q.x+=(r1-.5)*.6+q.y*(r2-.5)*.9;float d=smoothstep(.20,.06,abs(q.x))*smoothstep(.5,.25,abs(q.y+(r2-.5)*.3))*step(1.-clamp(w*.85,0.,1.1),r2*.5+r1*.5+.16*smoothstep(.04,.30,w)-.02);
  c=mix(c,mix(hb*mix(.55,.30,gr),hb*1.18+.02,step(.62,h(i+77.))*gr),d*.62*smoothstep(.03,.30,w));}return c;}
void main(){
 vec3 N=normalize(vN),V=normalize(uCam-vP);bool back=!gl_FrontFacing;if(uKind!=0&&uKind!=2&&uKind!=6&&uKind!=9&&dot(N,V)<0.)N=-N;
 vec4 t=vec4(1);vec3 c;float a=1.,spec=.0,gl=20.,wrap=.0,ao=vA,sss=0.;vec3 em=vec3(0),sc=vec3(1),tg=vec3(0,1,0);float hs=.5;
 float sh=shadow(),hs1=0.,lipk=0.;vec4 fm0=vec4(0);
 if(uKind==0){ // кожа
  t=texture(uT,vUV);vec3 lo=L(textureLod(uT,vUV,5.).rgb),q=pow(lo/L(uMean),vec3(.85))*pow(max(L(t.rgb)/lo,vec3(.02)),vec3(uK3.y));vec3 lum=vec3(dot(q,vec3(.3,.55,.15)));
  q=mix(lum,q,uK.x);c=L(uCol)*pow(max(q,vec3(.001)),vec3(uK.y));if(uFill>0.)c*=mix(vec3(1.22,.98,.78),vec3(1.),smoothstep(.06,.34,dot(L(uCol),vec3(.33))));
  float x=abs(vR.x),y=vR.y,z=vR.z;bool live=uLive>.5;vec4 fm=vec4(0);if(live){fm=texture(uRel,rq(rn(vR,uE2.w-1.)))*rk(vR);lum=vec3(1);c=L(uCol)*texture(uTone,vec2(vR.x*.5+.5,(8.6-vR.y)/3.25)).rgb;}
  float face=smoothstep(.35,.95,z)*smoothstep(6.1,6.4,y);
  bool man=uFill>0.;float hairy=0.,lip=0.,lv=0.,rib=0.,oil=0.,tz=0.,lz=0.;vec2 le=lipEdge(x);
  if(man){ // губы рисуем сами, с текстур они стёрты (scripts/portraits/unlip.py); край мягкий и чуть неровный
   float e=(n2(vR.xy*60.)-.5)*.006;if(live){le.y-=.010*smoothstep(.02,.15,x);le.x-=.006*exp(-pow((x-.042)/.020,2.));}
   lip=smoothstep(.007,-.007,y-le.x+e)*smoothstep(.011,-.011,le.y-y+e)*smoothstep(.268,.250,x)*smoothstep(1.15,1.3,z);
   lv=y>6.606?(y-6.606)/max(.004,le.x-6.606):(6.606-y)/max(.004,6.606-le.y);}
  // нарисованный свет сверху: лоб, спинка носа и скулы светлее, глазницы и низ лица темнее; цвет по зонам
  if(!live){vec3 no=normalize(normalize(vO)+dab(vR*vec3(8.,6.,8.))*.05);float pl=smoothstep(-.35,.95,dot(no,normalize(vec3(0.,.60,.80))));float sd=mix(mix(.46,.60,uFill),1.08,pl);if(man)sd=mix(sd,.98,.68*smoothstep(.26,.16,x)*smoothstep(6.78,6.86,y)*smoothstep(7.42,7.25,y)*smoothstep(1.15,1.35,z));float lidz=man?smoothstep(.09,.17,x)*smoothstep(.62,.50,x)*smoothstep(7.335,7.36,y)*smoothstep(7.55,7.46,y)*step(1.1,z):0.;sd=mix(sd,1.03,.8*lidz);if(man){float rt=uWb.w*exp(-pow((x-.155)/.065,2.)-pow((y-7.365)/.070,2.))*step(1.2,z);sd=mix(sd,1.0,min(1.,rt*1.1));lidz=max(lidz,rt);}lz=lidz;if(man)sd=mix(sd,max(sd,.88),smoothstep(7.48,7.66,y)*smoothstep(.20,.42,x)*smoothstep(.2,.6,z));c*=pow(vec3(sd),vec3(.80,1.10,1.22));
  float rd=exp(-pow((x-.44)/.20,2.)-pow((y-6.98)/.20,2.))*.8+exp(-pow(x/.15,2.)-pow((y-6.97)/.13,2.))+smoothstep(.70,.78,x)*step(6.7,y)*(1.-.75*step(.001,uOd.x));c*=mix(vec3(1),vec3(1.22,.84,.78),clamp(rd,0.,1.)*uK3.z*mix(.35,1.,smoothstep(.06,.30,dot(L(uCol),vec3(.33)))));
  c*=mix(vec3(1),vec3(1.05,1.0,.88),smoothstep(7.5,7.8,y)*face);c*=mix(vec3(1),vec3(.97,.98,1.),smoothstep(6.62,6.40,y)*face*.8);}
  // живой цвет: щёки чуть розовее, вокруг глаз кожа тонкая и отдаёт синевой, лоб желтее, всё это пятнами, без границ. uGaze.x — синева, uGaze.y — румянец
  if(man&&!live){float w1=n2(vR.xy*5.+3.),w2=n2(vR.xy*11.+7.),da=mix(.45,1.,smoothstep(.05,.30,dot(L(uCol),vec3(.33))));
   float ch=exp(-pow((x-.43)/.19,2.)-pow((y-6.99-.10*x)/.17,2.))*smoothstep(.5,.9,z)*(.55+.9*w1*w2+.25*w1);c*=mix(vec3(1.),vec3(1.10,.85,.84),clamp(ch*uGaze.y*da*1.25,0.,1.));
   float ring=smoothstep(1.75,.95,length(vec2((x-.325)/.165,(y-7.285)/.085))),bag=exp(-pow((x-.27)/.115,2.)-pow((y-7.175+.10*(x-.27))/.040,2.));float bl=clamp((ring*.50+bag*(.75+.5*w2))*uGaze.x,0.,1.)*step(1.,z);
   float dq=smoothstep(.45,1.,da);c*=mix(vec3(1.),mix(vec3(.84,.83,.86),vec3(.76,.83,.99),dq),bl*mix(.6,1.,dq));c*=mix(vec3(1.),vec3(1.05,.93,.90),(w1-.5)*.55*face);}
  // кожа нелюдей: к глубокому тону уходят глазницы, виски, впадина щеки, кончики ушей, шея и место у рогов. uOd — [сила, пятна, веснушки, свой цвет рассеяния], uHn — корень рога
  if(man&&uOd.x>0.){vec3 dp=L(uDeep);float m1=fbm(vR.xy*2.6+vR.z*1.7+11.),m2=n3(vR*vec3(9.,8.,9.));
   float ey=smoothstep(1.55,.55,length(vec2((x-.335)/.215,(y-7.315)/.125)))*step(.8,z),tp=smoothstep(.50,.74,x)*smoothstep(6.95,7.45,y)*step(-.2,z),hk=exp(-pow((x-.52)/.13,2.)-pow((y-6.72-.25*(x-.5))/.13,2.))*smoothstep(.2,.7,z),cr=smoothstep(7.66,8.02,y),er=smoothstep(.74,1.02,x)*smoothstep(6.9,7.3,y)*step(z,.85),nk=smoothstep(6.35,5.7,y),br=smoothstep(.10,.03,abs(x-.115-.05*smoothstep(7.2,7.4,y)))*smoothstep(6.95,7.10,y)*smoothstep(7.45,7.30,y)*step(1.1,z);
   float hr=uHn.w>0.?smoothstep(uHn.w,uHn.w*.35,length(vec3(x,y,z)-uHn.xyz)):0.;float k=ey*.80+tp*.60+hk*.50+cr*.55+er*.70+nk*.40+br*.30;k=clamp(k*(.55+.9*m1)+(m1-.5)*uOd.y,0.,1.);k=max(k,hr*.85);
   vec3 deep=dp*(.55+.55*lum);c=mix(c,deep,k*uOd.x);c*=1.+.16*(m2-.5)*uOd.y;float hi=exp(-pow(x/.10,2.)-pow((y-7.18)/.26,2.))+.8*exp(-pow((x-.42)/.12,2.)-pow((y-7.08)/.07,2.))+.6*exp(-pow(x/.26,2.)-pow((y-7.72)/.13,2.));c=mix(c,c*1.28+vec3(.012,.010,.012),clamp(hi,0.,1.)*.55*uOd.x*step(.6,z));
   if(uOd.z>0.){vec3 e=cell(vR*vec3(17.,17.,9.)+3.);float zone=exp(-pow((x-.36)/.22,2.)-pow((y-7.02)/.13,2.))+.8*smoothstep(7.60,7.80,y)+.8*tp;c=mix(c,deep*.8,smoothstep(.36,.20,e.x)*step(.45,e.z)*clamp(zone,0.,1.)*uOd.z);}}
  // роспись маслом (oil.mjs): верх картинки — множитель цвета, низ — наклоны рельефа, они отклоняют и настоящий свет. uRl — [сила краски, сила наклона]
  if(uRl.x>0.){vec2 q2=vec2(vR.x*.5+.5,(8.6-y)/5.2);float k=smoothstep(-.10,.40,z)*smoothstep(6.0,6.15,y);vec3 m=texture(uOil,q2).rgb;c*=mix(vec3(1.),pow(m*m*2.,vec3(uRl.x)),k);
   vec2 w=(texture(uOil,q2+vec2(0.,.5)).rg-.502)*1.594;N=normalize(N-uM*vec3(w,0.)*uRl.y*k);}
  // живая кожа: кровь краснит, пигмент темнит, на дне складки кожа темнее и теплее, гребень светлее
  float sc=live?clamp((-fm.a-1.)/3.,0.,1.):0.;vec3 tis=vec3(0);float nohair=smoothstep(.01,.20,sc);if(live){fm.a=max(fm.a,-.35);fm.g*=1.-.80*sc;}
  if(live){float cv=fm.g,dk=smoothstep(.02,.30,dot(L(uCol),vec3(.33)));float w3=n3(vR*9.)*.6+n3(vR*23.)*.4-.5;
   float ear=smoothstep(.72,.84,x)*step(6.7,y)*step(z,.75);
   c=max(vec3(.002),mix(vec3(dot(c,vec3(.33))),c,mix(1.30,.96,dk)));c*=exp(-(fm.b+.40*ear)*vec3(.03,.27,.21)*mix(.45,1.,dk))*exp(-(fm.a+w3*.35)*vec3(.30,.48,.62));
   c*=mix(vec3(1.),vec3(.70,.54,.50),clamp(cv,0.,1.2)*.55)*(1.+.10*max(0.,-cv));}
  if(sc>0.){float l0=dot(c,vec3(.33)),dk=smoothstep(.02,.22,l0),m0=n2(vR.xy*70.);tis=mix(l0*vec3(1.75,1.30,1.16)+vec3(.012,.004,.002),l0*vec3(1.36,1.08,1.02)+vec3(.030,.018,.016),dk)*(.90+.20*m0)*exp(-fm.b*vec3(.02,.42,.36))*(1.-.30*clamp(fm.g,0.,1.2));tis=mix(tis,c*vec3(1.30,1.20,1.24),.42);c=mix(c,tis,sc*.92);} // рубцовая ткань: бледнее кожи, на тёмной заметно светлее, свежая краснее
  // губы
  if(!man){lip=smoothstep(.33,.24,x)*smoothstep(6.43,6.50,y)*smoothstep(6.735-.06*smoothstep(.08,.3,x),6.68-.05*smoothstep(.08,.3,x),y)*smoothstep(1.30,1.42,z);
  lip*=smoothstep(.02,.16,(q.r-q.g)/max(q.r,.01)+.05);
  c=mix(c,L(uCol2)*(.55+.6*lum),lip*uK2.x);c*=1.+.75*lip*smoothstep(6.600,6.625,y);c*=1.-.30*lip*exp(-pow((y-6.606)/.012,2.));}
  else{float dk=1.-smoothstep(.05,.22,dot(L(uCol),vec3(.33))),up=smoothstep(6.600,6.612,y);
   vec3 own=c*mix(vec3(.90,.46,.52),mix(vec3(1.30,.88,.92),vec3(.80,.72,.76),up),dk);vec3 lc=mix(own,L(uCol2),uK2.x);
   float fan=vR.x*(1.-.35*lv)*92.+n2(vec2(vR.x*30.,lv*2.))*2.2;rib=n2(vec2(fan,lv*1.7+up*9.))*.6+n2(vec2(fan*2.3,lv*2.6+up*5.))*.4;
   lc*=mix(1.,.90+.19*rib,smoothstep(.02,.25,lv)*smoothstep(1.05,.55,lv)*smoothstep(.24,.10,x));
   lc*=mix(.70,1.,smoothstep(.0,.30,lv))*mix(1.,.86,smoothstep(.75,1.,lv))*mix(1.,.72,smoothstep(.15,.26,x));
   lc*=mix(1.+.14*exp(-pow((lv-.45)/.28,2.))*smoothstep(.2,.02,x),1.16,up);
   if(live){lc=mix(c*mix(vec3(.80,.60,.64),vec3(.98,.74,.78),dk),L(uCol2),uK2.x>1.?uK2.x-1.:max(0.,uK2.x)*.6);lc*=mix(.86,1.04,rib)*mix(1.08,mix(.60,.86,smoothstep(.04,.20,dot(L(uCol),vec3(.33)))),up);lc=mix(lc,c,.18*smoothstep(.75,1.,lv));lc*=1.-.62*exp(-pow((y-6.606+.004*sin(x*14.))/.0075,2.))*smoothstep(.29,.25,x);}
   if(live){float zi=1.525-1.70*x*x;lc*=mix(1.,.10,smoothstep(zi-.012,zi-.060,z));} // внутренняя сторона губ в тени рта
   float own1=live?1.:step(0.,uK2.x);c=mix(c,lc,lip*own1); // меньше нуля — губы целиком кладёт роспись (marks.mjs)
   float rim=smoothstep(-.002,.008,y-le.x)*smoothstep(.034,.010,y-le.x)*smoothstep(.20,.06,x)*smoothstep(1.2,1.35,z);c*=1.+.13*rim*own1;} // светлый валик над верхней губой
  if(sc>0.&&lip>0.)c=mix(c,mix(tis,c,.30),sc*lip*.85);
  float nook=exp(-pow((x-.270)/.020,2.)-pow((y-6.608)/.014,2.))*step(1.,z);c*=1.-(man?.30:.40)*nook; // уголок рта — ямка, а не блик
  // ноздри: тёмное дно, видно только снизу
  if(uE1.w>0.){vec2 w=vec2(x-.104,z-1.548);vec3 e=vec3((w.x*.80+w.y*.60)/.030,(-w.x*.60+w.y*.80)/.046,(y-6.863)/.022);c*=mix(vec3(1.),vec3(.17,.085,.075),smoothstep(1.45,.45,dot(e,e))*min(1.,uK2.y*1.5));
   float und=smoothstep(.05,-.60,normalize(vO).y)*smoothstep(.185,.150,x)*smoothstep(6.80,6.835,y)*smoothstep(6.905,6.880,y)*smoothstep(1.36,1.46,z);c*=mix(vec3(1.),vec3(.60,.47,.43),und*.75);}
  else c*=1.-(man?.34:.52)*smoothstep(.040,.060,x)*smoothstep(.150,.120,x)*smoothstep(6.835,6.855,y)*smoothstep(6.905,6.888,y)*smoothstep(1.28,1.34,z)*smoothstep(-.15,-.55,normalize(vO).y)*step(.001,uFill);
  vec3 ie=vec3(0);if(uIk.x>0.&&live)c=inked(c,(1.-.94*nohair)*(1.-lip*.55),1.,ie);
  // щетина на черепе и лице
  float hl=man?7.98-.13*smoothstep(.24,.50,x)-.34*smoothstep(.47,.64,x)+.05*smoothstep(.10,.34,x)*smoothstep(.56,.36,x):7.98-.16*smoothstep(.25,.62,x)-.30*smoothstep(.56,.70,x)+.10*smoothstep(.10,.42,x)*smoothstep(.7,.42,x);float sm=max(texture(uScalp,vUV).r,smoothstep(-.03,.07,y-hl+(n2(vec2(vR.x*46.,y*7.))-.5)*.075+(n2(vR.xy*13.)-.5)*.05)*step(.6,z));float st=.62+.55*n2(vUV*vec2(1200,1500)*.9)-.15*n2(vUV*vec2(1200,1500)*.1);
  if(uHr.w>0.){ // короткие волосы нарисованы на коже: край роста и выбритые бока сходят на нет. uHr — [низ, верх, скос к затылку, низ виска], uHs — [плотность, узор: высота, наклон, есть ли]
   float fe=7.93+.06*smoothstep(.05,.36,x)-.05*smoothstep(.42,.55,x)-.42*smoothstep(.53,.64,x)+uHl.y+uHl.x*smoothstep(.08,.32,x)*smoothstep(.64,.48,x);if(uHl.w>0.)fe=mix(fe,7.955+uHl.y-1.05*pow(x,2.6),uHl.w); // uHl — [залысины, выше весь край, острая окантовка, округлый женский край]
   float sd=mix(6.60,uHr.w,smoothstep(.0,.60,z)),mx=x<.5?smoothstep(.4,.7,z):smoothstep(.76,.92,z);float g=y-mix(sd,fe,mx);g=min(g,length(vec2((y-7.10)/1.08,(z-.36)*(z<.36?1.35:1.02)))-.305*smoothstep(.46,.60,x));
   vec3 Tq=mix(vec3(0.,-1.,-.40),vR-vec3(0.,6.7,.45),smoothstep(.55,.95,z)),No=normalize(vO);Tq=normalize(Tq-No*dot(Tq,No)+1e-4);float q1=lic(vR,Tq,30.,.028,3.4),q2=lic(vR,Tq,64.,.013,4.4),q=clamp(q1*.38+q2*.62,0.,1.);bool crop=uHs.x>.6&&uHs.x<.9;if(crop)q=mix(q2,n2(vR.xy*vec2(95.,70.)+vR.z*60.),.72)*.62; // под машинку: не пряди, а частая точка
  
   float e=smoothstep(-.03,mix(crop?.20:mix(.075,.0,uHl.z),crop?.18:.10,smoothstep(.55,.65,x)),g+(q-.5)*.085*(1.-.75*uHl.z)),fd=uHr.y>0.?smoothstep(uHr.x,uHr.y,y+uHr.z*smoothstep(.2,-.6,z)+(q1-.5)*.05):1.;
   e*=1.-.72*uHl.w*smoothstep(7.56,7.36,y)*smoothstep(.0,.3,z);
   if(uHs.w>0.)for(int i=0;i<2;i++)fd*=1.-.92*smoothstep(.020,.008,abs(y-uHs.y-float(i)*.13-uHs.z*z))*step(z,.62)*step(-.55,z);
   vec3 hc=L(uHair);hc*=mix(vec3(1.),vec3(.66,.56,.46),uDusk*smoothstep(.10,.30,hc.b)*smoothstep(.16,.06,hc.r-hc.b));float D=e*uHs.x;vec3 sh=strand(hc,.04+.80*q)*.85;
   if(live){float w=(1.-nohair)*e*smoothstep(0.,.40,fd+(q1-.5)*.2)*uHs.x,tp=smoothstep(.45,.75,No.y);vec3 a1=whisk(c,vec2(atan(vR.x,z+.05)*.95,y),w*1.25,hc,1.7,-.9*sign(vR.x)),a2=whisk(c,vec2(vR.x,z),w*1.25,hc,1.7,.2);c=mix(a1,a2,tp);c=mix(c,hc*(.30+.35*q),w*.45);}
   else c=mix(c,c*mix(vec3(.80),hc/(dot(hc,vec3(.33))+.03)*.42,.5),e*smoothstep(0.,.35,fd)*.75*uHs.x);if(!live)c=mix(c,sh,D*smoothstep(.10,.95,fd+(q-.5)*.45));sm=0.;hairy=D*fd;}
  // под причёской кожа темнеет постепенно: у края просвечивает, в глубине её почти не видно
  if(man&&uK.z>1.45&&uHr.w<=0.){float in0=y-hl+(n2(vec2(vR.x*60.,y*6.))-.5)*.07+(n2(vR.xy*9.)-.5)*.05,dp=max(smoothstep(-.10,.20,in0)*step(.6,z),smoothstep(.15,.95,texture(uScalp,vUV).r)*smoothstep(.85,.45,z));dp=max(dp,.62*st*smoothstep(.58,.66,x)*smoothstep(.05,.20,z)*smoothstep(.95,.80,z)*smoothstep(7.34,7.48,y));if(uK.z>2.)dp=max(dp,.85*mix(st,n2(vec2(z*46.+y*6.,y*7.))*1.5,.7)*smoothstep(.56,.62,x)*smoothstep(.62,.72,z)*smoothstep(.93,.80,z)*smoothstep(uK.z+4.46,uK.z+4.66,y)*smoothstep(7.7,7.5,y));sm=0.;
   // волоски у края нарисованы на коже: идут от лица наружу, к краю редеют
   vec3 Tr=normalize(vR-vec3(0.,6.9,.55));float ln=lic(vR,Tr,62.,.012,4.6)*.6+lic(vR,Tr,30.,.020,3.6)*.4;
   float br=smoothstep(-.085,.05,y-hl)*step(.55,z)*smoothstep(7.2,7.4,y);c=mix(c,L(uHair)*mix(.55,.9,ln),smoothstep(.10,.32,br*1.15+ln*.55-.62)*.85*step(.02,br));
   c=mix(c,mix(c*.55,L(uHair)*.55,.5),smoothstep(0.,.45,dp)*.75);c=mix(c,L(uHair)*.16,smoothstep(.35,1.,dp)*.97);}
  c=mix(c,L(uHair)*(uK.z>1.?mix(.26,.15,step(1.45,uK.z)*step(.001,uFill)):.8),clamp(sm*uK.z*mix(st,1.,step(1.45,uK.z)*step(.001,uFill)),0.,.97));
  float cheek=6.55+.36*smoothstep(.36,.66,x)+.30*smoothstep(.655,.70,x);float jaw=smoothstep(cheek+.06,cheek-.15,y)*smoothstep(6.0,6.35,y+.30*smoothstep(.6,1.3,z))*smoothstep(.12,.45,z);
  // усы повторяют край верхней губы: у середины полоса шире, к уголку тоньше, и загибаются вокруг него вниз
  float um=x<.25?y-le.x:length(vec2(x-.25,(y-6.61)*.85)),wm=mix(.150,.095,smoothstep(.02,.27,x))*max(1.,uBd.w);
  float mus=man?smoothstep(-.006,.010,um)*smoothstep(wm,wm*.60,um)*smoothstep(uBd.w>1.?6.40:6.50,uBd.w>1.?6.50:6.60,y)*mix(.70,1.,smoothstep(.0,.035,x))*smoothstep(1.0,1.12,z):smoothstep(.40,.30,x)*smoothstep(6.67,6.72,y)*smoothstep(6.87,6.80,y)*smoothstep(1.2,1.4,z);
  float ld=max(max(y-le.x,le.y-y),x-.262);float bm=man?max(jaw,mus)*smoothstep(.0,.045,ld+(n2(vR.xy*40.)-.5)*.02):max(jaw*(1.-smoothstep(.34,.24,x)*smoothstep(6.43,6.47,y)*smoothstep(6.74,6.70,y)*step(1.2,z)),mus);
  float under=0.;if(uBd.w<0.){ // борода пластинами: по тому же краю на коже видны корни волос, к краю они редеют до щетины
   float k=abs(atan(vR.x,z-.30)),wob=(n2(vec2(vR.x*22.,y*22.+z*9.))-.5)*.05,tp=${glsl(TOP)}-uBd.z*smoothstep(1.0,.5,k),eg=${glsl(EDGE)};if(uBd.y<1.)eg=mix(tp-.04,eg,.82-.60*smoothstep(uBd.y*.30,uBd.y,k))+.03+9.*step(length(vR.xz-vec2(0.,.3)),.90);
   under=smoothstep(tp+.045,tp-.055,y+wob)*smoothstep(eg-.16,eg+.02,y+wob)*smoothstep(uBd.y+.02,uBd.y-.05,k+wob)*(uBd.x>0.?smoothstep(uBd.x+.02,uBd.x+.13,k+wob):1.)*step(.2,z)*step(.01,uBd.y)*smoothstep(.0,.045,ld+wob);
   if(uBd.w<-2.5)under=max(under,smoothstep(.006,.020,um)*smoothstep(.058,.040,um)*smoothstep(.31,.26,x)*step(1.,z)*.9);else if(uBd.w<-1.5)under=max(under,mus*smoothstep(.0,.03,ld+wob*.5)*.85);hairy=max(hairy,under);under*=1.-min(1.,sc*1.6);bm=under;}
  else if(man&&uBd.w>0.){ // какая борода нарисована: uBd — [челюсть, усы, подбородок, есть ли; меньше нуля — борода пластинами, на коже только щетина]; у рта и на щеках край мягкий
   float lo=smoothstep(.0,.045,ld+(n2(vR.xy*40.)-.5)*.02),chinA=smoothstep(.36,.26,x+max(0.,y-6.46)*.1)*smoothstep(6.0,6.12,y)*smoothstep(6.56,6.44,y)*step(.9,z),brid=smoothstep(.25,.275,x)*smoothstep(.355,.305,x+(6.6-y)*.12)*smoothstep(6.36,6.42,y)*smoothstep(6.64,6.58,y)*step(1.,z);
   jaw*=1.-smoothstep(.685,.70,x)*step(z,.78);
   bm=max(max(jaw*uBd.x,0.),chinA*uBd.z)*lo;bm=max(bm,max(mus*uBd.y,brid*step(.01,uBd.y)*uBd.z));hairy=max(hairy,bm);}
  if(uBd.w<0.&&under>0.){float q=lic(vR,normalize(vec3(vR.x*.35,-1.,.25)),52.,.014,3.8);float lb=smoothstep(.02,.16,dot(L(uBeard),vec3(.33)));c=mix(c,L(uBeard)*mix(mix(.16,.42,lb),mix(.40,.72,lb),q),smoothstep(.45,1.05,under*(.72+.55*q))*.93);}
  bm*=1.-nohair;if(live&&bm>0.&&uBd.w<=0.){float w=bm*uK.w*(.65+.7*n2(vec2(vR.x*8.,y*6.)))*(1.-smoothstep(.675,.695,x)*step(z,.78));vec2 bs=vec2(atan(vR.x,z-.35)*1.05,y+.75*(z-1.45)*smoothstep(6.26,6.12,y)*smoothstep(.62,.80,z));c=whisk(c,bs*1.75,w,L(uBeard),1.05,.30*sign(vR.x));}
  else if(man&&uRl.x>0.&&bm>0.&&uBd.w<=0.){float dt=smoothstep(.50,.78,n2(vec2(vR.x*150.,y*105.+z*60.)))*.75+smoothstep(.45,.8,n2(vec2(vR.x*70.,y*46.+z*30.)))*.35,w=bm*uK.w*(.8+.5*n2(vec2(vR.x*9.,y*7.)))*(1.-smoothstep(.675,.695,x)*step(z,.78));c=mix(c,mix(c*vec3(.52,.55,.60),L(uBeard)*.35,.30),clamp(w*(.34+.62*dt),0.,.86));} // у людей маслом: холодная тень и тёмные точки волосков
  else if(man&&bm>0.&&uBd.w<=0.)c=mix(c,c*mix(vec3(.62),L(uBeard)/(dot(L(uBeard),vec3(.33))+.03)*.30,.4),clamp(bm*uK.w*(.25+.75*st),0.,.80)); // щетина — ровная тень с мелкой точкой
  else if(man&&bm>0.){vec3 Tb=normalize(vec3(vR.x*.35,-1.,.25));float b1=lic(vR,Tb,34.,.022,3.4),b2=lic(vR,Tb,66.,.012,4.4),b=clamp(b1*.45+b2*.55,0.,1.);vec3 hb=L(uBeard);float k=uK.w*bm;
   c=mix(c,c*mix(vec3(.72),hb/(dot(hb,vec3(.33))+.03)*.36,.45),clamp(k*.8,0.,.8));c=mix(c,hb*mix(.30,.62,b),smoothstep(.55,1.,k)*.92);c=mix(c,strand(hb,b)*mix(.7,.95,b),smoothstep(.45,.95,k*.92+(b-.5)*.70)*.96);}
  else c=mix(c,L(uHair)*.8,clamp(bm*uK.w*(.35+.75*st),0.,.93));
  // роспись: шрамы, татуировки, веснушки — рисунок спереди
  vec2 fp=vec2(vR.x/2.+.5,(8.6-y)/2.6);vec4 pt=texture(uPaint,fp);pt*=1.-min(1.,hairy); // под волосами пятен и рисунков не видно
  float pf=smoothstep(.05,.35,z);
  c=mix(c,L(pt.rgb/max(pt.a,.001)),pt.a*pf);em=L(pt.rgb/max(pt.a,.001))*pt.a*pf*uK3.x;if(uIk.x>0.&&!live)c=inked(c,(1.-min(1.,hairy))*(1.-lip*.6),1.,ie);em+=ie;
  // линии век, макияж глаз: картинка в координатах глаза (lines.mjs). uE1, uE2 — середины левого и правого глаза, w — слой есть
  if(uE1.w>0.){vec3 e=vR.x>0.?uE1.xyz:uE2.xyz;vec2 q=vec2((vM.x-e.x)*sign(vR.x),vM.y-e.y)*100.;vec2 w=vec2((q.x+30.)/72.,(30.6-q.y)/50.6);if(w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.){vec4 m=textureGrad(uEye,vec2(w.x,w.y*.5+(vR.x>0.?0.:.5)),dFdx(vM.xy)*vec2(1.389,.988),dFdy(vM.xy)*vec2(1.389,.988))*step(e.z-.25,vM.z)*(1.-nohair*smoothstep(7.36,7.40,y));c=mix(c,L(m.rgb/max(m.a,.001)),m.a);}}
  float hd=smoothstep(5.8,6.2,y);
  float g=n2(vUV*vec2(1200,1500)*.8);float wh=0.;if(uK2.w>0.){vec3 e=cell(vM*6.5+2.);float wa=smoothstep(.34,.10,e.x)*step(.66,e.z)*(1.-lip);float cr=n3(vM*14.)*.6+n3(vM*30.)*.25;c*=mix(1.,.55+.8*n3(vM*4.5),uK2.w*.8);c=mix(c,c*vec3(1.25,.85,.7),wa*.7*uK2.w);c*=1.-.35*uK2.w*smoothstep(.17,.13,length(vec2(x-.31,(y-7.28)*1.2)))*step(1.,z);wh=uK2.w*(wa*.045+cr*.022*(1.-lip));}if(!live)N=bump(N,(dot(t.rgb,vec3(.33))*.05+g*.0004*(1.-lip)+rib*lip*.0016*smoothstep(.24,.10,x))*uK2.y+wh,1.);
  // складки от мышц бровей: рельеф, а не рисунок. Идут ровно по готовому лицу, а не по исходному, иначе ломаются там, где бровь ушла вверх; uGaze.z — средний сдвиг лба. uWr — подняты середина левой и правой брови, сведены, опущены к носу; uWb — подняты внутренние края, глубина складок
  if(man&&!live){float s0=smoothstep(-.05,.05,vR.x),ro=mix(uWr.y,uWr.x,s0),ri=mix(uWb.y,uWb.x,s0),hw=0.,va=0.;
   float x2=x*x,ar=.042*smoothstep(0.,.11,x2)*(1.-smoothstep(.13,.34,x2))*ro/(ro+ri+.15),rise=vM.y-y-uGaze.z,Y=(y+.85*rise-7.556-ar*.6-(n2(vec2(vR.x*4.+3.,y*2.))-.5)*.040)/.076,k=clamp(floor(Y+.5),0.,3.),dl=Y-k;
   float en=max(ro*exp(-pow((x-.31)/.19,2.)),ri*exp(-pow(x/.21,2.)))*(1.-.18*clamp(Y,0.,3.))*smoothstep(-1.,-.4,Y)*smoothstep(3.9,3.1,Y)*smoothstep(.6,.95,z)*(.45+.95*n2(vec2(vR.x*3.5,Y*.8+11.)));en=clamp(en*1.2,0.,1.2);
   float v1=exp(-pow(dl/.13,2.));hw+=en*(-.0085*v1+.0075*(1.-cos(6.283*dl))*.5);va+=en*v1;
   // межбровье: две глубокие борозды и слабая третья, между ними валик
   float rt=smoothstep(-.03,.03,vR.x),yw=smoothstep(7.39,7.49,y)*smoothstep(7.63-.03*rt,7.50,y),xa=.062+.22*(y-7.47)*smoothstep(7.40,7.60,y)+(n2(vec2(y*7.,1.+4.*rt))-.5)*.026,v2=exp(-pow((x-xa)/.0225,2.))*(.8+.3*rt),v3=exp(-pow((x-xa-.060)/.017,2.))*.40*smoothstep(7.57,7.47,y),cr=uWr.z*yw*step(.8,z);
   hw+=cr*(-.0100*(v2+v3)+.0060*exp(-pow(x/.036,2.))+.0070*exp(-pow((x-xa-.030)/.022,2.)));va+=cr*(v2+v3)*.55;
   // корень носа: поперечные складки, их выгибает вниз к бокам
   float nr=max(uWr.w,.55*uWr.z)*smoothstep(.150,.075,x)*smoothstep(1.2,1.32,z),yn=(y-7.300+.9*x*x+(n2(vec2(vR.x*16.,3.))-.5)*.012)/.046,kn=clamp(floor(yn+.5),0.,2.),v4=exp(-pow((yn-kn)/.17,2.))*smoothstep(-.8,-.3,yn)*smoothstep(2.8,2.3,yn);
   hw+=nr*v4*-.0060*(.6+.2*kn);va+=nr*v4*(.55+.2*kn);
   float dp=uWb.z;c*=mix(vec3(1.),vec3(.60,.47,.43),clamp(va*.55*dp,0.,.75));N=bump(N,hw*dp,1.);}
  if(man){float zone=smoothstep(.24,.06,x)*smoothstep(6.80,6.90,y)*smoothstep(7.34,7.14,y)*smoothstep(1.30,1.42,z);if(!live)oil=fract(uK3.w*.5)*2.;tz=max(zone,.7*smoothstep(.42,.14,x)*smoothstep(7.52,7.66,y)*smoothstep(7.98,7.82,y));float pr=live?0.:floor(uK3.w*.5)/50.,pz=max(zone,.55*exp(-pow((x-.32)/.12,2.)-pow((y-6.98)/.12,2.)));{vec3 e=cell(vR*vec3(88.,88.,50.));float pit=smoothstep(.42,.08,e.x)*smoothstep(.25,.9,e.z)*pz*pr;c*=1.-.13*pit;N=bump(N,-pit*.0009,1.);}}
  if(man&&!live){float br=smoothstep(.050,.012,x)*smoothstep(7.02,7.10,y)*smoothstep(7.42,7.30,y),tp=exp(-pow(x/.052,2.)-pow((y-6.965)/.045,2.));c*=1.+.10*br+.16*tp;}
  spec=.05+.16*lip+(man?.11*exp(-pow(x/.060,2.)-pow((y-6.965)/.050,2.)):0.)+.15*face*smoothstep(.16,.02,x)*smoothstep(6.75,6.95,y)*smoothstep(7.50,7.25,y)+.07*face*smoothstep(7.5,7.7,y)*smoothstep(.6,.2,x)+.06*exp(-pow((x-.46)/.14,2.)-pow((y-7.12)/.10,2.));gl=mix(13.,34.,lip);spec*=uK2.z*(1.-.9*nook);if(oil>0.){spec+=oil*tz*(.10+.55*n2(vR.xy*vec2(26.,30.)));gl=mix(gl,40.,oil*tz);}sss=1.-.95*min(1.,hairy);ao=pow(vA,mix(1.25,.62,uFill));float nz=man?smoothstep(.26,.16,x)*smoothstep(6.78,6.86,y)*smoothstep(7.42,7.25,y)*smoothstep(1.15,1.35,z):0.;ao=mix(ao,1.,max(.72*nz,.6*lz));
  hs1=min(1.,hairy);fm0=fm;lipk=lip;
  // рот изнутри темнее
  if(vUV.x>.63&&vUV.y>.36&&vUV.y<.47){if(man&&vR.y>6.64&&z>1.2)discard;ao*=.35;sss=.2;if(man)c=uLive>.5?L(uCol2)*.10:c*.30;}
 }else if(uKind==1){ // волосы, брови, ресницы
  t=texture(uT,vUV);a=min(1.,t.a*(1.+uK2.z));float g=mix(t.r,.12+.75*n2(vR.xy*30.+vR.z*17.)*(.5+.9*n2(vR.yz*13.+vR.x*9.)),uK.w);
  vec3 hc=uK3.y>0.?coat(vR):L(uHair);c=hc*mix(.25,1.9,g*g*1.1+.12*g)*uK.x;c=mix(c,L(uCol2)*mix(.4,1.6,g),uK.y);
  if(uK2.y>0.){float s=n2(vec2(vUV.x*220.,vUV.y*4.))*.6+n2(vec2(vUV.x*70.,vUV.y*2.))*.4;c*=mix(1.,.35+1.3*s,uK2.y);g*=.6+.8*s;}if(back&&uK.w<=0.&&uK3.y<=0.)c*=.45;spec=uK.z*g*g;gl=18.;wrap=.35;sc=normalize(hc+.15)*1.9;ao=mix(.55,1.,vA);if(uK2.x>0.){em=mix(vec3(1.,.55,.10),vec3(.75,.06,.01),smoothstep(.1,.9,vUV.y))*(.5+1.2*g);c*=.1;}
 }else if(uKind==7){ // крупный локон: vUV.x — номер*2 + поперёк, vUV.y — вдоль
  float id=floor(vUV.x*.5),u=clamp(vUV.x-id*2.,0.,1.),v=vUV.y,k=h(vec2(id,3.));vec3 T=normalize(vT+1e-5);
  float w1=n2(vec2(u*4.+id*13.,v*2.2+k*9.)),w2=n2(vec2(u*10.+id*7.,v*3.4+k*5.)),w3=n2(vec2(u*24.+id*3.,v*5.+k*7.)),s=clamp((w1*.34+w2*.40+w3*.26-.5)*2.9+.46,0.,1.),ed=min(u,1.-u);
  vec3 hc=L(uHair);if(uK2.x>0.)hc=mix(hc,L(uCol2),smoothstep(.22,1.,v+(w2-.5)*.4));if(uK2.y>0.)hc=mix(hc,vec3(.34,.335,.325)*(.85+.3*w2),clamp(uK2.y*.62+uK2.y*.55*smoothstep(.35,.85,w2),0.,1.));float lum=dot(hc,vec3(.33));
  c=strand(hc,s*mix(.55,1.,smoothstep(0.,.30,v)))*mix(mix(.34,.86,vR.y),1.,smoothstep(.0,.20,ed+(w3-.5)*.08))*mix(mix(.86,.95,vR.y),mix(1.12,1.04,vR.y),k);ao=vA;if(vR.x>0.){float q=fract(v*vR.x*1.15+abs(u-.5)*1.5),d=min(q,1.-q);c=strand(hc,.25+.6*s)*mix(.22,1.15,smoothstep(.02,.30,d))*mix(.45,1.,smoothstep(0.,.05,abs(u-.5)))*mix(.5,1.,smoothstep(0.,.14,ed));}if(back)c*=.3;wrap=.34;tg=T;hs=s;spec=uK.z;sc=mix(hc/(lum+.02)*.5,vec3(1.,.86,.66),.42)*(.12+lum*1.9);
  a=vR.x>0.?1.:smoothstep(.0,.10,1.12-v-.55*smoothstep(.35,1.,v)*(1.-n2(vec2(u*7.+id*5.,k*9.)))*(1.-smoothstep(.5,.0,abs(u-.5))*.5))*smoothstep(.0,.10,v+(w2-.5)*.06);N=bump(N,(w1*.6+w2*.3)*.022,1.);
 }else if(uKind==11){ // вылепленная масса: vUV — складка и место вдоль, vR — [место поперёк, случайное, высота гребня]
  float v=vUV.y,x=vR.x,k=vR.y,dm=vR.z,wp=(n2(vec2(x*3.+7.,v*3.2))-.5)*.16;vec3 T=normalize(vT+1e-5);
  float w1=n2(vec2((x+wp)*17.,v*2.2)),w2=n2(vec2((x+wp)*46.+4.,v*3.4)),w3=n2(vec2((x+wp*.6)*110.+9.,v*5.)),g1=abs(n2(vec2((x+wp)*27.+31.,v*1.9))-.5)*2.,g2=abs(n2(vec2((x+wp*.8)*70.+17.,v*3.))-.5)*2.;
  vec3 hc=L(uHair);if(uK2.x>0.)hc=mix(hc,L(uCol2),smoothstep(.22,1.,v+(w1-.5)*.4));if(uK.w>0.)hc=mix(hc,L(uCol2),smoothstep(1.-uK.w,1.12-uK.w,k)*smoothstep(.05,.45,v));if(uK2.y>0.)hc=mix(hc,vec3(.34,.335,.325)*(.85+.3*w2),clamp(uK2.y*.62+uK2.y*.55*smoothstep(.35,.85,w2),0.,1.));float lum=dot(hc,vec3(.33));
  // мазки кистью: между прядями тёмные прожилки, корень тёмный, на изгибе широкий рваный блик, ниже снова темнее
  float cut=smoothstep(-.04,.30,g1)*mix(.62,1.,smoothstep(-.10,.34,g2)),sheen=exp(-pow((v-.33+(w1-.5)*.34+(w2-.5)*.12)/.13,2.))+.7*exp(-pow((v-.72+(w1-.5)*.34+(w2-.5)*.12)/.09,2.));
  float s=.34+(w1-.5)*1.15+(w2-.5)*1.05+(w3-.5)*.60+(dm-.6)*.40+sheen*.34*smoothstep(.30,.60,w2);s*=mix(.40,1.,smoothstep(0.,.20,v))*mix(.35,1.,cut);if(uK3.x>0.)s=.42+(w3-.5)*.30+(w2-.5)*.20;s=clamp(mix(s,.30+(w3-.5)*.35,uK.y*.6),0.,1.); // uK.y — мокрый блеск, uK.w — доля светлых прядей
  hc=mix(vec3(dot(hc,vec3(.30,.55,.15))),hc,.94);float pal=smoothstep(.14,.42,dot(hc,vec3(.33)));c=strand(hc,s)*mix(.62,1.12,s)*mix(mix(.22,.55,pal),1.,max(smoothstep(.0,.55,dm+(w2-.5)*.35),uK3.x*smoothstep(.16,.03,v)));if(back)c*=.35;if(uK3.x>0.)c*=uK3.x*mix(1.,.45,smoothstep(.30,.60,v));ao=vA*max(max(smoothstep(-.05,.45,dm),.62*pal),uK3.x*smoothstep(.16,.03,v));wrap=.34;tg=T;hs=s;spec=uK.z*.8*smoothstep(.1,.6,dm)*(1.+1.6*uK.y);sc=mix(mix(hc/(lum+.02)*.5,vec3(1.,.86,.66),.42)*(.12+lum*1.9),vec3(.34,.36,.40),uK.y*.75);
  a=uK3.x>0.?(uK3.y<.5?1.:step((.004+.045*h(vec2(floor(x*95.),2.))*n2(vec2(x*14.,1.)))*uK3.z,v)):smoothstep(.0,.07,v+(w2-.5)*.07+(w3-.5)*.04);N=bump(N,w1*.012,1.);
 }else if(uKind==13){ // пластина с волосками: vUV — [номер*2 + поперёк, вдоль], vR — [место поперёк, вдоль линии, плотность]
  float id=floor(vUV.x*.5),u=clamp(vUV.x-id*2.,0.,1.),v=vUV.y,x=vR.x+(n2(vec2(vR.x*5.+id,v*2.6))-.5)*.030,dn=vR.z,kd0=h(vec2(id,5.));vec3 T=normalize(vT+1e-5);a=0.;float s=0.,sw=0.;
  for(int k=0;k<3;k++){float f=k==0?58.:k==1?104.:170.,q=x*f+float(k)*17.3,i=floor(q),c0=fract(q)-.5,h1=h(vec2(i,id+float(k)*9.)),h2=h(vec2(i+31.,id*1.7)),e=mix(.70,1.,h1)*mix(1.,.86,abs(u-.5)*2.),px=fwidth(q),wd=(k==0?.44:k==1?.34:.26)*mix(1.,.35,smoothstep(e-.35,e,v)),on=step(h2,(k==0?dn:dn*.85)*mix(.12,1.,smoothstep(.02,.30,min(u,1.-u))))*smoothstep(e,e-.05,v)*step(.045*uK3.z*h(vec2(i+7.,id*3.1+float(k))),vR.y)*step(uK3.y*h(vec2(i+13.,id*2.3+float(k))),v);
   float g=mix(clamp((wd-abs(c0+(h2-.5)*.2))/max(px,.02)+.5,0.,1.),wd*1.7,smoothstep(.55,1.3,px))*on;a=max(a,g);s+=g*h1;sw+=g;}
  s=sw>0.?s/sw:.5;a*=smoothstep(0.,.012+.020*h(vec2(floor(x*104.),3.)),v+.004)*smoothstep(0.,.10,min(u,1.-u)+.02+.05*step(.9,dn));float w1=n2(vec2(x*13.,vR.y*2.4)),w2=n2(vec2(x*34.+4.,vR.y*3.6));
  vec3 hc=L(uHair);if(uK2.x>0.)hc=mix(hc,L(uCol2),smoothstep(.22,1.,vR.y+(w1-.5)*.4));if(uK2.y>0.)hc=mix(hc,vec3(.34,.335,.325)*(.85+.3*w2),clamp(uK2.y*.62+uK2.y*.55*smoothstep(.35,.85,s),0.,1.));float lum=dot(hc,vec3(.33));
  float tn=clamp((uK3.y>0.?.30+.28*s:.18+.50*s)+(w1-.5)*.42+(w2-.5)*.38+(kd0-.5)*.10,0.,1.);c=strand(hc,tn)*mix(.78,1.05,smoothstep(0.,.10,vR.y))*mix(.80,.92,kd0);if(back&&uK3.y<=0.)c*=.55;ao=vA;wrap=.34;tg=T;hs=clamp(s*.7+w2*.3,0.,1.);spec=uK.z*1.55;sc=mix(hc/(lum+.02)*.5,vec3(1.,.88,.72),.40)*(.12+lum*1.9);
 }else if(uKind==10){ // волосы единой массой: vUV.x — глубина от края роста, vUV.y — вдоль, vT — направление роста
  vec3 T=normalize(vT+1e-5);float e=vUV.x,v=clamp(vUV.y,0.,1.);
  // штрихи: шум усреднён вдоль роста, а поперёк остаётся резким — крупные пряди, прядки и волоски
  float w1=lic(vM,T,uK.x,.062,3.0),w2=lic(vM+.37,T,uK.x*2.4,.026,3.5),w3=lic(vM+.71,T,uK.x*4.4,.014,3.4);float s1=w1,s2=w2*.55+w3*.45,s=s1*.32+s2*.68,big=uK.y>0.?lic(vM+.19,T,5.2,.15,3.4):lic(vM+.19,T,8.5,.085,2.8),dp=smoothstep(.15,.6,e);
  vec3 hc=L(uHair);hc=mix(hc,vec3(dot(hc,vec3(.30,.55,.15))),.22);if(uK2.x>0.)hc=mix(hc,L(uCol2),smoothstep(.22,1.,v+(s1-.5)*.4));if(uK2.y>0.)hc=mix(hc,vec3(.34,.335,.325)*(.85+.3*s2),clamp(uK2.y*.62+uK2.y*.55*smoothstep(.35,.85,s2),0.,1.));float lum=dot(hc,vec3(.33));
  // мазки: тёмные прожилки между прядями, светлые гребни
  c=strand(hc,clamp(s*mix(1.,mix(.55,1.15,smoothstep(.12,.62,big)),dp),0.,1.))*mix(1.,.80,smoothstep(.25,.0,w2))*mix(.74,1.10,smoothstep(0.,.6,v));c=mix(c,c*mix(vec3(1.02),vec3(1.10,1.02,.92),smoothstep(.08,.35,(hc.r-hc.b)/(hc.r+.02))),s1);
  a=smoothstep(.10,.62,e*1.25+(w2-.5)*.45+(w3-.5)*.35);if(uK.y>0.)a*=smoothstep(1.0,.90,v+(w1-.5)*.16+(w2-.5)*.12);ao=vA;if(back)c*=.30;c*=mix(.42,1.08,smoothstep(.38,.92,vA));float rw=0.;
  if(uK.w>0.&&vM.z>-.86){ // корнроу: ряды сходятся к узлу на затылке, между ними видна кожа, внутри ряда — ёлочка
   vec3 K=vec3(0.,7.45,-.95),X=normalize(vec3(0.,-.55,2.1)),U=normalize(cross(X,vec3(1,0,0))),q=vM-K;float ph=atan(q.x,dot(q,U)*sign(U.y))*4.6,g=abs(fract(ph)-.5)*2.,w=length(q)*12.+g*1.1;
   float ch=abs(fract(w)-.5)*2.;c*=mix(.45,1.7,smoothstep(.0,.5,ch))*mix(1.15,.5,smoothstep(.35,.85,g));c=mix(c,L(uCol2)*.34,smoothstep(.82,.95,g)*.8);rw=(1.-g*g)*.030+ch*.008*(1.-g);}
  wrap=.34;tg=T;hs=s;spec=uK.z;sc=mix(hc/(lum+.02)*.5,vec3(1.,.86,.66),.42)*(.12+lum*1.9);N=bump(N,(s1*.6+s2*.4)*.008+rw+big*dp*(uK.y>0.?.075:.040)*(uK.w>0.?0.:1.),1.);
 }else if(uKind==6){ // шкура: uK.x 0 шерсть, 1 чешуя, 2 кожа черепахи, 3 лягушка, 4 гриб, 5 шляпка, 6 панцирь
  int ty=int(uK.x+.5);float hg=0.;bool head=ty<5||ty==7;float dk=vR.z,sp0=vUV.x;c=head?coat(vR):L(uCol);
  float soft=clamp(dk*1.6,0.,1.);
  spec=.06;gl=10.;
  if(ty==0){float s=n2(vec2(vM.x*50.+vM.z*20.,vM.y*46.));c*=.45+.5*s;}
  if(ty==1){vec3 e=cell(vM*uK.z),e2=cell(vM*uK.z*2.1+3.);float mx=max(soft,1.-vUV.y);vec3 q=mix(e,e2,step(.5,mx));float ed=smoothstep(.0,.16,q.y);c*=mix(.38,1.,ed)*(.72+.56*q.z);hg=ed*(1.-q.x*.6)*mix(.030,.013,step(.5,mx));hg*=1.-.7*soft;spec=.32*ed;gl=20.;c*=1.-.25*soft;}
  if(ty==2){vec3 e=cell(vM*vec3(8.,11.,8.));float ed=smoothstep(.0,.12,e.y);c*=mix(.6,1.,ed)*(.82+.3*e.z);hg=ed*.010*(1.-soft);spec=.14;gl=14.;c=mix(c,L(uGaze)*(.6+.6*n3(vM*vec3(14.,5.,14.))),sp0);hg=mix(hg,n3(vM*vec3(24.,7.,24.))*.006,sp0);spec+=.35*sp0;gl+=20.*sp0;}
  if(ty==3){vec3 e=cell(vM*8.);float b=smoothstep(.42,.1,e.x)*step(.55,e.z);float bl=vR.x;c*=.7+.6*n3(vM*7.);c*=1.+.25*b*(1.-bl);hg=(b*.030+n3(vM*34.)*.004)*(1.-soft)*(1.-.8*bl);spec=.75;gl=46.;}
  if(ty==4){float a=atan(vM.x,vM.z-.4);float f=n2(vec2(a*26.,vM.y*2.2));float g2=n2(vec2(a*60.,vM.y*3.));c*=.80+.22*f+.12*g2;hg=(f*.012+g2*.006)*(1.-soft);c=c*mix(.8,1.1,n3(vM*3.));wrap=.3;}
  if(ty==5){bool gill=vUV.y>.64;float a=vUV.x;if(gill){float g=abs(sin(a*46.));c=L(uCol2)*(.35+.75*smoothstep(.1,.7,g))*(1.15-.6*smoothstep(.70,1.,vUV.y));hg=g*.03;em=c*uK2.y*1.5;}else{vec3 e=cell(vec3(vR.x,0.,vR.z)*2.3);float sp=smoothstep(.36,.30,e.x+(n2(vR.xz*9.)-.5)*.12)*step(.35,e.z);c*=.62+.55*fbm(vR.xz*2.5);c*=mix(1.,.55,smoothstep(.42,.64,vUV.y));c=mix(c,L(uCol2),sp*uK2.x);em=mix(vec3(0),L(uCol2),sp)*uK2.y;hg=sp*.05+fbm(vR.xz*6.)*.03;spec=.30;gl=26.;}wrap=.2;}
  if(ty==6){vec3 e=cell(vec3(vR.x,vR.y,vR.z)*1.35+4.);float ed=smoothstep(.0,.10,e.y);float rg=.5+.5*sin(e.x*46.);c*=mix(.35,1.,ed)*(.75+.35*rg)*(.8+.4*e.z);c=mix(c,L(uCol2),smoothstep(.35,.1,e.x)*.45);c=mix(c,vec3(.10,.16,.05),uK2.z*smoothstep(.5,.65,fbm(vR.xy*3.)));hg=ed*.10+rg*.008;spec=.35;gl=22.;if(vR.y>8.){}}
  if(ty==7){float q=n3(vM*3.2),po=n3(vM*46.);vec3 e=cell(vM*34.);c*=.82+.30*q+.10*(po-.5);c=mix(c,L(uGaze),sp0*.55);hg=((po-.5)*.0022+smoothstep(.0,.25,e.y)*.0012)*(1.-soft);spec=.20+.16*sp0;gl=17.;wrap=.35;}
  if(ty==8){ // орк: vR — [складка, краснота, рот], vUV — [губы, щетина]; uGaze — цвет крови под кожей, uK2.z — насколько красны губы
   float q=fbm(vec2(vM.x*1.5+vM.z*1.1,vM.y*1.5)+uK2.w),q2=n3(vM*5.+uK2.w),po=n3(vM*64.),wr=n3(vM*vec3(11.,34.,11.)+q2*2.);
   float mid=smoothstep(.62,.18,abs(vM.x))*smoothstep(6.55,6.9,vM.y)*smoothstep(7.75,7.35,vM.y)*smoothstep(.45,.75,vM.z);
   c=L(uCol)*(.86+.30*q);c=mix(c,L(uCol2)*(.92+.2*q),clamp(smoothstep(.40,.75,q2)*.35+mid*.38,0.,1.));
   c=mix(c,L(uGaze)*(.8+.4*q2),clamp(vR.y*.55+mid*.10*q2,0.,.8));c=mix(c,L(uGaze)*vec3(1.15,.95,.95)*(.7+.35*wr),vUV.x*uK2.z);c*=1.-.62*uK.y*vUV.x;
   c=mix(c,L(uMean)*.8,clamp(vR.x*.80,0.,.92));
   float st=clamp(vUV.y,0.,1.);c=mix(c,mix(L(uHair),L(uCol),.12)*(.35+.5*po),clamp(st*1.35-(1.-st)*po*.9,0.,.94));
   // пятна, поры и сетка мелких морщин: кожа матовая и неровная по цвету
   vec3 wq=vM+vec3(n3(vM*7.),n3(vM*7.+9.),n3(vM*7.+17.))*.10,sk=cell(wq*vec3(58.,64.,58.)),fr=cell(wq*10.+uK2.w);float ms=n3(vM*13.+uK2.w)*.6+n3(vM*27.)*.4,thick=smoothstep(.35,.75,n3(vM*2.6+uK2.w*1.3)),crk=smoothstep(.0,.30,sk.y);
   c*=mix(1.,(.78+.44*ms)*mix(.95-.07*thick,1.02,crk),.35+.65*uK.w);c=mix(c,L(uMean)*1.6,smoothstep(.32,.10,fr.x)*step(.58,fr.z)*.26*uK.w);c*=.95+.10*po;
   if(uK3.x>.5&&vM.y>5.95){ // боевая раскраска: 1 — глазницы, 2 — полоса через глаз, 3 — низ лица, 4 — мазки на скулах, 5 — уголок на лбу, дуги под глазами и полоса на губах, 6 — рваные пятна над бровью и на щеке и крапинки
    vec2 q0=vec2(abs(vM.x),vM.y);float ed=(n3(vM*vec3(16.,9.,16.))-.5)*.10+(n3(vM*48.)-.5)*.07,pa=0.,fz=smoothstep(.20,.50,vM.z+ed*2.)*smoothstep(.0,.12,vM.z-.95+(vM.y-5.98)*3.);
    if(uK3.x<1.5){pa=smoothstep(.015,-.015,max(abs(q0.x-.37)-.20,abs(q0.y-7.42)-.115)+ed)+smoothstep(.02,-.02,length((q0-vec2(.40,7.04))/vec2(1.25,.80))-.155+ed);pa*=1.-smoothstep(.012,.0,abs(q0.x-.235-ed*.3)-.004)*.9;}
    else if(uK3.x<2.5){float cx=.27+.10*smoothstep(7.1,6.75,q0.y);pa=smoothstep(.015,-.015,abs(q0.x-cx)-.075+ed*.8)*smoothstep(6.66,6.74,q0.y+ed)*smoothstep(7.80,7.72,q0.y+ed);pa*=vM.x*uK3.z>0.||uK3.z==0.?1.:0.;}
    else if(uK3.x<3.5)pa=smoothstep(.03,-.03,q0.y-6.93-.10*q0.x+ed*1.4);
    else if(uK3.x>5.5){vec2 g=q0+vec2(n3(vM*9.)-.5,n3(vM*9.+7.)-.5)*.16;float s=vM.x*(uK3.z<0.?-1.:1.)>0.?1.:0.;pa=smoothstep(.02,-.02,length((g-vec2(.27,7.44+.05*s))/vec2(.62+.1*s,1.1+.5*s))-.115+ed*.9)+smoothstep(.02,-.02,length((g-vec2(.44-.02*s,6.99))/vec2(.62,1.25))-.115+ed*.9);
     vec3 fr2=cell(vM*vec3(17.,17.,11.)+uK2.w);c=mix(c,L(uMean)*.7,smoothstep(.24,.16,fr2.x)*step(.22,fr2.z)*smoothstep(6.75,6.95,vM.y)*smoothstep(.62,.45,q0.x)*.75*fz);}
    else if(uK3.x>4.5){float v=abs(q0.y-7.235-q0.x*1.25)*.62,a=(q0.x-.34)/.26,k=abs(q0.y-7.005-.085*a*a);pa=smoothstep(.012,-.012,v-.030+ed*.35)*smoothstep(.185,.165,q0.x+ed*.3)*step(7.20,q0.y);pa+=smoothstep(.012,-.012,k-.034+.014*a+ed*.35)*smoothstep(.10,.13,q0.x)*smoothstep(.62,.58,q0.x+ed*.4);pa+=smoothstep(.040,.030,q0.x+ed*.2)*smoothstep(6.70,6.66,q0.y)*smoothstep(6.36,6.40,q0.y+ed*.5);}
    else{float k=q0.y-7.02-(q0.x-.42)*.35;pa=smoothstep(.012,-.012,min(min(abs(k),abs(k+.085)),abs(k+.17))-.026+ed*.5)*smoothstep(.24,.30,q0.x)*smoothstep(.66,.60,q0.x+ed);}
    pa=clamp(pa,0.,1.)*fz*smoothstep(.22,.48,n3(vM*21.)*.55+n3(vM*52.)*.25+.22-vR.x*.12+.08*crk)*uK3.w;c=mix(c,L(uBeard)*(.75+.4*ms),pa*.93);soft=max(soft,pa*.35);}
   c=mix(c,vec3(.016,.005,.004),clamp(dk,0.,1.));
   hg=(uK.w*(crk*(.0010+.0008*thick)-smoothstep(.34,.10,sk.x)*step(.62,sk.z)*.0016)+(po-.5)*.0016+(n3(vM*30.)-.5)*.0016+(wr-.5)*.0022*(.3+uK2.y)+vUV.x*n3(vM*vec3(60.,14.,40.))*.003)*(1.-soft);spec=(.10+.18*vUV.x*(1.-.6*uK.y)+.08*vR.y+.05*mid)*(.55+.75*ms)*(1.-.7*st)*(1.-dk)*(1.-.8*vR.x);gl=16.+12.*vUV.x;wrap=.24;}
  if(ty==9){ // драконорождённый: vUV — раскладка (u, v), vR — [вбок по коже, вверх по коже, рот > 0 / край века < 0]. uK2 — [рисунок чешуи, складки, куда идёт второй цвет, случайное], uWr — [щиты, блеск, узор, его сила]
   float sd=uK2.w,D0=uK.z,x=abs(vM.x),u=vUV.x,v=vUV.y,nz=n3(vM*3.2+sd),nq=n3(vM*9.+sd),fig=uK2.x,ed=1.,hh=.5,id=.5,sz=1.,e2=0.;vec2 q=vR.xy;bool face=v>6.22;
   float eye=length((vec2(u,v)-vec2(.42,7.21))/vec2(1.45,1.)),mouth=abs(v-6.60-.5*max(0.,u-.22)*max(0.,u-.22)*2.4),front=smoothstep(.62,.30,u),top=smoothstep(7.30,7.42,v+(nq-.5)*.06)*smoothstep(.70,.55,u);
   vec2 wq=q+(vec2(n2(q*5.+sd),n2(q*5.+7.))-.5)*.05;
   if(!face){vec3 e=cell(vM*D0*uWb.x*.17);ed=mix(.35,1.,smoothstep(.0,.16,e.y));hh=1.-e.x*.8;id=.3+.4*e.z;sz=.8;}
   else if(fig>1.5&&fig<2.5&&(v>6.98||u>.40)&&eye>.135){ // острые листья: ряды идут от морды к затылку
    float ax=vM.z>0.?1.5-vM.z:1.5+1.15*asin(clamp(-vM.z/1.15,0.,1.)),a=atan(x,vM.y-mix(6.80,7.50,smoothstep(1.2,-.9,vM.z)))/3.1416,K=D0*.34,rk=ax*K;vec3 e=vec3(0.,1.,.5);for(int k=2;k>=0;k--){float i=floor(rk)-float(k),t=(rk-i)/2.7;if(t<0.||t>1.)continue;float si=i/K-1.5,R=.86*sqrt(max(.03,1.-(si>0.?pow(sin(min(si/1.15,1.57)),2.):pow(si*.42,2.)))),n=max(2.,floor(3.1416*R*K*.62)),g=a*n+.5*mod(i,2.),c=floor(g),j=h(vec2(c,i)+sd),f=g-c-.5+(j-.5)*.10,w=.57*pow(1.-t,.85)*(.92+.16*j)-abs(f);if(w>0.){e=vec3(w,t,j);break;}}ed=smoothstep(.0,.05,e.x);hh=.25+.9*e.y+.3*smoothstep(.10,.0,abs(e.x-.30));id=e.z;e2=smoothstep(.45,1.,e.y);sz=2.6*ed;}
   else if(fig>2.5&&top>.5){vec3 e=shing(vec2(q.x*2.7+.5,-q.y*2.9+q.x*1.5+20.),sd);ed=smoothstep(.0,.045,e.x);hh=.2+1.1*e.y;id=e.z;e2=smoothstep(.25,.95,e.y);sz=3.6;hh+=.12*n2(vec2(q.x*50.,q.y*7.));}
   else if(fig>.5&&fig<1.5&&top>.5){vec3 e=cel(wq*vec2(3.4,2.9)+sd,.75);float r=smoothstep(.10,.16,e.y);vec3 b=cel(wq*D0*1.5,.6);ed=mix(smoothstep(.0,.12,b.y),1.,r)*smoothstep(.02,.05,abs(e.y-.13));hh=mix(1.-b.x,1.25,r);id=mix(b.z,e.z,r);e2=1.-r;sz=1.6;}
   else{float kd=eye<.15+.02*nq?2.3:mouth<.075+.02*nq&&u<.62?1.9:u<.16&&v<7.0?1.8:v>7.42&&u<.62?.80:1.15;if(fig>.5&&fig<1.5)kd*=1.45;if(fig>2.5)kd*=1.7;
    vec3 e=u>.74||v>7.45?cell(vM*D0*kd*.92):cel(wq*D0*kd+sd,fig>.5&&fig<1.5?.55:.72);ed=smoothstep(.0,.13,e.y);hh=1.-e.x*(fig>.5&&fig<1.5?1.2:.5);id=e.z;sz=1./kd;}
   // щиты по переносице: дуги от киля, посередине ребро
   float kw=.050+.055*smoothstep(7.05,7.40,v)*(1.-smoothstep(7.75,8.0,v)),kl=uWr.x*step(.05,uWr.x)*smoothstep(6.98,7.04,v)*smoothstep(8.1,7.8,v);if(face&&kl>.05&&fig<1.5&&q.x<kw+.015*nq){float w=q.y*11.-q.x*5.5,f=fract(w);id=h(vec2(floor(w),sd));ed=mix(1.,smoothstep(.0,.12,min(f,1.-f))*smoothstep(.0,.012,kw+.015*nq-q.x),kl);hh=1.-.5*f+smoothstep(.022,.0,q.x)*.8;sz=1.5*kl;}
   float fine=n2(q*90.+vM.xy*30.)*.5+n3(vM*60.)*.5,rough=fbm(vM.xy*4.+vM.z*3.+sd);
   vec3 sk=L(uCol),two=L(uCol2),bl=L(uHair),mk=L(uMean);
   float under=face?smoothstep(6.50,6.34,v+(nq-.5)*.08)*smoothstep(.80,.55,u):0.,chest=smoothstep(.42,.24,x+(nz-.5)*.1)*smoothstep(.0,.35,vM.z)*(face?0.:1.);under=max(under,chest);
   c=sk*(.80+.42*rough)*mix(1.,.80+.40*id,.75);c=mix(c,bl*(.85+.3*id),under*.8);
   // узор: 1 — полосы, 2 — пятна, 3 — маска вокруг глаз, 4 — тёмная спина
   float mm=uWr.z;if(mm>.5){float w=0.;if(mm<1.5)w=smoothstep(.52,.66,n2(vec2(vM.y*7.+x*3.*sign(vM.z-.2)+(nz-.5)*2.,sd))+.12*(nq-.5))*smoothstep(.10,.30,face?u:1.);else if(mm<2.5){vec3 e=cell(vM*4.2+sd);w=smoothstep(.36,.26,e.x+(nq-.5)*.14)*step(.35,e.z);}else if(mm<3.5)w=face?smoothstep(.30,.16,eye+(nq-.5)*.10)+smoothstep(.10,.03,u)*smoothstep(7.1,7.3,v):0.;else w=face?smoothstep(7.25,7.65,v+(nz-.5)*.3):smoothstep(.3,-.3,vM.z);c=mix(c,mk*(.8+.4*id),clamp(w,0.,1.)*uWr.w*(1.-under*.7));}
   // второй цвет: 1 — рёбра и щиты, 2 — бороздки, 3 — пятна у глаз, носа и щёк, 4 — концы чешуй, 5 — лобные щиты
   float md=uK2.z,rz=0.;if(md>.5){if(md<1.5)rz=face?smoothstep(.030,.004,q.x+(nq-.5)*.02)*kl*.9+smoothstep(.55,.75,nz)*(1.-ed)*.7:0.;else if(md<2.5)rz=(1.-ed)*1.15*smoothstep(.20,.5,nz+.15);else if(md<3.5){rz=face?smoothstep(.36,.12,eye+(nq-.5)*.16)+smoothstep(.26,.10,length((vec2(u,v)-vec2(.10,6.93))/vec2(1.2,1.))+(nq-.5)*.12)+smoothstep(.42,.62,nz)*smoothstep(6.72,6.45,v)*.8+smoothstep(.6,.85,u)*smoothstep(.45,.6,nz):smoothstep(.52,.68,nz)*.6;}else rz=e2*(md<4.5?.8:.95)*(.6+.6*nq);c=mix(c,two*(.75+.4*id),clamp(rz,0.,1.));}
   c*=mix(md>1.5&&md<2.5?.80:mix(.42,.62,smoothstep(.05,.45,dot(sk,vec3(.33)))),1.,ed)*mix(.94,1.06,fine);if(face)c*=mix(vec3(.42,.34,.32),vec3(1.),smoothstep(.22,.86,vA));c*=1.-.30*smoothstep(.20,.09,eye)*step(.0,v-6.2);
   c=mix(c,L(uGaze)*(.7+.5*id),smoothstep(.11,.05,length((vec2(u,v)-vec2(.150,6.90))/vec2(1.2,.8)))*.35*(face?1.:0.));
   float rim=clamp(-dk,0.,1.)*(face&&v<7.165+(u-.30)*.40?.55:1.);c=mix(c,mk*.35,rim*.85);em+=uHr.xyz*(smoothstep(.12,.05,eye)*.022+rim*.10)*(face?1.:0.);
   float pa=0.;if(uK3.x>.5&&face){ // раскраска и татуировки — по раскладке, поэтому не ползут при любой морде
    float pt=uK3.x,sg=vM.x*uK3.z,r=(n2(q*vec2(26.,18.)+sd)-.5)*.045+(n2(q*70.)-.5)*.02;vec2 g=vec2(u,v);
    if(pt<1.5)pa=smoothstep(.012,-.012,abs(v-7.215-.12*(u-.4))-.100+r)*smoothstep(.95,.85,u+r*2.);
    else if(pt<2.5)pa=smoothstep(.012,-.012,abs(u-.40-.10*(v-7.2))-.062+r)*smoothstep(6.80,6.86,v+r)*smoothstep(7.85,7.78,v+r)*(uK3.z==0.||sg>0.?1.:0.);
    else if(pt<3.5)pa=smoothstep(.02,-.02,v-6.80-.22*u+r*1.5);
    else if(pt<4.5){float k=v-7.00+(u-.5)*.30;pa=smoothstep(.010,-.010,min(min(abs(k),abs(k+.10)),abs(k+.20))-.026+r*.7)*smoothstep(.38,.42,u+r)*smoothstep(.84,.80,u+r);}
    else if(pt<5.5){float k=abs(fract((v-7.30-u*.9)*5.5)-.5)*2.;pa=smoothstep(.40,.30,k+r*3.)*smoothstep(.40,.35,u+r)*smoothstep(7.36,7.40,v-u*.35)*smoothstep(7.98,7.92,v);pa=max(pa,smoothstep(.034,.022,u+r*.4)*smoothstep(6.98,7.02,v)*smoothstep(7.42,7.38,v));}
    else if(pt<6.5){vec2 e=(g-vec2(.62,6.98))*vec2(9.,11.);vec3 b=cel(e+3.,.35);pa=smoothstep(.30,.22,b.x+r*2.)*smoothstep(.34,.28,length((g-vec2(.60,7.0))*vec2(1.,1.3)));}
    else if(pt<7.5){ // руны: столбики чёрточек на щеке и над бровью
     vec2 e=vec2((u-.66)*13.,(v-6.72)*11.),i=floor(e),f=fract(e)-.5;float a=h(i+sd),b=h(i+sd+5.),l=min(abs(f.x+.14),a<.5?abs(f.y-f.x*.9-.08):abs(f.y+f.x*.9+.05));l=min(l,b<.5?abs(f.x-.16)+step(.28,abs(f.y))*.5:9.);pa=smoothstep(.085,.045,l)*step(abs(f.x),.36)*step(abs(f.y),.38)*step(-1.,e.x)*step(e.x,1.)*step(0.,e.y)*step(e.y,6.);
     vec2 k=vec2((u-.10)*12.,(v-7.50)*11.);vec2 j=floor(k),t=fract(k)-.5;float w=h(j+sd+9.),l2=min(abs(t.x),w<.5?abs(t.y-t.x*.8):abs(t.y+abs(t.x)*.9-.1));pa=max(pa,smoothstep(.085,.045,l2)*step(abs(t.x),.34)*step(abs(t.y),.38)*step(0.,k.x)*step(k.x,3.)*step(0.,k.y)*step(k.y,1.));}
    else{ // плетёные линии от переносицы за глаз и вниз по щеке
     float a=.030*sin(u*17.+sd),l=min(abs(v-7.43-.35*u*u-a),abs(v-7.43-.35*u*u+a));l=min(l,abs(v-7.02+.42*(u-.3)-a*.8)+step(u,.34));l=min(l,abs(v-7.02+.42*(u-.3)+a*.8)+step(u,.34));l=min(l,abs(length(g-vec2(.42,7.21)*vec2(1.,1.))-.205)+step(7.2,v));pa=smoothstep(.017,.009,l)*smoothstep(.95,.85,u);}
    pa=clamp(pa,0.,1.)*(pt>6.5?.92:smoothstep(.20,.42,n3(vM*20.)*.5+n3(vM*50.)*.25+.25+.10*ed));c=mix(c,L(uBeard)*(pt>6.5?.9:.70+.35*fine),pa*.92);em=L(uBeard)*pa*uK3.y;}
   // шрамы: 1 — через глаз, 2 — на щеке, 3 — следы когтей. Борозда светлее чешуи, края вздуты
   float cut=0.,lip9=0.;if(uWb.y>.5&&face&&vM.x*uWb.z>0.){float wb=(n2(vec2(u*30.+v*22.,sd))-.5)*.030,m=9.,tp=0.;vec2 g=vec2(u,v);
    if(uWb.y<1.5){float t=(v-6.86)/.74;m=abs(u-.33-.16*(1.-t)-wb);tp=smoothstep(0.,.16,t)*smoothstep(1.,.84,t)*smoothstep(.055,.085,eye);}
    else for(int i=0;i<(uWb.y<2.5?1:3);i++){float k=float(i),t=(u-.40-.03*k)/.46,y=abs(v-(uWb.y<2.5?7.06:7.13)+.15*k+.34*(u-.4)+.05*sin(t*3.)-wb),z1=smoothstep(0.,.18,t)*smoothstep(1.,.75,t);if(t>0.&&t<1.&&y/max(z1,.05)<m/max(tp,.05)){m=y;tp=z1;}}
    cut=smoothstep(.022,.007,m/max(tp,.2))*step(.02,tp);lip9=smoothstep(.052,.016,m/max(tp,.2))*step(.02,tp);c=mix(c,L(uDeep)*(.65+.5*fine),lip9*.45);c=mix(c,L(uDeep)*(.9+.4*fine),cut*.9);ed=mix(ed,1.,lip9);}
   float da=clamp(dk,0.,1.);c=mix(c,vec3(.016,.005,.004),da);
   hg=(ed*(.45+.55*hh)*.0135*sz+(fine-.5)*.0014+(rough-.5)*.004+uK2.y*n3(vM*vec3(14.,30.,14.))*.004+(lip9*.010-cut*.024))*(1.-da)*(1.-.6*rim);
   spec=(.10+.42*uWr.y*ed*(.6+.6*id)*mix(.45,1.,clamp(sz-.2,0.,1.)))*(1.-da)*(1.-.75*step(.5,pa))+rim*.35;gl=16.+22.*uWr.y;wrap=.20;}
  if(ty==10){ // рог, шип или щиток дракона: у корня та же чешуя, что на голове, выше — внахлёст, к концу кольца. vUV — [по кругу, вдоль; > 1 — слом], vR — [номер кольца или ребро, путь от корня для цвета и путь для рисунка, в толщинах корня]; uGaze — рог, uBeard — кончик, uK — [10, докуда заходит кожа, чешуя, 0 рог / 1 шип]
   float sd=uK2.w,D0=uK.z,t0=vUV.y,an=vUV.x,far=vR.z,lift=vR.y,nz=n3(vM*3.2+sd),nq=n3(vM*9.+sd),fig=uK2.x,kd=fig>.5&&fig<1.5?1.67:fig>2.5?1.96:1.15,ed=1.,hh=.5,id=.5,e2=0.;bool thorn=uK.w>.5;
   vec3 e=cell(vM*D0*kd*.92);ed=smoothstep(.0,.13,e.y);hh=1.-e.x*.5;id=e.z;float fine=n3(vM*60.),fib=n2(vec2(an*60.,t0*7.)),rough=fbm(vM.xy*4.+vM.z*3.+sd),ring=0.,bo=1./kd;
   if(thorn){float k=smoothstep(.30,.95,far+(id-.5)*.7);ed=mix(ed,1.,k);hh=mix(hh,.5+.35*fib+.4*smoothstep(.75,1.,vR.x),k);id=mix(id,.55,k);e2=smoothstep(.35,.95,t0);bo=mix(bo,.5,k);}
   else{vec3 s=shing(vec2(an*8.,vR.x*1.15+40.),sd);float a=smoothstep(.55,1.15,far+(id-.5)*.6),b=uHr.x>.5?smoothstep(.9,1.9,far+(s.z-.5)*.7):uHr.x<-.5?0.:smoothstep(.22,.55,t0+(s.z-.5)*.16);ed=mix(ed,smoothstep(.0,.07,s.x),a);hh=mix(hh,.15+1.1*s.y,a);id=mix(id,s.z,a);e2=smoothstep(.5,1.,s.y)*a;bo=mix(bo,2.0,a);
    float f=fract(vR.x);ring=f<.72?f/.72:1.-(f-.72)/.28;ed=mix(ed,.45+.55*smoothstep(.0,.40,ring),b);hh=mix(hh,ring*.55+.5*fib,b);id=mix(id,h(vec2(floor(vR.x),sd)),b*.45);e2*=1.-b;}
   vec3 sk=L(uCol),two=L(uCol2),mk=L(uMean);c=sk*(.80+.42*rough)*mix(1.,.80+.40*id,.75);
   float mm=uWr.z;if(mm>.5){float w=mm<1.5?smoothstep(.52,.66,n2(vec2(vM.y*7.+abs(vM.x)*3.*sign(vM.z-.2)+(nz-.5)*2.,sd))+.12*(nq-.5)):mm<2.5?smoothstep(.36,.26,cell(vM*4.2+sd).x+(nq-.5)*.14):mm<3.5?0.:1.;c=mix(c,mk*(.8+.4*id),clamp(w,0.,1.)*uWr.w);}
   float up=smoothstep(-.5,.5,lift-uK.y*(.85+1.*id)),md=uK2.z;vec3 hc=mix(L(uGaze),L(uBeard),smoothstep(.28,.95,t0+(fib-.5)*.18))*(.66+.30*fib+.22*rough);if(thorn&&uK.y>5.){up=0.;c=mix(c,L(uBeard)*(.70+.40*fib),smoothstep(.40,1.,t0+(fib-.5)*.2));}
   float rz=md<.5?0.:md<1.5?smoothstep(.55,.75,nz)*(1.-ed)*.7:md<2.5?(1.-ed)*1.15*smoothstep(.20,.5,nz+.15):md<3.5?smoothstep(.45,.6,nz)*(1.-up):e2*.7;c=mix(c,hc,up);c=mix(c,two*(.75+.4*id),clamp(rz,0.,1.)*(1.-.45*up));
   c*=mix(md>1.5&&md<2.5?.80:mix(.42,.62,smoothstep(.05,.45,dot(sk,vec3(.33)))),1.,ed)*mix(.94,1.06,fine);
   if(t0>1.){float q=n3(vM*22.),w=t0-1.;c=mix(L(uGaze),L(uBeard),.5)*1.15*(.80+.22*sin(w*30.+q*3.)+.4*(q-.5));c*=mix(.55,1.,smoothstep(.0,.30,w))*mix(1.,.72,smoothstep(.88,1.,w));ed=.5;hh=q;}
   hg=(ed*(.45+.55*hh)*.0135*bo+(fine-.5)*.0014+(rough-.5)*.004+fib*.003)*(1.-.5*smoothstep(.6,1.,min(t0,1.)));spec=.10+.42*uWr.y*ed*(.6+.6*id)+.10*smoothstep(.5,1.,t0);gl=16.+22.*uWr.y;wrap=.20;}
  if(head){c*=1.-.80*clamp(dk,0.,1.);spec*=1.-.8*clamp(dk,0.,1.);if(uK2.x>0.){c=mix(c,L(uGaze)*(.7+.5*n3(vM*40.)),sp0);spec=mix(spec,.55,sp0);gl=mix(gl,34.,sp0);hg+=sp0*n3(vM*55.)*.004;}
  }
  sss=ty==3||ty==4||ty==7||ty==8?.7:.25;N=bump(N,hg,1.);
 }else if(uKind==2){ // глаз; uK2.yzw и uK3.xyz — края верхнего и нижнего века (парабола по x), uK3.w — сторона лица, 0 у чудищ
  bool man=uK3.w!=0.;vec3 G=normalize(uGaze),X=normalize(cross(vec3(0,1,0),G)),Y=cross(G,X),D=normalize(vR),VM=V*uM,LM=KD*uM;vec2 e=vec2(dot(D,X),dot(D,Y)),lt=normalize(vec2(dot(LM,X),dot(LM,Y)));
  float up=man?uK2.y+uK2.z*D.x+uK2.w*D.x*D.x-D.y:.45-D.y,lo=man?D.y-uK3.x-uK3.y*D.x-uK3.z*D.x*D.x:.5+D.y;
  float r0=length(e)/uK.x;if(man)e-=vec2(dot(VM,X),dot(VM,Y))*.16*uK.x*max(0.,1.-r0*r0); // радужка лежит глубже роговицы
  bool drk=uK.y>1.1&&uK.y<1.5;float r=dot(D,G)>0.?length(e)/uK.x:9.,an=atan(e.y,e.x),sd=uK3.w*3.;
  c=L(uCol2)*(1.-.12*fbm(D.xy*9.));float inn=-D.x*uK3.w;bool ey=man&&uWb.z>0.;float cin=ey?smoothstep(.76,.90,inn/uWb.z):0.,cou=ey?smoothstep(.72,1.,-inn/uWb.w):0.;
  if(man){c=mix(c,c*vec3(1.05,.66,.58),smoothstep(.36,.66,abs(D.x-.12*uK3.w))*.34*(1.-uWb.x));float ve=abs(n2(vec2(D.x*5.,D.y*26.+sd))-.5);c=mix(c,c*vec3(1.,.62,.55),smoothstep(.05,.0,ve)*smoothstep(.40,.62,abs(D.x))*.22);c=mix(c,L(uMean)*vec3(.75,.50,.46)+vec3(.10,.05,.045),smoothstep(.46,.56,inn)*(ey?0.:.8*(1.-uWb.x)));if(ey){c=mix(c,c*vec3(1.02,.80,.74),smoothstep(.45,.80,max(inn/uWb.z,-inn/uWb.w))*.7);c=mix(c,L(uMean)*vec3(.86,.44,.40)+vec3(.05,.012,.012),cin*.9);c=mix(c,L(uMean)*vec3(.70,.42,.38),cou*.55);}}
  else c=mix(c,c*vec3(1.,.55,.5),smoothstep(.45,.95,abs(D.x))*.55);
  float pu=drk?length(e/uK.x/vec2(.125,.64)):uK.y>1.5?length(e/uK.x/vec2(.75,.30)):uK.y>0.?length(e/uK.x/vec2(.17,.80)):r/uK.w;
  float f1=n2(vec2(cos(an),sin(an))*9.+r*1.3+sd),f2=n2(vec2(an*21.,r*2.6+4.+sd)),f3=n2(vec2(an*46.,r*3.+9.)),f=man?f1*.50+f2*.38+f3*.12:f2*.6+f3*.4;
  vec3 B=mix(vec3(dot(L(uCol),vec3(.33))),L(uCol),man?1.:.62),I;
  if(man){B=mix(B,vec3(dot(B,vec3(.33))),.38*smoothstep(.02,.12,B.b))*mix(1.,.86,smoothstep(.05,.25,dot(B,vec3(.33))));float bowl=dot(e/uK.x,-lt); // свет проходит роговицу и собирается на дальней от него стороне
   B+=.030*vec3(1.,.55,.25)*smoothstep(.10,.03,dot(B,vec3(.33)));
   B*=mix(1.,.62,smoothstep(.12,.40,dot(B,vec3(.33))));I=B*(.30+.80*f)*mix(.24,1.40,smoothstep(-.70,.95,bowl))*mix(.52,.76,smoothstep(.04,.16,dot(B,vec3(.33))));
   I=mix(I,I*vec3(1.35,1.02,.70)+B*.10,smoothstep(.72,.46,r+.12*(f1-.5))*.7);I*=mix(1.,.18,smoothstep(.70,1.02,r+.08*(f2-.5)));}
  if(drk){ // драконий: лучи от зрачка, низ светлее, край тонкий и тёмный; светится сам
   vec3 Q=L(uCol);float lum=dot(Q,vec3(.33)),ray=pow(clamp(f2*.60+f3*.70-.06,0.,1.),2.2),lowr=smoothstep(.34,-.52,e.y/uK.x),cen=smoothstep(.60,.16,r);
   I=Q*(.10+1.25*ray+.22*f1)*mix(.28,1.45,lowr)+mix(Q,vec3(lum*1.5),.45)*(.42*cen*(.4+ray)+.45*lowr*ray);I*=mix(1.,.30,smoothstep(.42,.86,r+.10*(f2-.5)));I=I/(1.+I*.35);}
  else if(!man){I=B*(.30+.60*f)*(.75+.75*smoothstep(-.8,.9,-e.y/uK.x));I*=mix(1.,.16,smoothstep(.76,1.,r));}
  I=mix(I,vec3(.003),smoothstep(1.14,.90,pu)*uK.z);
  c=mix(I,c,smoothstep(man?.90:.93,man?1.10:1.06,r));em=I*uK2.x*smoothstep(1.1,.8,r);spec=.25;gl=90.;wrap=.35;
  if(man)c*=mix(1.,.78,uFill)*(1.-.20*uDusk*(r>1.?1.:0.));if(man){ // тень века и ресниц сверху, шар темнеет к уголкам, у нижнего века тонкая влажная кромка
   float d=mix(.06,1.,smoothstep(-.02,.33,up+.02*n2(vec2(D.x*40.,1.))))*mix(.62,1.,smoothstep(0.,.10,lo));if(ey)d=mix(.24,1.,smoothstep(-.02,.42,up+.02*n2(vec2(D.x*40.,1.))))*mix(.78,1.,smoothstep(0.,.07,lo))*mix(1.,.70,cou);else{d=mix(d,max(d,.72),smoothstep(.40,.54,inn));d*=drk?1.:mix(1.,mix(.62,.85,uWb.x),smoothstep(.24,.66,-inn))*mix(1.,.80,smoothstep(.24,.44,inn));}c*=d;em*=drk?mix(d,1.,.35):d;
   vec3 HM=normalize(LM+VM);vec2 hp=vec2(dot(HM,X),dot(HM,Y))*.52,e0=vec2(dot(D,X),dot(D,Y));hp.y=min(hp.y,uK2.y+uK2.z*D.x+uK2.w*D.x*D.x-dot(G,vec3(0,1,0))-.115);if(uWr.z>0.)hp=uWr.xy;vec2 q=(e0-hp)/(uWr.z>0.?uWr.z:1.);
   float px=fwidth(e0.x)+fwidth(e0.y);em+=(vec3(.85,.80,.70)*(1.-uWr.w*step(.001,uWr.z))*smoothstep(.044+px*.5+uWr.w*.03*step(.001,uWr.z),.026-px*.3-uWr.w*.03*step(.001,uWr.z),length(q*vec2(1.,.85)))+vec3(.030,.034,.042)*smoothstep(.18,.0,length(q+hp*1.9))*(man?.10:1.)*smoothstep(1.1,.7,r))*smoothstep(.0,.05,up)*step(.2,uK.z);
   if(ey){c=mix(vec3(.030,.014,.012),c,smoothstep(-.005,.040,up));em+=vec3(.30,.26,.24)*smoothstep(.030,.008,length(vec2(inn-uWb.z*.87,(D.y-.0)-(uK3.x+uK3.y*D.x+uK3.z*D.x*D.x)-.055)))*step(.2,uK.z);}else if(uWr.z>0.){c=mix(c,vec3(.085,.020,.013),smoothstep(.40+.20*uWb.y,.60+.16*uWb.y,abs(D.x))*.85);c=mix(vec3(.012,.005,.004),c,smoothstep(.022,.080,up+.02*(n2(vec2(D.x*60.,2.))-.5)));}else em+=vec3(.20,.17,.15)*smoothstep(.055,.02,length(vec2(D.x+.50*uK3.w,lo-.07)))*step(.2,uK.z);em+=(uWr.z>0.?0.:1.)*L(uMean)*.22*smoothstep(.035,.0,abs(lo-.035))*smoothstep(.55,.2,abs(D.x))*(.4+.6*n2(vec2(D.x*14.,sd)));spec=mix(.012,.10,smoothstep(.8,1.2,r));gl=40.;}
  else{c*=mix(.20,1.,smoothstep(.42,-.10,D.y))*mix(1.,.62,smoothstep(.25,.75,abs(D.x)));em+=vec3(.28)*smoothstep(.07,.02,length(e-vec2(-.10,.13)))*step(.2,uK.z);}
 }else if(uKind==12){ // рог: vUV — по кругу и вдоль, vR — [гребень кольца, торец, доля радиуса]; uCol2 — кончик, uMean — кожа у корня
  float t0=vUV.y,an=vUV.x*6.283,w1=n2(vec2(cos(an)*9.+t0*2.,sin(an)*9.+t0*5.)),w2=n2(vec2(vUV.x*70.,t0*7.)),w3=n2(vec2(vUV.x*26.,t0*34.));
  c=mix(L(uCol),L(uCol2),smoothstep(.30,1.,t0+(w1-.5)*.25));c*=mix(.62+.42*w1+.34*w2,.80+.26*w1+.10*w2,uK.y);c*=mix(.42,1.12,smoothstep(.10,.85,vR.x))*(1.-.22*smoothstep(.62,.80,w3)*smoothstep(1.,.4,t0));
  c=mix(c,c*1.25+vec3(.018,.015,.012),smoothstep(.78,1.,vR.x)*w2*smoothstep(1.,.3,t0));float rt=length(vM-uGaze);c=mix(c,mix(L(uMean),L(uHair),.30)*(.75+.5*w1),smoothstep(.27*uK.x,.13*uK.x,rt+(w2-.5)*.07+(w1-.5)*.05)*(1.-vR.y));
  if(uK.z>0.)c=mix(c,L(uHair)*(.55+.5*w1),smoothstep(uK.z,0.,t0+(w1-.5)*.2*uK.z)); // мелкие шипы: кожа сходит на нет от корня
  if(vR.y>.5){float q=n3(vM*22.);c=mix(L(uCol),L(uCol2),.5)*1.15*(.80+.22*sin(vR.z*30.+q*3.)+.4*(q-.5));c*=mix(.55,1.,smoothstep(.0,.30,vR.z))*mix(1.,.72,smoothstep(.88,1.,vR.z));}
  spec=.16+.22*smoothstep(.4,1.,t0);gl=mix(14.,34.,t0);wrap=.15;spec*=smoothstep(.12,.30,rt);N=bump(N,(w2*.6+w1*.5)*.006*(1.-vR.y)*(1.-.75*uK.y),1.);spec*=1.+.8*uK.y;
 }else if(uKind==8){ // брови и ресницы: vUV.x — оттенок волоса, vR.x — плотность, vR.y — поперёк
  c=L(uHair)*mix(.40,1.25,vUV.x*vUV.x);c=mix(c,vec3(.36,.35,.34),step(1.-uK.x,fract(vUV.x*7.3)));a=vR.x*smoothstep(1.,.25,abs(vR.y));wrap=.6;spec=.04;sh=max(sh,.6);
 }else if(uKind==9){ // зубы: vR.x — место на дуге, vR.y < 0 — десна; vUV — поперёк и вдоль зуба
  float u=vUV.x,v=vUV.y,th=abs(vR.x);if(vR.y<0.){c=L(uCol2)*(.55+.25*n2(vM.xy*0.+vP.xy*60.));spec=.22;gl=30.;c*=mix(.45,1.,v);}
  else{c=L(uCol)*mix(vec3(.90,.80,.66),vec3(1.),smoothstep(.0,.45,v))*mix(vec3(1.),vec3(.93,.96,1.),smoothstep(.80,1.,v)*.6);c*=1.-.50*smoothstep(.80,1.,abs(u));float id=h(vec2(vR.z*3.+floor(vR.x*7.),sign(vM.x)+5.));c*=mix(vec3(.86,.80,.71),vec3(1.04,1.02,.99),id);c*=.88+.20*n2(vec2(u*5.+vR.z*9.,v*3.));spec=.10;gl=30.;}
  float dk=mix(1.,.07,smoothstep(.18,.84,abs(vM.x)/uK.x));c*=dk;em*=dk;spec*=dk;c*=mix(.30,1.,smoothstep(-.02,.62,vR.y<0.?v*.3-.05:v));ao=.62;sh=max(sh,.55);wrap=.35;
 }else if(uKind==5){ // крылья и плавники
  float ve=min(abs(sin(vUV.x*15.)),abs(sin(vUV.y*8.+vUV.x*5.)));if(uK.x>0.)ve=abs(sin(vUV.x*17.));c=L(uCol)*mix(.25,.95,smoothstep(.0,.25,ve))*(uK.x>0.?mix(.6,1.2,vUV.y):1.);em=uK.x>0.?vec3(0):c*.25;a=uK.x>0.?1.:mix(.92,.42,smoothstep(.0,.2,ve));c*=.55;spec=.25;gl=30.;wrap=.5;if(uK.x>1.5){float w=n2(vec2(vUV.x*60.,vUV.y*5.)),r=smoothstep(.0,.35,ve);c=mix(L(uCol)*.75,L(uCol)*mix(.55,.95,w),r)*mix(1.1,.6,vUV.y);c=mix(c,L(uCol2),.45*r*smoothstep(.2,1.,vUV.y));em=c*.20*(1.-shadow());spec=.12;}
 }else if(uKind==4){ // одежда по телу: узор по исходным местам, vUV.x — расстояние от ворота
  int m=int(uK.x+.5);vec3 r=vR;float d=vUV.x;vec2 q=abs(vN.y)>.75&&r.y>5.2?vec2(r.x,r.z):vec2(r.x*1.02+r.z*.35*sign(r.x),r.y);
  float big=fbm(vec2(r.x*2.1+r.z,r.y*1.6)+uK2.w);float hgt=0.;float an0=atan(r.x,r.z-.1);float fo=n2(vec2(an0*7.+uK2.w,d*1.1))*.6+n2(vec2(an0*15.+big*2.,d*2.3))*.4;if(m!=2&&m!=4&&m!=3)hgt+=fo*.10*smoothstep(.05,.5,d);c=L(uCol)*(.62+.72*big)*mix(1.,.62+.76*fo,smoothstep(.05,.5,d)*(m==3||m==4?.2:.8));spec=.03;gl=8.;
  if(m==0){float w=sin(q.x*170.)*sin(q.y*170.);c*=1.+w*.05+(n2(q*vec2(70.,9.))-.5)*.16+(n2(q*vec2(9.,70.))-.5)*.16;hgt+=n2(q*60.)*.004;wrap=.12;}
  if(m==1){float g=fbm(q*7.);c*=.65+.75*g;float cr=smoothstep(.46,.50,n2(q*26.))-smoothstep(.50,.54,n2(q*26.));c*=1.-.25*cr;hgt+=fbm(q*22.)*.010;spec=.22;gl=22.;}
  if(m==2){vec2 g=q*3.6;g=vec2(g.x+g.y,g.x-g.y);vec2 e=abs(fract(g)-.5);float l=smoothstep(.40,.50,max(e.x,e.y));c*=1.05-.55*l;hgt=(1.-l)*.03;c*=1.+(n2(q*90.)-.5)*.14;wrap=.1;}
  if(m==3){vec2 g=q*vec2(17.,21.);g.x+=mod(floor(g.y),2.)*.5;vec2 e=fract(g)-.5;float R=length(e);float ring=smoothstep(.16,.28,R)*smoothstep(.52,.38,R);c=L(uCol)*(.10+1.25*ring*(.6+.4*sin(atan(e.y,e.x)+1.)))*(.7+.5*big);spec=1.1*ring;gl=26.;sc=vec3(1.);hgt=ring*.01;}
  if(m==4){float ev=smoothstep(-.4,.95,vN.y*.9+vN.x*-.35+(big-.5)*.25);c=L(uCol)*(.06+.46*ev*ev);float s=n2(q*vec2(90.,4.));c*=.85+.30*s;c*=1.-.35*smoothstep(.55,.75,fbm(q*3.+5.));spec=1.1;gl=44.;sc=normalize(L(uCol)+.25)*1.9;hgt=fbm(q*5.)*.006;float bd=max(0.,d-.10)/.40,bf=fract(bd);float ln=smoothstep(.0,.07,bf)*smoothstep(1.,.95,bf);c*=mix(.18,1.,ln)*(.75+.6*smoothstep(.35,.0,bf));hgt+=(1.-bf)*smoothstep(.0,.10,bf)*.045;vec2 rv=vec2((fract(an0*3.2)-.5)*.62,(bf-.18)*.40);float rr=length(rv);c*=1.+.9*smoothstep(.030,.018,rr)-.5*smoothstep(.045,.03,rr)*step(.03,rr);hgt+=.02*smoothstep(.03,.0,rr);float e=smoothstep(.07,.05,d)*smoothstep(.0,.02,d);c*=1.+.5*e;wrap=.0;}
  if(m==5){float s=n2(q*vec2(60.,22.));c*=.28+.35*s;hgt=s*.02;wrap=.35;spec=.05;}
  if(m==6){c*=1.+(n2(q*120.)-.5)*.10;spec=.09;gl=8.;vec2 g=q*3.1;g.x+=mod(floor(g.y),2.)*.5;vec2 e=fract(g)-.5;float an=atan(e.y,e.x),R=length(e);float pet=.20+.09*cos(an*5.);float fl=smoothstep(pet,pet-.03,R)*(1.-smoothstep(.055,.04,R)*.8);vec2 e2=fract(g+.5)-.5;fl=max(fl,smoothstep(.055,.04,length(e2)));c=mix(c,L(uCol2)*(.6+.5*big),fl*uK2.z*.85);wrap=.2;}
  float tr=uK.y>0.?smoothstep(uK.y+.015,uK.y,d):0.;if(tr>0.){vec3 T=L(uCol2)*(.7+.5*big);float z2=abs(fract(atan(r.x,r.z)*uK.z)-.5)*2.;float k=uK.w*smoothstep(.10,.04,abs(d/uK.y-.5-.28*(z2-.5)*2.));T=mix(T,L(uHair),k);T*=1.-.45*smoothstep(.75,1.,d/uK.y)+0.;c=mix(c,T,tr);}
  // шнуровка на груди
  if(uK2.x>0.&&r.z>.2){float yy=r.y;float y0=uK2.y;float hy=smoothstep(y0,y0-.05,yy)*smoothstep(y0-.95,y0-.90,yy);float sl=smoothstep(.030,.010,abs(r.x));c*=1.-.8*sl*hy;float ph=yy*9.;float a1=abs(r.x-(abs(fract(ph)-.5)*2.-.5)*.22),a2=abs(r.x+(abs(fract(ph)-.5)*2.-.5)*.22);float lc=smoothstep(.022,.008,min(a1,a2))*step(abs(r.x),.12);c=mix(c,L(uCol2)*.9,lc*hy);}
  c*=mix(.55,1.,smoothstep(0.,.05,d+.012));N=bump(N,hgt,1.);ao=vA;
 }else{ // ткань, кожа, металл, рог
  t=uK.x>0.?texture(uT,vUV):vec4(1);a=t.a;vec3 tc=L(t.rgb);
  c=uK.x>0.?mix(tc,L(uCol)*dot(tc,vec3(.33))*uK.x,uK.y):L(uCol);
  if(uK2.z>0.)c=mix(c,L(uCol)*.78,smoothstep(.62,.30,dot(c,vec3(.33)))*smoothstep(.02,.08,dot(tc,vec3(.33)))*.9); // корни и дёсны на рисунке тёмные: в улыбке зуб светлый до самой губы
  spec=uK.z;gl=uK.w;ao=vA;if(uK2.x>0.)sc=c*3.;c*=uK2.y;if(uK2.z>0.)em=c*vec3(1.,.93,.86)*uK2.z*smoothstep(.55,.10,abs(vR.x)); // зубы просвечивают и в тени губы

 }
 if(uPass==0){if(uKind==13){if(a<.5)discard;a=1.;}if(uKind==1||uKind==3){float aa=clamp((a-.42)/max(fwidth(a),.0001)*.7+.5,0.,1.);if(aa<.05)discard;a=aa;}}
 else if(uPass==1){if(a<.02)discard;}
 if(uKind==3&&uK2.x>1.5){ // украшения: 2 — металл, 3 — камень. Отражают тёмный низ, светлый верх и две лампы
  vec3 R=reflect(-V,N),F=L(uCol);float kd1=dot(R,KD),fz=pow(1.-max(0.,dot(N,V)),4.);vec3 E=mix(vec3(.07,.055,.05),vec3(.66,.68,.74),smoothstep(.22,.95,R.y*.5+.5))*(.45+.75*smoothstep(-.4,.9,kd1));E*=mix(1.,.55,smoothstep(.10,-.05,R.y)*smoothstep(-.5,-.1,R.y));
  vec3 hot=KC*smoothstep(.86,.985,kd1)*mix(.25,1.,sh)*2.4+vec3(.9,.95,1.1)*smoothstep(.90,.97,dot(R,normalize(vec3(.80,.30,.52))))*.8;
  if(uK2.x<2.5){em=(mix(F,vec3(1.),fz*.5)*(E+hot)+F*.05)*mix(.45,1.,vA);c=F*.05;}
  else{float in1=pow(max(0.,dot(-R,KD)*.5+.5),3.);em=F*(.10+1.7*in1*(.6+.6*n3(vM*60.)))+hot*.30+fz*E*.6;c=F*.12;}
  spec=0.;}
 if(uKind==3&&uK2.z>0.)sh=max(sh,.80); // губа не режет зубы жёсткой тенью
 float nl=dot(N,KD);
 vec3 kd;if(sss>0.){float hl=nl*.5+.5;hl*=hl;hl=mix(max(0.,nl),hl,mix(.80,.62,uDusk))*mix(mix(.40,.20,uDusk),1.,sh);kd=hl*.86*mix(mix(vec3(1),mix(vec3(1.32,.72,.58),uOd.x>0.?pow(L(uCol)/dot(L(uCol),vec3(.33)),vec3(.45)):vec3(1.),uOd.w),uKind==0&&uFill>0.?sss:1.),vec3(1),smoothstep(.02,.55,hl));}
 else kd=vec3(max(0.,(nl+wrap)/(1.+wrap))*mix(sh,1.,wrap*.25));
 vec3 H=normalize(KD+V);float sp=pow(max(0.,dot(N,H)),gl)*spec*sh;float fr=pow(1.-max(0.,dot(N,V)),3.);
 float rim=max(0.,dot(N,RD));
 if(uKind==10||uKind==7||uKind==11||uKind==13){ // два блика вдоль волоса: резкий у корней и цветной мягкий ниже
  vec3 T1=normalize(tg+N*(.10+.30*(hs-.5))),T2=normalize(tg+N*(-.16+.45*(hs-.5)));float a1=dot(T1,H),a2=dot(T2,H);float lit=smoothstep(-.15,.55,nl)*sh;
  float p1=pow(max(0.,1.-a1*a1),70.),p2=pow(max(0.,1.-a2*a2),9.);sp=0.;em+=KC*(sc*p1*1.0*smoothstep(.30,.7,hs)+(c*.8+sc*.16)*p2)*lit*spec*ao;
  kd*=mix(1.,sqrt(max(0.,1.-pow(dot(tg,KD),2.))),.35);}
 vec3 col;if(uKind==0&&uLive>.5){vec2 q=gl_FragCoord.xy*uPx;vec3 I=texture(uIrr,q).rgb,S=texture(uSpe,q).rgb;I=max(I,vec3(.20,.165,.15)*max(texture(uScalp,vUV).r,smoothstep(-.03,.07,vR.y-7.98+.13*smoothstep(.24,.50,abs(vR.x))+.34*smoothstep(.47,.64,abs(vR.x))+.40*smoothstep(.64,.80,abs(vR.x)))));float cv=max(0.,fm0.g);col=c*I*(1.-.42*cv)*mix(1.,ao,.35)+S*(1.-.8*cv)*uK2.z*(1.-min(1.,hs1))*1.15;if(uK.y>0.&&uE1.w>0.)col+=KC*lipk*uK.y*(.55*pow(max(0.,dot(N,H)),70.)+.10*pow(max(0.,dot(N,H)),14.))*max(.25,sh);}
 else col=c*(AC*mix(vec3(1.),uKind==2?vec3(1.15,1.10,1.05):vec3(1.45,1.12,.86),uFill)*ao*(.8+.3*N.y)+KC*(1.+.42*uDusk)*kd*mix(1.,ao,.45+.35*uDusk)+FC*(1.-.75*uFill)*max(0.,dot(N,FD))*ao+uFill*(1.-.42*uDusk)*vec3(.62,.58,.54)*pow(max(0.,dot(N,normalize(vec3(.25,.18,1.)))*.6+.4),1.6)*mix(1.,ao,.6))+sp*KC*sc*(uKind==0?.5:1.)+RC*mix(vec3(1.),vec3(1.05,.80,.58),uFill)*(rim*.22+rim*fr*.9)*ao*(.06+c)*(uKind==2?.1:1.)+em;
 col*=1.20;col=col*(1.+col/3.2)/(1.+col*.62);
 col=pow(clamp(col,0.,1.),vec3(1./2.2));col=mix(col,col*col*(3.-2.*col),.28);col=max(vec3(0),mix(vec3(dot(col,vec3(.3,.59,.11))),col,sss>0.?.96:1.06));
 o=vec4(col,uPass==0?a:a);
}`
export const SVS = COMMON + NOD + `layout(location=0)in vec3 aP;layout(location=2)in vec2 aUV;uniform mat4 uLP;uniform mat3 uM;uniform vec3 uC;out vec2 vUV;void main(){vUV=aUV;gl_Position=uLP*vec4(uM*(bow(aP)-uC),1);}`
const SFS = COMMON + `in vec2 vUV;uniform sampler2D uT;uniform int uTex;out vec4 o;void main(){if(uTex>0&&texture(uT,vUV).a<.5)discard;o=vec4(1);}`
const BVS = `#version 300 es
out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(q*2.-1.,.9999,1);}`
/** Фон — тёмная размытая сцена: 0 таверна, 1 улица, 2 лес, 3 горы, 4 подземелье */
const BFS = COMMON + `in vec2 q;out vec4 o;uniform vec3 uA;uniform float uS;uniform int uW;
float box(vec2 p,vec2 c,vec2 r,float s){vec2 d=abs(p-c)-r;return smoothstep(s,-s,max(d.x,d.y));}
vec3 lamp(vec2 p,vec2 c,float r,vec3 k){float d=length(p-c);return k*(smoothstep(r,r*.65,d)*.55+exp(-d*d/(r*r*9.))*.30);}
void main(){vec2 p=q;vec3 c;float s=floor(uS);vec3 W=vec3(1.,.62,.26);
 if(uW==0){c=mix(vec3(.085,.055,.036),vec3(.030,.021,.018),p.x*.6+p.y*.3);c*=.8+.4*fbm(p*vec2(3.,9.)+s);for(int i=0;i<3;i++){float k=float(i),x=.08+.42*k+.10*h(vec2(k,s));c*=1.-.55*box(p,vec2(x,.5),vec2(.022,1.),.014);}c*=1.-.55*box(p,vec2(.5,.80),vec2(1.,.028),.014);for(int i=0;i<5;i++){float k=float(i);c+=lamp(p,vec2(h(vec2(k,s+1.)),.52+.24*h(vec2(s,k))),.016+.026*h(vec2(k+4.,s)),W)*.8;}
 }else if(uW==1){c=mix(vec3(.030,.034,.060),vec3(.012,.013,.028),p.y);for(int i=0;i<5;i++){float k=float(i),x=(k+.2+.4*h(vec2(k,s)))/4.6,w=.11+.05*h(vec2(s,k)),y=.50+.26*h(vec2(k+2.,s));float b=smoothstep(.010,-.010,max(abs(p.x-x)-w,p.y-y-max(0.,w-abs(p.x-x))*.9));c=mix(c,vec3(.020,.018,.026)*(.8+.6*h(vec2(k,7.))),b);for(int j=0;j<2;j++){vec2 e=vec2(x-.05+.10*float(j),y-.08-.12*h(vec2(k,float(j)+s)));c+=W*box(p,e,vec2(.014,.022),.008)*.42*step(.45,h(e+s));}}for(int i=0;i<3;i++){float k=float(i);c+=lamp(p,vec2(.06+.40*k+.12*h(vec2(k,s)),.50+.14*h(vec2(s,k+3.))),.030,vec3(1.,.74,.36));}
 }else if(uW==2){c=mix(vec3(.030,.048,.040),vec3(.070,.100,.085),smoothstep(.75,.0,length((p-vec2(.72,.72))*vec2(1.,.8))));c*=.75+.5*fbm(p*4.+s);for(int i=0;i<9;i++){float k=float(i),x=h(vec2(k,s)),z=h(vec2(s,k+1.)),w=.012+.030*z;float b=smoothstep(.012,-.006,abs(p.x-x-.03*sin(p.y*3.+k))-w*(1.1-.3*p.y));c=mix(c,vec3(.010,.016,.013)*(1.+1.6*(1.-z)),b*.9);}c*=mix(1.,.5,smoothstep(.55,.80,fbm(p*vec2(5.,6.)+3.+s)*smoothstep(.4,1.,p.y)*1.5));
 }else if(uW==3){c=mix(vec3(.150,.120,.115),vec3(.030,.042,.075),smoothstep(.40,1.,p.y));for(int i=0;i<4;i++){float k=float(i),y=.72-.13*k+.22*(n2(vec2(p.x*(2.2+k)+s+k*9.,k))-.5)+.05*(n2(vec2(p.x*11.+s,k))-.5);c=mix(c,mix(vec3(.066,.068,.090),vec3(.013,.016,.024),k/3.),smoothstep(.007,-.007,p.y-y));}
 }else{c=vec3(.028,.030,.040)*(.5+1.1*fbm(p*vec2(5.,4.)+s));for(int i=0;i<5;i++){float k=float(i),x=h(vec2(k,s)),l=.12+.22*h(vec2(s,k));float b=smoothstep(.012,-.008,abs(p.x-x)-.045*(1.-smoothstep(1.02-l,1.,1.-abs(p.y-1.))*0.-clamp((1.-p.y)/l,0.,1.)));c=mix(c,vec3(.010,.011,.016),b);}c+=lamp(p,vec2(.12+.10*h(vec2(s,2.)),.60),.026,vec3(1.,.52,.18))*1.1;c+=lamp(p,vec2(.88,.42),.022,vec3(.22,.62,.70))*.6;}
 c=mix(c,c*(L(uA)*7.+.45),.25);c*=1.-.45*smoothstep(.45,1.,length(p-.5)*1.25);c=pow(c*.52,vec3(1./2.2));o=vec4(c+(h(gl_FragCoord.xy)-.5)*.012,1);}`
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o }
const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const look = (e, t, u) => { const z = norm(e.map((x, i) => x - t[i])), x = norm(cross(u, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]) }
export class GL {
  /** Рисует вдвое крупнее и уменьшает: иначе тонкие волоски рябят */
  constructor(size = 768, fine = 2) {
    const c = this.raw = new OffscreenCanvas(size * fine, size * fine); this.canvas = new OffscreenCanvas(size, size); this.out = this.canvas.getContext('2d', { alpha: false }); this.out.imageSmoothingQuality = 'high'
    const g = this.g = c.getContext('webgl2', { alpha: false, antialias: true, preserveDrawingBuffer: true }); if (!g) throw new Error('Нет WebGL2')
    this.main = this.prog(VS, FS); this.shp = this.prog(SVS, SFS); this.bg = this.prog(BVS, BFS); this.evao = g.createVertexArray()
    const S = this.S = 1536, t = this.st = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT24, S, S); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_COMPARE_FUNC, g.LEQUAL], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v)
    this.sf = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.sf); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, t, 0); g.drawBuffers([g.NONE]); g.bindFramebuffer(g.FRAMEBUFFER, null)
    this.white = this.texture(null)
  }
  prog(v, f) {
    const g = this.g, p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); g.attachShader(p, x) }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p))
    const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n) } return { p, u }
  }
  texture(img, o = {}) {
    const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); if (o.pre) g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    if (o.w) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, o.w, o.h, 0, g.RGBA, g.UNSIGNED_BYTE, img); else if (img) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img); else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(o.px || [255, 255, 255, 255]))
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); const e = g.getExtension('EXT_texture_filter_anisotropic'); if (e) g.texParameterf(g.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8)
    const w = o.repeat ? g.REPEAT : g.CLAMP_TO_EDGE; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, w); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, w); return t
  }
  upload(m) {
    const g = this.g, vao = g.createVertexArray(), b = g.createBuffer(), e = g.createBuffer(); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, m.V, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, e); g.bufferData(g.ELEMENT_ARRAY_BUFFER, m.idx, g.STATIC_DRAW)
    let o = 0;[3, 3, 2, 3, 1].forEach((n, i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, STRIDE * 4, o * 4); o += n }); let x = null; if (m.T) { x = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, x); g.bufferData(g.ARRAY_BUFFER, m.T, g.STATIC_DRAW); g.enableVertexAttribArray(5); g.vertexAttribPointer(5, 3, g.FLOAT, false, 0, 0) } g.bindVertexArray(null); return { vao, b, e, x, n: m.idx.length, type: m.idx instanceof Uint32Array ? g.UNSIGNED_INT : g.UNSIGNED_SHORT }
  }
  /** Объёмный шум 32×32×32 с повтором: из него рисуются волоски на массе волос */
  grain() {
    const g = this.g, t = g.createTexture(), D = new Uint8Array(32 ** 3); let s = 7; for (let i = 0; i < D.length; i++) { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6D2B79F5 | 0; D[i] = (s ^ s >>> 13) >>> 24 }
    g.bindTexture(g.TEXTURE_3D, t); g.texImage3D(g.TEXTURE_3D, 0, g.R8, 32, 32, 32, 0, g.RED, g.UNSIGNED_BYTE, D); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T, g.TEXTURE_WRAP_R]) g.texParameteri(g.TEXTURE_3D, k, g.REPEAT); g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MAG_FILTER, g.LINEAR); return t
  }
  free(parts) { const g = this.g; for (const p of parts) { g.deleteVertexArray(p.buf.vao); g.deleteBuffer(p.buf.b); g.deleteBuffer(p.buf.e); if (p.buf.x) g.deleteBuffer(p.buf.x); if (p.own) g.deleteTexture(p.own); if (p.oil) g.deleteTexture(p.oil); if (p.rel) g.deleteTexture(p.rel); if (p.tone) g.deleteTexture(p.tone); if (p.eye) g.deleteTexture(p.eye); if (p.ink) g.deleteTexture(p.ink) } }
  /** parts: [{buf, kind, tex, u:{}, blend, noShadow}] */
  draw(parts, { yaw = 0, pitch = 0, roll = 0, turn = 0, neck = 6.1, center = [0, 7.0, .2], height = 4.1, sun = null, light = null, fill = 0, dusk = 0, bg = ['#4a3b30', '#14110f'], scene = 0, seed = 1 } = {}) {
    const g = this.g, W = this.raw.width, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), M = new Float32Array([cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy])
    const dist = 13, f = dist / (height / 2), zn = 6, zf = 20, PM = new Float32Array([f, 0, 0, 0, 0, f, 0, 0, 0, 0, -(zf + zn) / (zf - zn), -1, 0, 0, -2 * zf * zn / (zf - zn), 0]), VP = mul(PM, look([0, 0, dist], [0, 0, 0], [0, 1, 0]))
    const soft = Math.min(1, fill * 1.25), kd = norm(sun || [-.68 + .30 * soft, .62 - .10 * soft, .66 + .30 * soft]), R = 3.1, LP = mul(new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / 6, 0, 0, 0, -1, 1]), look(kd.map(x => x * 6), [0, 0, 0], [0, 1, 0]))
    g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.disable(g.BLEND); g.disable(g.CULL_FACE)
    g.bindFramebuffer(g.FRAMEBUFFER, this.sf); g.viewport(0, 0, this.S, this.S); g.depthMask(true); g.clear(g.DEPTH_BUFFER_BIT); g.useProgram(this.shp.p); let u = this.shp.u; g.uniformMatrix4fv(u.uLP, false, LP); g.uniformMatrix3fv(u.uM, false, M); g.uniform3fv(u.uC, center); g.uniform3f(u.uTilt, roll, turn, neck); g.uniform1i(u.uT, 0); g.activeTexture(g.TEXTURE0)
    for (const p of parts) if (!p.noShadow) { g.uniform1i(u.uTex, p.tex && p.kind !== 0 ? 1 : 0); g.bindTexture(g.TEXTURE_2D, p.tex || this.white); g.bindVertexArray(p.buf.vao); g.drawElements(g.TRIANGLES, p.cast ?? p.buf.n, p.buf.type, 0) }
    const flesh = parts.filter(p => p.rel), soul = flesh.length && (this.glow ||= new Glow(g, W, (a, b) => this.prog(a, b), VS, COMMON)); this.noise ||= this.grain()
    if (soul && soul.wide) soul.run({ L: light ? rig(light, lamps(kd, dusk)) : lamps(kd, dusk), look, mul, noise: this.noise, px: f / dist / 2 , sk: flesh[0].sk || [1, .42, 0, 0],
      cast: (m, first) => { if (first) { g.useProgram(this.shp.p); g.activeTexture(g.TEXTURE0) } const u = this.shp.u; g.uniformMatrix4fv(u.uLP, false, m); for (const p of parts) if (!p.noShadow && p.buf.n) { g.uniform1i(u.uTex, p.tex && p.kind !== 0 ? 1 : 0); g.bindTexture(g.TEXTURE_2D, p.tex || this.white); g.bindVertexArray(p.buf.vao); g.drawElements(g.TRIANGLES, p.cast ?? p.buf.n, p.buf.type, 0) } },
      bind: u => { g.uniformMatrix4fv(u.uVP, false, VP); g.uniformMatrix3fv(u.uM, false, M); g.uniform3fv(u.uC, center); g.uniform3f(u.uTilt, roll, turn, neck); g.uniform3f(u.uCam, 0, 0, dist) },
      skin: () => { for (const p of flesh) { g.activeTexture(g.TEXTURE7); g.bindTexture(g.TEXTURE_2D, p.rel); g.bindVertexArray(p.buf.vao); g.drawElements(g.TRIANGLES, p.buf.n, p.buf.type, 0) } } })
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, W); g.clear(g.DEPTH_BUFFER_BIT)
    const rgb = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) / 255)
    g.depthMask(false); g.useProgram(this.bg.p); g.uniform3fv(this.bg.u.uA, rgb(bg[0]));  g.uniform1f(this.bg.u.uS, seed % 91); g.uniform1i(this.bg.u.uW, scene); g.bindVertexArray(this.evao); g.drawArrays(g.TRIANGLES, 0, 3); g.depthMask(true)
    g.useProgram(this.main.p); u = this.main.u; g.uniformMatrix4fv(u.uVP, false, VP); g.uniformMatrix4fv(u.uLP, false, LP); g.uniformMatrix3fv(u.uM, false, M); g.uniform3fv(u.uC, center); g.uniform3f(u.uTilt, roll, turn, neck); g.uniform3f(u.uCam, 0, 0, dist); g.uniform1f(u.uFill, fill); g.uniform1f(u.uDusk, dusk); g.uniform1i(u.uOil, 5); g.uniform3fv(u.uKD, kd)
    g.uniform1i(u.uT, 0); g.uniform1i(u.uPaint, 1); g.uniform1i(u.uScalp, 2); g.uniform1i(u.uSh, 3); g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, this.st); g.uniform1i(u.uN, 4); g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_3D, this.noise)
    g.uniform1f(u.uPx, 1 / W); g.uniform1i(u.uIrr, 8); g.uniform1i(u.uSpe, 9); g.uniform1i(u.uRel, 7); g.uniform1i(u.uEye, 6); g.uniform1i(u.uTone, 10); g.uniform1i(u.uInk, 11); g.activeTexture(g.TEXTURE8); g.bindTexture(g.TEXTURE_2D, soul ? soul.irr : this.white); g.activeTexture(g.TEXTURE9); g.bindTexture(g.TEXTURE_2D, soul ? soul.spe : this.white)
    const Z = [0, 0, 0, 0], one = p => { const n = p.buf.n; if (!n) return; g.uniform1i(u.uKind, p.kind); g.uniform1f(u.uLive, p.rel && soul.wide ? 1 : 0); g.activeTexture(g.TEXTURE7); g.bindTexture(g.TEXTURE_2D, p.rel || this.white); g.activeTexture(g.TEXTURE6); g.bindTexture(g.TEXTURE_2D, p.eye || this.white); g.activeTexture(g.TEXTURE10); g.bindTexture(g.TEXTURE_2D, p.tone || this.white); g.activeTexture(g.TEXTURE11); g.bindTexture(g.TEXTURE_2D, p.ink || this.white); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, p.paint || this.none || (this.none = this.texture(null, { px: [0, 0, 0, 0] }))); g.activeTexture(g.TEXTURE5); g.bindTexture(g.TEXTURE_2D, p.oil || this.none); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, p.scalp || this.none); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, p.tex || this.white); for (const k of ['uCol', 'uCol2', 'uHair', 'uMean', 'uGaze', 'uBeard', 'uDeep']) if (u[k]) g.uniform3fv(u[k], typeof p.u[k] === 'string' ? rgb(p.u[k]) : p.u[k] || [1, 1, 1]); for (const k of ['uK', 'uK2', 'uK3', 'uWr', 'uWb', 'uHr', 'uHs', 'uHl', 'uBd', 'uOd', 'uHn', 'uRl', 'uE1', 'uE2', 'uIk']) if (u[k]) g.uniform4fv(u[k], p.u[k] || Z); g.bindVertexArray(p.buf.vao); g.drawElements(g.TRIANGLES, n, p.buf.type, 0) }
    g.uniform1i(u.uPass, 0); g.enable(g.SAMPLE_ALPHA_TO_COVERAGE); for (const p of parts) if (!p.blend) one(p)
    g.disable(g.SAMPLE_ALPHA_TO_COVERAGE)
    g.uniform1i(u.uPass, 1); g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ZERO, g.ONE); g.depthMask(false); g.enable(g.POLYGON_OFFSET_FILL)
    for (const p of parts) if (p.blend || p.soft) { g.polygonOffset(p.blend ? -2 : 0, p.blend ? -4 : 0); one(p) }
    g.disable(g.POLYGON_OFFSET_FILL); g.depthMask(true); g.disable(g.BLEND)
    this.out.drawImage(this.raw, 0, 0, this.canvas.width, this.canvas.height)
    this.view = { VP, M, center, tilt: [roll, turn, neck], key: kd, height } // тем же ракурсом кадр перерисует plate.mjs
  }
}
