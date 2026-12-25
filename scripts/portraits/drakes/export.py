"""Драконорождённые: контуры → сетки. python export.py ../../../public/portraits/drakes.pack; нужны numpy и scipy. RAYS=24 — быстрая черновая тень"""
import sys,time,numpy as np
import contours as K,build,solve
from contours import R
from marks import M
LAY=[]
def one(a):
    n,j=a;eye=(j['eye'][:3],j['eye'][3]);P=build.sculpt(LAY[0],j['d'],eye,M[n]['soft']);return n,P,R.occl(P,eye)
if __name__=='__main__':
    import multiprocessing as mp;from concurrent.futures import ProcessPoolExecutor
    t=time.time();LAY.append(K.layout());J=solve.load();U,V=np.meshgrid(R.U,R.V);near=lambda k:build.near(k,U,V);ss=build.ss
    with ProcessPoolExecutor(6,mp_context=mp.get_context('fork')) as ex: res=list(ex.map(one,J.items()))
    arr={'U':R.U.astype('f4'),'V':R.V.astype('f4')}
    for n,P,ao in res: arr['p_'+n]=np.round(P*1e4-[0,68000,0]).astype('i2');arr['a_'+n]=(ao*255).astype('u1')
    # доли частей: бровь с глазом, морда целиком (спинка, ноздри, рот, подбородок), остальное — череп
    muz=ss(7.16,7.02,V+.10*ss(.25,.45,U))*ss(.98,.72,U+.30*np.maximum(0,6.55-V))*ss(5.95,6.15,V);brow=ss(.86,.68,U)*ss(6.98,7.10,V+.10*ss(.25,.45,U))*ss(7.72,7.46,V)*(1-muz)
    def cross(a,b):
        A,B=(R.spline(np.array([p[:2] for p in K.CH[k][1]],float),np.linspace(0,len(K.CH[k][1])-1,240)) for k in(a,b));return np.interp(U,A[:,0],A[:,1]),np.interp(U,B[:,0],B[:,1])
    lo,hi=cross('inL','inU');inn=ss(-.004,.004,V-lo)*ss(-.004,.004,hi-V)*ss(.590,.575,U);c=(U-.163)/.030,(V-6.897)/.036;hole=ss(1.15,.55,np.hypot(*c))
    lid=np.maximum(0,1-np.minimum(near('lidL'),near('lidU'))/.014)
    for k,v in dict(mBrow=brow,mMuz=muz,inn=np.maximum(inn,hole),lid=lid).items(): arr[k]=(np.clip(v,0,1)*255).astype('u1')
    R.write(sys.argv[1],arr,list(J),list(J),dict(eye={n:j['eye'] for n,j in J.items()}));print(round(time.time()-t,1),'с')
