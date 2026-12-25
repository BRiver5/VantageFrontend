"""Лицо орка целиком: контуры → упругая плёнка → свод черепа → мягкие швы → ноздри → складки"""
import numpy as np
import relief as R, contours as K, others as O, wrinkles as WR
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
def layout(): return R.Relief({k:(v[0],[p[:2] for p in v[1]]) for k,v in K.CH.items()},{k:[p[:2] for p in v] for k,v in K.CHP.items()})
def soften(P,n=2,k=.5):
    """Рёбра чуть скруглить: у живой кожи нет бритвенных граней. У оси — зеркально"""
    w=((R.V[:,None]>6.1)&(R.V[:,None]<7.6)&(R.U[None]<.62)).astype(float)
    for _ in range(n):
        L=np.concatenate([P[:,1:2]*[-1,1,1],P,P[:,-1:]],1);A=(L[:,:-2]+L[:,2:])/2;Q=np.concatenate([P[:1],P,P[-1:]]);B=(Q[:-2]+Q[2:])/2;P=P+((A+B)/2-P)*(w*k)[...,None];P[:,0,0]=0
    return P
def dome(P,v0=7.84):
    """Темя: от верхней линии к макушке по гладкой дуге, без гребня и конуса"""
    j=int(np.argmin(abs(R.V-v0)));Q=P.copy();a=P[j];m=(P[j]-P[j-3])/(R.V[j]-R.V[j-3]);H=P[-1,:,1].max()-.06;c=np.array([0,H,-.10]);t=((R.V[j:]-R.V[j])/(R.V[-1]-R.V[j]))[:,None,None]
    d=np.linalg.norm(c-a,axis=1)[:,None];m=m/np.maximum(np.linalg.norm(m,axis=1),1e-6)[:,None]*d*1.35;e=(c-a)*[1,0,1];e=e/np.maximum(np.linalg.norm(e,axis=1),1e-6)[:,None]*d*1.6
    Q[j:]=(2*t**3-3*t**2+1)*a+(t**3-2*t**2+t)*m+(3*t**2-2*t**3)*c+(t**3-t**2)*e;Q[:,0,0]=0;return Q
def vault(P):
    """Свод черепа: темя и затылок ложатся на эллипсоид, лоб почти не трогаем"""
    s=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));x,y,z=P[...,0],P[...,1],P[...,2];m=(y>7.3)&(y<7.55);c=np.array([0,7.33,.02]);rx=x[m].max();ry=y.max()+.02-c[1];d=P-c;rz=np.where(d[...,2]>0,.93,.80)
    k=1/np.maximum(np.sqrt((d[...,0]/rx)**2+(d[...,1]/ry)**2+(d[...,2]/rz)**2),1e-6);w=np.maximum(s(7.45,7.85,y)*(1-.75*s(.55,.8,z)*s(7.95,7.75,y)),s(6.95,7.35,y)*s(.15,-.25,z))*.92
    return P*(1-w[...,None])+(c+d*k[...,None])*w[...,None]
def R_top(P):
    t=lambda a,b,x:np.clip((x-a)/(b-a),0,1);return t(7.25,7.5,R.V[:,None])*t(.30,.55,R.U[None])*(R.V[:,None]<7.99)
def seams(P,n):
    """Граница лба и вал носогубной складки у живых мягкие: сглаживаем вдоль линий"""
    D=O.skull(n);X,Y=P[...,0],P[...,1];f=(P[...,2]>.35)
    def near(k): return WR.dist(X,Y,[(p[0],p[1]) for p in full(D,O.EYE[n])[k]])[0]
    a=np.exp(-(np.minimum(near('hair'),near('temple'))/.09)**2)*f;m=(np.minimum(near('naso'),near('nasoU'))/.040);b=np.exp(-m**2)*f*(Y<6.98)*(.9 if n in('raider','ogre','warlord','grunt') else .45);out=np.exp(-((X-.42)/.3)**2-((Y-7.72)/.22)**2)*(P[...,2]>.2);out=np.maximum(out,R_top(P))
    for k in range(34):
        w=np.maximum(np.maximum(a,out*.8)*.8,b*(k<10)*.7);L=np.concatenate([P[:,1:2]*[-1,1,1],P,P[:,-1:]],1);A=(L[:,:-2]+L[:,2:])/2;Q=np.concatenate([P[:1],P,P[-1:]]);B=(Q[:-2]+Q[2:])/2;P=P+((A+B)/2-P)*w[...,None];P[:,0,0]=0
    return P
def sculpt(S,n):
    P=vault(dome(seams(soften(S.solve(full(O.skull(n),O.EYE[n]))),n)));P=region(P,WR.SOFT[n]+[(.13,6.42 if n!='fighter' else 6.1,.16,.17,6)]);return WR.nostrils(P,n)
def region(P,l):
    for x,y,a,b,n in l:
        w=np.exp(-(((P[...,0]-x)/a)**2+((P[...,1]-y)/b)**2)**2)*(P[...,2]>.4)
        for _ in range(n):
            L=np.concatenate([P[:,1:2]*[-1,1,1],P,P[:,-1:]],1);A=(L[:,:-2]+L[:,2:])/2;Q=np.concatenate([P[:1],P,P[-1:]]);B=(Q[:-2]+Q[2:])/2;P=P+((A+B)/2-P)*(w*.6)[...,None];P[:,0,0]=0
    return P
def build(S,n): return WR.apply(sculpt(S,n),n)
