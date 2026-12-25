"""Обводка образца → точки в объёме. Камера и форма ищутся вместе: форма — лицо-основа плюс плавное смещение, видимые точки ложатся на обводку, скрытые едут следом"""
import sys,numpy as np
from scipy.optimize import least_squares
import others as O,contours as K
from marks import M
from relief import normals
B0=K.BALL;CEN=np.array([0,7.18,.75]);SKIP=('inU','inL')
def rot(y,p,r):
    cy,sy,cp,sp,cr,sr=np.cos(y),np.sin(y),np.cos(p),np.sin(p),np.cos(r),np.sin(r);return np.array([[cr,-sr,0],[sr,cr,0],[0,0,1]])@np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
def flat(d,ball):
    keys=[k for k in d if k not in SKIP];P=[];ix={};c,r=ball
    for k in keys:
        for i,p in enumerate(d[k]):
            x,y,z=(p if len(p)==3 else p[2:]);z=c[2]+np.sqrt(max((r+.012)**2-(x-c[0])**2-(y-c[1])**2,1e-4)) if z is B0 else z;ix[k,i]=len(P);P.append((x,y,z))
    return keys,np.array(P,float),ix
def solve(n,log=True):
    m=M[n];b=m['base'];d=O.skull(b);ball=O.EYE[b];keys,P,ix=flat(d,ball);cam0=np.array(m['cam'],float);cam0[2]=(m['near']['jaw'][0][1]-m['sky'])/m.get('tall',2.2);near=-np.sign(cam0[3]);N=len(P)
    lab=[];A=[];Y=[];sg=[];w=[] # вес по x и по y: ось лица на живом снимке гуляет, силуэт — не та же линия, что на сетке
    for side,s in(('near',near),('far',-near)):
        for k,l in m[side].items():
            for i,q in enumerate(l):
                if q is None: continue
                A.append(ix[k,i]);Y.append(q[:2]);sg.append(s);lab.append(side[0]+' '+k);o=(.09 if k=='side' else .012 if k=='jaw' else .006) if side=='near' else .10 if k in('side','jaw') else .02;w.append([1/(max(o,.045 if abs(cam0[3])<.4 else .010) if P[ix[k,i]][0]==0 else o),1/o])
    A=np.array(A);Y=np.array(Y,float);sg=np.array(sg);w=np.array(w)
    D=np.linalg.norm(P[:,None]-P[None],axis=2);sc=np.clip(P[:,0]/.10,0,1);L=[]
    for c,(big,small) in enumerate(((.16,.055),(.20,.060),(.11,.035))):
        C=big**2*np.exp(-(D/.55)**2)+small**2*np.exp(-(D/.12)**2)+np.eye(N)*(.004 if c<2 else .002)**2
        if c==0: C=C*np.outer(sc,sc)+np.eye(N)*1e-10
        L.append(np.linalg.cholesky(C+np.eye(N)*1e-10))
    # камера сперва по жёсткой голове, потом форма вокруг неё
    lim=np.array([25,25,cam0[2]*.02,.10,.08,.06])*np.array([cam0[2]/300]*2+[1]*4)
    def rigid(u):
        c=cam0+u*lim;R=rot(*c[3:]);T=(P[A]*np.stack([sg,np.ones(len(A)),np.ones(len(A))],1)-CEN)@R.T;return np.concatenate([np.stack([c[0]+T[:,0]*c[2]-Y[:,0],c[1]-T[:,1]*c[2]-Y[:,1]],1).ravel()/c[2]/.12,u*3])
    cam0=cam0+least_squares(rigid,np.zeros(6),loss='soft_l1').x*lim;cs=np.array([cam0[2]*.03]*2+[cam0[2]*.01,.04,.04,.03])
    lid=[ix['lidU',i] for i in range(5)]+[ix['lidL',i] for i in range(5)];ex=P[lid,0].mean()
    def unpack(v): cam=cam0+v[:6]*cs;W=v[6:].reshape(3,N);return cam,P+np.stack([L[c]@W[c] for c in range(3)],1)
    def res(v):
        cam,Q=unpack(v);R=rot(*cam[3:]);T=(Q[A]*np.stack([sg,np.ones(len(A)),np.ones(len(A))],1)-CEN)@R.T;e=np.stack([cam[0]+T[:,0]*cam[2]-Y[:,0],cam[1]-T[:,1]*cam[2]-Y[:,1]],1)/cam[2]*w;return np.concatenate([e.ravel(),v,[(Q[lid,0].mean()-ex)/.04]])
    def jac(v):
        cam,Q=unpack(v);R=rot(*cam[3:]);S=np.stack([sg,np.ones(len(A)),np.ones(len(A))],1);J=np.zeros((2*len(A)+len(v)+1,len(v)));f0=res(v)[:2*len(A)]
        for i in range(6): h=v.copy();h[i]+=1e-5;J[:2*len(A),i]=(res(h)[:2*len(A)]-f0)/1e-5
        for c in range(3):
            g=L[c][A]*S[:,c:c+1];J[0:2*len(A):2,6+c*N:6+(c+1)*N]=g*R[0,c]*w[:,:1];J[1:2*len(A):2,6+c*N:6+(c+1)*N]=-g*R[1,c]*w[:,1:]
        J[2*len(A):-1]=np.eye(len(v));J[-1,6:6+N]=L[0][lid].mean(0)/.04;return J
    r=least_squares(res,np.zeros(6+3*N),jac=jac,method='trf',max_nfev=40);cam,Q=unpack(r.x);e=r.fun[:2*len(A)].reshape(-1,2)/w*cam[2];er=np.hypot(*e.T);bad=sorted({(round(float(q)),k) for q,k in zip(er,lab)},reverse=True)[:7]
    out={k:[tuple(Q[ix[k,i]]) for i in range(len(d[k]))] for k in keys}
    for k,v in m.get('dz',{}).items(): out[k]=[(x,y,z+v) for x,y,z in out[k]]
    for k,v in m.get('sx',{}).items(): out[k]=[(x*v,y,z) for x,y,z in out[k]]
    if m['base']=='she': soft_face(out,m.get('wing',1.))
    # темя: силуэт черепа на той же высоте, что на картинке
    Rm=rot(*cam[3:]);up=[k for k in('crown','top','back','hind') if k in out];hy=lambda y:max((((np.array(q)*[g,1,1]-CEN)@Rm.T)[1] for k in up for q in [(a[0],y(a[1]),a[2]) for a in out[k]] for g in(1,-1)));want=(cam[1]-m['sky'])/cam[2]
    k0=1.;y0=7.45
    for _ in range(12): k0*=(want-hy(lambda y:y0))/(hy(lambda y:y0+(y-y0)*k0 if y>y0 else y)-hy(lambda y:y0))
    for k in up: out[k]=[(x,y0+(y-y0)*k0 if y>y0 else y,z) for x,y,z in out[k]]
    # виски шире лобной кости, лоб целиком лежит в яйце черепа — иначе он торчит козырьком
    sd=np.array(out['side']);rx=max(max(p[0] for k in('temple','browTop','rim') for p in out[k])+.05,sd[1:4,0].max(),m.get('rx',.585));sd[:4,0]=np.maximum(sd[:4,0],[rx-.05,rx-.015,rx,rx]);end=np.array(out['jaw'][5]);w=np.linspace(0,1,8)[:,None]**2;sd+=(end-sd[7])*w;out['side']=[tuple(q) for q in sd]
    top=max(q[1] for q in out['top']);cb=np.array([p if len(p)==3 else p[2:] for p in d['crown']],float);co=np.array(out['crown']);co[:,0]=cb[:,0]*rx*.80/cb[:,0].max();co[:,2]=cb[:,2]+(co[:,2]-cb[:,2]).mean();co[:,1]=top-.02-(top-7.45)*.42*(co[:,0]/rx)**2-.05*np.abs(co[:,2]-.1);out['crown']=[tuple(q) for q in co] # темя — ровный обод: провалы обводки сюда не едут
    for k in('hair','temple','foreV','fore'):
        o=[]
        for x,y,z in out[k]:
            e=np.sqrt((x/(rx*.97))**2+(max(y-7.35,0)/(top-7.35-.02))**2+(max(z,0)/1.06)**2);g=1/e if e>1 and y>7.40 else 1.;o.append((x*g,7.35+(y-7.35)*g if g<1 else y,z*g))
        out[k]=o
    # рот изнутри: губы уходят вглубь
    z=.20 if n in('roarer','brave') else .10;a,b_=out['lipU'],out['lipL'];end=tuple((np.array(a[4])+b_[4])/2);a[4]=b_[4]=end;out['inU']=[(x,y+.004,q-z*(1-.5*(i==3))) for i,(x,y,q) in enumerate(a[:4])]+[end];out['inL']=[(x,y-.004,q-z*(1-.5*(i==3))) for i,(x,y,q) in enumerate(b_[:4])]+[end]
    # глаз: центр едет за веками
    lu=np.array(out['lidU']);ll=np.array(out['lidL']);bu=np.array([P[ix['lidU',i]] for i in range(5)]);bl=np.array([P[ix['lidL',i]] for i in range(5)]);dc=(np.concatenate([lu,ll])-np.concatenate([bu,bl])).mean(0);c,rr=ball;wd=lambda a:np.ptp(a[:,0]);rr*=np.clip((wd(lu)/wd(bu))**.8,.74,1.08);L_=np.concatenate([lu,ll]);ex_=(L_[:,0].min()+L_[:,0].max())/2;ey_=(lu[2,1]+ll[2,1])/2;rr=max(rr,np.ptp(L_[:,0])/2/.86);rise=lambda a:np.sqrt(np.maximum((rr+.012)**2-(a[:,0]-ex_)**2-(a[:,1]-ey_)**2,1e-4));cz=float((L_[:,2]-rise(L_)).mean());eye=((ex_,ey_,cz),rr)
    for k,a_ in(('lidU',lu),('lidL',ll)): out[k]=[(x,y,cz+h) for (x,y,_),h in zip(a_,rise(a_))]
    if log: print(n,'камера',np.round(cam,3),'ошибка px сред/макс',er.mean().round(2),er.max().round(2),'смещение',np.abs(Q-P).mean(0).round(3),'глаз',np.round(eye[0],3),round(rr,3),bad)
    return out,eye,cam
def soft_face(out,wing=1.):
    """Женское лицо: складка у носа, щека и скула лежат на гладкой плёнке, без полок; спинка носа круглая"""
    from scipy.interpolate import RBFInterpolator as F
    sd=np.array(out['side']);a=np.array(out['bagC']+out['nbase']+out['alaR'][:4]+out['muz'][3:]+out['lipUt'][3:]+out['lipLu'][3:]+out['chinC'][2:]+out['jaw'][2:]+out['side'][2:]);A=lambda p:np.stack([np.arctan2(p[:,0],p[:,2]+.1),p[:,1]*1.2],1);f=F(A(a),np.hypot(a[:,0],a[:,2]+.1),kernel='thin_plate_spline',smoothing=1e-3) # радиус вокруг оси головы
    # точки щеки и складки стоят там же, где их ждёт сетка: под мешком глаза и вровень с углом рта, иначе плёнка складывается гармошкой
    yc=out['lipU'][4][1];b=np.array(out['bagC']);ub=(.135,.205,.29,.385,.47)
    for k in('naso','nasoU'):
        c=np.array(out[k]);xs=lambda y:float(np.interp(-y,-c[:,1],c[:,0]));y4=max(c[4,1],yc+.05);out[k]=out[k][:4]+[(xs(y),y,0.) for y in(y4,yc+(y4-yc)*.47,yc-.025)]
    out['cheek']=[(max(x,float(np.interp(u,ub,b[:,0]))+.0) if i<2 else x,min(y,float(np.interp(u,ub,b[:,1]))-g) if i<2 else y,z) for i,((x,y,z),u,g) in enumerate(zip(out['cheek'],(.36,.46,.53),(.045,.06,0)))]
    for k,h in(('naso',-.012),('nasoU',.014),('cheek',.020),('jawM',.0)): 
        o=[]
        for x,y,_ in out[k]:
            x=min(x,np.interp(-y,-sd[:,1],sd[:,0])-dict(naso=.10,nasoU=.055,cheek=.03,jawM=.05)[k]);t=np.linspace(0,1.5,151);r=f(np.stack([t,np.full(151,y*1.2)],1));q=r*np.sin(t);i=int(np.argmax(q>=x)) if (q>=x).any() else int(np.argmax(q));o.append((x,y,float(r[i]*np.cos(t[i])-.1+h*(len(o)>0 if k in('cheek','jawM') else (0,.4,1,1,1,.8,.4)[len(o)]))))
        out[k]=o
    out['dors']=[(x,y,z-q) for (x,y,z),q in zip(out['dors'],(.006,.020,.024,.020,.004))];out['groove']=[(x,y,z+q) for (x,y,z),q in zip(out['groove'],(.0,.020,.025,.015))];out['ala']=[(x,y,z+q*wing) for (x,y,z),q in zip(out['ala'],(.0,.030,.035,.030))];x,y,z=out['tipF'][2];out['tipF'][2]=(x,y,z-.020);out['browTop']=[(x,y,z-.012) for x,y,z in out['browTop']]
def lift(P,cam,pts,s):
    """Пиксели → точки лица: ближайший видимый узел сетки"""
    Rm=rot(*cam[3:]);q=P.reshape(-1,3);n=normals(P).reshape(-1,3)*[s,1,1]@Rm.T;t=(q*[s,1,1]-CEN)@Rm.T;X=cam[0]+t[:,0]*cam[2];Y=cam[1]-t[:,1]*cam[2];ok=(n[:,2]>.05)&(q[:,2]>.0);o=[]
    for x,y in pts:
        d=np.hypot(X-x,Y-y)+(~ok)*1e6-t[:,2]*2.;j=np.argsort(d)[:4];w=1/(d[j]-d[j].min()+1.);v=(q[j]*w[:,None]).sum(0)/w.sum();o.append((0. if v[0]<.018 else round(float(v[0]),4),round(float(v[1]),4)))
    return o
def tooth(t,out,cam,near):
    """Зуб: корень у губы, глубина берётся с её края"""
    s=near if t.get('one')!='far' else -near;Rm=rot(*cam[3:]);L=np.array(out['lipU' if t.get('up') else 'lipL']);o=[];z0=None
    for (px,py),dz in zip(t['p'],t['z']):
        z=1.
        for _ in range(8):
            A=np.array([[Rm[0,0]*s,Rm[0,1]],[Rm[1,0]*s,Rm[1,1]]]);b=np.array([(px-cam[0])/cam[2],(cam[1]-py)/cam[2]])-Rm[:2,2]*(z-CEN[2]);x,y=np.linalg.solve(A,b);y+=CEN[1]
            if z0 is None or _==0 and False: z=np.interp(abs(x),L[:,0],L[:,2])-.045
            else: z=z0+dz
        if z0 is None: z0=z
        o.append([round(float(max(x,0)),4),round(float(y),4),round(float(z),4)])
    r=dict(p=o,r=round(t['r']/float(cam[2]),4))
    for k in('main','flat','up','ring'):
        if k in t: r[k]=t[k]
    if 'one' in t: r['one']=int(s)
    return r
def longer(r,s):
    """Низ лица длиннее: решение тянет пропорции к лицу-основе, здесь они возвращаются к обводке"""
    f=lambda y:y if y>7.15 else round(y+(y-7.15)*s*float(np.clip((y-5.85)/.25,0,1)),4)
    r['d']={k:[[x,f(y),z] for x,y,z in l] for k,l in r['d'].items()};r['folds']=[[[(x,f(y)) for x,y in p],w,d] for p,w,d in r['folds']];r['nos'][0]=[(x,f(y)) for x,y in r['nos'][0]]
    for q in('mass','soft'): r[q]=[(x,f(y),*z) for x,y,*z in r[q]]
    for t in r['teeth']: t['p']=[[x,f(y),z] for x,y,z in t['p']]
    return r
def save(n):
    import build,relief,contours
    out,eye,cam=solve(n);m=M[n];near=-np.sign(m['cam'][3]);P=build.sculpt_of(build.layout(),n,out,eye)
    r=dict(d={k:[[round(float(v),4) for v in p] for p in l] for k,l in out.items()},eye=[[round(float(v),4) for v in eye[0]],round(float(eye[1]),4)],cam=[round(float(v),4) for v in cam],mass=m.get('mass',[]),folds=[[[(0. if len(q)>2 else a,b) for q,(a,b) in zip(p,lift(P,cam,[q[:2] for q in p],near))],w,d] for p,w,d in m['folds']],nos=[lift(P,cam,m['nos'][0],near),*m['nos'][1:]],soft=m['soft'],teeth=[tooth(t,out,cam,near) for t in m['teeth']])
    return n,longer(r,m['long']) if m.get('long') else r
if __name__=='__main__':
    import json,os,multiprocessing as mp;F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'solved.json');J=json.load(open(F)) if os.path.exists(F) else {}
    with mp.get_context('spawn').Pool(3) as pool: J.update(pool.map(save,sys.argv[1:] or list(M)))
    open(F,'w').write('{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(J[k],separators=(',',':')) for k in M if k in J)+'\n}\n')
