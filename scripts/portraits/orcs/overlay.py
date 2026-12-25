"""Сверка: образец | обводка, спроецированная обратно | глина тем же ракурсом. python overlay.py папка_образцов имя файл"""
import sys,inspect,numpy as np
from PIL import Image,ImageDraw
import build,relief as R,solve as V,others as O
from marks import M
BOX=dict(huntress=(200,90,720,790),matron=(350,30,620,440),ember=(140,120,700,860),widow=(180,90,540,650),titan=(330,10,700,600),painted=(195,30,660,810),sage=(195,0,605,520),tusker=(265,60,505,400),roarer=(180,60,610,740),brave=(140,110,310,350))
def go(D,n,f,W=640):
    out,eye,c=V.solve(n);P=build.sculpt_of(build.LAY(),n,out,eye) if hasattr(build,'sculpt_of') else None
    a=Image.open(f'{D}/{n}.png').convert('RGB');b=BOX[n];z=W/(b[2]-b[0]);H=int((b[3]-b[1])*z);a=a.transform((W,H),Image.EXTENT,b,Image.BICUBIC);o=a.copy();d=ImageDraw.Draw(o);Rm=V.rot(*c[3:]);s=-np.sign(M[n]['cam'][3])
    for k,l in out.items():
        if k in('neck0','neck1','hind','back','ear','under2') or len(l)<2: continue
        q=R.spline(np.array(l),np.linspace(0,len(l)-1,60)) if k not in V.K.CHP else np.array(l)
        for m in(s,-s):
            t=(q*[m,1,1]-V.CEN)@Rm.T;p=[((c[0]+x*c[2]-b[0])*z,(c[1]-y*c[2]-b[1])*z) for x,y,_ in t];col={'r':(255,90,90),'l':(255,200,60),'n':(90,255,120),'b':(90,200,255)}.get(k[0],(255,120,255))
            if k in V.K.CHP: [d.ellipse([x-2,y-2,x+2,y+2],fill=(255,255,255)) for x,y in p]
            else: d.line(p,fill=col if m==s else tuple(v//2 for v in col),width=2)
    r=[a,o]
    if P is not None:
        t=inspect.getsource(R.clay).replace('up(P,5)','up(P,9)').replace('up(N,5)','up(N,9)').replace("o=np.array([0,7.1,.2])","o=OO;R=RM").replace('def clay(','def clay2(');g=dict(R.__dict__);g.update(OO=V.CEN,RM=Rm);exec(t,g)
        r.append(Image.fromarray(g['clay2'](P,eye,W=W,H=H,win=(-(c[0]-b[0])/c[2],(b[2]-c[0])/c[2],7.1+(c[1]-b[3])/c[2],7.1+(c[1]-b[1])/c[2]))))
    im=Image.new('RGB',(W*len(r),H));[im.paste(x,(i*W,0)) for i,x in enumerate(r)];im.save(f)
if __name__=='__main__': go(*sys.argv[1:4])
