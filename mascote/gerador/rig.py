import numpy as np, math
from PIL import Image
from scipy.ndimage import binary_dilation
H=lambda s:tuple(int(s[i:i+2],16) for i in (1,3,5))
P={k:H(v) for k,v in dict(ink='#0b0628',ink2='#2a1c5e',white='#ffffff',foam1='#ffeedd',foam2='#f6cfb8',lav='#d5cdf2',lav2='#a79fdd',
 y0='#ffe66b',y1='#ffc814',y2='#ffb000',o1='#fa9200',o2='#e86a08',o3='#c24a0c',glass='#fff0d2',glass2='#d9c8d6',glass3='#a99cc9',
 red='#e01f3d',red2='#a80f38',tongue='#ff2e4c',tongue2='#c4123c',pink='#ff2d78',pink2='#c20f5c',pinkl='#ff9dbd',cyan='#1fd6ff',blue='#1c8cff',green='#2fd07a',violet='#a42cff',wood='#b5651d',board='#ffa726').items()}
K=np.ones((5,5),bool)
for a in (0,4):
  for b in (0,4): K[a,b]=False
def rot(x,y,a): c,s=math.cos(a),math.sin(a); return x*c-y*s,x*s+y*c
def ell(u,v,cx,cy,rx,ry): return ((u-cx)/rx)**2+((v-cy)/ry)**2<=1
def cap(u,v,a,b,r):
  ax,ay=a;bx,by=b;dx,dy=bx-ax,by-ay;L=dx*dx+dy*dy or 1e-9
  t=np.clip(((u-ax)*dx+(v-ay)*dy)/L,0,1); return (u-ax-t*dx)**2+(v-ay-t*dy)**2<=r*r
def rbox(u,v,x0,y0,x1,y1,r):
  cx,cy=(x0+x1)/2,(y0+y1)/2;qx=abs(u-cx)-(x1-x0)/2+r;qy=abs(v-cy)-(y1-y0)/2+r
  return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)<=r
class C:
  def __init__(s,w,h,ox,oy):
    s.a=np.zeros((h,w,4),np.uint8);yy,xx=np.mgrid[0:h,0:w];s.X=xx+.5-ox;s.Y=yy+.5-oy
  def fill(s,m,c): s.a[m]=tuple(P[c] if isinstance(c,str) else c)+(255,)
  def line(s,m,c='ink'): s.fill(binary_dilation(m,K),c)
  def img(s): return Image.fromarray(s.a)
# ---------- small shapes (screen space) ----------
def poly(c,x,y,pts):
  m=np.zeros(c.X.shape,bool);X,Y=c.X-x,c.Y-y;n=len(pts)
  for i in range(n):
    (x1,y1),(x2,y2)=pts[i],pts[i-1]
    if y1==y2: continue
    m^=((y1>Y)!=(y2>Y))&(X<(x2-x1)*(Y-y1)/(y2-y1)+x1)
  return m
def star(c,x,y,r,a=0,out=True):
  pts=[((r if i%2==0 else r*.5)*math.sin(a+i*math.pi/5),-(r if i%2==0 else r*.5)*math.cos(a+i*math.pi/5)) for i in range(10)]
  m=poly(c,x,y,pts)
  if out:c.line(m)
  c.fill(m,'y1');c.fill(m&((c.X-x)+(c.Y-y)>r*.35),'o1');c.fill(m&ell(c.X,c.Y,x-r*.2,y-r*.25,r*.25,r*.25),'y0')
def heartm(X,Y,r): 
  X=X/r;Y=-Y/r+.15
  return (X*X+Y*Y-.62)**3-1.3*X*X*Y**3<=0
def heart(c,x,y,r,out=True,sx=1):
  X,Y=(c.X-x)/sx,c.Y-y;m=heartm(X,Y,r)
  if out:c.line(m)
  c.fill(m,'pink');c.fill(m&(X+Y>r*.45),'pink2')
  if r>3:c.fill(m&ell(X,Y,-r*.42,-r*.38,r*.22,r*.2),'pinkl')
def spark(c,x,y,r,col='y1'):
  X,Y=abs(c.X-x),abs(c.Y-y);m=(np.sqrt(X)+np.sqrt(Y))<=math.sqrt(max(r,.6))+.25
  c.fill(m,col);
  if r>4:c.fill(X+Y<r*.32,'white')
def puff(c,x,y,r,out=False):
  if r<.8:return
  m=ell(c.X,c.Y,x,y,r,r*.92)
  if out:c.line(m)
  c.fill(m,'white');c.fill(m&(((c.X-x)*.3+(c.Y-y))>r*.25),'lav');c.fill(m&(((c.X-x)*.3+(c.Y-y))>r*.68),'lav2')
G={'?':["01110","11011","00011","00110","00100","00000","00100"],'!':["11","11","11","11","00","11"],
 'z':["1111","0010","0100","1111"],'Z':["111111","000011","000110","001100","011000","111111"],
 'n':["001110","001010","001000","001000","111000","111000"],'N':["0111111","0100001","0100001","0100001","1101101","1101101"]}
def glyph(c,g,x,y,col,s=1,out=True):
  b=np.array([[ch=='1' for ch in r] for r in G[g]]).repeat(s,0).repeat(s,1);m=np.zeros(c.X.shape,bool)
  h,w=b.shape;x0=int(round(x-c.X[0,0]-w/2));y0=int(round(y-c.Y[0,0]-h/2))
  for j,i in zip(*np.nonzero(b)):
    if 0<=y0+j<m.shape[0] and 0<=x0+i<m.shape[1]:m[y0+j,x0+i]=True
  if out:c.fill(binary_dilation(m,np.ones((3,3),bool)),'ink')
  c.fill(m,col)
def rect(c,x,y,w,h,col):
  x,y=round(x),round(y);c.fill((c.X>x)&(c.X<x+w)&(c.Y>y)&(c.Y<y+h),col)
def drop(c,x,y,r=3):
  m=ell(c.X,c.Y,x,y,r,r)|poly(c,x,y,[(-r*.9,-.5),(0,-r*2.3),(r*.9,-.5)]);c.line(m);c.fill(m,'cyan');c.fill(m&(c.X-x>r*.2),'blue')
# ---------- limbs ----------
def arm(c,s,h,bend):
  mx,my=(s[0]+h[0])/2,(s[1]+h[1])/2;dx,dy=h[0]-s[0],h[1]-s[1];L=math.hypot(dx,dy) or 1
  q=(mx-dy/L*bend,my+dx/L*bend);m=np.zeros(c.X.shape,bool);pt=None
  hi=m.copy()
  for i in range(13):
    t=i/12;p=tuple((1-t)**2*a+2*t*(1-t)*b+t*t*d for a,b,d in zip(s,q,h))
    if pt:m|=cap(c.X,c.Y,pt,p,3.3);hi|=cap(c.X,c.Y,(pt[0]-.6,pt[1]-1.1),(p[0]-.6,p[1]-1.1),1.5)
    pt=p
  c.line(m);c.fill(m,'o1');c.fill(hi&m,'y1')
  return math.atan2(h[0]-q[0],-(h[1]-q[1]))
def hand(c,x,y,kind,a,side,sc=1.0):
  # local: fingers toward -v, thumb toward body centre (u<0 for the right hand)
  X,Y=c.X-x,c.Y-y;u,v=rot(X,Y,-a);u=u*side/sc;v=v/sc;L=[]
  seg=lambda *k:L.append(k)
  cuff=rbox(u,v,-6,6.5,6,11.5,2.5)
  if kind=='open':
    F=[ell(u,v,0,0,8.6,8.4),cap(u,v,(-4.5,-4),(-7,-13.5),2.9),cap(u,v,(.5,-5),(.8,-16.5),2.9),cap(u,v,(5,-4),(8.6,-12.5),2.9),cap(u,v,(-5,2),(-13,-2.5),2.8)]
    seg((-2.2,-7),(-2.9,-10));seg((3,-7),(4,-10));seg((-3,2.5),(3,3))
  elif kind=='point':
    F=[rbox(u,v,-8,-7,8.5,8,6),cap(u,v,(-4.5,-4),(-4.5,-17.5),3.1),cap(u,v,(-5,3),(-9.5,-1),2.8)]
    seg((-1,-6),(-1,0));seg((3.4,-6),(3.4,0));seg((-6,1),(0,2))
  elif kind=='thumb':
    F=[rbox(u,v,-7,-7,10,8.5,5.5),cap(u,v,(-4,0),(-6.5,-15),4.2)]
    seg((1.5,-3),(9,-3));seg((1.5,1.2),(9,1.2));seg((1.5,5.2),(8,5.2));seg((1.5,-3),(.5,3))
  else:
    F=[rbox(u,v,-8.5,-8.5,9,8.5,7.6),cap(u,v,(-6,2),(-8,-3),3)]
    seg((-1.5,-8),(-1.5,-3.5));seg((3,-8),(3,-3));seg((-5.5,-3),(-1,1.5))
  m=np.logical_or.reduce(F);al=m|cuff;c.line(al);c.fill(cuff,'lav');c.fill(cuff&(u*side<0),'white')
  c.fill(m,'white')
  for f,(cx,cy) in zip(F,[(0,0)]+[(None,None)]*9):
    pass
  sh=X*.45+Y;c.fill(m&(sh>4.6*sc)&~cuff,'lav');c.fill(m&(sh>8*sc)&~cuff,'lav2')
  ln=np.zeros(m.shape,bool)
  for p,q in L:ln|=cap(u,v,p,q,.75/sc)
  c.fill(ln&m,'ink2')
def shoe(c,x,y,a,d,lift=0):
  low=max(rot(q*d,0,a)[1] for q in(-12,16));y=min(y,-low)
  X,Y=c.X-x,c.Y-y;u,v=rot(X,Y,-a);u=u*d
  up=rbox(u,v,-11,-13,4,-2,4.5)|poly2(u,v,[(-4,-13),(4,-12.5),(12,-6),(12,-2),(-8,-2)])
  toe=ell(u,v,9,-4,7,6.6)&(v<-1)&(u>2.4);sole=rbox(u,v,-12,-4,16,0,1.9)
  m=up|toe|sole;c.line(m);c.fill(up,'red');c.fill(up&(u<-7),'red2');c.fill(up&(v>-6.5)&(u<1),'red2')
  c.fill(ell(u,v,-5,-7.5,2,2),'white')
  edge=ell(u,v,9,-4,8.2,7.8)&up;c.fill(edge,'ink')
  c.fill(toe,'white');c.fill(toe&((X*.3+Y+math.sin(a)*0-0)>-5.5)&(v>-6.5),'lav')
  c.fill(cap(u,v,(-1.5,-12.5),(2.5,-10),1.1)|cap(u,v,(.5,-14),(4.5,-11.8),.9),'white')
  c.fill(sole,'white');c.fill(sole&(v>-1.6),'lav2');c.fill((v>-4.9)&(v<-3.9)&m,'ink')
def poly2(u,v,pts):
  m=np.zeros(u.shape,bool);n=len(pts)
  for i in range(n):
    (x1,y1),(x2,y2)=pts[i],pts[i-1]
    if y1==y2:continue
    m^=((y1>v)!=(y2>v))&(u<(x2-x1)*(v-y1)/(y2-y1)+x1)
  return m
# ---------- face ----------
def eyes(c,u,v,B,kind,look,brow):
  for s in (-1,1):
    k=kind
    if kind=='wink':k='normal' if s<0 else 'arc'
    x=2+s*9;y=-38;U,V=u-x,v-y;F=lambda m,col:c.fill(m&B,col)
    if k in('normal','wide','sad','angry','half'):
      rx,ry=(6.6,9.4) if k=='wide' else (6,8.6)
      E=ell(U,V,0,0,rx,ry);I=ell(U,V,0,.3,rx-1.3,ry-1.4)
      pr=(2.7,3.9) if k=='wide' else (3.9,6)
      px,py=look[0]*1.8-s*.7,look[1]*2.2+.3
      if k=='angry':cut=V<(-3.5-s*U*.45+0)
      elif k=='half':cut=V<-.5
      elif k=='sad':cut=V<(-5.5+s*U*.45)
      else:cut=np.zeros(U.shape,bool)
      F(E&~cut,'ink');F(I&~cut,'white');pu=ell(U,V,px,py,*pr)&I;F(pu&~cut,'ink')
      F(ell(U,V,px,py+3,2,1.7)&pu&~cut,'ink2')
      hl=ell(U,V,px-1.1,py-2.6,1.55,1.75)&I;F(hl&~cut,'white')
      if k in('angry','half','sad'):
        nb=binary_dilation(cut,np.ones((3,3),bool))&~cut&E;F(nb,'ink')
      if k=='sad':F(I&(V>4.4),'cyan')
    elif k=='arc':F(ell(U,V,0,2,6.2,6.5)&~ell(U,V,0,4,5.6,6)&(V<2.4),'ink')
    elif k=='shut':F(ell(U,V,0,-2,6.2,5.8)&~ell(U,V,0,-3.8,5.8,5.2)&(V>-2),'ink')
    elif k=='squint':
      F(cap(U,V,(s*4.5,-4),(-s*4,0),1.3)|cap(U,V,(s*4.5,4),(-s*4,0),1.3),'ink')
    elif k=='star':
      p=[((8.2 if i%2==0 else 4.2)*math.sin(i*math.pi/5),-(8.2 if i%2==0 else 4.2)*math.cos(i*math.pi/5)) for i in range(10)]
      m=poly2(U,V,p);F(binary_dilation(m,K),'ink');F(m,'y0');F(m&(U+V<-3),'white')
    elif k=='heart':
      r=6.7*look[2] if len(look)>2 else 6.7
      m=heartm(U,V,r);F(binary_dilation(m,K),'ink');F(m,'pink');F(m&(U+V>4),'pink2');F(ell(U,V,-3,-2.6,1.6,1.5),'pinkl')
    if brow is not None and k not in('star','heart'):
      h,a=brow[0],brow[1]
      if len(brow)>2 and s>0:h+=brow[2]
      by=-12.2-h;F(cap(U,V,(-4,by+s*a*-1*-1*-3+1.0),(0,by-(1.2 if abs(a)<.6 else 0)),1.25)|cap(U,V,(0,by-(1.2 if abs(a)<.6 else 0)),(4,by+s*a*3+1.0),1.25),'ink')
def mouth(c,u,v,B,kind,o=1.0):
  U,V=u-2,v+21;F=lambda m,col:c.fill(m&B,col)
  if kind in('grin','laugh','talk'):
    w,h=(12.5,12*o) if kind=='grin' else (14,15*o) if kind=='laugh' else (8.5,3+7*o)
    top=-5.5-(U/w)**2*2.2
    m=ell(U,V,0,-5.5,w,h)&(V>top);F(binary_dilation(m,np.ones((3,3),bool)),'ink');F(m,'ink')
    if kind!='talk':F(cap(U,V,(-w-.5,-8),(-w+1.5,-6.4),1)|cap(U,V,(w+.5,-8),(w-1.5,-6.4),1),'ink')
    t=ell(U,V,.5,-5.5+h*.95,w*.62,h*.5)&ell(U,V,0,-5.5,w-1.2,h-1.2)&(V>top+2);F(t,'tongue');F(t&(U>w*.25),'tongue2')
    if kind=='laugh':F(m&(V<top+3.2)&(abs(U)<w-3),'white')
  elif kind=='smile':
    F(ell(U,V,0,-6,10,6.6)&~ell(U,V,0,-8,9.8,6.5)&(V>-5.5),'ink');F(cap(U,V,(-10.5,-6.5),(-8.5,-4.8),1)|cap(U,V,(10.5,-6.5),(8.5,-4.8),1),'ink')
  elif kind=='o':
    m=ell(U,V,0,-2,6.4+1.6*o,5+5.5*o);F(m,'ink');F(ell(U,V,0,2.5+3*o,4.6+o,3.2+o)&ell(U,V,0,-2,5.2+1.6*o,3.8+5.5*o),'tongue')
  elif kind=='frown':
    F(ell(U,V,0,3,9,8)&~ell(U,V,0,5,8.7,8)&(V<1.5),'ink')
  elif kind=='sob':
    m=ell(U,V,0,4,10.5,11*o+1)&(V<4-(U/10.5)**2*-1.5);F(m,'ink');F(ell(U,V,0,4.5,6.5,4.5*o)&m&(V<3.6),'tongue')
  elif kind=='wavy':
    w=-1.5+1.8*np.sin(U*.85+o*6.28);F((abs(V-w)<1.35)&(abs(U)<10),'ink')
  elif kind=='grit':
    m=rbox(U,V,-10,-5,10,4,3.5);F(m,'ink');F(rbox(U,V,-8.6,-3.6,8.6,2.6,2.4)&(abs((U+100)%4.4-2.2)>.45)&(abs(V+.5)>.5),'white')
  elif kind=='smirk':F(cap(U,V,(-6,0),(1,.8),1.25)|cap(U,V,(1,.8),(8,-4.5),1.25),'ink')
  elif kind=='hm':F(cap(U,V,(-1,-1),(7,-2.5),1.25),'ink')
# ---------- the mascot ----------
FOAM=[(-19,-63,8.5),(18,-64,9.5),(-25,-55,6.2),(-11,-70,9.5),(8,-73,11.5),(20,-69,7.5),(-2,-64,8),(-14,-61,6.8),(9,-63,7.4),(19,-60,6)]
REST=dict(x=0,y=0,rot=-.035,sx=1,sy=1,foam=(0,0),L=(-37,-30,'fist',math.pi,8),R=(38,-32,'fist',math.pi,-8),
  fL=(-15,0,0,-1),fR=(15,0,0,1),eyes='normal',look=(0,0),brow=(0,0),mouth='grin',mo=1,legs=True,cross=False,handle=True,under=[],over=[],hs=1)
def draw(p,w=160,h=160,ox=80,oy=150):
  q=dict(REST);q.update(p);p=q;c=C(w,h,ox,oy)
  for f in p['under']:f(c)
  bx,by=p['x'],-21+p['y'];a=p['rot']
  def B2S(u,v):x,y=rot(u*p['sx'],v*p['sy'],a);return bx+x,by+y
  u,v=rot(c.X-bx,c.Y-by,-a);u=u/p['sx'];v=v/p['sy']
  # handle
  if p['handle']:
    o=rbox(u,v,-43,-45,-20,-12,10);i=rbox(u,v,-36,-38,-20,-19,5);m=o&~i&(u<-24);c.line(m)
    c.fill(m,'glass');c.fill(m&(u<-40),'white');c.fill(m&((v>-17)|((u>-38)&(v>-36))),'glass2');c.fill(m&(v>-14.5),'glass3')
  if p['legs']:
    for s,k in((-1,'fL'),(1,'fR')):
      fx,fy,fa,fd=p[k][:4];fy=min(fy,-max(rot(q*fd,0,fa)[1] for q in(-12,16)));hp=B2S(s*11,-2);ax,ay=rot(-3*fd,-12,fa);an=(fx+ax,fy+ay)
      m=cap(c.X,c.Y,hp,an,3.4);c.line(m);c.fill(m,'o1');c.fill(cap(c.X,c.Y,(hp[0]-1,hp[1]),(an[0]-1,an[1]),1.4),'y1')
    for k in('fL','fR'):shoe(c,*p[k][:4])
  hs=[]
  for s,k in((-1,'L'),(1,'R')):
    if p[k] is None:continue
    hx,hy,kind,ha,bend=p[k][:5]
    if not p['cross']:arm(c,B2S(s*25,-31),(hx-math.sin(ha)*8,hy+math.cos(ha)*8),bend)
    hs.append((hx,hy,kind,ha,s))
  back=len(p.get('behind',()))
  # body
  B=rbox(u,v,-27,-62,27,0,5);c.line(B)
  beer=rbox(u,v,-23,-62,23.5,-4,2.5)
  c.fill(B,'glass');c.fill(B&(u<-25),'glass2');c.fill(B&(v>-1.6),'glass3');c.fill(B&(u>25.2),'glass2')
  c.fill(beer,'y2');
  for x0,x1,col in((-23,-16.5,'o2'),(-16.5,-10.5,'o1'),(-3,3,'y1'),(3,6,'y0'),(6,15,'y1'),(19,24,'o1')):c.fill(beer&(u>=x0)&(u<x1),col)
  c.fill(beer&(u<-10.5)&(u>-14.5)&(v<-42)&(v>-49),'y2');c.fill(beer&(v>-7.5)&(u>-10.5),'o1');c.fill(beer&(v>-7.5)&(u<=-10.5),'o3')
  c.fill(beer&(u>17)&(v>-14),'o1');c.fill(beer&(v<-53.5),'o1')
  for k,(bxx,ph) in enumerate(((-6,0),(13,.5),(20,.25),(-19,.7))):
    yy=-8-((p.get('t',0)+ph)%1)*36;c.fill(beer&ell(u,v,bxx,yy,1.3,1.3),'y0' if k<3 else 'y2')
  F=u<99;eyes(c,u,v,beer,p['eyes'],p['look'],p['brow']);mouth(c,u,v,beer,p['mouth'],p['mo'])
  if p.get('blush'):
    for s in(-1,1):c.fill(ell(u,v,2+s*17,-27,3.2,1.8)&beer,'pink')
  # foam
  fx,fy=p['foam'];U,V=u,v;ms=[]
  for i,(x,y,r) in enumerate(FOAM):
    k=max(0,(-y-55)/18);ms.append((x+fx*k,y+fy*k,r+.35*math.sin(p.get('t',0)*6.28+i*1.7)))
  al=np.logical_or.reduce([ell(U,V,x,y,r,r) for x,y,r in ms])|rbox(U,V,-22,-68,23,-59,4);c.line(al);c.fill(al,'white')
  for x,y,r in ms:
    m=ell(U,V,x,y,r,r);d=((U-x)*-.35+(V-y))/r;e=m;c.fill(e,'white');c.fill(e&(d>.3),'foam1');c.fill(e&(d>.68),'foam2')
  edge=al&~binary_dilation(~al,np.ones((3,3),bool),iterations=2)
  if p.get('tears') is not None:
    for s in(-1,1):
      tt=(p['tears']+(.5 if s>0 else 0))%1;xx,yy=B2S(2+s*13,-32+tt*22);drop(c,xx,yy,2.4)
  if p['cross']:
    def cr(a0,b0,flip):
      m=cap(c.X,c.Y,a0,b0,3.4);c.line(m);c.fill(m,'o1')
    y=by-13;cr(B2S(-26,-30),(bx-13,y+4),0);cr(B2S(26,-30),(bx+13,y+4),0)
    for x0,y0,ang in((bx-9,y+1,1.75),(bx+9,y+1,-1.75)):hand(c,x0,y0,'fist',ang,1 if ang>0 else -1)
  for f in p.get('mid',[]):f(c)
  for hx,hy,kind,ha,s in hs:
    if not p['cross']:hand(c,hx,hy,kind,ha,s,p['hs'])
  for f in p['over']:f(c)
  return c.img()
if __name__=='__main__':
  hero=dict(rot=-.17,R=(47,-66,'thumb',.12,-9),L=(-32,-24,'fist',math.pi-.2,9))
  S=[hero,{},dict(eyes='wide',mouth='o',L=(-36,-84,'open',-.2,9),R=(38,-84,'open',.2,-9)),dict(eyes='angry',brow=(-3,-1),mouth='grit',cross=True),dict(eyes='star',mouth='laugh',R=(46,-34,'point',1.57,-5)),
   dict(eyes='sad',brow=(0,1),mouth='sob',tears=.3),dict(eyes='heart',mouth='smile'),dict(eyes='wink',mouth='smirk'),dict(eyes='squint',mouth='laugh'),dict(eyes='shut',mouth='wavy')]
  im=Image.new('RGB',(160*5,320),(10,4,56))
  for i,s in enumerate(S):
    t=draw(s);im.paste(t,(i%5*160,i//5*160),t)
  im.resize((2000,800),0).save('t.png');im.crop((0,0,320,160)).resize((1600,800),0).save('t2.png')
