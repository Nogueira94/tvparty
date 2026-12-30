from rig import *
import random,json,os,sys
pi=math.pi;T=2*pi
S=lambda t,k=1,p=0:math.sin(T*(t*k+p))
def lerp(a,b,t):return a+(b-a)*t
def ease(t):t=max(0,min(1,t));return t*t*(3-2*t)
def keys(t,ks):
  """ks: [(time,value)] eased, value = number or tuple of numbers"""
  if t<=ks[0][0]:return ks[0][1]
  for (a,x),(b,y) in zip(ks,ks[1:]):
    if t<=b:
      e=ease((t-a)/(b-a));return tuple(lerp(i,j,e) for i,j in zip(x,y)) if isinstance(x,tuple) else lerp(x,y,e)
  return ks[-1][1]
A={}
def anim(name,group,label,n,fps,loop=True,size=160):
  def d(f):A[name]=dict(name=name,group=group,label=label,frames=n,fps=fps,loop=loop,size=size,f=f);return f
  return d
def breathe(t,**k):
  b=S(t);d=dict(t=t,y=.8+.8*b,sy=1-.012*b,sx=1+.012*b,foam=(0,-.8*b),L=(-37,-30+b,'fist',pi,8),R=(38,-32+b,'fist',pi,-8));d.update(k);return d
F=lambda x,y,k,a,b=8:(x,y,k,a,b)
# ===== expressões (bust avatars, 112) =====
def face(name,label,n=8,fps=10):
  def w(f):
    def g(t,i):
      d=f(t,i);d.setdefault('t',t);d['legs']=False;d.setdefault('L',None);d.setdefault('R',None);return d
    anim(name,'expressoes',label,n,fps,True,128)(g);return g
  return w
def blink(i,at):return 'shut' if i==at else 'normal'
@face('feliz','Feliz',12)
def _(t,i):return dict(eyes=blink(i,9),y=.6*S(t),rot=-.03+.03*S(t),mo=1+.06*S(t),foam=(S(t,1,.2),0))
@face('empolgado','Empolgado')
def _(t,i):b=abs(S(t,1));return dict(eyes='star',mouth='laugh',y=-4*b,sy=1.03-.05*(1-b),rot=.05*S(t),foam=(0,2*S(t,2)),over=[lambda c:spark(c,-34,-86,3+3*abs(S(t,1,.1))),lambda c:spark(c,37,-80,3+3*abs(S(t,1,.35)))])
@face('surpreso','Surpreso')
def _(t,i):return dict(eyes='wide',mouth='o',mo=.75+.2*S(t),brow=(2.5,0),y=-1.5+S(t,2)*.7,sy=1.02,foam=(0,-2+S(t,2)))
@face('pensativo','Pensativo')
def _(t,i):return dict(look=(.9,-1),brow=(1.2,-.4,1.6),mouth='hm',rot=.05+.015*S(t),L=F(-14,-31+S(t)*.8,'point',.75,7),over=[lambda c:glyph(c,'?',33,-90+1.6*S(t),'cyan',2)])
@face('confuso','Confuso')
def _(t,i):return dict(look=(.8*S(t),0),brow=(1,.9,2),mouth='wavy',mo=t,rot=.07*S(t),foam=(-1.5*S(t),0),over=[lambda c:glyph(c,'?',35,-88+2*S(t),'cyan',2),lambda c:glyph(c,'?',-33,-91-2*S(t),'cyan',1)])
@face('triste','Triste',10,9)
def _(t,i):return dict(eyes='sad',brow=(.6,1.1),mouth='sob',mo=.75+.1*S(t),y=1+.6*S(t),sy=.98,tears=t,foam=(0,1))
@face('bravo','Bravo')
def _(t,i):
  p=t
  def st(c):
    for s in(-1,1):puff(c,s*(31+9*t),-74-10*t,4.2*math.sin(pi*min(1,t*1.05)))
  return dict(eyes='angry',brow=(-3.2,-1.3),mouth='grit',x=(.8 if i%2 else -.8),y=.5,sx=1.02,foam=(0,(-1)**i*.8),under=[st])
@face('piscando','Piscando',10,10)
def _(t,i):
  w=2<=i<=6;return dict(eyes='wink' if w else 'normal',mouth='smirk' if w else 'smile',rot=-.02+(.07 if w else 0),brow=(0,0),over=[lambda c:spark(c,37,-76,[0,0,0,3,7,5,2,0,0,0][i])] if 3<=i<=6 else [])
@face('apaixonado','Apaixonado',10,10)
def _(t,i):
  def hs(c):
    for k,(x,p) in enumerate(((-36,0),(36,.35),(-28,.6),(27,.85))):
      q=(t+p)%1;r=6.4*math.sin(pi*min(1,q*1.15+.05)) if q<.87 else 0
      if r>1.6:heart(c,x+2.5*S(q),-50-42*q,r)
  return dict(eyes='heart',look=(0,0,1+.13*max(0,S(t,2))),mouth='smile',blush=True,rot=.05*S(t),foam=(S(t),0),under=[hs])
@face('com_sono','Com sono',12,7)
def _(t,i):
  def z(c):
    for k,g in enumerate('zZZ'):
      q=(t+k/3)%1
      if .06<q<.94:glyph(c,'z' if q<.4 else 'Z',31+14*q+2*S(q,2),-76-26*q,'cyan')
  return dict(eyes='shut',brow=(-1,.6),mouth='o',mo=-.35+.2*S(t),y=1+1.2*S(t),sy=.98-.015*S(t),sx=1.01+.012*S(t),rot=.06+.02*S(t),foam=(1,S(t)),over=[z])
# ===== poses =====
@anim('parado','poses','Parado',12,10)
def _(t,i):return breathe(t,eyes=blink(i,8))
@anim('joinha','poses','Joinha',12,12)
def _(t,i):
  k=math.sin(pi*min(1,t*2)) if t<.5 else 0
  return breathe(t,rot=-.17,x=-1,L=F(-33,-25,'fist',pi-.2,9),R=F(47,-68-5*k,'thumb',.12,-10),eyes=blink(i,9),over=[lambda c:spark(c,63,-92,7*k)] if k>.3 else [])
@anim('apontando','poses','Apontando',8,10)
def _(t,i):k=max(0,S(t));return breathe(t,mouth='smile',look=(1,0),rot=.03,R=F(46+5*k,-44,'point',pi/2,-4))
@anim('acenando','poses','Acenando',8,12)
def _(t,i):return breathe(t,rot=.05,L=F(-49+3*S(t),-62,'open',-.15+.42*S(t),9))
@anim('pensando','poses','Pensando',12,8)
def _(t,i):return breathe(t,look=(.8,-1),brow=(1.2,-.3,1.6),mouth='hm',L=F(-14,-29+.8*S(t,2),'point',.75,14),R=F(33,-34,'fist',pi+.6,-9),over=[lambda c:glyph(c,'?',40,-108+2*S(t),'cyan',2)])
@anim('comemorando','poses','Comemorando',8,12)
def _(t,i):b=abs(S(t,1));return dict(t=t,y=-5*b+2*(1-b),sy=1.03-.06*(1-b),sx=.98+.04*(1-b),mouth='laugh',brow=(1.5,0),L=F(-44,-80-7*b,'open',-.35+.15*S(t),10),R=F(44,-80-7*b,'open',.35+.15*S(t),-10),foam=(0,3*(1-b)-1),fL=(-15,-3*b,0,-1),fR=(15,-3*b,0,1))
def dance(t,big=False):
  s=S(t);b=abs(S(t,1,.0));up=lambda x:max(0,x)
  return dict(t=t,x=5*s,y=-2*abs(S(t))+2,rot=.11*s,mouth='grin',foam=(-3*s,-abs(s)),L=F(-46+4*s,-58-15*s,'open',-.4+.3*s,9),R=F(47+4*s,-58+15*s,'open',.4+.3*s,-9),
    fL=(-15+2*s,-9*up(s),-.35*up(s),-1),fR=(15+2*s,-9*up(-s),.35*up(-s),1))
@anim('dancando','poses','Dançando',8,10)
def _(t,i):return dance(t)
@anim('desafiando','poses','Desafiando',10,8)
def _(t,i):return breathe(t,eyes='angry' if i not in(6,) else 'shut',brow=(-2.4,-1.1),mouth='smirk',cross=True,rot=.02*S(t),fR=(15,0,-.28*max(0,S(t,2)),1))
@anim('sorrindo','poses','Sorrindo',10,8)
def _(t,i):return breathe(t,eyes='arc',blush=True,mouth='grin',mo=.85,rot=-.05+.03*S(t),R=F(40,-33,'open',2.6+.1*S(t),-9))
# ===== movimentos =====
def gait(t,stride,lift,run=False):
  def foot(p):
    p%=1
    if p<.5:q=p*2;return (lerp(stride,-stride,q),0,(-.3*(1-q*4) if q<.25 else 0) if not run else (.25 if q>.75 else 0))
    q=(p-.5)*2;return (lerp(-stride,stride,ease(q)),-lift*math.sin(pi*q),lerp(.65,-.35,q))
  a=foot(t);b=foot(t+.5);return (a[0]-4,a[1],a[2],1),(b[0]+4,b[1],b[2],1)
@anim('andando','movimentos','Andando',8,12)
def _(t,i):
  a,b=gait(t,15,7);s=math.cos(T*t)
  return dict(t=t,y=1.5*math.cos(2*T*t),rot=.04+.03*s,look=(.9,0),mouth='smile',fL=a,fR=b,L=F(-35-9*s,-32-3*abs(s),'fist',pi+.35*s,8),R=F(35-9*s,-32-3*abs(s),'fist',pi+.35*s,-8),foam=(-1.2,-math.cos(2*T*t)))
def run(t,lean=.16):
  a,b=gait(t,22,13,True);s=math.cos(T*t);b2=math.cos(2*T*t)
  return dict(t=t,x=3,y=-3+3*b2,rot=lean,look=(1,0),mouth='grin',fL=(a[0],a[1]-max(0,-2*b2),a[2],1),fR=(b[0],b[1]-max(0,-2*b2),b[2],1),L=F(-30-16*s,-40-8*s,'fist',2.6+.9*s,12),R=F(40-14*s,-42+8*s,'fist',.9-.7*s,12),foam=(-4,-1.6*b2),sy=1.01-.02*b2)
def speed(t,x0=-74,n=5,col=('lav','cyan','o1')):
  def f(c):
    for k in range(n):
      q=(t*2+k*.37)%1;L=10+10*((k*7)%3)/2;x=x0+22-30*q;rect(c,max(x,-78),-88+k*17,L*(1-q*.5),1 if k%2 else 2,col[k%3])
  return f
def dust(t,x0=-34,k=2,sz=7):
  def f(c):
    for j in range(3):
      q=(t*k+j/3)%1;puff(c,x0-26*q,-4-9*q-j,sz*math.sin(pi*(.25+.72*q)))
  return f
@anim('correndo','movimentos','Correndo',8,16)
def _(t,i):d=run(t);d['under']=[speed(t),dust(t)];return d
# ===== ações especiais =====
@anim('pulando','acoes','Pulando',12,14,False)
def _(t,i):
  y=[0,5,8,-4,-16,-23,-25,-22,-13,0,6,2][i];sq=[1,.95,.9,1.07,1.05,1.02,1,1.02,1.05,1,.91,.98][i];g=min(0,y);air=y<-1
  def d(c):
    if 3<=i<=6:
      q=(i-3)/3
      for s in(-1,1):puff(c,s*(10+14*q),-3-2*q,6*(1-q*.75))
    if i in(10,11):
      for s in(-1,1):puff(c,s*(26+6*(i-10)),-3,5-2*(i-10))
  return dict(t=t,y=y,sy=sq,sx=2-sq,mouth='grin' if i not in(1,2) else 'smile',eyes='normal',look=(0,-.8 if i<6 else .8),L=F(-42,-40+y*1.0-(10 if air else -4),'fist' if not air else 'open',-.8 if air else pi,9),R=F(43,-40+y*1.0-(10 if air else -4),'fist' if not air else 'open',.8 if air else pi,-9),
    fL=(-15+(3 if air else 0),g*.95,-.5 if air else 0,-1),fR=(15-(3 if air else 0),g*.95,.5 if air else 0,1),foam=(0,[0,2,4,3,1,-1,-3,-4,-4,2,4,-1][i]),under=[d])
@anim('caindo','acoes','Caindo',10,12,False)
def _(t,i):
  r=[0,-.12,-.28,-.48,-.68,-.86,-.95,-.9,-.93,-.92][i];y=[0,-3,-6,-6,-4,-1,0,-4,-1,-1][i];x=[0,-1,-3,-3,0,3,4,4,4,4][i];hit=i>=6;k=min(1,i/5)
  def d(c):
    if hit:
      q=(i-6)/3
      for j,xx in enumerate((-46,-22,14,40)):puff(c,xx*(1+.15*q),-4-5*q,(10-j%2*3)*(1-q*.55))
  return dict(t=t,rot=r,y=y,x=x+10*k,eyes='wide' if not hit else 'squint',mouth='o' if not hit else 'wavy',brow=(1.5,1) if not hit else None,L=F(-36-6*k,-34+16*k-(0 if hit else 14*math.sin(pi*k)),'open',-1.2-.5*k,8),R=F(44,-48-10*k+(10 if hit else 0),'open',.5+.3*k,-9),
    fL=(-10+18*k,-9*k,-.7*k,1) if i>1 else (-15,0,0,-1),fR=(15+18*k,-13*k,-.9*k,1),foam=(3 if hit else -3,-2 if not hit else 2),over=[d]+([lambda c:[star(c,-47+20*math.cos(T*i/6+j*2.1),-88+7*math.sin(T*i/6+j*2.1),5) for j in range(3)]] if i>=7 else []))
@anim('levantando','acoes','Levantando',10,11,False)
def _(t,i):
  k=ease(i/8);o=math.sin(pi*t)
  return dict(t=t,rot=lerp(-.92,-.035,k)+(.08 if i==8 else 0),y=[-1,1,2,1,0,0,-2,-3,-1,0][i],x=lerp(14,0,k),eyes=['squint','squint','half','half','normal','normal','normal','shut','normal','normal'][i],mouth=['wavy','wavy','grit','grit','grit','smile','smile','grin','grin','grin'][i],
   L=F(lerp(-42,-37,k),lerp(-18,-30,k)+(6*o if i<7 else 0),'fist',pi,8),R=F(lerp(44,46,k),lerp(-48,-74,min(1,k*1.2)) if i<9 else -72,'open',lerp(.8,.15,k),-9),
   fL=(lerp(8,-15,k),lerp(-9,0,min(1,k*2)),lerp(-.7,0,min(1,k*2)),1 if k<.5 else -1),fR=(lerp(33,15,k),lerp(-13,0,min(1,k*2)),lerp(-.9,0,min(1,k*2)),1),foam=(2*S(t),2*S(t,1.5)))
@anim('dando_um_tapa','acoes','Dando um tapa',10,16,False)
def _(t,i):
  hx,hy,ha=[(38,-46,.6),(26,-72,-.4),(16,-88,-.8),(12,-92,-.9),(52,-74,1.0),(57,-44,1.75),(54,-32,2.1),(51,-32,2.2),(44,-34,2.7),(38,-32,pi)][i]
  ro=[-.03,-.1,-.18,-.2,.12,.2,.2,.17,.06,-.035][i]
  def fx(c):
    if i in(4,5):
      for k in range(9):
        a=-1.25+k*.16+(.45 if i==5 else 0);r=61
        m=ell(c.X,c.Y,14+r*math.cos(a)*.85,-44+r*math.sin(a),1+k*.28,1+k*.28);c.fill(m,'white' if k>4 else 'lav')
    if i in(5,6,7):
      star(c,66,-40,[0,0,0,0,0,11,9,5][i],i*.3)
  return dict(t=t,rot=ro,x=[0,-3,-5,-5,4,7,7,6,2,0][i],eyes='angry' if 1<=i<=6 else 'normal',brow=(-2.5,-1) if 1<=i<=6 else (0,0),mouth='grit' if 1<=i<=5 else 'grin',L=F(-38,-34,'fist',pi,8),R=F(hx,hy,'open' if i<9 else 'fist',ha,-7 if i>3 else 9),foam=(-12*(ro+.035),0),under=[fx] if i in(4,) else [],over=[fx] if i>4 else [])
def notes(t):
  def f(c):
    for k,(x,col,g) in enumerate(((-64,'o1','n'),(62,'pink','N'),(-58,'pink','N'),(66,'green','n'))):
      q=(t+k*.25)%1
      if .05<q<.93:glyph(c,g,x+4*S(q,2),-34-62*q,col,2 if g=='n' else 2)
  return f
@anim('dancando_festa','acoes','Dançando (festa)',12,12)
def _(t,i):
  s=S(t);h=abs(S(t));d=dict(t=t,x=4*s,y=-7*h+3,rot=.09*s,sy=1.04-.07*(1-h),mouth='laugh',eyes='normal' if i%6 else 'arc',L=F(-43,-82-6*S(t,2),'open',-.4+.35*S(t,2),10),R=F(43,-82+6*S(t,2),'open',.4+.35*S(t,2),-10),fL=(-24+2*s,-7*h,-.35*h,-1),fR=(24+2*s,-7*h,.35*h,1),foam=(-3*s,3*(1-h)-1),under=[notes(t)]);return d
CC=['pink','cyan','y1','green','violet','o1']
def confetti(t,n=26,seed=4,x=72,y0=-146,y1=-2,front=False):
  def f(c):
    r=random.Random(seed)
    for k in range(n):
      px=r.uniform(-x,x);ph=r.random();sp=r.choice((1,1,2));col=CC[k%6];q=(t*sp+ph)%1
      e=int((t*12+k)%4);w,h=((5,3),(4,4),(3,5),(4,3))[e];rect(c,px+4*S(q,2,ph),lerp(y0,y1,q),w,h,col)
  return f
@anim('comemorando_vitoria','acoes','Comemorando vitória',12,12)
def _(t,i):
  h=abs(S(t));s=S(t);return dict(t=t,y=-12*h+4*(h<.2),sy=1.04-.09*(h<.2),sx=.98+.05*(h<.2),eyes='arc' if i%6 in(2,3,4) else 'normal',mouth='laugh',L=F(-46,-76-10*h,'open',-.5+.2*s,10),R=F(46,-76-10*h,'open',.5+.2*s,-10),fL=(-15-3*h,-10*h,-.45*h,-1),fR=(15+3*h,-10*h,.45*h,1),foam=(0,4*(.5-h)),under=[confetti(t)])
def bubble(c,x,y,k,col='white'):
  if k<.15:return
  X,Y=(c.X-x)/k,(c.Y-y)/k;m=ell(X,Y,0,0,14,11)|poly2(X,Y,[(-9,6),(-14,17),(-1,9)]);c.line(m);c.fill(m,'white');c.fill(m&(Y>7),'lav')
  if k>.7:glyph(c,'!',x,y-1,'red',2,False)
@anim('apontando_fala','acoes','Apontando (fala)',10,12)
def _(t,i):
  mo=[.2,.9,.5,1,.3,.8,.2,.9,.5,.1][i];b=1+.07*S(t,2)
  return breathe(t,mouth='talk',mo=mo,look=(.8,-.4),brow=(1,0),rot=.03,R=F(47,-56+2*S(t,2),'point',.95,-9),over=[lambda c:bubble(c,58,-112,b)])
# ===== cena =====
@anim('entrada','cena','Entrada',14,16,False)
def _(t,i):
  if i<8:
    d=run((i%8)/8);d['under']=[speed(i/8),dust(i/8,-34,2,9)];return d
  k=i-8;d=dict(t=t,rot=[-.24,-.2,-.1,.04,.0,-.035][k],x=[4,3,1,0,0,0][k],mouth='grin',look=(1,0) if k<3 else (0,0),fL=[(-4,0,-.3,1),(-6,0,-.2,1),(-12,0,0,1),(-15,0,0,-1),(-15,0,0,-1),(-15,0,0,-1)][k],fR=[(26,0,-.45,1),(25,0,-.3,1),(18,0,-.1,1),(15,0,0,1),(15,0,0,1),(15,0,0,1)][k],foam=([7,5,1,-2,1,0][k],0),
    L=F(-42,[-52,-46,-38,-30,-30,-30][k],'open' if k<2 else 'fist',-.9 if k<2 else pi,8),R=F([44,46,47,48,48,48][k],[-50,-56,-64,-72,-70,-70][k],'open',[.9,.6,.3,-.1,.3,.1][k],-9),
    under=[lambda c:[puff(c,38+j*9+k*3,-4-j*2-k,max(0,8-k*2-j)) for j in range(3)]] if k<4 else []);return d
@anim('saida','cena','Saída',14,16,False)
def _(t,i):
  if i<6:
    k=i;return dict(t=t,rot=[-.035,0,-.1,-.2,-.24,-.1][k],x=[0,0,-4,-8,-9,0][k],look=(0,0) if k<2 else (1,0),mouth='grin',R=F(*[(47,-66),(48,-70),(47,-60),(40,-50),(38,-48),(40,-46)][k],'open' if k<3 else 'fist',[.2,-.2,.4,.9,1,.9][k],-9 if k<3 else 10),L=F(*[(-37,-30),(-37,-30),(-42,-34),(-46,-44),(-47,-46),(-42,-40)][k],'fist',[pi,pi,3.3,3.6,3.7,3.3][k],9),fL=[(-15,0,0,-1),(-15,0,0,1),(-14,0,0,1),(-16,0,.15,1),(-18,0,.2,1),(-20,0,.5,1)][k],fR=[(15,0,0,1),(15,0,0,1),(14,-3,-.2,1),(12,-10,-.35,1),(12,-12,-.35,1),(16,-5,-.2,1)][k],foam=([0,0,1,3,3,-2][k],0))
  d=run((i-6)/8,.2);d['under']=[speed((i-6)/8),dust((i-6)/8,-34,2,8)];return d
def stick(x,y,a,L=30):
  def f(c):
    X,Y=rot(c.X-x,c.Y-y,-a);m=cap(X,Y,(0,8),(0,-L),1.2);c.fill(binary_dilation(m,np.ones((3,3),bool)),'ink');c.fill(m,'o1');c.fill(m&(Y<-L+4),'white')
  return f
@anim('apresentando','cena','Apresentando',12,10)
def _(t,i):
  mo=[.3,.9,.6,1,.4,.1,.8,1,.5,.9,.3,.1][i];a=.35+.16*S(t);y=-50+2*S(t);return breathe(t,mouth='talk',mo=mo,eyes=blink(i,5),rot=.02*S(t),L=F(-46,-46-4*S(t),'open',-1.0+.25*S(t),8),R=F(45,y,'fist',.3,-8),mid=[stick(45,y,a,38)])
@anim('explicando','cena','Explicando',12,10)
def _(t,i):
  mo=[.3,.9,.2,1,.6,.1,.9,.4,1,.5,.8,.1][i];tap=max(0,S(t,2));a=.5+.4*tap;return breathe(t,mouth='talk',mo=mo,eyes=blink(i,11),look=(.8,-.3),brow=(1.2*tap,0),L=F(-46,-50-3*S(t),'point',-1.35,8),R=F(44,-58+2*tap,'fist',.4,-8),mid=[stick(44,-58+2*tap,a,40)])
# ===== reações =====
@anim('surpresa','reacoes','Surpresa!',10,14,False)
def _(t,i):
  y=[0,5,-12,-15,-10,0,3,0,0,0][i];sq=[1,.91,1.09,1.06,1.03,.96,.97,1.01,1,1][i];o=i>=2
  def fx(c):
    if 2<=i<=6:
      for k in range(6):
        a=-2.6+k*.41;r=56+2.2*i;m=cap(c.X,c.Y,(r*math.cos(a),-62+r*.98*math.sin(a)*1.05),((r+6)*math.cos(a),-62+(r+6)*math.sin(a)*1.05),1);c.fill(m,'y1')
  return dict(t=t,y=y,sy=sq,sx=2-sq,eyes='wide' if o else 'shut',mouth='o' if o else 'smile',mo=[0,0,1,1.05,1,.9,.8,.75,.7,.7][i],brow=(2.6,0),L=F(-42,-58+y,'open',-.5,9) if o else F(-37,-28,'fist',pi),R=F(43,-58+y,'open',.5,-9) if o else F(38,-28,'fist',pi,-8),fL=(-15,min(0,y),0,-1),fR=(15,min(0,y),0,1),foam=(0,[0,3,-1,-4,-4,3,1,-1,0,0][i]),under=[fx])
@anim('uhul','reacoes','Uhul!',10,14,False)
def _(t,i):
  y=[3,5,-8,-15,-17,-13,-2,4,1,0][i];sq=[.96,.92,1.06,1.03,1,1.02,1.03,.94,.99,1][i];a=[0,0,.3,.7,1,1,1,.9,.8,.7][i];g=min(0,y)
  return dict(t=t,y=y,sy=sq,sx=2-sq,rot=-.12*a,eyes='arc' if 2<=i<=7 else 'normal',mouth='laugh',L=F(-38,-34+y,'fist',pi+.3,9),R=F(lerp(38,46,a),lerp(-32,-84,a)+y*.6,'fist',lerp(pi,.1,a),-10),fL=(-14,g,-.4*(y<0),-1),fR=(16,g*.7-(6 if y<-5 else 0),.6*(y<-5),1),foam=(0,[2,3,3,0,-3,-4,-3,3,1,0][i]),over=[lambda c:[spark(c,x,yy,7*math.sin(pi*min(1,max(0,(i-2-j)/5)))) for j,(x,yy) in enumerate(((62,-116),(-44,-104),(64,-62)))] if i>2 else None])
@anim('ops','reacoes','Ops!',10,10,False)
def _(t,i):
  k=[0,.5,1,1,1,1,1,1,1,1][i];sh=[0,0,0,1,-1,1,-1,.5,0,0][i]
  return dict(t=t,x=sh,rot=.14*k,y=2*k,eyes='squint' if 1<=i<=6 else 'wink',mouth='wavy' if i<7 else 'smirk',mo=t,brow=(1,1),L=F(-37,-30,'open',3.6,8),R=F(lerp(38,38,k),lerp(-32,-88,k),'open',lerp(1,-.5,k),-20),foam=(3*k,0),over=[lambda c:drop(c,-37,-88+[0,0,0,2,5,9,14,20,0,0][i],3.4)] if 2<=i<=7 else [])
@anim('que','reacoes','Quê?!',10,12,False)
def _(t,i):
  k=[0,-.3,.6,1.1,1,1,1,1,1,1][i];w=[0,0,0,0,1,-1,1,-1,0,0][i]
  return dict(t=t,rot=-.1*k,x=-2*k,eyes='wide',mouth='o',mo=.35+.25*k+.06*w,brow=(1.5,-.7,2),look=(.5*k,0),L=F(-42,lerp(-32,-44,k),'open',-1.25,8),R=F(44,lerp(-32,-66,k)+w,'open',lerp(1,.55,k),-9),foam=(-3*k,0),over=[lambda c:(glyph(c,'?',-41,-106+w,'cyan',2),glyph(c,'!',-28,-112-w,'pink',2))] if i>=3 else [])
@anim('hahaha','reacoes','Hahaha!',8,14)
def _(t,i):
  h=abs(S(t,1));s=S(t);return dict(t=t,rot=.16+.05*s,y=3-4*h,x=2*s,sy=.97+.05*h,sx=1.02-.03*h,eyes='arc',mouth='laugh',mo=.95+.12*h,tears=None,L=F(-19,-31-3*h,'fist',1.3,13),R=F(45,-52-6*h,'fist',1.0,-9),foam=(2*s,3*(.5-h)),fR=(15,-5*max(0,s),-.25*max(0,s),1),over=[lambda c:[drop(c,(-34 if j else 47)+(-9 if j else 9)*q,-76-14*math.sin(pi*q)+10*q,2.6) for j in(0,1) for q in[((t+j*.5)%1)] if q<.8]])
# ===== objetos =====
def sign(x,y,a):
  def f(c):
    X,Y=rot(c.X-x,c.Y-y,-a);m=cap(X,Y,(0,10),(0,-22),1.7);c.line(m);c.fill(m,'wood')
    b=rbox(X,Y,-17,-52,17,-22,2);c.line(b);c.fill(b,'board');c.fill(b&((Y>-24.5)|(X>14.5)),'o2');c.fill(b&(Y<-49.5),'y0')
    p=[((10 if i%2==0 else 5)*math.sin(i*pi/5),-(10 if i%2==0 else 5)*math.cos(i*pi/5)-36.5) for i in range(10)]
    s=poly2(X,Y,p);c.fill(binary_dilation(s,np.ones((3,3),bool)),'ink');c.fill(s,'y0')
  return f
@anim('segurando_placa','objetos','Segurando placa',10,10)
def _(t,i):
  a=.06+.12*S(t);y=-56-3*abs(S(t));return breathe(t,rot=-.04+.02*S(t),eyes=blink(i,7),R=F(45,y,'fist',.25,-8),mid=[sign(45,y,a)])
def trophy(x,y,a=0,sh=0):
  def f(c):
    X,Y=rot(c.X-x,c.Y-y,-a);h=(ell(X,Y,0,-24,16,9)&~ell(X,Y,0,-24,12,5.5));cup=poly2(X,Y,[(-11,-34),(11,-34),(9,-20),(4,-13),(-4,-13),(-9,-20)]);st=rbox(X,Y,-2.5,-14,2.5,-5,0);ba=rbox(X,Y,-8,-7,8,0,1)
    m=h|cup|st|ba;c.line(m);c.fill(h,'o1');c.fill(cup|st,'y1');c.fill(cup&(X>4),'o1');c.fill(cup&(X<-5),'y0');c.fill(ba,'wood');c.fill(ba&(Y<-5),'o2');c.fill(cup&(Y<-32),'y0')
    if sh:c.fill(cup&(abs(X+Y*.5+14-sh)<1.6),'white')
  return f
@anim('segurando_trofeu','objetos','Segurando troféu',12,10)
def _(t,i):
  y=-74-5*abs(S(t));return breathe(t,rot=-.08,mouth='laugh' if i>5 else 'grin',eyes='arc' if i>5 else 'normal',R=F(46,y,'fist',.05,-9),mid=[trophy(46,y-3,.08*S(t),(i-1)*4-8 if i<8 else 0)],over=[lambda c:spark(c,62,y-37,7*max(0,S(t,1,-.1))),lambda c:spark(c,32,y-22,5*max(0,S(t,1,.45)))])
@anim('segurando_coracao','objetos','Segurando coração',10,10)
def _(t,i):
  b=1+.12*max(0,S(t,2));return breathe(t,rot=.03,eyes='arc' if i in(6,7,8) else 'normal',mouth='smile',blush=True,look=(.7,.5),L=F(-37,-31,'fist',pi,8),R=F(37,-31,'open',1.35,-6),mid=[],over=[lambda c:heart(c,52,-48,14.5*b)])
def die(c,x,y,a,face,r=11.5):
  X,Y=rot(c.X-x,c.Y-y,-a);m=rbox(X,Y,-r,-r,r,r,3);c.line(m);c.fill(m,'white');c.fill(m&(((c.X-x)*.4+(c.Y-y))>6),'lav')
  o=5.6;P_={1:[(0,0)],2:[(-o,-o),(o,o)],3:[(-o,-o),(0,0),(o,o)],4:[(-o,-o),(o,o),(-o,o),(o,-o)],5:[(-o,-o),(o,o),(-o,o),(o,-o),(0,0)],6:[(-o,-o),(o,o),(-o,o),(o,-o),(-o,0),(o,0)]}[face]
  for px,py in P_:c.fill(ell(X,Y,px,py,2,2),'red' if face==1 else 'ink')
@anim('segurando_dado','objetos','Segurando dado',12,12)
def _(t,i):
  up=math.sin(pi*min(1,max(0,(i-1)/8)));fc=[5,5,3,3,1,1,4,4,2,6,6,5][i];a=(i-1)/8*pi*1.5 if 1<=i<=9 else 0
  return breathe(t,rot=.02,look=(.9,.4-1.4*up),mouth='grin' if up<.3 else 'smile',R=F(47,-34-(4 if i in(1,2) else 0)+(2 if i in(9,10) else 0),'open',1.2,-6),over=[lambda c:die(c,55,-56-42*up,a,fc)])
# ===== fx only (64) =====
def fx(name,label,n=8,fps=12,loop=True):
  def w(f):A['fx_'+name]=dict(name='fx_'+name,group='efeitos',label=label,frames=n,fps=fps,loop=loop,size=64,fx=f);return f
  return w
@fx('estrelas','Estrelas')
def _(c,t,i):star(c,-9,-10+2*S(t),14+S(t),.12*S(t));star(c,13,13-2*S(t),9.5-S(t),-.15*S(t))
@fx('coracoes','Corações')
def _(c,t,i):b=max(0,S(t,2));heart(c,-9,-8+1.5*S(t),12+1.4*b);heart(c,12,13-1.5*S(t),9.5+1.1*max(0,S(t,2,.4)))
@fx('confetes','Confetes',12)
def _(c,t,i):confetti(t,22,9,23,-30,26)(c)
@fx('faiscas','Faíscas')
def _(c,t,i):
  for x,y,r,p in((0,-9,15,0),(-17,8,8,.3),(16,11,9,.55),(0,21,6,.8)):spark(c,x,y,r*(.45+.55*abs(S(t,.5,p))))
@fx('fumaca','Fumaça',10,14,False)
def _(c,t,i):
  for x,y,r,p in((0,8,12,0),(-11,12,9,.05),(11,11,9.5,.1),(3,-4,9,.18),(-5,-12,7,.3),(6,-19,5,.38)):
    q=(t*1.25-p)
    if 0<=q<1:puff(c,x*(.6+.7*q),y-9*q,r*math.sin(pi*(.12+.88*q)))
def frames(a):
  o=[]
  for i in range(a['frames']):
    t=i/a['frames'] if a['loop'] else i/a['frames']
    if 'fx' in a:c=C(64,64,32,32);a['fx'](c,t,i);o.append(c.img())
    elif a['size']==128:o.append(draw(a['f'](t,i),128,128,64,139))
    else:o.append(draw(a['f'](t,i)))
  return o
if __name__=='__main__':
  os.makedirs('strips',exist_ok=True);man=[]
  for k,a in A.items():
    fr=frames(a);s=a['size'];im=Image.new('RGBA',(s*len(fr),s))
    for i,f in enumerate(fr):
      im.paste(f,(i*s,0));e=np.asarray(f)[...,3];b=[n for n,z in dict(T=e[0],B=e[-1],L=e[:,0],R=e[:,-1]).items() if z.any()]
      if b:print('clip',k,i,b)
    im.quantize(255,method=Image.Quantize.FASTOCTREE,dither=0).convert('RGBA')
    im.save(f'strips/{k}.png',optimize=True);man.append({**{x:a[x] for x in('name','group','label','frames','fps','loop','size')},'poster':{'pulando':6,'dando_um_tapa':5,'fx_fumaca':5,'saida':1,'piscando':4}.get(k,0 if a['loop'] else len(fr)-1)})
  json.dump(man,open('manifest.json','w'),ensure_ascii=False,indent=1)
  print(len(man),sum(a['frames'] for a in man))
  def sheet(ks,out,sc=1):
    w=max(A[k]['frames']*A[k]['size'] for k in ks);h=sum(A[k]['size'] for k in ks);im=Image.new('RGB',(w,h),(10,4,56));y=0
    for k in ks:t=Image.open(f'strips/{k}.png');im.paste(t,(0,y),t);y+=A[k]['size']
    im.save(out)
  for g in dict.fromkeys(a['group'] for a in A.values()):sheet([k for k in A if A[k]['group']==g],f'g_{g}.png')
