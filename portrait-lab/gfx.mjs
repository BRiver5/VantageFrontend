/** Попиксельный рендер: G-буфер → карта теней, затенение складок → материалы. Без зависимостей. */
import{V,hex,mix,rnd}from'./core.mjs'
const PT=new Float32Array(4096);{const r=rnd(1234);for(let i=0;i<4096;i++)PT[i]=r()}
const h3=(x,y,z)=>PT[((x*73856093)^(y*19349663)^(z*83492791))&4095]
/** Шум 0..1 */
export function noise(x,y,z=0){const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);x-=X;y-=Y;z-=Z;x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z)
 const a=h3(X,Y,Z),b=h3(X+1,Y,Z),c=h3(X,Y+1,Z),d=h3(X+1,Y+1,Z),e=h3(X,Y,Z+1),f=h3(X+1,Y,Z+1),g=h3(X,Y+1,Z+1),h=h3(X+1,Y+1,Z+1)
 const p=a+(b-a)*x,q=c+(d-c)*x,r=e+(f-e)*x,s=g+(h-g)*x,u=p+(q-p)*y,v=r+(s-r)*y;return u+(v-u)*z}
export const fbm=(x,y,z,o=3)=>{let s=0,a=.5,n=0;for(let i=0;i<o;i++){s+=a*noise(x,y,z);n+=a;a*=.5;x*=2.03;y*=2.03;z*=2.03}return s/n}
export const ss=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
export const lin=c=>c.map(x=>x**2.2)
/** Подразделение Лупа; первые вершины сохраняют номера */
export function loop(P,F){const n=P.length,E=new Map(),key=(a,b)=>a<b?a*1e6+b:b*1e6+a,nb=Array.from({length:n},()=>new Set())
 for(const[a,b,c]of F)for(const[i,j,k]of[[a,b,c],[b,c,a],[c,a,b]]){nb[i].add(j);nb[j].add(i);const q=key(i,j);const e=E.get(q);if(e)e.o.push(k);else E.set(q,{i,j,o:[k]})}
 const Q=P.map((p,i)=>{const N=[...nb[i]],m=N.length,b=m===3?3/16:3/(8*m);let s=[0,0,0];for(const j of N)s=V.add(s,P[j]);return V.add(V.mul(p,1-m*b),V.mul(s,b))})
 for(const e of E.values()){e.id=Q.length;const a=P[e.i],b=P[e.j];Q.push(e.o.length===2?V.add(V.mul(V.add(a,b),3/8),V.mul(V.add(P[e.o[0]],P[e.o[1]]),1/8)):V.mul(V.add(a,b),.5))}
 const G=[];for(const[a,b,c]of F){const x=E.get(key(a,b)).id,y=E.get(key(b,c)).id,z=E.get(key(c,a)).id;G.push([a,x,z],[x,b,y],[z,y,c],[x,y,z])}return[Q,G]}
export function normals(P,F){const N=P.map(()=>[0,0,0]);for(const[a,b,c]of F){const n=V.cross(V.sub(P[b],P[a]),V.sub(P[c],P[a]));for(const i of[a,b,c]){N[i][0]+=n[0];N[i][1]+=n[1];N[i][2]+=n[2]}}return N.map(V.norm)}
/** Сетка строк×столбцов: f(u,v,i,j) → точка */
export function grid(nu,nv,f,{closeU=false}={}){const P=[],UV=[],F=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){P.push(f(i/nu,j/nv,i,j));UV.push([i/nu,j/nv])}
 const w=nu+1;for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*w+i;F.push([a,a+1,a+w+1],[a,a+w+1,a+w])}
 const N=normals(P,F);if(closeU)for(let j=0;j<=nv;j++){const a=j*w,b=a+nu,m=V.norm(V.add(N[a],N[b]));N[a]=N[b]=m}
 const T=P.map((_,k)=>{const j=Math.floor(k/w);return V.norm(V.sub(P[j<nv?k+w:k],P[j<nv?k:k-w]))});return{P,F,N,UV,T}}
const LK=V.norm([-.52,.60,.78]),LF=V.norm([.75,.0,.55]),LR=V.norm([.85,.35,-.65]),HV=V.norm(V.add(LK,[0,0,1]))
export function render(meshes,{size=420,q=2,yaw=-.42,pitch=.05,scale=.3,cy=-.22,bg='#3a3a48',shadows=true,dbg}={}){
 const W=Math.round(size*q),N=W*W,Z=new Float32Array(N).fill(-1e9),M=new Uint8Array(N),B=new Float32Array(N*11)
 const cY=Math.cos(yaw),sY=Math.sin(yaw),cP=Math.cos(pitch),sP=Math.sin(pitch),R=p=>{const x=p[0]*cY+p[2]*sY,z=-p[0]*sY+p[2]*cY;return[x,p[1]*cP-z*sP,p[1]*sP+z*cP]}
 // свет: ортокамера вдоль ключевого луча
 const LX=V.norm(V.cross([0,1,0],LK)),LY=V.cross(LK,LX),SM=shadows?512:0,SZ=new Float32Array(SM*SM).fill(-1e9),SS=SM/4.6
 const cam=7,VP=meshes.map(m=>m.P.map(R)),VN=meshes.map(m=>m.N.map(R))
 meshes.forEach((m,mi)=>{const P=VP[mi],Nn=VN[mi],S=P.map(p=>{const k=cam/(cam-p[2]);return[(.5+p[0]*k*scale)*W,(.5-(p[1]-cy)*k*scale)*W,p[2]]}),L=SM?P.map(p=>[SM/2+V.dot(p,LX)*SS,SM/2+(V.dot(p,LY)+.35)*SS,V.dot(p,LK)]):null
  const kill=m.mat.kill,uv=m.UV,T=m.T
  for(const[a,b,c]of m.F){const A=S[a],Bb=S[b],C=S[c],ar=(Bb[0]-A[0])*(C[1]-A[1])-(Bb[1]-A[1])*(C[0]-A[0])
   if(Math.abs(ar)>1e-7){const x0=Math.max(0,Math.ceil(Math.min(A[0],Bb[0],C[0])-.5)),x1=Math.min(W-1,Math.floor(Math.max(A[0],Bb[0],C[0])-.5)),y0=Math.max(0,Math.ceil(Math.min(A[1],Bb[1],C[1])-.5)),y1=Math.min(W-1,Math.floor(Math.max(A[1],Bb[1],C[1])-.5))
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5,py=y+.5,w1=((px-A[0])*(C[1]-A[1])-(py-A[1])*(C[0]-A[0]))/ar,w2=((Bb[0]-A[0])*(py-A[1])-(Bb[1]-A[1])*(px-A[0]))/ar,w0=1-w1-w2
     if(w0<-1e-5||w1<-1e-5||w2<-1e-5)continue;const z=w0*A[2]+w1*Bb[2]+w2*C[2],i=y*W+x,zz=z+(m.mat.bias||0);if(zz<=Z[i])continue
     const u=uv?w0*uv[a][0]+w1*uv[b][0]+w2*uv[c][0]:0,v=uv?w0*uv[a][1]+w1*uv[b][1]+w2*uv[c][1]:0,p=m.P,o0=w0*p[a][0]+w1*p[b][0]+w2*p[c][0],o1=w0*p[a][1]+w1*p[b][1]+w2*p[c][1],o2=w0*p[a][2]+w1*p[b][2]+w2*p[c][2]
     if(kill&&kill(u,v,o0,o1,o2))continue
     Z[i]=zz;M[i]=mi+1;const k=i*11;B[k]=o0;B[k+1]=o1;B[k+2]=o2;for(let d=0;d<3;d++)B[k+3+d]=w0*Nn[a][d]+w1*Nn[b][d]+w2*Nn[c][d];B[k+6]=u;B[k+7]=v;if(T)for(let d=0;d<3;d++)B[k+8+d]=w0*T[a][d]+w1*T[b][d]+w2*T[c][d]}}
   if(SM&&!m.mat.noShadow){const A=L[a],D=L[b],C=L[c],ar=(D[0]-A[0])*(C[1]-A[1])-(D[1]-A[1])*(C[0]-A[0]);if(Math.abs(ar)<1e-7)continue
    const x0=Math.max(0,Math.ceil(Math.min(A[0],D[0],C[0])-.5)),x1=Math.min(SM-1,Math.floor(Math.max(A[0],D[0],C[0])-.5)),y0=Math.max(0,Math.ceil(Math.min(A[1],D[1],C[1])-.5)),y1=Math.min(SM-1,Math.floor(Math.max(A[1],D[1],C[1])-.5))
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5,py=y+.5,w1=((px-A[0])*(C[1]-A[1])-(py-A[1])*(C[0]-A[0]))/ar,w2=((D[0]-A[0])*(py-A[1])-(D[1]-A[1])*(px-A[0]))/ar,w0=1-w1-w2;if(w0<0||w1<0||w2<0)continue;const z=w0*A[2]+w1*D[2]+w2*C[2],i=y*SM+x;if(z>SZ[i])SZ[i]=z}}}})
 const col=new Float32Array(N*3),AO=[];for(let i=0;i<14;i++){const a=i*2.4,r=Math.sqrt((i+.5)/14);AO.push([Math.cos(a)*r,Math.sin(a)*r])}
 const aoR=.17*scale*W
 for(let y=0;y<W;y++)for(let x=0;x<W;x++){const i=y*W+x,mi=M[i];if(!mi)continue
  const m=meshes[mi-1].mat,k=i*11,p=[B[k],B[k+1],B[k+2]],u=B[k+6],v=B[k+7];let n=V.norm([B[k+3],B[k+4],B[k+5]]);if(n[2]<0&&!m.solid)n=V.mul(n,-1)
  const vp=R(p);let s={c:m.color,spec:.1,gloss:20,rough:0}
  if(m.tex)s=m.tex(p,u,v,n,s,[B[k+3],B[k+4],B[k+5]])
  if(m.bump){const e=m.eps||.006,h=m.bump(p,u,v),gx=(m.bump([p[0]+e,p[1],p[2]],u,v)-h)/e,gy=(m.bump([p[0],p[1]+e,p[2]],u,v)-h)/e,gz=(m.bump([p[0],p[1],p[2]+e],u,v)-h)/e,g=R([gx,gy,gz]);n=V.norm(V.sub(n,g))}
  let ao=1;{let oc=0;const rot=PT[(x*31+y*57)&4095]*6.28,c=Math.cos(rot),d=Math.sin(rot);for(const[ax,ay]of AO){const sx=Math.round(x+(ax*c-ay*d)*aoR),sy=Math.round(y+(ax*d+ay*c)*aoR);if(sx<0||sy<0||sx>=W||sy>=W)continue;const zz=Z[sy*W+sx];if(zz<-1e8)continue;const dz=zz-Z[i],ex=(sx-x)/(scale*W),ey=-(sy-y)/(scale*W),l=Math.hypot(ex,ey,dz)+1e-4,dt=(ex*n[0]+ey*n[1]+dz*n[2])/l;if(dt>.12)oc+=(dt-.12)*Math.max(0,1-l/.45)}ao=Math.max(.12,1-oc/14*2.6)}
  let sh=1;if(SM){const q=V.add(vp,V.mul(n,.025)),lx=SM/2+V.dot(q,LX)*SS,ly=SM/2+(V.dot(q,LY)+.35)*SS,lz=V.dot(q,LK)+.018;let lit=0;const rot=PT[(x*17+y*91)&4095]*6.28,c=Math.cos(rot),d=Math.sin(rot);for(let j=0;j<9;j++){const[ax,ay]=AO[j+3],sx=Math.floor(lx+(ax*c-ay*d)*4),sy=Math.floor(ly+(ax*d+ay*c)*4);if(sx<0||sy<0||sx>=SM||sy>=SM||SZ[sy*SM+sx]<lz)lit++}sh=lit/9}
  const nk=V.dot(n,LK),nf=Math.max(0,V.dot(n,LF)),fr=(1-Math.max(0,n[2]))**3,nr=Math.max(0,V.dot(n,LR)),C=s.c,out=[0,0,0]
  if(s.emit){out[0]=C[0]*s.emit;out[1]=C[1]*s.emit;out[2]=C[2]*s.emit}
  const AM=[.20,.215,.29],KY=[1.92,1.70,1.45],FL=[.30,.36,.52],RM=[.55,.75,1.15]
  let spec=0;if(m.hair){const t=V.norm(R([B[k+8],B[k+9],B[k+10]])),sh1=s.shift||0,t1=V.norm(V.add(t,V.mul(n,sh1))),th=V.dot(t1,HV);spec=Math.sqrt(Math.max(0,1-th*th))**s.gloss*s.spec*ss(-.2,.5,nk)}else spec=Math.max(0,V.dot(n,HV))**s.gloss*s.spec
  for(let d=0;d<3;d++){const wr=m.skin?[.34,.13,.08][d]:m.hair?.25:.04,df=Math.max(0,(nk+wr)/(1+wr)),shd=m.skin?sh**[.62,1,1.15][d]:sh
   out[d]+=C[d]*(AM[d]*ao*(.75+.35*n[1])+KY[d]*df*shd*(.45+.55*ao)/1.15+FL[d]*nf*ao)+spec*KY[d]*sh*(m.hair?.10+C[d]*2.6:1)+(RM[d]*(nr**1.5*.30+fr*nr*.9))*ao*(.10+C[d])*(m.hair?.7:1)}
  if(dbg){const q=dbg==='ao'?ao:sh;out[0]=out[1]=out[2]=q*.4}
  col[i*3]=out[0];col[i*3+1]=out[1];col[i*3+2]=out[2]}
 const O=new Uint8ClampedArray(size*size*4),G=hex(bg),tone=x=>{x=Math.max(0,x)*1.06;return((x*(2.2*x+.12))/(x*(2.1*x+.62)+.10))**(1/2.2)}
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const bgk=Math.min(1,Math.hypot(x/size-.42,y/size-.40)*1.3),b=mix(G,[.035,.035,.05],bgk);let r=0,g=0,bl=0,n=0
  const y0=Math.floor(y*q),y1=Math.max(y0+1,Math.floor((y+1)*q)),x0=Math.floor(x*q),x1=Math.max(x0+1,Math.floor((x+1)*q))
  for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){const k=j*W+i;n++;if(M[k]){r+=tone(col[k*3]);g+=tone(col[k*3+1]);bl+=tone(col[k*3+2])}else{r+=b[0];g+=b[1];bl+=b[2]}}
  const o=(y*size+x)*4;O[o]=r/n*255;O[o+1]=g/n*255;O[o+2]=bl/n*255;O[o+3]=255}
 return O}
