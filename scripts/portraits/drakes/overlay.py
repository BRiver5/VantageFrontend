"""Сверка: образец | обводка, спроецированная обратно | глина тем же ракурсом. python overlay.py папка_образцов выход имена..."""
import sys,inspect,numpy as np
from PIL import Image,ImageDraw
import contours as K,build,solve as V
from contours import R
from marks import M
BOX=dict(pearl=(150,190,570,680),ram=(170,80,590,540),moss=(180,120,560,480),ember=(230,10,520,310),thorn=(180,200,550,600),blaze=(70,370,350,700),ivory=(100,130,370,450),brute=(390,390,620,670),mage=(150,40,260,150))
def go(D,n,S,J,W=520):
    j=J[n];c=j['cam'];eye=(j['eye'][:3],j['eye'][3]);P=build.sculpt(S,j['d'],eye,M[n]['soft']);a=Image.open(f'{D}/{n}.png').convert('RGB');b=BOX[n];z=W/(b[2]-b[0]);H=int((b[3]-b[1])*z);a=a.transform((W,H),Image.EXTENT,b,Image.BICUBIC);o=a.copy();d=ImageDraw.Draw(o);Rm=V.rot(*c[3:]);s=-np.sign(M[n]['cam'][3])
    for k,l in j['d'].items():
        if k in('neck0','neck1','hind','back','temp','under2') or len(l)<2 or k in K.CHP: continue
        q=R.spline(np.array(l),np.linspace(0,len(l)-1,60))
        for m in(s,-s): t=(q*[m,1,1]-V.CEN)@Rm.T;col={'r':(255,90,90),'l':(255,200,60),'n':(90,255,120),'b':(90,200,255),'c':(255,150,40)}.get(k[0],(255,120,255));d.line([((c[0]+x*c[2]-b[0])*z,(c[1]-y*c[2]-b[1])*z) for x,y,_ in t],fill=col if m==s else tuple(v//2 for v in col),width=2)
    t=inspect.getsource(R.clay).replace('up(P,5)','up(P,8)').replace('up(N,5)','up(N,8)').replace("o=np.array([0,7.1,.2])","o=OO;R=RM").replace('def clay(','def clay2(');g=dict(R.__dict__);g.update(OO=V.CEN,RM=Rm);exec(t,g)
    r=[a,o,Image.fromarray(g['clay2'](P,eye,W=W,H=H,win=(-(c[0]-b[0])/c[2],(b[2]-c[0])/c[2],7.1+(c[1]-b[3])/c[2],7.1+(c[1]-b[1])/c[2])))]
    im=Image.new('RGB',(W*3,H));[im.paste(x,(i*W,0)) for i,x in enumerate(r)];return im
if __name__=='__main__':
    S=K.layout();J=V.load();l=[go(sys.argv[1],n,S,J) for n in sys.argv[3:]];im=Image.new('RGB',(l[0].width,sum(x.height for x in l)));y=0
    for x in l: im.paste(x,(0,y));y+=x.height
    im.save(sys.argv[2])
