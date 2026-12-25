"""Контуры → плёнка → темя, мягкие швы, веки"""
import numpy as np
import contours as K
from contours import R
def smooth(P,w,n):
    for _ in range(n):
        L=np.concatenate([P[:,1:2]*[-1,1,1],P,P[:,-1:]],1);A=(L[:,:-2]+L[:,2:])/2;Q=np.concatenate([P[:1],P,P[-1:]]);B=(Q[:-2]+Q[2:])/2;P=P+((A+B)/2-P)*w[...,None];P[:,0,0]=0
    return P
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def dome(P,v0=7.86):
    j=int(np.argmin(abs(R.V-v0)));Q=P.copy();a=P[j];m=(P[j]-P[j-3])/(R.V[j]-R.V[j-3]);H=max(P[-1,:,1].max(),P[j,:,1].max()+.04);c=np.array([0,H,-.12]);t=((R.V[j:]-R.V[j])/(R.V[-1]-R.V[j]))[:,None,None]
    d=np.linalg.norm(c-a,axis=1)[:,None];m=m/np.maximum(np.linalg.norm(m,axis=1),1e-6)[:,None]*d*1.2;e=(c-a)*[1,0,1];e=e/np.maximum(np.linalg.norm(e,axis=1),1e-6)[:,None]*d*1.5
    Q[j:]=(2*t**3-3*t**2+1)*a+(t**3-2*t**2+t)*m+(3*t**2-2*t**3)*c+(t**3-t**2)*e;Q[:,0,0]=0;return Q
def line(k,x):
    p=np.array([q[:2] for q in K.CH[k][1]],float);p=R.spline(p,np.linspace(0,len(p)-1,200));return np.interp(x,p[:,0],p[:,1],left=9.,right=9.)
def lids(P,eye):
    c=np.array(eye[0]);r=eye[1]+.013;lo,hi=line('lidL',R.U),line('lidU',R.U);op=(R.V[:,None]>lo[None]+.002)&(R.V[:,None]<hi[None]-.002)&(lo[None]<9);d=P-c;l=np.linalg.norm(d,axis=-1);m=(l<r)&(d[...,2]>-.2*r)&~op;return np.where(m[...,None],c+d*(r/np.maximum(l,1e-6))[...,None],P)
def near(k,u,v):
    q=R.spline(np.array([p[:2] for p in K.CH[k][1]],float),np.linspace(0,len(K.CH[k][1])-1,160));return np.min(np.hypot(u[...,None]-q[:,0],v[...,None]-q[:,1]),-1)
def sculpt(S,d,eye,soft=(.6,.7,.5)):
    P=dome(S.solve(K.full(d,eye)));u,v=R.U[None],R.V[:,None]
    P=smooth(P,((v>6.1)&(v<7.75)&(u<.80))*.5,2) # рёбра чуть скруглены
    U,V=np.meshgrid(R.U,R.V);mouth=ss(.010,.040,near('lipU',U,V))*ss(.010,.030,near('lipL',U,V))*ss(.012,.035,near('nosR',U,V))*ss(.02,.06,near('bagC',U,V)) # щель рта, ноздря и край века остаются острыми
    cheek=ss(.26,.40,u)*ss(6.66,6.76,v)*ss(7.13,7.05,v-.12*(u-.4))*ss(.85,.74,u);lip=ss(6.20,6.30,v)*ss(6.90,6.78,v-.10*u);vee=np.maximum(ss(.09,.04,near('vee',U,V)),0)*ss(7.18,7.30,v)
    for w,k in((cheek,soft[0]),(lip,soft[1]),(vee,soft[2])): P=smooth(P,w*mouth*.8,int(round(70*k)))
    P=smooth(P,(ss(7.60,7.80,v)*ss(1.3,.9,u)+ss(.72,.82,u)*ss(6.3,6.5,v)*ss(1.6,1.3,u)).clip(0,1)*.6,30) # темя и бок без складок
    return lids(P,eye)
