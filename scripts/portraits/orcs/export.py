"""Орки: контуры → сетки. python export.py ../../../public/portraits/orcs.pack; нужны numpy и scipy. RAYS=24 — быстрая черновая тень. Пишет orcs.pack (мужчины) и orcs-f.pack (женщины) (scripts/portraits/squeeze.py: байты по разрядам + gzip)."""
import sys,time,numpy as np
import relief as R,others as O,wrinkles as WR,build
from concurrent.futures import ProcessPoolExecutor
NAMES=['chief','fighter','boulder','elder','grunt','ogre','raider','warlord',*O.TRACED,'she'];U,V=R.U,R.V
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
LAY=[]
def one(n):
    # лицо считается заново, только если поменялись его точки, складки или сам решатель
    import hashlib,os,inspect,tempfile;src=''.join(inspect.getsource(m) for m in (R,build))+inspect.getsource(WR.apply)+inspect.getsource(WR.nostrils);key=hashlib.md5(repr((src,{k:[tuple('B' if q is O.B else q for q in p) for p in v] for k,v in O.skull(n).items()},O.EYE[n],WR.W[n],WR.NOSTRIL[n],WR.SOFT[n],WR.MASS.get(n),os.environ.get('RAYS','54'))).replace(str(O.B),'B').encode()).hexdigest();C=os.path.join(tempfile.gettempdir(),'orc-faces');os.makedirs(C,exist_ok=True);F=f'{C}/{n}-{key}.npz'
    if os.path.exists(F): z=np.load(F);return n,z['P'],z['h'],z['cut'],z['ao']
    r=calc(n);np.savez(F,P=r[1],h=r[2],cut=r[3],ao=r[4]);return r
def calc(n):
    S=LAY[0];P=build.sculpt(S,n);Q,cut=WR.apply(P,n);N=R.normals(P);h=((Q-P)*N).sum(-1);return n,P,h,cut,R.occl(Q,O.EYE[n])
def poly(name,O_=None):
    import contours as K
    return np.array([p[:2] for p in K.CH[name][1]],float)
def near(name,Uu,Vv):
    q=R.spline(poly(name),np.linspace(0,len(poly(name))-1,200));return np.min(np.hypot(Uu[...,None]-q[:,0],Vv[...,None]-q[:,1]),-1)
def between(lo,hi,Uu,Vv,soft):
    a=R.spline(poly(lo),np.linspace(0,len(poly(lo))-1,200));b=R.spline(poly(hi),np.linspace(0,len(poly(hi))-1,200));l=np.interp(Uu,a[:,0],a[:,1]);h=np.interp(Uu,b[:,0],b[:,1]);e=min(a[-1,0],b[-1,0]);return ss(-soft,soft,Vv-l)*ss(-soft,soft,h-Vv)*ss(.03,-.01,Uu-e)
if __name__=='__main__':
    t=time.time();B,A=np.meshgrid(V,U,indexing='ij');uu,vv=A,B
    import multiprocessing as mp;LAY.append(build.layout())
    with ProcessPoolExecutor(6,mp_context=mp.get_context('fork')) as ex: res=list(ex.map(one,NAMES))
    arr={'U':U.astype('f4'),'V':V.astype('f4')}
    for n,P,h,cut,ao in res: arr['p_'+n]=np.round(P*1e4-[0,68000,0]).astype('i2');arr['h_'+n]=np.round(h*1e5).clip(-32000,32000).astype('i2');arr['c_'+n]=(cut*255).astype('u1');arr['a_'+n]=(ao*255).astype('u1')
    nose=ss(.20,.14,uu+.25*np.maximum(0,vv-7.02))*ss(6.835,6.875,vv)*ss(7.235,7.185,vv);brow=ss(.60,.36,uu)*ss(7.02,7.08,vv)*ss(7.72,7.42,vv)*(1-nose);mouth=ss(6.93,6.82,vv-.10*ss(.2,.45,uu))*(1-nose)*ss(1.05,.8,uu)
    lips=np.maximum(between('lipU','lipUt',uu,vv,.007),between('lipLu','lipL',uu,vv,.010));inn=between('lipL','lipU',uu,vv,.004)
    e=np.hypot((uu-.285)/.20,(vv-7.185)/.075);sock=ss(1.25,.55,e);lid=np.maximum(0,1-np.minimum(near('lidL',uu,vv),near('lidU',uu,vv))/.012);noseR=ss(.17,.12,uu)*ss(6.86,6.89,vv)*ss(7.15,7.02,vv)
    fold=np.maximum(0,1-near('naso',uu,vv)/.022)*.7;stub=ss(6.90,6.78,vv-.22*ss(.40,.56,uu))*ss(6.0,6.1,vv)*(1-lips)*(1-inn)*ss(1.1,.8,uu)
    for k,v in dict(mBrow=brow,mNose=nose,mMouth=mouth,lips=lips,inn=inn,sock=np.maximum(sock,lid*.0),lid=lid,noseR=noseR,fold=fold,stub=stub).items(): arr[k]=(np.clip(v,0,1)*255).astype('u1')
    import contours as K
    W=[n for n in NAMES if n=='she' or n in build.WOMEN] # женщины — отдельным файлом: каждому портрету грузится только своё
    for file,names in((sys.argv[1],[n for n in NAMES if n not in W]),(sys.argv[1].replace('.pack','-f.pack'),W)):
        R.write(file,arr,NAMES,names,dict(eye={n:[*O.EYE[n][0],O.EYE[n][1]] for n in names},teeth={n:t['teeth'] for n,t in O.TRACED.items() if n in names},rim=[list(p[:2]) for p in K.CH['rim'][1]]))
    print(round(time.time()-t,1),'с')
