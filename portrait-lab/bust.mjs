/** Гладкая голова: опорные точки из head.mjs → сглаженная сетка, веки, волосы, материалы */
import{V,rnd,hex,mix}from'./core.mjs';import{names,FACES,shape}from'./head.mjs';import{noise,fbm,ss,lin,loop,normals,grid}from'./gfx.mjs'
const idx={};names.forEach(([k,s],i)=>idx[k+(s<0?'-':'')]=i)
const C2=h=>lin(hex(h)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
/** Разрезы глаз: ширина, раскрытие вверх и вниз, наклон, где пик века, нависание, внутренний уголок */
export const EYES={almond:{w:.170,up:.075,dn:.050,tilt:.018,peak:.45,hood:.2},round:{w:.160,up:.100,dn:.070,tilt:0,peak:.5,hood:0},narrow:{w:.178,up:.046,dn:.036,tilt:.012,peak:.5,hood:.5},slanted:{w:.182,up:.066,dn:.042,tilt:.050,peak:.62,hood:.3},mono:{w:.176,up:.056,dn:.044,tilt:.026,peak:.5,hood:.9,mono:1},droopy:{w:.172,up:.068,dn:.054,tilt:-.034,peak:.36,hood:.5},hooded:{w:.172,up:.058,dn:.048,tilt:.004,peak:.4,hood:1},wide:{w:.176,up:.092,dn:.066,tilt:.022,peak:.48,hood:0}}
export function bust(d){
 const r=rnd(d.seed||7),sd=(d.seed||7)%97,f=d.sex==='f',old=d.age==='old',young=d.age==='young',S=shape(d.shape),g=k=>d.shape?.[k]||0,out=[]
 // --- голова: подгоняем контрольные точки, чтобы сглаженная поверхность прошла почти через опорные
 const want=names.map(([k,s])=>[S[k][0]*s,S[k][1],S[k][2]]);let ctl=want.map(p=>[...p])
 for(let it=0;it<2;it++){let[P,F]=loop(ctl,FACES);[P]=loop(P,F);ctl=ctl.map((p,i)=>V.add(p,V.mul(V.sub(want[i],P[i]),.72)))}
 let P=ctl,F=FACES;for(let i=0;i<3;i++)[P,F]=loop(P,F)
 const at=k=>P[idx[k]],N=normals(P,F)
 if(V.dot(N[idx.tip],[0,0,1])<0){F=F.map(([a,b,c])=>[a,c,b]);N.forEach((n,i)=>N[i]=V.mul(n,-1))}
 // карта высот спереди и цилиндрическая карта вокруг оси
 const HM=300,hm=new Float32Array(HM*HM).fill(-9),CA=360,CY=300,cm=new Float32Array(CA*CY),AX=-.07
 const rast=(A,B,C,W,H,put)=>{const ar=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);if(Math.abs(ar)<1e-9)return;for(let y=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1])));y<=Math.min(H-1,Math.ceil(Math.max(A[1],B[1],C[1])));y++)for(let x=Math.floor(Math.min(A[0],B[0],C[0]));x<=Math.ceil(Math.max(A[0],B[0],C[0]));x++){const w1=((x-A[0])*(C[1]-A[1])-(y-A[1])*(C[0]-A[0]))/ar,w2=((B[0]-A[0])*(y-A[1])-(B[1]-A[1])*(x-A[0]))/ar;if(w1<-.02||w2<-.02||w1+w2>1.02)continue;put(x,y,A[2]+(B[2]-A[2])*w1+(C[2]-A[2])*w2)}}
 const cyl=P.map(p=>[(Math.atan2(p[0],p[2]-AX)/6.28319+.5)*CA,(p[1]+1.2)/2.4*CY,Math.hypot(p[0],p[2]-AX)])
 for(const[a,b,c]of F){const m=p=>[(p[0]+1.2)/2.4*HM,(p[1]+1.2)/2.4*HM,p[2]];rast(m(P[a]),m(P[b]),m(P[c]),HM,HM,(x,y,z)=>{if(x>=0&&x<HM&&z>hm[y*HM+x])hm[y*HM+x]=z})
  const q=[a,b,c].map(i=>[...cyl[i]]);const mx=Math.max(q[0][0],q[1][0],q[2][0]);for(const t of q)if(mx-t[0]>CA/2)t[0]+=CA;rast(...q,CA,CY,(x,y,z)=>{const k=y*CA+((x%CA)+CA)%CA;if(z>cm[k])cm[k]=z})}
 const bil=(M,W,H,x,y,wrap)=>{y=clamp(y,0,H-1.01);if(!wrap)x=clamp(x,0,W-1.01);const X=Math.floor(x),Y=Math.floor(y),u=x-X,v=y-Y,g=(i,j)=>M[j*W+(wrap?((i%W)+W)%W:i)];return(g(X,Y)*(1-u)+g(X+1,Y)*u)*(1-v)+(g(X,Y+1)*(1-u)+g(X+1,Y+1)*u)*v}
 const front=(x,y)=>bil(hm,HM,HM,(x+1.2)/2.4*HM,(y+1.2)/2.4*HM),rad=(a,y)=>bil(cm,CA,CY,(a/6.28319+.5)*CA,(y+1.2)/2.4*CY,1),radial=(a,y)=>{const k=rad(a,y);return[Math.sin(a)*k,y,AX+Math.cos(a)*k]}
 const SA=300,SE=160,sm=new Float32Array(SA*SE),CC=[0,.22,AX]
 {const sp=P.map(p=>{const q=V.sub(p,CC),l=Math.hypot(...q);return[(Math.atan2(q[0],q[2])/6.28319+.5)*SA,(Math.asin(q[1]/l)/Math.PI+.5)*SE,l]});for(const[a,b,c]of F){const q=[a,b,c].map(i=>[...sp[i]]),mx=Math.max(q[0][0],q[1][0],q[2][0]);for(const t of q)if(mx-t[0]>SA/2)t[0]+=SA;if(Math.max(q[0][0],q[1][0],q[2][0])-Math.min(q[0][0],q[1][0],q[2][0])>SA/3)continue;rast(...q,SA,SE,(x,y,z)=>{const k=y*SA+((x%SA)+SA)%SA;if(z>sm[k])sm[k]=z})}
  for(let j=1;j<SE;j++)for(let i=0;i<SA;i++)if(!sm[j*SA+i])sm[j*SA+i]=sm[(j-1)*SA+i];const avg=j=>{let q=0;for(let i=0;i<SA;i++)q+=sm[j*SA+i];return q/SA},tp=avg(SE-8);for(let j=SE-12;j<SE;j++)for(let i=0;i<SA;i++){const k=ss(SE-12,SE-6,j);sm[j*SA+i]=sm[j*SA+i]*(1-k)+tp*k}}
 const dirP=(a,e)=>{const l=bil(sm,SA,SE,(a/6.28319+.5)*SA,(e/Math.PI+.5)*SE,1),D=[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)];return[V.add(CC,V.mul(D,l)),D]}
 // --- кожа
 const sk0=C2(d.skin),skG=sk0[0]*.3+sk0[1]*.6+sk0[2]*.1,skin=sk0.map(x=>(x*.86+skG*.14)*.93),blush=lin(hex(d.blush||'#b8402e')),lumS=skin[0]*.3+skin[1]*.6+skin[2]*.1,rosy=skin[0]>skin[2]*1.25?ss(.03,.35,lumS):0,warm=mix(skin.map((x,i)=>x*[1.12,.80,.80][i]),blush,(d.redNose?.4:.13)*rosy),lipc=mix(skin,C2(d.lip||'#8f2c30'),f?.55:.28),bc=C2(d.browColor||d.hairColor||'#33261f').map(x=>x*.42)
 const H0=d.hair||'short'
 const lU=at('lipU'),lU2=at('lipU2'),mc=at('corner'),lL=at('lipL'),lL2=at('lipL2'),mo=at('mouth'),mw=mc[0]
 const upE=x=>{const t=x/mw;return t<.38?lU[1]+(lU2[1]+.012-lU[1])*ss(0,1,t/.38)+.012:(lU2[1]+.024)+(mc[1]-lU2[1]-.024)*((t-.38)/.62)**1.25},loE=x=>{const t=x/mw;return mc[1]+(lL[1]-.035-mc[1])*Math.sqrt(Math.max(0,1-t*t*1.02))},mL=x=>{const t=x/mw;return mo[1]+(mc[1]-mo[1])*t*t+.006*Math.cos(t*7)*(1-t)}
 const lines=[];const line=(pts,w,kind,both)=>{for(const m of both?[1,-1]:[1]){let q=pts.map(([x,y])=>[x*m,y]);if(kind!=='ink'&&q.length>2){const n=q.length-1,o=[];for(let i=0;i<=12;i++){const k=i/12*n,j=Math.min(n-1,Math.floor(k)),u=k-j,A=q[Math.max(0,j-1)],B=q[j],C=q[j+1],D=q[Math.min(n,j+2)];o.push([0,1].map(a=>.5*(2*B[a]+(C[a]-A[a])*u+(2*A[a]-5*B[a]+4*C[a]-D[a])*u*u+(3*B[a]-A[a]-3*C[a]+D[a])*u*u*u)))}q=o}lines.push({q,w,kind,b:[Math.min(...q.map(p=>p[0]))-w*3,Math.max(...q.map(p=>p[0]))+w*3,Math.min(...q.map(p=>p[1]))-w*3,Math.max(...q.map(p=>p[1]))+w*3]})}}
 const wr=old?.9:young?0:(f?.12:.34)+.25*Math.max(0,g('gaunt'));if(wr){line([[at('nost')[0]+.03,-.27],[at('naso')[0],-.42],[at('corner')[0]+.05,-.60]],.062,'soft',1)}
 if(old){line([[-.30,.50],[0,.475],[.30,.50]],.030,'soft');line([[-.26,.40],[0,.375],[.26,.40]],.030,'soft');line([[-.2,.585],[0,.57],[.22,.59]],.026,'soft');line([[.045,.16],[.05,.30]],.026,'soft',1);line([[.53,.05],[.60,.09]],.018,'soft',1);line([[.53,.0],[.61,.0]],.018,'soft',1);line([[.50,-.05],[.58,-.09]],.018,'soft',1);line([[.40,-.30],[.42,-.42],[.44,-.52]],.040,'soft',1);line([[.16,-.17],[.32,-.21],[.46,-.15]],.036,'soft',1)}
 if(d.scar==='eye'){line([[.42,.52],[.35,.30],[.32,.17]],.022,'scar');line([[.33,-.13],[.36,-.25],[.31,-.42]],.022,'scar')}
 if(d.scar==='cheek')line([[-.54,-.06],[-.42,-.20],[-.36,-.33],[-.27,-.45]],.021,'scar');if(d.scar==='claw')for(let k=0;k<3;k++)line([[-.10-k*.14,.46-k*.03],[-.19-k*.12,-.12],[-.15-k*.12,-.48+k*.05]],.016,'scar')
 if(d.tattoo==='lines'){line([[.33,-.14],[.44,-.32],[.38,-.54]],.017,'ink',1);line([[.43,-.10],[.54,-.26],[.49,-.48]],.017,'ink',1);line([[0,.66],[0,.34]],.02,'ink');line([[.09,.62],[.13,.38]],.017,'ink',1)}
 if(d.tattoo==='chin'){line([[0,.60],[0,.36]],.018,'ink');line([[-.09,.51],[.09,.51]],.016,'ink')}
 const ld=(L,x,y)=>{let b=9,bt=0;const n=L.q.length-1;for(let i=0;i<n;i++){const A=L.q[i],B=L.q[i+1],dx=B[0]-A[0],dy=B[1]-A[1],t=clamp(((x-A[0])*dx+(y-A[1])*dy)/(dx*dx+dy*dy),0,1),e=Math.hypot(x-A[0]-dx*t,y-A[1]-dy*t);if(e<b){b=e;bt=(i+t)/n}}return b/(L.w*(.35+.65*Math.sin(Math.PI*clamp(bt*.94+.03,0,1))**.6))}
 const mark=(x,y)=>{let fold=0,scar=0,ink=0;for(const L of lines){if(x<L.b[0]||x>L.b[1]||y<L.b[2]||y>L.b[3])continue;const wob=(noise(x*30,y*30,3)-.5)*.5,v=1-ss(0,1,ld(L,x,y)+(L.kind==='scar'?wob:0));if(L.kind==='fold')fold=Math.max(fold,v);else if(L.kind==='soft')fold=Math.max(fold,v*wr);else if(L.kind==='scar')scar=Math.max(scar,v);else ink=Math.max(ink,1-ss(.6,1,ld(L,x,y)))}return[fold,scar,ink]}
 // брови: полоса волосков
 const bI=at('browI'),bM=at('browM'),bO=at('browO'),bw=(f?.027:.050)*(d.browW||1)*(old?1.15:1),browY=x=>{const t=(x-.07)/(bO[0]+.04-.07);return[t,(bI[1]-.0)*(1-t)+(bO[1]-.005)*t+(bM[1]-(bI[1]+bO[1])/2+.045)*4*t*(1-t)*(.8+.4*t)+g('slant')*.03*(t-.3)]}
 const brow=(x,y)=>{if(d.noBrows)return 0;const a=Math.abs(x),[t,yy]=browY(a);if(t<-.05||t>1.05)return 0;const w=bw*ss(-.05,.18,t)*(1.05-.75*t),e=(y-yy)/w;if(Math.abs(e)>1.5)return 0;const st=noise(a*75-y*55*(1-t*1.6),y*16+a*9,sd+(x<0?9:0));return ss(1.35,.55,Math.abs(e)+(st-.5)*1.1)*(.75+.45*st)}
 const eyeHoles=[]
 const stub=d.stubble||0,fz=noise(sd,3)*9
 const skinTex=(p,u,v,n,s0,n0=[0,-1,0])=>{const[x,y,z]=p,a=Math.abs(x),fr=ss(.05,.35,z);let c=skin
  const bl=fr*(Math.exp(-((a-.44)**2/.035+(y+.20)**2/.03))*.8+Math.exp(-(a**2/.018+(y+.27)**2/.016))*(d.redNose?1.5:.9))+ss(.66,.74,a)*.4+fr*ss(-.75,-.9,y)*.2
  c=mix(c,warm,Math.min(1.6,bl));const m1=fbm(x*3.1+fz,y*3.1,z*3.1,3)-.5,m2=noise(x*38,y*38,z*38)-.5;c=c.map((q,i)=>q*(1+m1*[.30,.42,.42][i]+m2*.14))
  if(d.freckles){const q=noise(x*42+5,y*42,z*42),k=fr*ss(.75,.35,a)*ss(.35,.05,Math.abs(y+.08));c=mix(c,skin.map((s,i)=>s*[.52,.36,.28][i]),ss(.70,.82,q)*k*.8)}
  if(old){const q=fbm(x*9+2,y*9,z*9,2);c=mix(c,skin.map((s,i)=>s*[.6,.5,.45][i]),ss(.64,.76,q)*.45)}
  if(d.spots){const q=fbm(x*5+fz,y*5,z*5,2);c=mix(c,skin.map(s=>s*.42),ss(.54,.62,q)*.8)}
  if(d.soot){c=mix(c,[.012,.011,.011],ss(.50,.72,fbm(x*3.5+fz,y*3.5,z*2,3))*.75)}
  if(d.burn&&x>0){const q=ss(.0,.25,x+.35*(fbm(x*6,y*6,z*6)-.5))*ss(.35,.1,y)*fr;c=mix(c,mix(skin,lin([.72,.28,.24]),.6),q*.8*(.6+.6*noise(x*22,y*22,z*22)))}
  let spec=.055+.05*Math.exp(-(a**2/.02+(y+.12)**2/.06))*fr,gloss=18
  if(z>.45){if(a<mw&&y<upE(a)+.02&&y>loE(a)-.02){const k=ss(upE(a)+.008,upE(a)-.010,y)*ss(loE(a)-.010,loE(a)+.012,y)*ss(mw,mw*.93,a);c=mix(c,lipc.map(q=>q*(y>mL(a)?.72:1.02)*(1+(noise(a*70,y*8,1)-.5)*.25)),k*.92);spec+=k*(y<mL(a)?.12:.03);gloss=26}
   const md=Math.abs(y-mL(a));if(a<mw*1.03)c=mix(c,lipc.map(q=>q*.10),ss(.013,.003,md)*ss(mw*1.03,mw*.9,a)*.95)
   const nx=at('nost')[0]*.62,nd=Math.hypot((a-nx)/.055,(y-(at('nbase')[1]+.030))/.022);if(nd<1.4)c=mix(c,skin.map(q=>q*.06),ss(1.25,.55,nd)*.95*ss(.25,-.25,n0[1]))
   const[fo,sc,ink]=mark(x,y);if(fo)c=c.map((q,i)=>q*(1-fo*[.12,.20,.22][i]));if(sc){c=mix(c,mix(skin,lin([.86,.62,.56]),.55),sc*.85);spec+=.1*sc}if(ink)c=mix(c,C2(d.tattooColor||'#1b2836'),ink*.86)
   if(ink&&d.tattooGlow)return{c,spec,gloss,emit:ink*1.6}}
  if(stub||d.beard){const q=ss(-.36,-.55,y)*ss(-.35,.15,z)*(a>.13||y<-.64||y>-.46?1:.3)*(.7+.3*ss(.2,.5,a));if(q>0)c=mix(c,C2(d.beardColor||d.hairColor||'#33261f'),q*(.18+.55*ss(.45,.75,noise(x*95,y*95,z*95)))*(d.beard?1:stub))}
  const scalp=d.scalp?ss(d.scalp(x,z)-.05,d.scalp(x,z)+.05,y+(noise(x*24,y*24,z*24)-.5)*.1):0;if(scalp)c=mix(c,C2(d.hairColor),scalp*(H0==='buzz'?.85:.55)*(.6+.6*noise(x*90,y*90,z*90)))
  const b=brow(x,y);if(b&&z>.35)c=mix(c,bc,Math.min(1,b)*.92)
  // тень глазницы
  for(const e of eyeHoles){const q=Math.hypot((x-e.x)/.26,(y-e.y-.01)/.17);if(q<1.2)c=c.map((s,i)=>s*(1-ss(1.2,.4,q)*[.20,.27,.24][i]*(old?1.4:1)*(d.tired?1.5:1)))}
  return{c,spec,gloss}}
 const skinBump=p=>{const[x,y,z]=p;let h=(noise(x*62,y*62,z*62)-.5)*.0017+(fbm(x*13,y*13,z*13,2)-.5)*(old?.014:.0028);if(z>.3){const[fo,sc]=mark(x,y);h-=fo*.008;h+=sc*.010-(sc>.7?.006:0);const a=Math.abs(x);if(a<mw)h-=ss(.024,0,Math.abs(y-mL(a)))*.014;h+=brow(x,y)*.008}return h}
 const skinMat={skin:1,color:skin,tex:skinTex,bump:skinBump,eps:.005}
 // --- глаза
 const E=typeof d.eyeShape==='object'?d.eyeShape:EYES[d.eyeShape||(f?'almond':'narrow')],es=.95+g('eyes')*.14+(f?.03:0),bulge=d.bulge||0,vy=(d.cam?.yaw??-.42)
 for(const s of d.patch?[-1]:[1,-1]){const ex=.315*(1+g('width')*.08)*(1+(d.spacing||0)*.08),ey=.03,R=.205*es,w=E.w*es,op=d.eyeOpen??1,closed=0,sz=front(ex*s,ey),fz2=Math.max(sz+.028+bulge*.075-(d.deep||0)*.045,sz-.02),cz=fz2-R,co=[ex*s,ey,cz]
  const th=n=>n/64*Math.PI*2
  // край глаза: th=0 — внешний уголок, π — внутренний
  const edge=t=>{const c=Math.cos(t),q=Math.sin(t),k=(1-c)/2,pk=E.peak,up=q>=0,x=c*w,b=Math.sin(Math.PI*(up?(k<1-pk?k/(1-pk)*.5:.5+(k-(1-pk))/pk*.5):k**.85))**.82,y=(up?E.up:-E.dn)*es*op*(up?1+bulge*.35:1+bulge*.45)*b+(E.tilt+g('tilt')*.018)*c*1.0-(c<-.82?.010*(-c-.82)/.18:0);return[x,y]}
  const sph=(x,y,k=0)=>{const q=(R+k)**2-x*x-y*y;return cz+Math.sqrt(Math.max(.0004,q))}
  const oW=w*1.52+bulge*.02,oU=.165*es+.02+bulge*.035,oD=.150*es+bulge*.045,hood=E.hood+(old?.45:0)
  const lid=grid(64,12,(u,v)=>{const t=u*Math.PI*2,[ix,iy]=edge(t),c=Math.cos(t),q=Math.sin(t),ox=c*oW,oy=q>0?q*oU:q*oD,k=v<.1?0:(v-.1)/.9,x=ix+(ox-ix)*k,y=iy+(oy-iy)*k,X=(x+ex)*s,Y=y+ey
   if(v===0)return[(ix*.97+ex)*s,iy*.95+ey,sph(ix*.97,iy*.95,-.012)]
   const a=sph(x,y,.020),b=front(X,Y),m=ss(.12,.92,k);let z=a*(1-m)+b*m
   if(q>.1){const cr=E.mono?.62:.40,G=Math.exp(-(((k-cr)/.10)**2));z-=G*.026*(1-hood*.7)*Math.min(1,q*2);z+=Math.exp(-(((k-cr*.78)/.16)**2))*.030*hood*Math.min(1,q*1.6)}
   if(q<-.1){z+=Math.exp(-(((k-.22)/.12)**2))*(old||d.tired?.026:.010)*Math.min(1,-q*1.6);z-=Math.exp(-(((k-.55)/.12)**2))*(old||d.tired?.022:.004)}
   {const q=R*R-x*x-y*y;if(q>0){const top=cz+Math.sqrt(q)+.016;if(z<top)z=top;else z=top+Math.sqrt((z-top)**2+1e-5)-.0}}if(k===1)z=Math.max(b+.0015,z>b+.02?b+.0015:z);return[X,Y,z]},{closeU:true})
  if(s<0)lid.F=lid.F.map(([a,b,c])=>[a,c,b]),lid.N=lid.N.map(n=>V.mul(n,-1));if(lid.N[32+65*8][2]<0)lid.N=lid.N.map(n=>V.mul(n,-1))
  // у внешнего края нормали — от головы, чтобы не было шва
  for(let j=8;j<=12;j++)for(let i=0;i<=64;i++){const k=j*65+i,[x,y]=lid.P[k],e=.012,n=V.norm([-(front(x+e,y)-front(x-e,y))/(2*e),-(front(x,y+e)-front(x,y-e))/(2*e),1]);lid.N[k]=V.norm(V.lerp(lid.N[k],n,(j-7)/5))}
  const lash=f?1:.62
  out.push({...lid,mat:{...skinMat,bias:.001,tex:(p,u,v,n)=>{const o=skinTex(p,u,v,n),q=Math.sin(u*Math.PI*2);if(v<.10)return{c:mix(skin,lin([.75,.35,.32]),.45).map(x=>x*.6),spec:.3,gloss:40}
   const L=q>0?ss(.10+.10*lash,.10,v+noise(u*150,1)*.04)*lash:ss(.14,.10,v)*.4;if(L)o.c=mix(o.c,[.010,.007,.008],L*.95);if(d.makeup&&q>0)o.c=mix(o.c,C2(d.makeup),ss(.62,.2,v)*.5);if(q>.1){const cr=.1+.9*(E.mono?.62:.40);o.c=o.c.map(x=>x*(1-.42*Math.exp(-(((v-cr)/.04)**2))*(1-hood*.4)))}return o}}})
  eyeHoles.push({x:ex*s,y:ey,ox:oW,ou:oU,od:oD})
  const blind=d.blind==='both'||d.blind===(s>0?'left':'right'),irisC=blind?lin([.72,.77,.80]):C2(d.eyes),white=blind?lin([.80,.82,.82]):C2(d.eyeWhite||(old?'#d9cdb8':'#e3dcd2')),gz=V.norm([Math.sin(-vy)*.62*-1*-1+ (d.look||0),-.02,1]),up=[0,1,0],gx=V.norm(V.cross(up,gz)),gy=V.cross(gz,gx),ir=(.084*(d.iris||1))*es/R
  const ball=grid(40,28,(u,v)=>{const a=u*Math.PI*2,b=v*Math.PI*.62,q=Math.sin(b);let k=R;const D=[Math.cos(a)*q,Math.sin(a)*q,Math.cos(b)];return V.add(co,V.mul(D,k))},{closeU:true});ball.N=ball.P.map(p=>V.norm(V.sub(p,co)))
  out.push({...ball,mat:{color:white,noShadow:1,solid:1,kill:(u,v,x,y)=>{const X=(x-ex*s)*s/w,Y=y-ey;if(Math.abs(X)>1.02)return true;const e=edge(Y>0?Math.acos(clamp(X,-1,1)):-Math.acos(clamp(X,-1,1)))[1];return Y>0?Y>Math.max(e,0)+.022:Y<Math.min(e,0)-.022},tex:p=>{const D=V.norm(V.sub(p,co)),x=V.dot(D,gx),y=V.dot(D,gy),z=V.dot(D,gz),e=z>0?Math.hypot(x,y)/ir:9,a=Math.atan2(y,x);let c=white
   if(!d.eyeWhite)c=mix(c,lin([.75,.30,.26]),ss(.35,.85,Math.abs(D[0]))*.35+(noise(D[0]*40,D[1]*14,sd)>.72?.10:0))
   if(e<1.08){const fb=noise(a*9,e*2.5,sd)*.6+noise(a*22,e*4,sd+3)*.4;let q=irisC.map(v=>v*(.40+.80*fb)*(1.1-.3*e));q=mix(q,irisC.map(v=>v*.16),ss(.74,1.0,e));q=mix(q,irisC.map(v=>Math.min(1,v*1.35+.01)),ss(.72,.42,e)*.45);const pu=d.slit?Math.hypot(x/ir/.16,y/ir/.72):e/.40;if(!d.noPupil&&!blind)q=mix(q,[.004,.004,.005],ss(1.08,.92,pu));if(blind)q=mix(q,white,.45+.2*fb);c=mix(q,c,ss(.95,1.07,e))}
   // тень века и блик
   const ly=(p[1]-ey)/(E.up*es*op),sh=1-.62*ss(.15,1.0,ly+(Math.abs(p[0]-ex*s)/w)**2*.35);c=c.map(v=>v*sh);const gl=Math.hypot(p[0]-(ex*s-.045),(p[1]-ey-.032)*1.1);const em=ss(.020,.012,gl)+.25*ss(.014,.006,Math.hypot(p[0]-ex*s-.05,p[1]-ey+.03))
   if(em>0)c=mix(c,[1,1,1],em);return{c,spec:.25,gloss:90,emit:em*.9+(d.eyeGlow?.35+ss(1.15,.7,e)*2.2:0)}}}})}
 out.unshift({P,F,N,mat:{...skinMat,kill:(u,v,x,y,z)=>{if(z<.3)return false;for(const e of eyeHoles){const dy=y-e.y;if(((x-e.x)/(e.ox*.90))**2+(dy/((dy>0?e.ou:e.od)*.90))**2<1)return true}return false}}})
 const tube=(path,rf,nu,nv,mat,flat=1)=>{const n=path.length-1,at=t=>{const k=clamp(t,0,1)*n,i=Math.min(n-1,Math.floor(k)),u=k-i,p0=path[Math.max(0,i-1)],p1=path[i],p2=path[i+1],p3=path[Math.min(n,i+2)];return[0,1,2].map(a=>.5*(2*p1[a]+(p2[a]-p0[a])*u+(2*p0[a]-5*p1[a]+4*p2[a]-p3[a])*u*u+(3*p1[a]-p0[a]-3*p2[a]+p3[a])*u*u*u))};const m=grid(nu,nv,(u,v)=>{const c=at(v),D=V.norm(V.sub(at(v+.02),at(v-.02))),U=V.norm(V.cross(D,Math.abs(D[2])>.85?[1,0,0]:[0,0,1])),W=V.cross(D,U),a=u*Math.PI*2,q=rf(v,a);return V.add(c,V.add(V.mul(U,Math.cos(a)*q),V.mul(W,Math.sin(a)*q*flat)))},{closeU:true});const mid=Math.floor(nv/2)*(nu+1),cc=at(.5);if(V.dot(m.N[mid],V.sub(m.P[mid],cc))<0)m.N=m.N.map(x=>V.mul(x,-1));out.push({...m,mat:{...mat,solid:1}})}
 // --- уши: лист с завитком
 const ek=d.ears||'human',eL={human:0,point:.32,long:.8,goblin:1.15}[ek]
 if(ek!=='none')for(const s of[1,-1]){const e0=at('earF'),base=[e0[0]*.955*s,.0,-.03],hgt=ek==='goblin'?.24:.235,out2=.17+eL*.16
  const pt=(th,rho)=>{const c=Math.cos(th),q=Math.sin(th);let bk=c*.135*(q<-.2?.86:1),y=q*hgt*(q<0?.95:1);if(eL){const t=Math.max(0,Math.cos(th-1.05))**(ek==='goblin'?5:6);bk+=t*eL*.52;y+=t*eL*(ek==='goblin'?.10:.42)}return[bk*rho,y*rho]}
  for(const side of[1,-1]){const m=grid(44,14,(u,v)=>{const th=u*Math.PI*2,[bk,y]=pt(th,v),lift=.09+bk*(.55+eL*.18)+y*.05,rim=side>0?(.030*Math.exp(-(((v-.90)/.085)**2))-.055*Math.exp(-((v/.50)**2))*1+.020*Math.exp(-(((v-.62)/.10)**2))*ss(-.9,.2,Math.cos(th))):-.030*(1-v**4),fr2=ss(.3,-1,Math.cos(th))*v;return[base[0]+s*(lift*(1-fr2*.75)+rim),base[1]+y+.005,base[2]-bk*.80-.005+rim*.35]},{closeU:true});const k=5*45+0;let sum=0;m.N.forEach(n=>sum+=n[0]*s);if(sum*side<0)m.N=m.N.map(n=>V.mul(n,-1))
   out.push({...m,mat:{...skinMat,tex:(p,u,v,n)=>{const o=skinTex(p,0,0,n);o.c=mix(o.c,warm,.5);if(side>0)o.c=o.c.map((x,i)=>x*(1-.62*Math.exp(-((v/.40)**2))-.25*Math.exp(-(((v-.76)/.07)**2))));return o}}})}
  if(d.earring){const c=[base[0]+s*.12,-.24,-.05];tube(Array.from({length:13},(_,i)=>{const a=i/12*6.283;return[c[0]+Math.sin(a)*.02,c[1]-.06+Math.cos(a)*.065,c[2]+Math.sin(a)*.06]}),()=>.013,8,36,{color:C2('#c9952e'),tex:()=>({c:C2('#c9952e'),spec:1.4,gloss:30})})}}
 // --- шея, плечи, одежда
 const nk=(d.neck||1)*(f?.80:1),sw=(d.shoulders||1)*(f?.86:1)
 const rings=(rows,nu,nv,mat,disp)=>{const m=grid(nu,nv,(u,v)=>{const a=u*Math.PI*2,k=v*(rows.length-1),i=Math.min(rows.length-2,Math.floor(k)),t=k-i,q=rows[i],w=rows[i+1],A=rows[Math.max(0,i-1)],Z=rows[Math.min(rows.length-1,i+2)],L=j=>.5*(2*q[j]+(w[j]-A[j])*t+(2*A[j]-5*q[j]+4*w[j]-Z[j])*t*t+(3*q[j]-A[j]-3*w[j]+Z[j])*t*t*t),D=disp?disp(a,v):0;return[Math.sin(a)*(L(1)+D),L(0)+(D*.2),Math.cos(a)*(L(2)+D)+L(3)]},{closeU:true});const k=Math.floor(nv/2)*(nu+1);if(m.N[k][2]<0)m.N=m.N.map(x=>V.mul(x,-1));out.push({...m,mat})}
 rings([[-.35,.40*nk,.40*nk,-.20],[-.75,.41*nk,.41*nk,-.17],[-1.12,.44*nk,.43*nk,-.14],[-1.42,.50*nk,.46*nk,-.14]],48,24,{...skinMat,tex:(p,u,v,n)=>{const o=skinTex([p[0],p[1]-.3,-.5],u,v,n);return o}},(a,v)=>{const b=Math.min(Math.abs(a-.42),Math.abs(a-5.86));return f?.012*Math.exp(-((b/.16)**2))*ss(.2,.9,v):.030*Math.exp(-((b/.17)**2))*ss(.2,.9,v)+(!f?.035*Math.exp(-((Math.min(a,6.283-a)/.16)**2)-(((v-.50)/.10)**2)):0)})
 const cl=C2(d.clothes||'#4a4038'),tr=mix(C2(d.trim||'#7a6238').map(x=>x*.8),cl.map(x=>x*.8),d.collar==='rich'?.1:.45),lea=d.fabric==='leather',cloth=(c,s2=1)=>({color:c,tex:(p,u,v)=>{const w=(Math.sin(p[0]*150)*Math.sin(p[1]*150+p[2]*90))*.5,m=fbm(p[0]*3+9,p[1]*3,p[2]*3,3)-.5,k=lea?1+m*.9+(noise(p[0]*40,p[1]*40,p[2]*40)-.5)*.35:1+m*.6+(noise(p[0]*110,p[1]*24,p[2]*110)-.5)*.16+(noise(p[0]*24,p[1]*110,p[2]*24)-.5)*.16;return{c:c.map(x=>x*k),spec:lea?.10:.015,gloss:lea?22:8}},bump:lea?p=>(noise(p[0]*45,p[1]*45,p[2]*45)-.5)*.006:p=>(noise(p[0]*70,p[1]*70,p[2]*70)-.5)*.0022*s2})
 const fold=(a,v)=>(fbm(Math.sin(a)*2.2+4,v*1.4,Math.cos(a)*2.2+sd,3)-.5)*.20*ss(0,.25,v)
 if(d.collar!=='none')rings([[-1.14,.53*nk,.50*nk,-.13],[-1.17,.60*nk,.57*nk,-.13],[-1.30,.67*nk,.62*nk,-.13],[-1.36,.62*nk,.58*nk,-.13]],64,12,cloth(tr),(a,v)=>(noise(Math.sin(a)*3+5,v*4,Math.cos(a)*3+sd)-.5)*(d.collar==='roll'?.10:.015)+(d.collar==='roll'?.13*Math.sin(v*Math.PI):0))
 rings([[-1.26,.60*nk,.55*nk,-.13],[-1.29,.66*nk,.61*nk,-.13],[-1.42,.92*sw,.66,-.14],[-1.60,1.28*sw,.74,-.16],[-1.88,1.50*sw,.82,-.17],[-2.6,1.56*sw,.92,-.17]],96,40,cloth(cl),fold)
 // --- волосы
 const hairMat=(c,o={})=>({hair:1,color:c,bias:o.bias||0,kill:o.kill,tex:(p,u,v)=>{const U=u*(o.fu||260),st=noise(U,v*(o.fv||5),sd),st2=noise(U*.23,v*3,sd+7),k=(.42+.75*st)*(.62+.72*st2)*(o.root?.62+.38*ss(0,.25,v):1);return{c:c.map((x,i)=>x*k),spec:.30+.05*lum(c),gloss:o.gloss||38,shift:(st-.5)*.35+.08}}}),lum=c=>c[0]*.3+c[1]*.6+c[2]*.1
 const tame=c=>{const l=lum(c);return l>.35?c.map(x=>x*(.35+(l-.35)*.25)/l):c},hc=tame(C2(d.hairColor||'#33261f')),FR=(old&&!f?.74:.655)+(noise(sd,9)-.5)*.05
 const grow=(fr,temple,ear,back)=>b=>b<.5?fr-b*b*.12:b<1.0?fr-.03+(temple-fr+.03)*ss(.5,1,b):b<1.22?temple+(ear-temple)*ss(1,1.22,b):b<1.82?ear:ear+(back-ear)*ss(1.82,2.25,b)
 /** Шапка волос; vol — толщина, lock — глубина прядей, part — пробор */
 const cap=(line,vol,o={})=>{const nu=150,nv=34,L=o.lock??.03,fq=o.fq||26,tw=o.twist||0
  d.scalp=(x,z)=>line(Math.abs(Math.atan2(x,z-AX)))-.015
  const m=grid(nu,nv,(u,v)=>{const a=u*Math.PI*2-Math.PI,b=Math.abs(a),y0=line(b),t=v,p0=radial(a,y0),e0=Math.atan2(p0[1]-CC[1],Math.hypot(p0[0],p0[2]-AX)),[p,nrm]=dirP(a,e0+(Math.PI/2-e0)*(t*.999)),lk=(noise((a*fq/6.283+tw*t*3)%fq+fq,t*(o.lv||2.2),sd)-.5)*2*L*ss(0,.2,t),cu=o.curl?(fbm(nrm[0]*o.curl,nrm[1]*o.curl,nrm[2]*o.curl+sd,2)-.5)*.42*ss(0,.25,t):0
   let h=.004+vol(b,t,a)*ss(0,(o.ramp||.34)*((o.part!=null||o.open)&&b>.95?1-.8*ss(.95,1.25,b):1),t)+lk+cu;if(o.part!=null){const q=Math.abs(p[0]-o.part);if(p[2]>-.35)h-=.05*Math.exp(-((q/.045)**2))}return V.add(p,V.mul(nrm,Math.max(.004,h)))},{closeU:true})
  let sm=0;m.N.forEach((n,i)=>sm+=V.dot(n,m.P[i]));if(sm<0)m.N=m.N.map(n=>V.mul(n,-1));out.push({...m,mat:hairMat(hc,{root:1,bias:.004,fu:o.curl?120:300,kill:(u,v)=>v<(o.edge??.10)*(noise(u*420,2,sd)*.9+noise(u*(o.chunk||140),5,sd)*.4)-.02})})}
 const drape=(from,len,wd,o={})=>{const m=grid(170,30,(u,v)=>{const e=Math.abs(u*2-1),a=Math.PI+(u*2-1)*(Math.PI-from),p=radial(a,.44),D=[Math.sin(a),0,Math.cos(a)],lk=(noise(u*(o.fq||34),v*1.6,sd)-.5)*2,rag=(noise(u*26,7,sd)-.5)*.22+(noise(u*90,3,sd)-.5)*.10,w=.02+(.055+wd*Math.sin(Math.min(1,v*1.15+.12)*2.3))*ss(.0,.95/len,v)*(1-.45*ss(.72,1,e))+lk*.045*ss(0,.2,v)+(o.wave?Math.sin(v*(o.wf||13)+noise(u*7,1,sd)*6)*o.wave*ss(.1,.5,v):0),y=.46-(len*(1+rag*v))*v;const nar=1-.10*v*(o.nar??1);return[p[0]*nar+D[0]*w,y,p[2]*(1-.05*v)+D[2]*w*.9+(e>.5?(e-.5)*.55*v*v:0)]})
  let sm=0;m.N.forEach((n,i)=>sm+=n[0]*m.P[i][0]+n[2]*(m.P[i][2]+.1));if(sm<0)m.N=m.N.map(n=>V.mul(n,-1));out.push({...m,mat:hairMat(hc,{fu:340,fv:4,kill:(u,v)=>v>.90+.10*noise(u*200,1,sd)||Math.min(u,1-u)<.012*noise(v*9,2,sd)+.02*ss(.5,1,v)*noise(v*5,4,sd)})})}
 const H=d.hair||'short';d.scalp=null
 if(H==='buzz'){const g0=grow(FR,.36,.16,-.35);d.scalp=(x,z)=>g0(Math.abs(Math.atan2(x,z-AX)))}
 if(H==='short')cap(grow(FR,.34,.15,-.42),(b,t,a)=>.035+.07*ss(.1,.8,t)+(b<1?.085*ss(0,.22,t)*ss(.9,.45,t)*(1-b*.8)*(1+.5*Math.sin(a*2+1)):0),{lock:.034,twist:1.6,fq:30,edge:.12})
 if(H==='swept')cap(grow(FR+.02,.38,.15,-.45),(b,t)=>.03+(b<1.35?.16*ss(0,.28,t)*(1-b*.45):0)+.05*ss(.4,.9,t),{lock:.03,fq:20})
 if(H==='fringe')cap(grow(.40,.14,.0,-.5),(b,t)=>.085+.05*ss(.1,.8,t),{lock:.026,fq:30,ramp:.12,chunk:46,edge:.12})
 if(H==='curly')cap(grow(FR-.03,.22,.0,-.55),(b,t)=>.14+.06*ss(.2,1,t),{curl:5.5,lock:.0})
 if(H==='long'){cap(b=>b<1.15?FR+.02-.62*ss(.0,1.15,b)**1.25:.11-.33*ss(1.15,1.6,b),(b,t)=>.05+.06*ss(.0,.5,t),{part:.02,lock:.022,fq:34,edge:.1});drape(1.0,1.78,.10)}
 if(H==='bob'){cap(grow(.44,.16,-.12,-.2),(b,t)=>.075+.05*ss(.05,.7,t),{lock:.018,fq:32,ramp:.14,open:1});drape(.96,1.02,.13,{nar:.2})}
 if(H==='wavy'){cap(b=>b<1.15?FR+.02-.60*ss(.0,1.15,b)**1.25:.11-.33*ss(1.15,1.6,b),(b,t)=>.07+.08*ss(.0,.5,t),{part:-.12,lock:.034,fq:22,edge:.1});drape(1.0,1.62,.15,{wave:.035,fq:20,nar:-.3})}
 if(H==='braid'||H==='bun'||H==='tail')cap(grow(FR+.01,.36,.14,-.42),(b,t)=>.030+.035*ss(.1,.7,t),{lock:.010,fq:44})
 const plait=(path,w,c)=>{const n=9;for(const ph of[0,1])tube(path.map(p=>[...p]),(v,a)=>0.001,3,2,hairMat(c));const seg=11,pts=t=>{const k=t*(path.length-1),i=Math.min(path.length-2,Math.floor(k));return V.lerp(path[i],path[i+1],k-i)};for(let i=0;i<seg*2;i++){const s=i%2?1:-1,t=i/(seg*2),q=w*(1-t*.45),a=pts(t),b=pts(Math.min(1,t+1.9/(seg*2)));tube([V.add(a,[s*q*.62,q*.25,-.01]),V.add(V.lerp(a,b,.45),[s*q*.55,0,q*.30]),V.add(b,[-s*q*.18,-q*.1,q*.22])],v=>q*.62*Math.sin(Math.PI*(v*.80+.14))**.7,14,10,hairMat(c,{fu:46,fv:2}),.85)}const e=path.at(-1);tube([V.add(e,[0,.04,0]),V.add(e,[0,-.05,.0])],()=>w*.42,14,4,cloth(tr));tube([V.add(e,[0,-.03,0]),V.add(e,[.01,-.13,.01]),V.add(e,[0,-.24,0])],v=>w*.45*(1-v*.9),14,8,hairMat(c,{fu:50}))}
 if(H==='braid')plait([[.60,.02,-.42],[.72,-.35,-.22],[.72,-.75,.10],[.62,-1.15,.42],[.56,-1.55,.62]],.155,hc)
 if(H==='bun')tube([[.0,.80,-.62],[.02,1.05,-.80],[0,1.28,-.72]],(v,a)=>.27*Math.sqrt(Math.max(.002,1-(v*2-1)**2))*(1+.05*Math.sin(a*3+v*9)),40,24,hairMat(hc,{fu:120}))
 if(H==='tail')tube([[0,.72,-.80],[.22,.78,-1.18],[.62,.25,-1.10],[.74,-.5,-.80],[.66,-1.15,-.55]],(v,a)=>(.10+.17*Math.sin(Math.min(1,v*1.1+.08)*2.7))*(1+.10*noise(a*3,v*3,sd)),40,30,hairMat(hc,{fu:120}),.8)
 if(H==='fire')for(let i=0;i<90;i++){const a=(i*2.399)%6.283-3.1416,t=(i+.5)/90,y=.99-.42*t-(Math.abs(a)>1.2?.25*t:0),p=y>.9?[Math.sin(a)*.3*(1-(y-.9)*4),y+.02,AX+Math.cos(a)*.45]:radial(a,Math.max(y,Math.abs(a)<.8?.68:.3)),h=.30+.35*r();tube([p,V.add(p,[p[0]*.22,h*.5,p[2]*.12]),V.add(p,[p[0]*.10+(r()-.5)*.16,h,p[2]*.02-.05])],v=>.085*(1-v)**.8*(1+.25*Math.sin(v*9))+.002,12,8,{color:[1,.3,.05],noShadow:1,tex:(p,u,v)=>({c:mix(mix([1,.62,.10],[1,.16,.02],ss(0,.6,v)),[.5,.02,.01],ss(.6,1,v)),spec:0,gloss:5,emit:.95})})}
 // --- борода
 if(d.beard){const bcol=tame(C2(d.beardColor||d.hairColor)),K=d.beard,Lb={short:.12,full:.45,long:.92,goatee:.30}[K]??.3,A=K==='goatee'?.40:1.42,ch=g('chin')*.12,low=at('lipL')[1]
  const m=grid(130,30,(u,v)=>{const U=u*2-1,b=Math.abs(U),a=U*A,yT=K==='goatee'?low-.075:b<.20?low-.07:b<.36?low-.07+(b-.20)*1.5:b<.66?-.42+(b-.36)*.35:-.315+(b-.66)*1.45,yM=-.86-ch+b*b*.46,zc=1-b*b,lk=(noise(u*24+(v*.8),v*1.8,sd)-.5)*2
   const D=[Math.sin(a),0,Math.cos(a)];if(v<.42){const t=v/.42,y=yT+(yM-yT)*t,p=radial(a,y);return V.add(p,V.mul(D,.006+.095*ss(0,1,t)*(K==='short'?.55:1)+lk*.020*ss(0,.4,t)))}
   const t=(v-.42)/.58,p=radial(a,yM),rag=1+(noise(u*20,4,sd)-.5)*.35,drop=(Lb*(.18+.82*zc**1.4)+.05)*rag,back=.30*(1-ss(0,.9,Math.min(1,Lb*1.4)))*ss(.4,1,t)+.10*t,pt=1-.50*Math.min(1,Lb)*t*zc;return[(p[0]+D[0]*.095)*pt,yM-drop*t**.92-.02*t,p[2]+D[2]*(K==='short'?.05:.095)+.06*Math.sin(t*2.6)*zc*Math.min(1,Lb*1.5)-back+lk*.030*(1-t*.4)]})
  let sm=0;m.N.forEach((n,i)=>sm+=n[2]*m.P[i][2]+n[0]*m.P[i][0]);if(sm<0)m.N=m.N.map(n=>V.mul(n,-1));out.push({...m,mat:hairMat(bcol,{fu:260,fv:5,bias:.003,kill:(u,v)=>v<.11*noise(u*260,1,sd)+.03||v>.88+.12*noise(u*170,1,sd)||Math.min(u,1-u)<.02*noise(v*24,2,sd)})})
  for(const s of[1,-1]){const y0=at('phil')[1]+.012,z=(x,y)=>front(x,y)+.030;const E2=[s*(mw+.07),low-.05-Lb*.08];tube([[s*.012,y0,z(s*.012,y0)],[s*mw*.52,y0-.012,z(s*mw*.5,y0-.01)+.012],[s*mw*1.0,mc[1]+.015,z(s*mw,mc[1])+.012],[E2[0],E2[1],z(...E2)+.03]],v=>.052*Math.sin(Math.PI*(v*.80+.17))**.8,20,24,hairMat(bcol,{fu:60,fv:3}),.8)}
  if(d.beardBraids)for(const s of[1,-1])plait([[s*.22,-1.02,.86],[s*.24,-1.25,.88],[s*.23,-1.55,.84]],.09,bcol)}
 // --- рога, клыки, прочее
 const hn=C2(d.hornColor||'#54463c'),hornMat={color:hn,tex:(p,u,v)=>{const q=.5+.5*Math.sin(v*62+noise(u*6,v*8,sd)*2);return{c:mix(hn.map(x=>x*(.5+.6*q)*(1+(noise(u*40,v*6,sd)-.5)*.4)),lin([.12,.10,.09]),ss(.55,1,v)*.6),spec:.22,gloss:24}}},horn=(p,w)=>tube(p,(v,a)=>w*(1-v**1.25*.95)*(1+.035*Math.sin(v*62)*(1-v)),22,60,hornMat)
 if(d.horns)for(const s of[1,-1]){const b=[s*.34,.70,.44];if(d.horns==='cut'||d.horns==='broken'&&s>0){const L=d.horns==='cut'?.16:.36;tube([V.add(b,[0,-.06,-.05]),V.add(b,[s*.04,L*.5,.02]),V.add(b,[s*.08,L,.02])],v=>v>.97?.002:.135*(1-v*.18),22,34,{...hornMat,tex:(p,u,v)=>v>.93?{c:lin([.70,.62,.50]).map(x=>x*(.7+.5*noise(p[0]*60,p[2]*60))),spec:.05,gloss:8}:hornMat.tex(p,u,v*.4)});continue}
  if(d.horns==='back'||d.horns==='broken')horn([V.add(b,[0,-.08,-.04]),[s*.44,1.0,.42],[s*.58,1.25,.05],[s*.66,1.22,-.45],[s*.64,1.10,-.80]],.155);if(d.horns==='short')horn([V.add(b,[0,-.08,-.04]),[s*.40,.90,.50],[s*.45,1.10,.50],[s*.44,1.22,.42]],.105);if(d.horns==='curled')horn(Array.from({length:12},(_,i)=>{const t=i/11*5.0,q=1-i*.040;return[s*(.40+.32*ss(0,7,i)+.02*i),.56+Math.sin(1.9-t)*.36*q,.02+Math.cos(1.9-t)*.42*q]}),.165)}
 if(d.tusks)for(const s of[1,-1]){const x=s*mw*.60,z=front(x,-.56);tube([[x,-.62,z-.05],[x*1.06,-.55,z+.045],[x*1.10,-.45,z+.065],[x*1.05,-.36,z+.045]],v=>.040*(1-v**1.6*.93),14,16,{color:C2('#d8c8a4'),tex:(p,u,v)=>({c:mix(C2('#a8885a'),C2('#efe4c8'),ss(0,.6,v)),spec:.4,gloss:40})})}
 if(d.fins)for(const s of[1,-1]){const m=grid(30,14,(u,v)=>{const a=-1.0+u*2.1,L=.10+.38*v*(1+.16*Math.sin(u*28));return[s*(at('earF')[0]*.93+Math.cos(a)*.10*v+.22*v),.0+Math.sin(a)*L*1.05+.06,-.05-.45*v*Math.cos(a)*.8]});out.push({...m,mat:{color:skin,tex:(p,u,v)=>{const ry=.5+.5*Math.cos(u*28);return{c:mix(mix(skin,lin([.05,.25,.40]),v*.8),lin([.75,.85,.9]),ry**6*.25),spec:.35,gloss:30}}}})}
 if(d.wings)for(const s of[1,-1])for(const[A,B2,k]of[[.95,1.5,1],[-.25,1.05,.8]]){const wc=C2(d.wings),m=grid(24,20,(u,v)=>{const a=A+(u-.5)*1.05,L=B2*v*(.72+.28*Math.sin(u*Math.PI));return[s*(.15+Math.cos(a)*L*.95),-1.25+Math.sin(a)*L*1.15,-.85-.15*v]});out.push({...m,mat:{color:wc,noShadow:1,tex:(p,u,v)=>{const ve=Math.min(Math.abs(Math.sin(u*16)),Math.abs(Math.sin(v*9+u*5)));return{c:mix(wc.map(x=>x*.8),wc.map(x=>x*.15),ss(.12,.02,ve)),spec:.4,gloss:20,emit:.35}}}})}
 if(d.glasses){const gm={color:C2('#b08a3a'),tex:()=>({c:C2('#b08a3a'),spec:1.2,gloss:30})},z=front(0,.03)+.10;for(const s of[1,-1]){const cx=.315*s;tube(Array.from({length:25},(_,i)=>{const a=i/24*6.283;return[cx+Math.cos(a)*.205,.015+Math.sin(a)*.17,z+.02-.10*Math.max(0,s*Math.cos(a))]}),()=>.013,8,72,gm);tube([[cx+s*.205,.05,z-.08],[s*.70,.08,.30],[s*.74,.09,-.05]],()=>.011,8,14,gm)}tube([[-.115,.045,z+.02],[0,.085,z+.05],[.115,.045,z+.02]],()=>.012,8,12,gm)}
 if(d.patch){const lm={color:C2('#2a1f1a'),tex:p=>({c:C2('#2a1f1a').map(x=>x*(.7+.7*noise(p[0]*30,p[1]*30,p[2]*30))),spec:.12,gloss:18})};const m=grid(40,12,(u,v)=>{const a=u*6.283,x=.32+Math.cos(a)*.225*v,y=.02+Math.sin(a)*.185*v*(Math.sin(a)<0?1.12:1);return[x,y,Math.max(front(x,y)+.018,0)+.075*(1-v*v)]},{closeU:true});if(m.N[41*5][2]<0)m.N=m.N.map(n=>V.mul(n,-1));out.push({...m,mat:lm});for(const pts of[[[.17,.13],[-.05,.32],[-.35,.50],[-.58,.55]],[[.48,.12],[.60,.18],[.68,.22]]]){const q=[];for(let i=0;i<pts.length-1;i++)for(let j=0;j<5;j++)q.push([0,1].map(a=>pts[i][a]+(pts[i+1][a]-pts[i][a])*j/5));q.push(pts.at(-1));tube(q.map(([x,y])=>[x,y,front(x,y)+.022]),()=>.024,8,40,lm,.6)}}
 return out}
