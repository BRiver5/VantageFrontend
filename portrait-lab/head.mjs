import{V,rnd,hex,mix,hull}from'./core.mjs'
const O=[0,.02,-.05]
// опорные точки: [x,y,z]; x>0 отражаются. Подбородок y=-1, темя y=1.06
const L={
crown:[0,1.06,-.1],foretop:[0,.93,.4],hairc:[0,.69,.66],forec:[0,.45,.78],glab:[0,.23,.83],nasion:[0,.08,.77],bridge:[0,-.08,.90],tip:[0,-.255,1.06],tipS:[.075,-.275,1.01],nbase:[0,-.36,.91],phil:[0,-.43,.88],lipU:[0,-.485,.925],mouth:[0,-.54,.895],lipL:[0,-.605,.905],dip:[0,-.70,.82],chin:[0,-.86,.87],under:[0,-1,.72],gullet:[0,-.97,.3],
foreA:[.27,.67,.62],foreB:[.33,.44,.72],tempU:[.57,.55,.36],temple:[.66,.22,.38],browI:[.12,.20,.85],browM:[.31,.265,.81],browO:[.52,.18,.63],eyeI:[.145,.03,.72],eyeT:[.31,.125,.72],eyeO:[.49,.03,.60],eyeB:[.31,-.055,.71],
noseU:[.085,-.06,.80],noseS:[.12,-.23,.88],nost:[.165,-.32,.85],cheekI:[.25,-.17,.76],bone:[.49,-.15,.64],boneO:[.665,-.1,.36],cheekL:[.42,-.42,.62],naso:[.29,-.4,.76],lipU2:[.115,-.475,.90],corner:[.275,-.545,.765],lipL2:[.13,-.60,.87],chinS:[.19,-.86,.80],dipS:[.2,-.7,.78],jawF:[.40,-.76,.56],jawM:[.55,-.58,.34],angle:[.61,-.42,.04],jawU:[.28,-.95,.4],
earF:[.71,.02,.05],sideU:[.73,.36,-.05],sideT:[.52,.84,0],topF:[.3,.95,.18],topB:[.3,.98,-.4],backU:[.5,.74,-.62],backS:[.7,.2,-.45],back:[.42,.2,-.86],backL:[.5,-.35,-.5],backC:[0,.72,-.82],backD:[0,.2,-.98],backN:[0,-.32,-.8],nape:[0,-.75,-.35],napeS:[.34,-.72,-.18]}
export const names=[],src=[];for(const[k,p]of Object.entries(L)){names.push([k,1]);src.push(p);if(p[0]>0){names.push([k,-1]);src.push([-p[0],p[1],p[2]])}}
export const FACES=hull(src.map((p,i)=>V.norm(V.add(V.sub(p,O),[Math.sin(i*7.1)*1e-4,Math.sin(i*3.7)*1e-4,0]))))
const LIPS=new Set(['lipU','lipU2','mouth','corner','lipL','lipL2'])
/** Параметры формы (0 — обычная): сдвигают опорные точки */
export function shape(q={}){const g=k=>q[k]||0,o={}
 for(const[k,p]of Object.entries(L)){let[x,y,z]=p
  const low=Math.max(0,Math.min(1,(-y-.1)/.7))
  x*=1+g('width')*.12;x*=1+low*g('jaw')*.28;if(/^(chinS|dipS)/.test(k))x*=1+g('jaw')*.35;if(/bone/.test(k)){x*=1+g('cheek')*.06;z+=g('cheek')*.05}
  if(k==='cheekL')z-=.07*g('gaunt'),x*=1-.08*g('gaunt')
  if(/^(chin|under|jawU|dip|chinS|dipS)/.test(k)){y-=g('chin')*.12*(k.startsWith('dip')?.4:1);z+=g('chin')*.05}
  if(/^(brow|glab)/.test(k)){z+=g('brow')*.07;y-=g('brow')*.04;if(k==='browO')y+=g('slant')*.07;if(k==='browI')y-=g('slant')*.04}
  if(/^(bridge|tip|nost|noseS|noseU|nbase)/.test(k)){x*=1+g('noseW')*.5;const w={bridge:.6,tip:1,tipS:.95,nost:.4,noseS:.6,noseU:.2,nbase:.7}[k]||.5;z+=g('nose')*.13*w;if(/^tip/.test(k))y-=g('hook')*.09;if(k==='bridge')z+=g('hook')*.06}
  if(k==='bridge')x+=g('broken')*.06; if(k==='tip')x+=-g('broken')*.03
  if(/^lip/.test(k)){z+=g('lips')*.035;y+=(k.startsWith('lipU')?1:-1)*g('lips')*.022}
  if(k==='corner')y+=g('smile')*.05
  if(/^eye/.test(k)){const c=.03;y=c+(y-c)*(1+g('eyes')*.3);if(k==='eyeO')y+=g('tilt')*.06}
  if(/^(fore|hairc|foretop)/.test(k))z+=g('forehead')*.06
  if(g('muzzle')&&/^(nose|tip|nost|nbase|phil|lip|mouth|corner|dip|chin|naso)/.test(k))z+=g('muzzle')*.18
  o[k]=[x,y,z]}
 return o}
const tube=(path,radii,sides,c,twist=0,flat=1)=>{const out=[],rings=path.map((p,i)=>{const d=V.norm(V.sub(path[Math.min(i+1,path.length-1)],path[Math.max(i-1,0)]));let u=V.norm(V.cross(d,Math.abs(d[1])>.9?[0,0,1]:[0,1,0])),w=V.cross(d,u)
 return Array.from({length:sides},(_,k)=>{const a=k/sides*Math.PI*2+twist*i;return V.add(p,V.add(V.mul(u,Math.cos(a)*radii[i]),V.mul(w,Math.sin(a)*radii[i]*flat)))})})
 for(let i=0;i<rings.length-1;i++)for(let k=0;k<sides;k++){const a=rings[i][k],b=rings[i][(k+1)%sides],d=rings[i+1][k],e=rings[i+1][(k+1)%sides];out.push({p:[a,b,e],c},{p:[a,e,d],c})}
 for(let k=1;k<sides-1;k++)out.push({p:[rings[0][0],rings[0][k],rings[0][k+1]],c})
 return out}
const curve=(a,b,c,n)=>Array.from({length:n+1},(_,i)=>{const t=i/n;return V.lerp(V.lerp(a,b,t),V.lerp(b,c,t),t)})
export function build(d){
 const r=rnd(d.seed||7),T=[],S=shape(d.shape),P=names.map(([k,s])=>[S[k][0]*s,S[k][1],S[k][2]])
 const skin=hex(d.skin),hair=hex(d.hairColor||'#443322'),beardC=hex(d.beardColor||d.hairColor||'#443322')
 const jit=(c,k=.05)=>{const j=1+(r()-.5)*2*k;return c.map(x=>x*j)}
 const lip=mix(skin,hex(d.lip||'#8a3030'),d.sex==='f'?.45:.22)
 const headT=FACES.map(f=>({p:f.map(i=>P[i]),n:f.map(i=>names[i][0])}))
 for(const t of headT){const isLip=false;let c=skin
  if(!isLip&&t.n.some(k=>k==='tip'||k==='nost')||t.n.includes('bone')&&t.n.includes('cheekI'))c=mix(c,hex(d.blush||'#b04a3a'),.10)
  if(t.n.every(k=>/^(eye|brow|nasion|noseU)/.test(k)))c=mix(c,[.16,.09,.12],d.age==='old'?.24:.13)
  if(d.soot&&r()<.3)c=mix(c,[.08,.07,.07],.45);T.push({p:t.p,c:jit(c,.025)})}
 // луч из центра головы / спереди
 const hit=(o,dir)=>{let best=null;for(const t of headT){const[a,b,c]=t.p,e1=V.sub(b,a),e2=V.sub(c,a),h=V.cross(dir,e2),det=V.dot(e1,h);if(Math.abs(det)<1e-9)continue;const s=V.sub(o,a),u=V.dot(s,h)/det;if(u<-1e-6||u>1+1e-6)continue;const q=V.cross(s,e1),v=V.dot(dir,q)/det;if(v<-1e-6||u+v>1+1e-6)continue;const k=V.dot(e2,q)/det;if(k>0&&(best===null||k>best))best=k}return best}
 const front=(x,y)=>{const k=hit([x,y,-.2],[0,0,1]);return k===null?null:[x,y,-.2+k]}
 const radial=(az,y)=>{const dir=[Math.sin(az),0,Math.cos(az)],k=hit([0,y,O[2]],dir);return V.add([0,y,O[2]],V.mul(dir,k===null?.05:k))}
 const quad=(a,b,c,e,col,x={})=>T.push({p:[a,b,c],c:col,...x},{p:[a,c,e],c:col,...x})
 // губы и ноздри
 {const q=(k,s=1,dz=.014)=>[S[k][0]*s,S[k][1],S[k][2]+dz],ul=lip.map(x=>x*.80),mt=[0,S.mouth[1],S.mouth[2]+.03]
  for(const s of[1,-1]){const c=q('corner',s,.02),u2=q('lipU2',s,.02),u=q('lipU',1,.016),l2=q('lipL2',s,.018),l=q('lipL',1,.02),m2=[S.lipU2[0]*1.15*s,S.mouth[1]+.004,(S.mouth[2]*.55+S.corner[2]*.45)+.055]
   T.push({p:[c,u2,m2],c:ul},{p:[u2,u,mt],c:ul},{p:[u2,mt,m2],c:ul},{p:[c,m2,l2],c:lip},{p:[m2,mt,l],c:lip},{p:[m2,l,l2],c:lip})
   const dk=lip.map(x=>x*.28),w=.011;quad(V.add(mt,[0,w,.012]),V.add(m2,[0,w,.012]),V.add(m2,[0,-w,.012]),V.add(mt,[0,-w,.012]),dk,{emit:1,bias:.03});T.push({p:[V.add(m2,[0,w,.012]),V.add(m2,[0,-w,.012]),V.add(c,[s*.012,0,.01])],c:dk,emit:1,bias:.03})
   const a=q('nost',s,.01),b=q('nbase',1,.01),t=q('tipS',s,0);T.push({p:[V.lerp(a,b,.15),V.lerp(a,b,.62),V.lerp(V.lerp(a,b,.45),t,.35)],c:skin.map(x=>x*.30),emit:1,bias:.03})}}
 // глаза
 for(const s of[1,-1]){const I=S.eyeI,Q=S.eyeO,U=S.eyeT,B=S.eyeB,m=p=>[p[0]*s,p[1],p[2]],closed=d.blind===(s===1?'left':'right')||d.blind==='both'
  const z=(x)=>I[2]+(Q[2]-I[2])*((x-I[0])/(Q[0]-I[0]))+.045*Math.sin(Math.PI*(x-I[0])/(Q[0]-I[0]))+.03
  const op=d.eyeOpen??.8,pt=(t,v)=>{const x=I[0]+.015+(Q[0]-I[0]-.03)*t,yc=I[1]+(Q[1]-I[1])*t,h=Math.sin(Math.PI*Math.min(1,t*.92+.06))**.75;return m([x,yc+(v>0?(U[1]-.03)*.95*op*h*v:(-.055)*op*h*-v*1.05),z(x)])}
  const up=[0,.2,.45,.7,1].map(t=>pt(t,1)),dn=[0,.2,.45,.7,1].map(t=>pt(t,-1)),white=closed?hex('#b9bfc4'):hex(d.eyeWhite||'#ddd6cc')
  for(let i=0;i<4;i++)quad(up[i],up[i+1],dn[i+1],dn[i],white.map(x=>x*.82),{emit:1})
  const cx=I[0]+(Q[0]-I[0])*(s===1?.44:.54),cyy=I[1]+(Q[1]-I[1])*.5+.018,R=.068*(d.iris||1)
  const disc=(rad,col,dz,dx=0,dy=0)=>{const pts=Array.from({length:8},(_,k)=>{const a=k/8*Math.PI*2+.39;const x=cx+Math.cos(a)*rad+dx,t=(x-I[0])/(Q[0]-I[0]),h=Math.sin(Math.PI*Math.min(1,t*.92+.06))**.75;let y=cyy+Math.sin(a)*rad+dy;y=Math.min(y,I[1]+(U[1]-.03)*.95*op*h);y=Math.max(y,I[1]-.055*op*h*1.05);return m([x,y,z(x)+dz])});for(let k=1;k<7;k++)T.push({p:[pts[0],pts[k],pts[k+1]],c:col,emit:1})}
  const ir=hex(d.eyes);if(closed)disc(R,hex('#d5dade'),.006);else{disc(R,ir.map(x=>x*.95),.006);if(!d.noPupil)disc(R*.48,[.03,.03,.04],.012);disc(R*.24,[1,1,1],.018,-.022*1,.026)}
  // веки
  const lid=mix(skin,[.1,.05,.06],.72);for(let i=0;i<4;i++){const a=up[i],b=up[i+1],k=d.sex==='f'?.034:.024;quad(V.add(a,[0,k,.012]),V.add(b,[0,k,.012]),V.add(b,[0,-.004,.014]),V.add(a,[0,-.004,.014]),lid,{emit:1})}
  // бровь
  if(!d.noBrows){const f=x=>{const p=front(x*s,0);return p},bw=(d.sex==='f'?.030:.05)*(d.browW||1),pts=[[.10,.175],[.24,.245],[.38,.262],[.54,.19]].map(([x,y])=>{const yy=y-(d.shape?.brow||0)*.04+(d.shape?.slant||0)*(x-.25)*.25,p=front(x*s*(1+(d.shape?.width||0)*.12),yy);return p&&V.add(p,[0,0,.03])})
   const bc=(d.browColor?hex(d.browColor):hair).map(x=>x*.8);for(let i=0;i<3;i++)if(pts[i]&&pts[i+1]){const w0=bw*[.8,1,.9,.3][i],w1=bw*[.8,1,.9,.3][i+1],a=pts[i],b=pts[i+1],u=.025;const at=V.add(a,[0,w0,0]),bt=V.add(b,[0,w1,0]),ab=V.add(a,[0,-w0,0]),bb=V.add(b,[0,-w1,0]);quad(at,bt,bb,ab,bc)}}
  // уши
  const e=d.ears||'human',ex=S.earF[0]*s,ec=mix(skin,hex(d.blush||'#b04a3a'),.12),len={human:0,point:.3,long:.72,goblin:1,none:0}[e]
  if(e!=='none'&&!(d.hideEars)){const A=[ex*.97,.17,.02],D=[ex*.95,-.2,.04],tp=e==='human'?[ex*1.16,.24,-.14]:[ex*(1.16+len*.55),.26+len*(e==='goblin'?.12:.42),-.16-len*.5],mid=[ex*1.2,.02,-.13],lo=[ex*1.07,-.23,-.03],inn=[ex*1.05,.03,-.02],bk=[ex*.96,.0,-.22]
   const c1=jit(ec),c2=ec.map(x=>x*.62);T.push({p:[A,tp,inn],c:c1},{p:[tp,mid,inn],c:c2},{p:[mid,lo,inn],c:c1},{p:[lo,D,inn],c:c1},{p:[D,A,inn],c:c2},{p:[A,bk,tp],c:c1},{p:[tp,bk,mid],c:c1},{p:[mid,bk,lo],c:c1})
   if(d.earring){T.push(...tube(curve([ex*1.08,-.23,-.02],[ex*1.16,-.36,0],[ex*1.06,-.36,.02],4),[.018,.018,.018,.018,.018],4,hex('#d9a93a')))}}
 }
 if(d.patch){const c=[S.eyeT[0],.03],z=S.browM[2]+.05,pt=Array.from({length:7},(_,k)=>{const a=k/7*6.283+.2;return[c[0]+Math.cos(a)*.215,c[1]+Math.sin(a)*.175,z-.12*Math.max(0,Math.cos(a))]});for(let k=0;k<7;k++)T.push({p:[[c[0],c[1],z+.05],pt[k],pt[(k+1)%7]],c:jit(hex('#241d1b'),.15)})
  for(const L2 of[[[.18,.13],[-.05,.33],[-.34,.50],[-.55,.58]],[[.42,.10],[.55,.13],[.66,.16]]])for(let i=0;i<L2.length-1;i++){const a=front(...L2[i]),b=front(...L2[i+1]);if(a&&b)quad(V.add(a,[0,.022,.05]),V.add(b,[0,.022,.05]),V.add(b,[0,-.022,.05]),V.add(a,[0,-.022,.05]),hex('#2a211e'))}}
 if(d.glasses){const g=hex('#b8954a'),z=S.browM[2]+.12;for(const s of[1,-1]){const c=[S.eyeT[0]*s*1.0,.03,z],R=Array.from({length:9},(_,k)=>{const a=k/8*6.283;return[c[0]+Math.cos(a)*.20,c[1]+Math.sin(a)*.17,z-.05*Math.max(0,s*Math.cos(a))]});T.push(...tube(R,R.map(()=>.017),4,g));T.push(...tube([[c[0]+s*.2,.05,z-.05],[s*.72,.08,.05]],[.015,.015],4,g))}T.push(...tube([[-.12,.06,z],[0,.09,z+.03],[.12,.06,z]],[.017,.017,.017],4,g))}
 // шея и одежда
 const nk=(d.neck||1)*(d.sex==='f'?.84:1),ns=d.neckLen||0,ring=(y,rx,rz,z,n=12)=>Array.from({length:n},(_,k)=>{const a=k/n*Math.PI*2+.13;return[Math.sin(a)*rx,y,Math.cos(a)*rz+z]}),loft=(rs,c,k=.05)=>{for(let i=0;i<rs.length-1;i++)for(let j=0;j<rs[i].length;j++){const n=rs[i].length,a=rs[i][j],b=rs[i][(j+1)%n],e=rs[i+1][(j+1)%n],f=rs[i+1][j];T.push({p:[a,b,e],c:jit(c,k)},{p:[a,e,f],c:jit(c,k)})}}
 loft([ring(-.55,.46*nk,.42*nk,-.12),ring(-1,.43*nk,.40*nk,-.1),ring(-1.5,.52*nk,.46*nk,-.12)],skin.map(x=>x*.86),.02)
 const cl=hex(d.clothes||'#4a4038'),sh=(d.shoulders||1)*(d.sex==='f'?.84:1),t2=hex(d.trim||'#7a6238')
 loft([ring(-1.18,.58*nk,.52*nk,-.1),ring(-1.3,.66*nk,.6*nk,-.1)],t2);loft([ring(-1.28,.64*nk,.58*nk,-.1),ring(-1.46,1.02*sh,.70,-.12),ring(-1.72,1.46*sh,.80,-.15),ring(-2.6,1.62*sh,.95,-.15)],cl)
 // волосы: шапка от линии роста к темени
 const H=d.hair||'short'
 /** Шапка волос: line(угол) — высота линии роста, vol(угол, t) — толщина от линии (0) к темени (1) */
 const cap=(line,vol,N=24,M=6,rough=.22)=>{const col=[];for(let i=0;i<N;i++){const a=(i+.5)/N*Math.PI*2-Math.PI,b=Math.abs(a),y0=line(b,a)+(i%2?.02:-.02),c=[]
   for(let j=0;j<=M;j++){const t=j/M,y=y0+(.99-y0)*Math.sin(t*Math.PI/2),p=radial(a,y),o=V.norm(V.sub(p,O));c.push(V.add(p,V.mul(o,j===0?.015:Math.max(.015,vol(b,t,a))*(1+(r()-.5)*rough))))}col.push(c)}
  const top=[0,1.06+vol(0,1,0),-.12];for(let i=0;i<N;i++){const A=col[i],B=col[(i+1)%N];for(let j=0;j<M;j++)T.push({p:[A[j],B[j],B[j+1]],c:jit(hair,.09),bias:.03},{p:[A[j],B[j+1],A[j+1]],c:jit(hair,.09),bias:.03});T.push({p:[A[M],B[M],top],c:jit(hair,.09),bias:.03})}}
 const st=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
 // линия роста: лоб → висок → над ухом → затылок
 const grow=(fr,temple,ear,back)=>b=>b<.5?fr-b*b*.12:b<1.0?fr-.03+(temple-fr+.03)*st(b,.5,1.0):b<1.25?temple+(ear-temple)*st(b,1.0,1.25):b<1.85?ear:ear+(back-ear)*st(b,1.85,2.3)
 /** Полотно волос от висков через затылок: как борода, только вниз по спине и плечам */
 const drape=(from,len,out,o={})=>{const N=22,K=6,R=[];for(let i=0;i<=N;i++){const u=i/N*2-1,a=Math.PI+u*(Math.PI-from),e=Math.abs(u),p=radial(a,.42),dir=[Math.sin(a),0,Math.cos(a)],c=[V.add(p,V.mul(dir,.05))]
   for(let k=1;k<=K;k++){const t=k/K,z=(i%2?1:0)*.045,w=out*(.62+.42*Math.sin(t*2.6))+z*Math.min(1,t*2)+(o.curl?Math.sin(k*2.2+i)*.05:0),y=.42-((len+.12)*(1-(o.taper||0)*(1-e)))*t*(k===K?1+(i%3-1)*.05:1);c.push([p[0]*(1-.06*t)+dir[0]*w,y,p[2]+dir[2]*w*.8+(e>.55?.22*t*t*(e-.55)/.45:0)])}R.push(c)}
  for(let i=0;i<N;i++)for(let k=0;k<K;k++)T.push({p:[R[i][k],R[i+1][k],R[i+1][k+1]],c:jit(hair,.10)},{p:[R[i][k],R[i+1][k+1],R[i][k+1]],c:jit(hair,.10)})
  for(const x of[0,N])for(let k=0;k<K;k++){const q=p=>[p[0]*.86,p[1],p[2]-.10],a=R[x][k],b=R[x][k+1];T.push({p:[a,b,q(b)],c:jit(hair,.1).map(v=>v*.8)},{p:[a,q(b),q(a)],c:jit(hair,.1).map(v=>v*.8)})}}
 const lock=(a,b,c,w,col=hair,n=4,fl=.55)=>T.push(...tube(curve(a,b,c,n),Array.from({length:n+1},(_,i)=>w*(i===0?.7:1-(i/n)**1.6*.97)),5,jit(col,.09),0,fl).map(t=>({...t,c:jit(t.c,.05)})))
 const old=d.age==='old',FR=old&&d.sex!=='f'?.72:.64
 if(H==='buzz')cap(grow(FR,.36,.16,-.35),()=>.025,24,5,.3)
 if(H==='short')cap(grow(FR,.34,.17,-.42),(b,t)=>.07+.08*st(t,.2,.9)+(b<.7?.05*Math.sin(t*3):0))
 if(H==='swept')cap(grow(FR+.02,.38,.17,-.45),(b,t)=>.05+(b<1.25?.20*(st(t,0,.3)-.75*st(t,.55,1))*(1-b*.45):0)+.12*st(t,.4,1))
 if(H==='fringe'){cap(grow(.42,.16,.02,-.5),(b,t)=>.09+.07*st(t,.1,.8))}
 if(H==='curly')cap(grow(FR-.02,.22,.0,-.55),(b,t,a)=>.17+.10*Math.sin(a*9+t*11)+.06*st(t,.3,1),30,8,.5)
 if(H==='long'){cap(grow(FR,.30,.12,.1),(b,t)=>.06+.09*st(t,.05,.7));drape(1.02,1.75,.13)}
 if(H==='bob'){cap(grow(.46,.22,.05,.1),(b,t)=>.08+.09*st(t,.05,.7));drape(.92,.95,.17)}
 if(H==='wavy'){cap(grow(FR,.28,.1,.1),(b,t)=>.09+.11*st(t,.05,.7));drape(.98,1.55,.22,{curl:1})}
 if(H==='braid'||H==='bun'||H==='tail')cap(grow(FR+.01,.36,.18,-.42),(b,t)=>.045+.05*st(t,.1,.7),26,6,.12)
 if(H==='bun'){const c=[0,1.02,-.55],u=[];for(let i=0;i<26;i++){const y=1-(i+.5)/26*2,w=Math.sqrt(1-y*y),a=i*2.4;u.push([Math.cos(a)*w,y,Math.sin(a)*w])}for(const f of hull(u))T.push({p:f.map(i=>V.add(c,V.mul(u[i],.30))),c:jit(hair,.12)})}
 if(H==='tail')T.push(...tube(curve([0,.72,-.85],[.25,.75,-1.5],[.75,-1.1,-.75],7),[.12,.19,.24,.26,.25,.2,.13,.02],7,hair,.2).map(t=>({...t,c:jit(t.c,.12)})))
 if(H==='fire'){for(let i=0;i<26;i++){const a=(i/26)*6.283,y=.60+.36*((i*7)%5)/5,p=Math.abs(a>3.14159?a-6.283:a)<.7&&y<.66?radial(a,.7):radial(a,y),k=r(),c=mix(hex('#ff5a1a'),hex('#ffd24a'),k);T.push(...tube(curve(V.add(p,[0,-.05,0]),V.add(p,[p[0]*.35,.3,p[2]*.2]),[p[0]*.75,p[1]+.45+k*.35,p[2]*.6-.1],4),[.15,.15,.10,.05,.004],5,c).map(t=>({...t,emit:1,c:jit(t.c,.12)})))}}
 const plait=(pts,w,col)=>{for(let i=0;i<pts.length-1;i++){const s=i%2?1:-1,a=pts[i],b=pts[i+1],m=V.lerp(a,b,.5),k=w*(1-i/pts.length*.45);T.push(...tube([V.add(a,[s*k*.3,0,0]),V.add(m,[s*k*.35,0,.03]),V.add(b,[-s*k*.3,-.03,0])],[k*.35,k,k*.3],5,col).map(t=>({...t,c:jit(t.c,.1)})))}const e=pts.at(-1);T.push(...tube([V.add(e,[0,.05,0]),V.add(e,[0,-.05,0])],[w*.55,w*.55],6,t2))}
 if(H==='braid'){const s=1;plait(Array.from({length:9},(_,i)=>{const t=i/8;return[s*(.70+.12*Math.sin(t*3)-t*.12),.0-t*1.6,.12+t*.55]}),.2,hair)}
 if(H==='mohawk'){cap(grow(.62,.30,.17,-.35),()=>.012,24,5,.2);for(let i=0;i<13;i++){const f=.95-i*.2,dir=[0,Math.cos(f),Math.sin(f)],k=hit(O,dir)||1,p=V.add(O,V.mul(dir,k)),h=.42*Math.sin(.5+i/12*2.3);for(const s of[-1,1])lock(V.add(p,[s*.05,0,0]),V.add(V.add(p,V.mul(dir,h*.6)),[s*.06,0,0]),V.add(V.add(p,V.mul(dir,h)),[0,.02,-.12]),.15,hair,4,.9)}}

 // борода: оболочка по челюсти
 const beard=d.beard;if(beard){const Lb={stubble:.02,short:.22,full:.62,long:1.05,goatee:.4}[beard]??.4,N=16,A=beard==='goatee'?.42:1.48,rows=[];const w0=d.shape?.chin||0
  for(let i=0;i<=N;i++){const u=i/N*2-1,a=u*A,b=Math.abs(u);const yT=beard==='goatee'?-.66:b<.2?-.665:b<.34?-.60:b<.62?-.40-(.62-b)*.5:-.34+(b-.62)*1.1,yM=-.80-w0*.1+b*b*.42
   const p0=radial(a,yT),p1=radial(a,yM),o=[Math.sin(a),0,Math.cos(a)],z=(1-b*b)
   const p2=V.add(p1,V.add(V.mul(o,.09+.05*z),[0,-.10,0])),drop=Lb*(.25+.75*z**1.3)*(1+(i%2?.13:-.08));const tip=[p2[0]*(1-.55*Math.min(1,Lb)*z),p2[1]-drop,p2[2]-.05-.16*Lb*z]
   rows.push([V.add(p0,V.mul(o,.018)),V.add(V.lerp(p0,p1,.5),V.mul(o,.09+.03*r())),p2,V.add(V.lerp(p2,tip,.5),V.mul(o,.07*z+.03*r())),tip])}
  for(let i=0;i<N;i++)for(let j=0;j<4;j++){const a=rows[i][j],b=rows[i+1][j],c=rows[i+1][j+1],e=rows[i][j+1];T.push({p:[a,b,c],c:jit(beardC,.11)},{p:[a,c,e],c:jit(beardC,.11)})}
  if(beard!=='stubble')for(const s of[1,-1]){const a=V.add(front(s*.01,-.42)||[0,-.42,.9],[0,0,.03]);lock(a,[s*.2,-.42,a[2]+.03],[s*.36,-.66-Lb*.12,.76],.115,beardC,4,.8)}
  if(d.beardBraids)for(const s of[1,-1])plait(Array.from({length:6},(_,i)=>[s*(.2+.02*i),-1.12-i*.13,.80-i*.01]),.13,beardC)}
 // рога, клыки, гребень
 const hc=hex(d.hornColor||'#4b3f3a'),horn=(pts,w,n=7)=>T.push(...tube(curve(...pts,n),Array.from({length:n+1},(_,i)=>w*(1-(i/n)**1.3*.93)),6,hc,.12).map((t,i)=>({...t,c:jit(t.c,.05).map(x=>x*(Math.floor(i/12)%2?1:.8))})))
 if(d.horns)for(const s of[1,-1]){const b=[s*.36,.72,.46];if(d.horns==='cut'){T.push(...tube([b,[s*.41,.90,.52]],[.13,.115],6,hc),...tube([[s*.41,.90,.52],[s*.411,.905,.521]],[.115,.01],6,hex('#b9a88c')));continue}
  if(d.horns==='broken'&&s===1){horn([b,[s*.46,.95,.46],[s*.52,1.08,.4]],.15,3);continue}
  if(d.horns==='back'||d.horns==='broken')horn([b,[s*.55,1.45,.45],[s*.62,1.35,-.75]],.16,8);if(d.horns==='short')horn([b,[s*.42,1,.55],[s*.42,1.12,.62]],.12,4);if(d.horns==='curled'){const pts=Array.from({length:11},(_,i)=>{const t=i/10*4.9;return[s*(.52+.26*Math.min(1,i/5)),.62+Math.sin(1.9-t)*.36*(1-i*.035)+.06,-.02+Math.cos(1.9-t)*.42*(1-i*.035)]});T.push(...tube(pts,pts.map((_,i)=>.17*(1-i/10*.85)),6,hc,.1).map((t,i)=>({...t,c:jit(t.c,.04).map(x=>x*(Math.floor(i/12)%2?1:.78))})))}}
 if(d.tusks)for(const s of[1,-1])T.push(...tube(curve([s*.16,-.60,.84],[s*.19,-.52,.99],[s*.18,-.36,.98],3),[.045,.045,.032,.004],5,hex('#e8dcc0')))
 if(d.fins)for(const s of[1,-1])for(let k=0;k<3;k++){const b=[s*.70,.2-k*.16,-.02],t=[s*(1.12-k*.08),.42-k*.28,-.28],m=[s*.70,.06-k*.16,-.05];T.push({p:[b,t,m],c:jit(mix(skin,hex('#0d2f55'),.35),.1)})}
 if(d.wings)for(const s of[1,-1]){const w=hex(d.wings),b=[s*.25,-1.35,-.75];for(const[x,y,x2,y2]of[[1.05,.55,1.3,.0],[1.3,.0,1.15,-.6],[1.15,-.6,.8,-1.4]])T.push({p:[b,[s*x,y,-1.1],[s*x2,y2,-1.05]],c:jit(w,.14)})}
 // шрамы и тату: лента по коже
 const strip=(pts,w,c,o=.022)=>{const q=[];for(let i=0;i<pts.length-1;i++)for(let k=0;k<4;k++)q.push([pts[i][0]+(pts[i+1][0]-pts[i][0])*k/4,pts[i][1]+(pts[i+1][1]-pts[i][1])*k/4]);q.push(pts.at(-1));const F=q.map(p=>front(...p));for(let i=0;i<q.length-1;i++){if(!F[i]||!F[i+1])continue;const dx=q[i+1][0]-q[i][0],dy=q[i+1][1]-q[i][1],l=Math.hypot(dx,dy),n=[-dy/l,dx/l],t=k=>Math.sin(Math.PI*Math.min(1,Math.max(0,(k+.4)/(q.length-.2))))**.5*w,e=(p,s,k)=>{const m=front(p[0]+n[0]*s*t(k),p[1]+n[1]*s*t(k))||[...p,0];return V.add(m,[0,0,o])};quad(e(q[i],1,i),e(q[i+1],1,i+1),e(q[i+1],-1,i+1),e(q[i],-1,i),c,{bias:.05})}}
 const sc=mix(skin,hex('#e7b3a4'),.62),sd=mix(skin,hex('#5a1c1c'),.55)
 if(d.scar==='eye'){strip([[.40,.50],[.34,.25],[.31,.02],[.35,-.2],[.31,-.38]],.032,sd,.018);strip([[.40,.48],[.34,.25],[.31,.02],[.35,-.2],[.31,-.36]],.018,sc,.03)}
 if(d.scar==='cheek'){strip([[-.52,-.08],[-.40,-.22],[-.28,-.44]],.03,sd,.018);strip([[-.51,-.09],[-.40,-.22],[-.29,-.43]],.016,sc,.03)}
 if(d.scar==='claw')for(let k=0;k<3;k++)strip([[-.12-k*.13,.42-k*.03],[-.20-k*.12,.0],[-.17-k*.11,-.45+k*.04]],.022,sc,.03)
 if(d.age==='old'){const w=skin.map(x=>x*.66),B=(p,k=.012)=>{strip(p,k,w,.012);strip(p.map(([x,y])=>[-x,y]),k,w,.012)};strip([[-.22,.47],[0,.445],[.22,.47]],.012,w,.012);strip([[-.18,.38],[0,.36],[.18,.38]],.010,w,.012);B([[.21,-.28],[.32,-.42],[.33,-.56]],.016);B([[.20,-.125],[.33,-.165],[.45,-.12]]);B([[.54,.04],[.62,.07]],.010)}
 const tc=hex(d.tattooColor||'#1d2a3a'),both=p=>{strip(p,.022,tc);strip(p.map(([x,y])=>[-x,y]),.022,tc)}
 if(d.tattoo==='lines'){both([[.34,-.12],[.44,-.3],[.40,-.5]]);both([[.42,-.08],[.53,-.24],[.5,-.42]]);strip([[0,.62],[0,.32]],.028,tc);both([[.08,.58],[.12,.36]])}
 if(d.tattoo==='chin'){strip([[0,-.68],[0,-.93]],.026,tc);both([[.08,-.7],[.09,-.9]])}
 return T}
