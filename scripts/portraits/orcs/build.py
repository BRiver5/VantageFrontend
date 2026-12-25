"""Лицо орка целиком: контуры → упругая плёнка → свод черепа → мягкие швы → ноздри → складки"""
import numpy as np
import relief as R, contours as K, others as O, wrinkles as WR
from marks import WOMEN
def full(d,ball):
    o={}
    for k,l in d.items():
        q=[]
        for p in l:
            x,y,z=(p if len(p)==3 else p[2:])
            if z is K.BALL: c,r=ball;z=c[2]+np.sqrt(max((r+.012)**2-(x-c[0])**2-(y-c[1])**2,1e-4))
            q.append((x,y,z))
        o[k]=q
    return o
def LAY(): return layout()
def layout(): return R.Relief({k:(v[0],[p[:2] for p in v[1]]) for k,v in K.CH.items()},{k:[p[:2] for p in v] for k,v in K.CHP.items()})
def soften(P,n=2,k=.5):
    """Рёбра чуть скруглить: у живой кожи нет бритвенных граней. У оси — зеркально"""
    w=((R.V[:,None]>6.1)&(R.V[:,None]<7.6)&(R.U[None]<.62)).astype(float)
    for _ in range(n):
        L=np.concatenate([P[:,1:2]*[-1,1,1],P,P[:,-1:]],1);A=(L[:,:-2]+L[:,2:])/2;Q=np.concatenate([P[:1],P,P[-1:]]);B=(Q[:-2]+Q[2:])/2;P=P+((A+B)/2-P)*(w*k)[...,None];P[:,0,0]=0
    return P
def dome(P,v0=7.84):
    """Темя: от верхней линии к макушке по гладкой дуге, без гребня и конуса"""
    j=int(np.argmin(abs(R.V-v0)));Q=P.copy();a=P[j];m=(P[j]-P[j-3])/(R.V[j]-R.V[j-3]);H=max(P[-1,:,1].max()-.06,P[j,:,1].max()+.06);c=np.array([0,H,-.10]);t=((R.V[j:]-R.V[j])/(R.V[-1]-R.V[j]))[:,None,None]
    d=np.linalg.norm(c-a,axis=1)[:,None];m=m/np.maximum(np.linalg.norm(m,axis=1),1e-6)[:,None]*d*1.35;e=(c-a)*[1,0,1];e=e/np.maximum(np.linalg.norm(e,axis=1),1e-6)[:,None]*d*1.6
    Q[j:]=(2*t**3-3*t**2+1)*a+(t**3-2*t**2+t)*m+(3*t**2-2*t**3)*c+(t**3-t**2)*e;Q[:,0,0]=0;return Q
def vault(P):
    """Свод черепа: темя и затылок ложатся на эллипсоид, лоб почти не трогаем"""
    s=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));x,y,z=P[...,0],P[...,1],P[...,2];m=(y>7.3)&(y<7.55);c=np.array([0,7.33,.02]);rx=x[m].max();ry=y.max()+.02-c[1];d=P-c;rz=np.where(d[...,2]>0,.93,.80)
    k=1/np.maximum(np.sqrt((d[...,0]/rx)**2+(d[...,1]/ry)**2+(d[...,2]/rz)**2),1e-6);w=np.maximum(s(7.45,7.85,y)*(1-.75*s(.55,.8,z)*s(7.95,7.75,y)),s(6.95,7.35,y)*s(.15,-.25,z))*.92
    return P*(1-w[...,None])+(c+d*k[...,None])*w[...,None]
def R_top(P):
    t=lambda a,b,x:np.clip((x-a)/(b-a),0,1);return t(7.25,7.5,R.V[:,None])*t(.30,.55,R.U[None])*(R.V[:,None]<7.99)
def seams(P,n,D):
    """Граница лба и вал носогубной складки у живых мягкие: сглаживаем вдоль линий"""
    X,Y=P[...,0],P[...,1];f=(P[...,2]>.35)
    def near(k): return WR.dist(X,Y,[(p[0],p[1]) for p in D[k]])[0]
    a=np.exp(-(np.minimum(near('hair'),near('temple'))/.09)**2)*f;m=(np.minimum(near('naso'),near('nasoU'))/.040);b=np.exp(-m**2)*f*(Y<6.98)*(.9 if n in('raider','ogre','warlord','grunt') else .45);out=np.exp(-((X-.42)/.3)**2-((Y-7.72)/.22)**2)*(P[...,2]>.2);out=np.maximum(out,R_top(P));tr=n in O.TRACED
    if tr: out=np.maximum(out,1.25*np.exp(-(((X-.48)/.24)**2+((Y-7.74)/.24)**2)**2))
    for k in range(90 if tr else 34):
        if k==34: a=a*0
        w=np.maximum(np.maximum(a,out*.8)*.8,b*(k<10)*.7);L=np.concatenate([P[:,1:2]*[-1,1,1],P,P[:,-1:]],1);A=(L[:,:-2]+L[:,2:])/2;Q=np.concatenate([P[:1],P,P[-1:]]);B=(Q[:-2]+Q[2:])/2;P=P+((A+B)/2-P)*w[...,None];P[:,0,0]=0
    return P
def line(k,x):
    p=np.array([q[:2] for q in K.CH[k][1]],float);p=R.spline(p,np.linspace(0,len(p)-1,200));return np.interp(x,p[:,0],p[:,1],left=9.,right=9.)
def lids(P,eye):
    """Кожа вокруг глаза не проваливается в глазное яблоко"""
    c=np.array(eye[0]);r=eye[1]+.013;lo,hi=line('lidL',R.U),line('lidU',R.U);op=(R.V[:,None]>lo[None]+.002)&(R.V[:,None]<hi[None]-.002)&(lo[None]<9);d=P-c;l=np.linalg.norm(d,axis=-1);m=(l<r)&(d[...,2]>-.2*r)&~op;return np.where(m[...,None],c+d*(r/np.maximum(l,1e-6))[...,None],P)
def swell(P,l):
    """Мясо и кость под кожей: бугор по раскладке (u, v, полуширина, полувысота, высота)"""
    if not l: return P
    N=R.normals(P);h=sum(a*np.exp(-((R.U[None]-u)/w)**2-((R.V[:,None]-v)/t)**2)+(a*np.exp(-((R.U[None]+u)/w)**2-((R.V[:,None]-v)/t)**2) if u>0 else 0) for u,v,w,t,a in l);return P+N*h[...,None]
def sculpt(S,n): return sculpt_of(S,n,O.skull(n),O.EYE[n])
def sculpt_of(S,n,d,eye):
    F=S.solve(full(d,eye));P=vault(dome(seams(soften(untangle(F) if n in WOMEN else F),n,full(d,eye))));P=region(P,WR.SOFT.get(n,[])+[(.13,6.42 if n!='fighter' else 6.1,.16,.17,6)]);P=lids(swell(P,WR.MASS.get(n)),eye);return WR.nostrils(P,n) if n in WR.NOSTRIL else P
def untangle(P):
    """Там, где плёнка сложилась гармошкой (щека под глазом, угол рта), клетки разводятся сглаживанием, пока все не смотрят наружу"""
    u,v=R.U[None],R.V[:,None];zone=((v>6.80)&(v<7.135)&(u>.24+.9*np.maximum(0,v-7.06)))|((v>6.36)&(v<=6.80)&(u>.412))|((v>6.36)&(v<6.44)&(u>.24));zone&=u<.95
    for k in range(260):
        N=R.normals(P);M=N.copy()
        for _ in range(6): M[1:-1,1:-1]=(M[1:-1,1:-1]*2+M[2:,1:-1]+M[:-2,1:-1]+M[1:-1,2:]+M[1:-1,:-2])/6
        bad=(((N*M).sum(-1)<.75*np.linalg.norm(M,axis=-1))|(np.linalg.norm(M,axis=-1)<.8)|(N[...,2]*P[...,2]+N[...,0]*P[...,0]<0))&zone
        if not bad.any(): break
        w=bad.astype(float)
        for _ in range(3+k//20): w[1:-1,1:-1]=np.maximum.reduce([w[1:-1,1:-1],w[2:,1:-1]*.85,w[:-2,1:-1]*.85,w[1:-1,2:]*.85,w[1:-1,:-2]*.85])
        w*=zone
        for _ in range(4): A=(np.concatenate([P[:,:1],P[:,:-1]],1)+np.concatenate([P[:,1:],P[:,-1:]],1))/2;B=(np.concatenate([P[:1],P[:-1]])+np.concatenate([P[1:],P[-1:]]))/2;P=P+((A+B)/2-P)*(w*.7)[...,None]
    return P
def region(P,l):
    for x,y,a,b,n,*z0 in l:
        w=np.exp(-(((P[...,0]-x)/a)**2+((P[...,1]-y)/b)**2)**2)*(P[...,2]>(z0[0] if z0 else .4))
        for _ in range(n):
            L=np.concatenate([P[:,1:2]*[-1,1,1],P,P[:,-1:]],1);A=(L[:,:-2]+L[:,2:])/2;Q=np.concatenate([P[:1],P,P[-1:]]);B=(Q[:-2]+Q[2:])/2;P=P+((A+B)/2-P)*(w*.6)[...,None];P[:,0,0]=0
    return P
def build(S,n): return WR.apply(sculpt(S,n),n)
