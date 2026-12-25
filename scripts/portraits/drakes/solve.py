"""Обводка образца → точки в объёме: камера и форма ищутся вместе, форма — морда-основа плюс плавное смещение (как у орков, ../orcs/solve.py)"""
import json,os,sys,numpy as np
from scipy.optimize import least_squares
import contours as K
from marks import M
B0=K.BALL;CEN=np.array([0,7.18,.75]);SKIP=('inU','inL','lipL');HERE=os.path.dirname(os.path.abspath(__file__))
def rot(y,p,r):
    cy,sy,cp,sp,cr,sr=np.cos(y),np.sin(y),np.cos(p),np.sin(p),np.cos(r),np.sin(r);return np.array([[cr,-sr,0],[sr,cr,0],[0,0,1]])@np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
def flat(d,ball):
    keys=[k for k in d if k not in SKIP];P=[];ix={};c,r=ball
    for k in keys:
        for i,p in enumerate(d[k]):
            x,y,z=(p if len(p)==3 else p[2:]);z=c[2]+np.sqrt(max((r+.012)**2-(x-c[0])**2-(y-c[1])**2,1e-4)) if z is B0 else z;ix[k,i]=len(P);P.append((x,y,z))
    return keys,np.array(P,float),ix
def solve(n,log=True):
    m=M[n];d=K.base();ball=K.EYE;keys,P,ix=flat(d,ball);cam0=np.array(m['cam'],float);near=-np.sign(cam0[3]);N=len(P);A=[];Y=[];sg=[];w=[];lab=[]
    for side,s in(('near',near),('far',-near)):
        for k,l in m[side].items():
            for i,q in enumerate(l):
                if q is None: continue
                A.append(ix[k,i]);Y.append(q);sg.append(s);lab.append(side[0]+' '+k);o=(.05 if k=='side' else .012 if k in('jaw','browTop','jawG') else .006) if side=='near' else .06 if k in('side','jaw') else .012;w.append([1/(max(o,.03) if P[ix[k,i]][0]==0 else o),1/o])
    A=np.array(A);Y=np.array(Y,float);sg=np.array(sg);w=np.array(w);px=max(1.,1.2/cam0[2]/.006);w=w/px # мелкий образец — точки грубее
    D=np.linalg.norm(P[:,None]-P[None],axis=2);sc=np.clip(P[:,0]/.10,0,1);L=[]
    for c,(big,small) in enumerate(((.16,.045),(.18,.045),(.13,.030))):
        C=big**2*np.exp(-(D/.55)**2)+small**2*np.exp(-(D/.14)**2)+np.eye(N)*(.004 if c<2 else .002)**2
        if c==0: C=C*np.outer(sc,sc)+np.eye(N)*1e-10
        L.append(np.linalg.cholesky(C+np.eye(N)*1e-10))
    S=np.stack([sg,np.ones(len(A)),np.ones(len(A))],1);lim=np.array([25,25,cam0[2]*.06,.12,.14,.06])*np.array([cam0[2]/300]*2+[1]*4)*(1-.75*m.get('hold',0)*np.array([0,0,1,1,.6,1]))
    def rigid(u): c=cam0+u*lim;T=(P[A]*S-CEN)@rot(*c[3:]).T;return np.concatenate([np.stack([c[0]+T[:,0]*c[2]-Y[:,0],c[1]-T[:,1]*c[2]-Y[:,1]],1).ravel()/c[2]/.12,u*2])
    cam0=cam0+least_squares(rigid,np.zeros(6),loss='soft_l1').x*lim;cs=np.array([cam0[2]*.03]*2+[cam0[2]*.02,.05,.06,.03])*(1-.75*m.get('hold',0)*np.array([0,0,1,1,.6,1]));lid=[ix[k,i] for k in('lidU','lidL') for i in range(5)];ex=P[lid,0].mean()
    def unpack(v): W=v[6:].reshape(3,N);return cam0+v[:6]*cs,P+np.stack([L[c]@W[c] for c in range(3)],1)
    def res(v):
        cam,Q=unpack(v);T=(Q[A]*S-CEN)@rot(*cam[3:]).T;e=np.stack([cam[0]+T[:,0]*cam[2]-Y[:,0],cam[1]-T[:,1]*cam[2]-Y[:,1]],1)/cam[2]*w;return np.concatenate([e.ravel(),v,[(Q[lid,0].mean()-ex)/.04]])
    def jac(v):
        cam,Q=unpack(v);Rm=rot(*cam[3:]);J=np.zeros((2*len(A)+len(v)+1,len(v)));f0=res(v)[:2*len(A)]
        for i in range(6): h=v.copy();h[i]+=1e-5;J[:2*len(A),i]=(res(h)[:2*len(A)]-f0)/1e-5
        for c in range(3): g=L[c][A]*S[:,c:c+1];J[0:2*len(A):2,6+c*N:6+(c+1)*N]=g*Rm[0,c]*w[:,:1];J[1:2*len(A):2,6+c*N:6+(c+1)*N]=-g*Rm[1,c]*w[:,1:]
        J[2*len(A):-1]=np.eye(len(v));J[-1,6:6+N]=L[0][lid].mean(0)/.04;return J
    r=least_squares(res,np.zeros(6+3*N),jac=jac,method='trf',max_nfev=40);cam,Q=unpack(r.x);er=np.hypot(*(r.fun[:2*len(A)].reshape(-1,2)/w*cam[2]).T);bad=sorted({(round(float(q),1),k) for q,k in zip(er,lab)},reverse=True)[:6]
    out={k:[list(map(float,Q[ix[k,i]])) for i in range(len(d[k]))] for k in keys};finish(out,m,cam,ball,P,ix)
    if log: print(n,'камера',np.round(cam,2),'ошибка px',er.mean().round(2),er.max().round(1),'смещение',np.abs(Q-P).mean(0).round(3),'глаз',np.round(out['eye'],3),bad)
    return out,cam
def finish(out,m,cam,ball,P,ix):
    """Чего на образце не видно: темя по силуэту, рот внутри, глаз под веками"""
    if m.get('sky'): # макушка на той же высоте, что на образце
        Rm=rot(*cam[3:]);up=('crown','top','back','hind','dome','temp');hy=lambda y:max((((np.array([p[0]*g,y(p[1]),p[2]])-CEN)@Rm.T)[1] for k in up for p in out[k] for g in(1,-1)));want=(cam[1]-m['sky'])/cam[2];k0=1.;y0=7.50;f=lambda y:y0+(y-y0)*k0 if y>y0 else y
        for _ in range(12): k0*=(want-hy(lambda y:y0))/(hy(f)-hy(lambda y:y0))
        k0=float(np.clip(k0,.8,1.35))
        for k in up: out[k]=[[x,f(y),z] for x,y,z in out[k]]
    # бок шире всего, что на него выходит: иначе край брови торчит ухом
    rx=m.get('rx',.72);out['side']=[[max(x,rx-(.05,.01,0,0,0,.01)[i]),y,z] if i<6 else [x,y,z] for i,(x,y,z) in enumerate(out['side'])];sx=max(p[0] for p in out['side'][:4])
    for k,g in(('rim',.045),('browTop',.05),('under',.09),('bagC',.07),('cheekR',.03),('cheekV',.035),('dome',.02),('bag',.09)):
        e=max(p[0] for p in out[k]);q=sx-g
        if e>q: out[k]=[[x if x<.35 else .35+(x-.35)*(q-.35)/(e-.35),y,z] for x,y,z in out[k]]
    a=out['lipU'];e=a[6];s=.13;out['lipL']=[[x,y-.010,z-.040] for x,y,z in a[:6]]+[e];out['inU']=[[x*.99,y+.004,z-s*(1-.5*(i==5))] for i,(x,y,z) in enumerate(a[:6])]+[e];out['inL']=[[x*.99,y-.006,z-s*(1-.5*(i==5))-.015] for i,(x,y,z) in enumerate(a[:6])]+[e]
    # глаз хоть немного открыт: на мелком образце веки сходятся в линию
    g=np.array([0,.8,1,.8,0]);gap=out['lidU'][2][1]-out['lidL'][2][1];ad=max(0,m.get('gap',.078)-gap)/2;out['lidU']=[[x,y+ad*k,z] for (x,y,z),k in zip(out['lidU'],g)];out['lidL']=[[x,y-ad*k,z] for (x,y,z),k in zip(out['lidL'],g)]
    lu=np.array(out['lidU']);ll=np.array(out['lidL']);bu,bl=(np.array([P[ix[k,i]] for i in range(5)]) for k in('lidU','lidL'));wd=lambda q:np.ptp(q[:,0]);rr=ball[1]*np.clip(wd(lu)/wd(bu),.62,1.25);q=np.concatenate([lu,ll]);ex=(q[:,0].min()+q[:,0].max())/2;ey=(lu[2,1]+ll[2,1])/2;rr=max(rr,np.ptp(q[:,0])/2/.84);rise=lambda a:np.sqrt(np.maximum((rr+.012)**2-(a[:,0]-ex)**2-(a[:,1]-ey)**2,1e-4));cz=float((q[:,2]-rise(q)).mean())
    for k,a in(('lidU',lu),('lidL',ll)): out[k]=[[float(x),float(y),float(cz+h)] for (x,y,_),h in zip(a,rise(a))]
    out['eye']=[float(ex),float(ey),cz,float(rr)]
def save(n):
    out,cam=solve(n);return n,dict(d={k:[[round(v,4) for v in p] for p in l] for k,l in out.items() if k!='eye'},eye=[round(v,4) for v in out['eye']],cam=[round(float(v),4) for v in cam])
def load(): return json.load(open(os.path.join(HERE,'solved.json')))
if __name__=='__main__':
    import multiprocessing as mp;F=os.path.join(HERE,'solved.json');J=json.load(open(F)) if os.path.exists(F) else {}
    with mp.get_context('spawn').Pool(4) as pool: J.update(pool.map(save,sys.argv[1:] or list(M)))
    open(F,'w').write('{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(J[k],separators=(',',':')) for k in M if k in J)+'\n}\n')
