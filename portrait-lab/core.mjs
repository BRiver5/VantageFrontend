/** Лоу-поли рендер: треугольники → z-буфер → плоский цвет. Без зависимостей. */
export const V={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,k)=>[a[0]*k,a[1]*k,a[2]*k],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>Math.hypot(...a),norm:a=>{const l=Math.hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l]},lerp:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]}
export function rnd(seed){let s=seed>>>0||1;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
export const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)
export const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
/** Выпуклая оболочка направлений = триангуляция звёздной поверхности */
export function hull(pts){
 const n=pts.length,P=pts;let faces=[];const vis=(f,p)=>V.dot(f.n,V.sub(p,P[f.v[0]]))>1e-9
 const mk=(a,b,c)=>({v:[a,b,c],n:V.norm(V.cross(V.sub(P[b],P[a]),V.sub(P[c],P[a])))})
 let i1=1,i2=2,i3=3;while(V.len(V.cross(V.sub(P[i1],P[0]),V.sub(P[i2],P[0])))<1e-3)i2++
 i3=i2+1;const f0=mk(0,i1,i2);while(Math.abs(V.dot(f0.n,V.sub(P[i3],P[0])))<1e-2)i3++
 const add=(a,b,c,o)=>{let f=mk(a,b,c);if(vis(f,P[o]))f=mk(a,c,b);faces.push(f)}
 add(0,i1,i2,i3);add(0,i1,i3,i2);add(0,i2,i3,i1);add(i1,i2,i3,0)
 for(let i=0;i<n;i++){if([0,i1,i2,i3].includes(i))continue
  const seen=faces.filter(f=>vis(f,P[i]));if(!seen.length)continue
  const e=new Map();for(const f of seen)for(let k=0;k<3;k++){const a=f.v[k],b=f.v[(k+1)%3];if(e.has(b+','+a))e.delete(b+','+a);else e.set(a+','+b,[a,b])}
  faces=faces.filter(f=>!seen.includes(f));for(const[a,b]of e.values())faces.push(mk(a,b,i))}
 return faces.map(f=>f.v)}
const LK=V.norm([-.55,.62,.75]),LR=V.norm([.9,.25,-.55]),LF=V.norm([.6,-.1,.6])
/** tris: {p:[a,b,c], c:[r,g,b], flat?, emit?} */
export function render(tris,{size=480,ss=2,yaw=-.42,pitch=.05,scale=.3,cy=-.22,bg=null}={}){
 const W=size*ss,Z=new Float32Array(W*W).fill(-1e9),C=new Float32Array(W*W*3),A=new Uint8Array(W*W)
 const cY=Math.cos(yaw),sY=Math.sin(yaw),cP=Math.cos(pitch),sP=Math.sin(pitch)
 const R=p=>{const x=p[0]*cY+p[2]*sY,z=-p[0]*sY+p[2]*cY;return[x,p[1]*cP-z*sP,p[1]*sP+z*cP]}
 const cam=7
 for(const t of tris){const q=t.p.map(R);let n=V.norm(V.cross(V.sub(q[1],q[0]),V.sub(q[2],q[0])));if(n[2]<0){if(t.one)continue;n=V.mul(n,-1)}
  let c=t.c;if(!t.emit){const k=Math.max(0,V.dot(n,LK)),f=Math.max(0,V.dot(n,LF)),r=Math.max(0,V.dot(n,LR))
   const l=.30+.86*k+.16*f;const sh=mix([.62,.66,.95],[1.0,.98,.94],Math.min(1,k*1.5+.1));c=c.map((x,i)=>x*l*sh[i]+[.32,.42,.62][i]*r*r*.55*(.35+x))}
  const s=q.map(p=>{const k=cam/(cam-p[2]);return[(.5+p[0]*k*scale)*W,(.5-(p[1]-cy)*k*scale)*W,p[2]+(t.bias||0)]})
  const[a,b,d]=s,ar=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]);if(Math.abs(ar)<1e-6)continue
  const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],d[0]))),x1=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],d[0]))),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],d[1]))),y1=Math.min(W-1,Math.ceil(Math.max(a[1],b[1],d[1])))
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5,py=y+.5
   const w1=((px-a[0])*(d[1]-a[1])-(py-a[1])*(d[0]-a[0]))/ar,w2=((b[0]-a[0])*(py-a[1])-(b[1]-a[1])*(px-a[0]))/ar,w0=1-w1-w2
   if(w0<-1e-4||w1<-1e-4||w2<-1e-4)continue
   const z=w0*a[2]+w1*b[2]+w2*d[2],i=y*W+x;if(z>Z[i]){Z[i]=z;A[i]=1;C[i*3]=c[0];C[i*3+1]=c[1];C[i*3+2]=c[2]}}}
 const out=new Uint8ClampedArray(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){let r=0,g=0,b=0,a=0
  for(let j=0;j<ss;j++)for(let i=0;i<ss;i++){const k=(y*ss+j)*W+x*ss+i;if(A[k]){r+=Math.min(1,C[k*3]);g+=Math.min(1,C[k*3+1]);b+=Math.min(1,C[k*3+2]);a++}}
  const o=(y*size+x)*4,N=ss*ss;if(bg){const d=Math.hypot(x/size-.5,y/size-.42)*1.35,B=mix(bg,[.035,.035,.05],Math.min(1,d));out[o]=(r+B[0]*(N-a))/N*255;out[o+1]=(g+B[1]*(N-a))/N*255;out[o+2]=(b+B[2]*(N-a))/N*255;out[o+3]=255}
  else if(a){out[o]=r/a*255;out[o+1]=g/a*255;out[o+2]=b/a*255;out[o+3]=a/N*255}}
 return out}
