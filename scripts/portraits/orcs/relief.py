"""Рельеф по контурам: половина головы разложена на плоскость (u, v). Контуры — линии с заданными точками в пространстве,
между ними упругая плёнка, на контуре с изломом она ломается. Раскладка одна на всех, поэтому задача решается одним разложением."""
import numpy as np, scipy.sparse as sp, scipy.sparse.linalg as sl
def axis(knots):
    """[(начало, шаг), ...] → линии сетки с плавной сменой шага"""
    o=[knots[0][0]]
    while o[-1]<knots[-1][0]-1e-9:
        h=np.interp(o[-1],[k[0] for k in knots],[k[1] for k in knots]);o.append(o[-1]+h)
    o=np.array(o);return knots[0][0]+(o-knots[0][0])*(knots[-1][0]-knots[0][0])/(o[-1]-knots[0][0])
U=axis([(0,.0070),(.46,.0070),(.62,.012),(.95,.045),(1.9,.07)]);V=axis([(5.6,.05),(6.05,.022),(6.2,.0085),(6.4,.0070),(7.45,.0070),(7.75,.016),(8.0,.022)])
nu,nv=len(U),len(V);idx=lambda i,j:j*nu+i
def spline(P,t):
    P=np.asarray(P,float);n=len(P)-1;t=np.clip(np.atleast_1d(t),0,n);i=np.minimum(t.astype(int),n-1);f=(t-i)[:,None]
    a,b=P[i],P[i+1];ml=np.where((i>0)[:,None],(b-P[np.maximum(i-1,0)])/2,b-a);mr=np.where((i<n-1)[:,None],(P[np.minimum(i+2,n)]-a)/2,b-a)
    return (2*f**3-3*f**2+1)*a+(f**3-2*f**2+f)*ml+(-2*f**3+3*f**2)*b+(f**3-f**2)*mr
class Relief:
    def __init__(s,curves,points,tension=60.):
        """curves: имя → (излом 0..1, [(u, v), ...]); points: имя → [(u, v), ...]"""
        s.curves,s.points=curves,points;crease=np.zeros(nu*nv);s.node={}  # узел → (имя, параметр)
        for name,(c,uv) in curves.items():
            uv=np.array(uv,float);t=np.linspace(0,len(uv)-1,(len(uv)-1)*160+1);q=spline(uv,t);I=np.interp(q[:,0],U,np.arange(nu));J=np.interp(q[:,1],V,np.arange(nv));last=None
            for a,b,k in zip(I,J,t):
                i,j=int(round(a)),int(round(b));d=(a-i)**2+(b-j)**2
                cells=[(i,j,d)]
                if last and i!=last[0] and j!=last[1]: cells.append((last[0],j,(a-last[0])**2+(b-j)**2))
                last=(i,j)
                for x,y,e in cells:
                    n=idx(x,y);o=s.node.get(n)
                    if o is None or (o[0]==name and e<o[2]): s.node[n]=(name,k,e)
                    crease[n]=max(crease[n],c)
        for name,uv in points.items():
            for k,(a,b) in enumerate(uv):
                n=idx(int(round(np.interp(a,U,np.arange(nu)))),int(round(np.interp(b,V,np.arange(nv)))))
                if n not in s.node: s.node[n]=(name,k,0)
        s.fixed=np.array(sorted(s.node));free=np.ones(nu*nv,bool);free[s.fixed]=False;s.free=np.where(free)[0]
        R,C,W=[],[],[];row=[0]
        def add(ns,ws):
            for n,w in zip(ns,ws): R.append(np.full(n.shape,0)+row[0]+np.arange(n.size).reshape(n.shape));C.append(n);W.append(np.broadcast_to(w,n.shape))
            row[0]+=ns[0].size
        G=np.arange(nu*nv).reshape(nv,nu);hu=np.diff(U);hv=np.diff(V);cr=crease.reshape(nv,nu);du=np.gradient(U);dv=np.gradient(V);ar=np.sqrt(np.outer(dv,du))
        k=1-cr[:,1:-1];h1,h2=hu[:-1],hu[1:];w=ar[:,1:-1]*np.maximum(k,.004);add([G[:,:-2],G[:,1:-1],G[:,2:]],[w*2/(h1*(h1+h2)),-w*2/(h1*h2),w*2/(h2*(h1+h2))])
        k=1-cr[1:-1];h1,h2=hv[:-1,None],hv[1:,None];w=ar[1:-1]*np.maximum(k,.004);add([G[:-2],G[1:-1],G[2:]],[w*2/(h1*(h1+h2)),-w*2/(h1*h2),w*2/(h2*(h1+h2))])
        k=1-np.maximum.reduce([cr[1:,1:],cr[:-1,1:],cr[1:,:-1],cr[:-1,:-1]]);w=np.sqrt(2)*k*np.sqrt(np.outer(hv,hu))/np.outer(hv,hu);add([G[1:,1:],G[:-1,1:],G[1:,:-1],G[:-1,:-1]],[w,-w,-w,w])
        T=np.sqrt(tension);w=T*np.sqrt(np.outer(dv,hu))/hu;add([G[:,1:],G[:,:-1]],[w,-w]);w=T*np.sqrt(np.outer(hv,du))/hv[:,None];add([G[1:],G[:-1]],[w,-w])
        base=(R,C,W,row[0])
        def fin(sym):
            r,c,w,n=list(R),list(C),list(W),row[0]
            if sym: # y и z у оси головы гладкие: производная поперёк оси — ноль
                for a,b,h,g in((G[:,0],G[:,1],hu[0],dv),(G[-1],G[-2],hv[-1],du),(G[:,-1],G[:,-2],hu[-1],dv)):
                    k=2/h**2*np.sqrt(h*g)*(1-cr.reshape(-1)[a]*.98)
                    for q,z in((a,-k),(b,k)): r.append(n+np.arange(q.size));c.append(q);w.append(z)
                    n+=a.size
            return sp.csr_matrix((np.concatenate([x.ravel() for x in w]),(np.concatenate([x.ravel() for x in r]),np.concatenate([x.ravel() for x in c]))),(n,nu*nv))
        s.sys=[]
        edge=np.unique(np.concatenate([G[:,0],G[-1],G[:,-1]]))
        for sym in(0,1):
            A=fin(sym);fx=s.fixed if sym else np.union1d(s.fixed,edge);fr=np.setdiff1d(np.arange(nu*nv),fx);M=(A.T@A).tocsc();s.sys.append((sl.splu(M[fr][:,fr],permc_spec='MMD_AT_PLUS_A',options=dict(SymmetricMode=True)),M[fr][:,fx],fr,fx))
        s.crease=crease;s.edge=edge
    def solve(s,data):
        """data: имя → [(x, y, z), ...] → узлы (nv, nu, 3)"""
        P=np.zeros((nu*nv,3))
        for name in s.curves:
            ns=[(n,o[1]) for n,o in s.node.items() if o[0]==name]
            if ns: P[[n for n,_ in ns]]=spline(data[name],[k for _,k in ns])
        for name in s.points:
            for n,o in s.node.items():
                if o[0]==name: P[n]=data[name][int(o[1])]
        P[s.edge,0]=0
        for sym,ch in((0,[0]),(1,[1,2])):
            lu,B,fr,fx=s.sys[sym]
            for c in ch: P[fr,c]=lu.solve(-(B@P[fx,c]))
        return P.reshape(nv,nu,3)
def normals(P):
    a=np.gradient(P,axis=1);b=np.gradient(P,axis=0);N=np.cross(a,b);return N/np.maximum(np.linalg.norm(N,axis=2,keepdims=True),1e-9)
def clay(P,eye,yaw=0,pitch=0,W=600,H=700,win=(-.85,.85,6.0,8.0),light=(-.45,.75,.65),col=(.62,.60,.56),extra=()):
    """Глиняный снимок: точки сетки гуще пикселей, тень от одного света"""
    from scipy.ndimage import zoom,gaussian_filter
    def up(P,k):
        j,i=np.meshgrid(np.linspace(0,nv-1,(nv-1)*k+1),np.linspace(0,nu-1,(nu-1)*k+1),indexing='ij');a,b=j.astype(int).clip(0,nv-2),i.astype(int).clip(0,nu-2);f,g=(j-a)[...,None],(i-b)[...,None]
        return (P[a,b]*(1-f)+P[a+1,b]*f)*(1-g)+(P[a,b+1]*(1-f)+P[a+1,b+1]*f)*g
    N=normals(P);Q=up(P,5).reshape(-1,3);M=up(N,5).reshape(-1,3);M/=np.linalg.norm(M,axis=1,keepdims=True)+1e-9
    F=np.array([-1,1,1]);Q=np.concatenate([Q,Q*F]);M=np.concatenate([M,M*F]);K=np.zeros(len(Q),int)
    c,r=np.array(eye[0]),eye[1];t=np.random.default_rng(1).normal(size=(60000,3));t/=np.linalg.norm(t,axis=1,keepdims=True)
    for q in(1,-1): Q=np.concatenate([Q,c*[q,1,1]+t*r]);M=np.concatenate([M,t]);K=np.concatenate([K,np.full(len(t),1)])
    for q,m in extra: Q=np.concatenate([Q,q]);M=np.concatenate([M,m]);K=np.concatenate([K,np.full(len(q),2)])
    cy,sy,cp,sp_=np.cos(yaw),np.sin(yaw),np.cos(pitch),np.sin(pitch);R=np.array([[1,0,0],[0,cp,-sp_],[0,sp_,cp]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]);o=np.array([0,7.1,.2])
    Q=(Q-o)@R.T;M=M@R.T;L=np.array(light)/np.linalg.norm(light)
    def splat(X,Y,Z,w,h):
        i=np.round(X).astype(int);j=np.round(Y).astype(int);k=(i>=0)&(i<w)&(j>=0)&(j<h);D=np.full(w*h,-9.);n=(j*w+i)[k];np.maximum.at(D,n,Z[k]);return D,n,k
    e1=np.cross([0,1,0],L);e1/=np.linalg.norm(e1);e2=np.cross(L,e1);sz=420;sx,sy_,szz=(Q@e1/3.2+.5)*sz,(Q@e2/3.2+.5)*sz,Q@L;D,n,k=splat(sx,sy_,szz,sz,sz);sh=np.ones(len(Q));sh[k]=np.clip(1-(D[n]-szz[k]-.035)/.03,0,1)
    x0,x1,y0,y1=win;s=W/(x1-x0);X=(Q[:,0]-x0)*s;Y=(y1-7.1-Q[:,1])*s;Z=Q[:,2];D,n,k=splat(X,Y,Z,W,H);vis=np.zeros(len(Q),bool);vis[k]=Z[k]>=D[n]-.006
    d=np.maximum(M@L,0)*sh;fill=np.maximum(M@(np.array([.8,.2,.55])/1.0),0)*.22;hv=L+[0,0,1];hv/=np.linalg.norm(hv);spc=np.maximum(M@hv,0)**30*sh*.22;C=np.array([col,(.85,.85,.8),(.9,.87,.78)])[K]*(d*.95+fill+.10)[:,None]+spc[:,None]
    im=np.zeros((W*H,3));wt=np.zeros(W*H);n=(np.round(Y).astype(int)*W+np.round(X).astype(int))[vis];np.add.at(im,n,C[vis]);np.add.at(wt,n,1);im/=np.maximum(wt,1)[:,None];im[wt==0]=.09;im=im.reshape(H,W,3)
    De=np.where(D<-8,-1,D).reshape(H,W);ao=sum(np.clip(gaussian_filter(De,q)-De,0,.12)*k for q,k in((4,2.2),(12,1.6),(28,.9)));im*=np.clip(1-ao*2.4,.12,1)[...,None]
    return (np.clip(im,0,1)**(1/2.2)*255).astype(np.uint8)
def occl(P,eye,n=int(__import__('os').environ.get('RAYS','54'))):
    """Какая доля неба видна из точки: карты глубины с n сторон"""
    N=normals(P);nv,nu=P.shape[:2]
    j,i=np.meshgrid(np.linspace(0,nv-1,(nv-1)*3+1),np.linspace(0,nu-1,(nu-1)*3+1),indexing='ij');a,b=j.astype(int).clip(0,nv-2),i.astype(int).clip(0,nu-2);f,g=(j-a)[...,None],(i-b)[...,None]
    Q=((P[a,b]*(1-f)+P[a+1,b]*f)*(1-g)+(P[a,b+1]*(1-f)+P[a+1,b+1]*f)*g).reshape(-1,3);t=np.random.default_rng(1).normal(size=(9000,3));t/=np.linalg.norm(t,axis=1,keepdims=True)
    Q=np.concatenate([Q,Q*[-1,1,1],np.array(eye[0])+t*eye[1],np.array(eye[0])*[-1,1,1]+t*eye[1]]);p=P.reshape(-1,3);m=N.reshape(-1,3);S=np.zeros(len(p));W=np.zeros(len(p));sz=230
    for k in range(n):
        y=1-2*(k+.5)/n;r=np.sqrt(1-y*y);L=np.array([r*np.cos(k*2.39996),y,r*np.sin(k*2.39996)]);c=np.maximum(m@L,0)
        if L[1]<-.75: continue
        e1=np.cross([0,.3,1],L);e1/=np.linalg.norm(e1);e2=np.cross(L,e1);f=lambda q:(((q-[0,6.8,0])@e1/3.4+.5)*sz,((q-[0,6.8,0])@e2/3.4+.5)*sz)
        x,y2=f(Q);D=np.full(sz*sz,-9.);np.maximum.at(D,np.clip(np.round(y2),0,sz-1).astype(int)*sz+np.clip(np.round(x),0,sz-1).astype(int),Q@L)
        x,y2=f(p);v=np.clip(1-(D[np.clip(np.round(y2),0,sz-1).astype(int)*sz+np.clip(np.round(x),0,sz-1).astype(int)]-p@L-.030)/.05,0,1);S+=c*v;W+=c
    return (S/np.maximum(W,1e-6)).reshape(nv,nu)
def write(file,arr,all_,names,extra):
    """Файл лиц: у чисел хранится ошибка предсказания по соседям (слева, снизу, наискосок), байты по разрядам, gzip. all_ — все имена, names — какие лица класть"""
    import os,json,struct,gzip
    head=dict(nu=int(nu),nv=int(nv),names=names,**extra,arrays={});body=b'';TY={'f':'float32','i':'int16','u':'uint8'}
    for k,v in arr.items():
        if k[2:] in all_ and k[1]=='_' and k[2:] not in names: continue
        v=v.ravel()
        if v.dtype.kind=='i': q=v.reshape(int(nv),int(nu),-1).astype('i4');g=np.pad(q,((1,0),(1,0),(0,0)));v=(q-g[:-1,1:]-g[1:,:-1]+g[:-1,:-1]).transpose(2,0,1).astype('i2').ravel()
        t=v.itemsize;raw=v.tobytes();body+=b'\0'*(-len(body)%4);head['arrays'][k]=[TY[v.dtype.kind],len(body),v.size];body+=b''.join(raw[i::t] for i in range(t))
    j=json.dumps(head).encode();j+=b' '*(-len(j)%4);z=gzip.compress(struct.pack('<I',len(j))+j+body,9,mtime=0);open(file,'wb').write(z);print(os.path.basename(file),len(z)//1024,'КБ')
