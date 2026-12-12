# Run with Python 3 and Pillow from a fresh working directory.
from PIL import Image,ImageDraw,ImageColor,ImageFilter
from math import *
from pathlib import Path
import json,random,shutil
Path('outputs').mkdir(exist_ok=True);Path('scratch').mkdir(exist_ok=True);root=Path('UpToTop');root.mkdir(exist_ok=True); manifest={};N=Image.Resampling.NEAREST
D='#281f50';W='#fffdf1';Y='#ffdc45';O='#ff862f';R='#f34668';C='#59edff';B='#338af5';G='#60e371';P='#aa78ff';K='#ff92c0';A='#513c89'
def new(w=64,h=None,c=None):return Image.new('RGBA',(w,h or w),c)
def e(i,x,y,a,b,c,o=None):ImageDraw.Draw(i).ellipse((x-a,y-b,x+a,y+b),c,o)
def r(i,x,y,u,v,c,d=0,o=None):ImageDraw.Draw(i).rounded_rectangle((x,y,u,v),d,c,o)
def l(i,p,c,w=1):ImageDraw.Draw(i).line(p,c,w)
def q(i,p,c,o=None):ImageDraw.Draw(i).polygon(p,c,o)
def paste(i,j,x,y):i.alpha_composite(j,(round(x),round(y)))
def outline(i,c=D):
 j=new(*i.size,c);j.putalpha(i.getchannel('A').filter(ImageFilter.MaxFilter(3)));paste(j,i,0,0);return j
def ball(i,x,y,a,b,c,s,h=W):
 e(i,x,y,a,b,s);e(i,x-1,y-1,a-1,b-1,c)
 if a>4:l(i,[(x-a+2,y-2),(x-a+3,y-3),(x-a+4,y-3)],h)
def shine(i,x,y,a,c=W):
 l(i,[(x-a,y),(x+a,y)],c);l(i,[(x,y-a),(x,y+a)],c)
 if a>=3:r(i,x-1,y-1,x+1,y+1,c)
def star(i,x,y,a,c=Y,o=D,t=-pi/2):q(i,[(round(x+cos(t+k*pi/5)*a*(.52 if k%2 else 1)),round(y+sin(t+k*pi/5)*a*(.52 if k%2 else 1))) for k in range(10)],c,o)
def save(path,i):
 f=root/(path+'.png');f.parent.mkdir(parents=True,exist_ok=True);i.save(f);manifest[path]={'size':i.size};return i
def strip(path,imgs,fps=10,loop=True,pivot=(.5,.5)):
 w,h=imgs[0].size;out=new(w*len(imgs),h)
 for a,i in enumerate(imgs):assert i.size==(w,h);paste(out,i,w*a,0)
 save(path,out);manifest[path].update(frame=[w,h],count=len(imgs),fps=fps,loop=loop,pivot=pivot)
names=['OrangeSlime','BluePenguin','PinkBunny','GreenFrog','PurpleGhost','YellowChick'];pal=[(O,'#df4850','#ffcb4f'),(B,'#3945ac',C),(K,'#dd5399','#ffd3df'),(G,'#18a785','#bbff75'),(P,'#6c47c7','#e2baff'),(Y,'#f99b2b','#fff798')]
clips=['Idle','Blink','Anticipation','Takeoff','Rising','Falling','Landing','DoubleJump','Collision','Stunned','PowerUp','Victory','Defeat']
def hero(k,m,f):
 t=tau*f/8;v=sin(t);u=cos(t);c,s,h=pal[k];i=new();arm=round(2*v);ang=0;dx=0;dy=0;stretch=round(v);face='normal'
 if m==1 and f in (2,3,4):face='shut'
 if m in [2,3,6,12]:stretch=([-0,-1,-2,-3,-4,-5,-6,-6],[-6,-3,1,4,5,4,3,2], [2,-2,-6,-5,-3,0,1,0],[0,-1,-2,-3,-4,-5,-5,-5])[[2,3,6,12].index(m)][f]
 if m in [3,4,5,7,10,11]:arm=-7+round(v*2)
 if m==3:dy=-round(f*.5)
 if m==4:stretch+=2;dy=-4
 if m==5:stretch-=2;dy=-3;face='o'
 if m==7:ang=-45*f;dy=-9;stretch=0;face='happy'
 if m==8:dx=[0,-4,-6,-5,-3,-2,-1,0][f];ang=-3*dx;face='x';dy=dx
 if m==9:ang=round(9*v);face='x';dy=-2
 if m==10:dy=round(-4+4*u);face='happy'
 if m==11:dy=-round(8*abs(sin(t/2)));face='happy';ang=round(7*v)
 if m==12:face='sad';arm=3
 if k==4 and m in (0,1):dy=-3+round(v*2)
 if k==2:
  for a in [-1,1]:
   x=32+a*7;y=21+round(v*a);r(i,x-4,y-10,x+4,33,s,4);r(i,x-4,y-10,x+3,32,c,4);r(i,x-2,y-7,x+1,28,'#ff5996',2);l(i,[(x-2,y-8),(x,y-9)],W)
 if k in [0,5]:
  if not k:ball(i,28,28,6,5,c,s);ball(i,23,24,3,3,h,c)
  else:q(i,[(27,28),(24,21),(31,24),(33,19),(36,25),(40,24),(37,30)],c)
 if k in [1,2,3,5]:
  for a in [-1,1]:ball(i,32+a*8,47,6,3,O if k in [1,5] else c,'#ce5153' if k in [1,5] else s)
 if k==3:
  for x in [24,40]:ball(i,x,29,7,7,c,s)
 if k==4:
  r(i,18,34,46,46,c); 
  for x in [22,32,42]:ball(i,x,45,5,4+round(sin(t+x)),c,s,c)
 for a in [-1,1]:
  if k:ball(i,32+a*15,41+arm,4,4,c,s,h)
 if k==0:
  r(i,15,37,49,50,s,6);r(i,15,37,49,47,c,5);e(i,32,37,15,12,c);e(i,30,34,12,8,h);e(i,32,37,13,8,c)
 else:
  r(i,18,25,46,48,s,11);r(i,18,25,45,45,c,10);l(i,[(22,29),(25,27),(32,27)],h,2)
 if k==1:
  for x in [27,37]:e(i,x,36,7,7,W)
  e(i,32,42,10,5,W);r(i,20,42,44,45,R,2);r(i,38,44,42,49,R,1);l(i,[(22,42),(41,42)],'#ff9290')
 if k in (2,3,5):e(i,32,44,8,3,h)
 if k==4:r(i,18,38,46,44,c);star(i,42,28,5,Y,None)
 y=[37,35,35,30,36,35][k];space=8 if k==3 else 6
 for a in [-1,1]:
  x=32+space*a
  if k==3:e(i,x,y,5,5,W)
  if face in ['normal','o','sad']:
   r(i,x-2,y-3,x+1,y+2,D,1);r(i,x-1,y-2,x,y-1,W)
   if face=='sad':l(i,[(x,y+3),(x,y+7+f//3)],C,2)
  elif face=='x':
   for b in [-1,1]:l(i,[(x-2,y-2*b),(x+2,y+2*b)],D,2)
  else:l(i,[(x-2,y+1),(x,y-1 if face=='happy' else y+1),(x+2,y+1)],D,2)
  if face!='sad':r(i,x+2*a-2,y+4,x+2*a+1,y+5,'#ff708a',1)
 y+=6 if k==3 else 4
 if k in [1,5]:q(i,[(28,y),(32,y-2),(36,y),(32,y+3)],O,'#ac4535')
 elif face in ('happy','o'):e(i,32,y,3 if face=='happy' else 2,3,D);l(i,[(31,y+1),(33,y+1)],R)
 else:l(i,[(29,y-1),(30,y+( -2 if face=='sad' else 1)),(34,y+(-2 if face=='sad' else 1)),(35,y-1)],D)
 if k==0:r(i,20,31,23,33,W,1);r(i,24,29,26,30,W)
 i=outline(i);box=i.getbbox();b=i.crop(box);w=b.width-round(stretch*.8);hh=b.height+stretch;b=b.resize((w,hh),N);out=new();paste(out,b,32-w//2+dx,52+dy-hh)
 if ang:out=out.rotate(ang,center=(32,29 if m==7 else 34))
 if m==9:
  for z in range(3):star(out,32+round(16*sin(t+z*tau/3)),7+round(3*cos(t+z*tau/3)),3)
 if m==10:
  for a in range(5):shine(out,32+round(25*cos(t+a*tau/5)),31+round(25*sin(t+a*tau/5)),3,Y)
 return out
for k,name in enumerate(names):
 save('Characters/'+name,hero(k,0,0))
 for m,clip in enumerate(clips):
  frames=[hero(k,m,f) for f in range(8)];strip('Animations/'+name+'/'+clip,frames,[8,20,24,30,12,12,26,20,20,10,14,12,10][m],m in (0,4,5,9,11),(.5,52/64))
  for f,i in enumerate(frames):save(f'Characters/{name}/{clip}/{f:02}',i)
worlds=['CloudyHills','CandyKingdom','LavaPeaks','CosmicHeights']
sets=[['#58c1fe','#bcf4fa','#e0faff','#8eddeb','#59bfc4','#378fad','#77eb94'],['#ff9cca','#ffe7b1','#fff5df','#ffb6c6','#ea79ac','#a55499','#fff2ea'],['#471f63','#ff9064','#ffa265','#ba5067','#802e5d','#432052','#ff653d'],['#171549','#563597','#7453b6','#403082','#382576','#211752','#55d7fd']]
def blend(c,d,t):return tuple(round(a+t*(b-a)) for a,b in zip(ImageColor.getrgb(c),ImageColor.getrgb(d)))
def obj(n,f):
 i=new(80);t=tau*f/16;a=round(3*sin(t));b=round(2*cos(t));x=40+a;y=40+b
 if n=='Cloud':
  for xx,yy,z in [(-17,4,11),(0,-3,17),(17,2,13)]:e(i,x+xx,y+yy,z,z,'#a4d9fc')
  for xx,yy,z in [(-17,4,11),(0,-3,17),(17,2,13)]:e(i,x+xx-1,y+yy-3,z-1,z-1,W)
  r(i,x-21,y+3,x+21,y+12,W,4)
 elif n in ['Grass','Flower']:
  for j in range(-2,3):q(i,[(38+j*3,55),(40+j*5+a,43+abs(j)*2),(42+j*3,55)],G if j%2 else '#28b878')
  if n=='Flower':
   l(i,[(40,54),(x,34)],'#209775',2)
   for j in range(5):e(i,x+round(6*sin(j*tau/5+a*.09)),34+round(6*cos(j*tau/5+a*.09)),4,4,W)
   e(i,x,34,4,4,Y)
 elif n in ['Tree','Lollipop']:
  r(i,36,34,44,70,'#985078' if n=='Tree' else W,2);r(i,36,40,38,68,'#ffc387')
  if n=='Tree':
   for xx,yy,z in [(-10,39,16),(11,40,15),(0,25,17)]:ball(i,x+xx,yy,z,z,G,'#23b18a','#caff81');e(i,x+xx-3,yy-6,6,4,'#acf765')
   for xx,yy in [(12,41),(-12,33),(5,23)]:ball(i,x+xx,yy,4,4,R,'#b43864')
  else:
   ball(i,x,32+b,21,21,R,'#ba3b83');l(i,[(x+round(j*.18*cos(j*.13+t)),32+b+round(j*.18*sin(j*.13+t))) for j in range(100)],W,4)
 elif n in ['Mushroom','Gumdrop']:
  y+=a;r(i,34,y,46,59,'#fff1be',4);r(i,24,y-13,56,y+4,R if n=='Mushroom' else C,8);l(i,[(28,y+3),(52,y+3)],'#ba4a85',2)
  for j in [-1,0,1]:e(i,40+j*10,y-7+abs(j)*5,3,3,W)
 elif n in ['Leaf','Petal','Ember','Particle']:
  y=12+round(54*f/16);x+=round(6*sin(t));e(i,x,y,5 if n=='Leaf' else 3,3,dict(Leaf=G,Petal=K,Ember=O,Particle=C)[n]);l(i,[(x-2,y),(x+1,y-1)],W)
  i.putalpha(i.getchannel('A').point(lambda p:int(p*max(0,sin(t/2)))))
 elif n=='Wind':
  for j in range(3):l(i,[(u,30+8*j+round(3*sin(u*.12+t))) for u in range(13+j*5,68-j*7)],(255,255,255,110))
 elif n=='Waterfall':
  r(i,24,5,56,68,'#5fcdff');r(i,29,5,39,68,C)
  for j in range(9):
   z=6+(j*17+f*4)%64;l(i,[(25+j*3,z),(25+j*3,min(z+9,69))],W,2)
  for j in range(6):e(i,23+7*j,68,6,5+round(2*sin(t+j)),W)
 elif n=='Lava':
  r(i,7,49,73,59,'#d53c44',4);r(i,8,46,72,54,O,4)
  for j in range(5):
   z=round(8*(.5+.5*sin(t+j*3)));e(i,16+j*12,47-z//2,8,z+1,Y);e(i,16+j*12,48-z//2,6,z,O)
 elif n=='Crystal':
  for xx,yy in [(-14,36),(14,32),(0,13)]:
   z=40+xx;q(i,[(z-10,yy+13),(z,yy),(z+10,yy+13),(z+6,61),(z-6,61)],P);q(i,[(z-9,yy+13),(z,yy),(z,59)],C);q(i,[(z,yy+13),(z+10,yy+13),(z+6,60)],A)
  shine(i,36,26+a,4+b)
 elif n=='Planet':
  ball(i,x,y,20,20,'#fc9e85','#cd5597');l(i,[(x-17,y+5),(x+15,y-9)],'#ffce87',4);l(i,[(x-19,y-1),(x-32,y+10),(x-32,y+14),(x-21,y+14),(x+22,y-4),(x+32,y-11),(x+29,y-14),(x+16,y-14)],'#ffe08f',4)
 elif n=='Asteroid':
  ball(i,x,y,13,12,'#9881d7',A);e(i,x-3,y+3,4,4,A);e(i,x+6,y-4,3,2,A)
 else:shine(i,40,40,5+a,Y);shine(i,40,40,3+b,W)
 return i if n in ['Cloud','Wind','Waterfall','Leaf','Petal','Particle','Ember','Twinkle'] else outline(i,A)
objs=['Cloud Grass Flower Tree Mushroom Leaf Wind Waterfall Petal','Cloud Lollipop Gumdrop Petal Flower Twinkle','Lava Ember Crystal Particle','Planet Asteroid Twinkle Crystal Particle'];scenes=[];layout={}
for h,name in enumerate(worlds):
 path='Environments/'+name+'/';p=sets[h];rng=random.Random(h);rand=rng.randint;scene=new(270,480);layout[name]=[]
 for n in objs[h].split():
  frames=[obj(n,f) for f in range(16)];strip(path+'Loops/'+n,frames,6 if n in ['Planet','Asteroid','Cloud'] else 12);save(path+'Decor/'+n,frames[4])
 for layer,rate in enumerate([0,.12,.34,.62,1.1]):
  i=new(270,480);fn=['Sky','Background','FarParallax','MiddleGround','Foreground'][layer];layout[name].append([fn,rate])
  if not layer:
   for y in range(480):l(i,[(0,y),(269,y)],blend(p[0],p[1],round(22*(.5-.5*cos(tau*y/480)))/22))
  elif layer==1:
   for j in range(85 if h==3 else 38):shine(i,rand(0,269),rand(4,475),rand(1,2),(255,255,245,160))
   if h!=3:
    for j in range(10):
     x=rand(-20,270);y=rand(24,455)
     for a in range(5):e(i,x+a*14,y-rand(0,6),18,rand(6,15),p[2])
     r(i,x-10,y,x+68,y+7,p[2],3)
   else:
    for j in range(3):paste(i,obj('Planet',j),[12,192,65][j],46+j*150)
  else:
   for side in range(2):
    j=new(270,480);col=p[layer+1];light=p[6];count=[0,0,4,3,2][layer]
    for a in range(count):
     y=rand(0,479);w=rand(44,94) if layer==2 else rand(30,62) if layer==3 else rand(12,31)
     for yy in [y-480,y,y+480]:
      z=yy
      if h<2:
       r(j,-w,z,w,z+143,col,w);e(j,0,z+145,w,32,col)
       for xx in range(4,w-5,13):r(j,xx,z+w+4,xx+4,z+w+rand(10,34),blend(col,p[2],.26),2)
       if h==1:
        for xx in range(0,w-4,9):
         v=z+w-round(sqrt(w*w-xx*xx));r(j,xx-6,v,xx+5,v+rand(12,26),light,5);l(j,[(xx-2,v+7),(xx+1,v+9)],K if xx%2 else C,2)
      else:
       q(j,[(-5,z),(w//2,z+16),(w,z+98),(w//2,z+147),(-5,z+185)],col);q(j,[(0,z+6),(w//2,z+16),(w,z+98),(w//3,z+55)],blend(col,light,.26));l(j,[(0,z+4),(w//2,z+16),(w//3,z+35),(w//2,z+54)],light,2)
      if layer==4:
       for xx in range(0,w,7):e(j,xx,z+10+xx//2,7,6,light)
    paste(i,j if not side else j.transpose(Image.Transpose.FLIP_LEFT_RIGHT),0,0)
  paste(scene,i,0,0);save(path+fn,i.resize((1080,1920),N))
 scenes.append(scene)
def spring(i,x,y,d):
 p=[(x+(-1)**j*7,round(y-j*d/5)) for j in range(6)];l(i,p,D,5);l(i,p,C,3);r(i,x-11,y-1,x+11,y+3,B,2,D);r(i,x-12,y-d-5,x+12,y-d+1,R,2,D);l(i,[(x-9,y-d-4),(x+8,y-d-4)],W)
materials={'Grass':('#ae5c54','#77ed57','#299e64'),'Stone':('#8079ae','#c5bfe0','#685895'),'Wood':('#ac5447','#ffc471','#e78a4c'),'Cloud':('#95c1ff',W,'#d1f9ff'),'Ice':('#4098f6',W,C),'Candy':('#ef6ba0',W,K),'Basalt':('#663854',O,R),'Cosmic':(A,C,P),'Moving':('#3b538f',Y,O),'Crumbling':('#bd7962','#ffcd83','#e69a62'),'Breakable':('#ca4a68','#ff9983',R),'Disappearing':(A,'#ffceff',P)}
def platform(n,f=0):
 i=new(96,48);s,c,h=materials[n];r(i,0,9,95,26,s,5,D)
 for x in range(0,96,16):
  r(i,x+1,16,x+13,22,blend(s,D,.25),2);l(i,[(x+3,17),(x+8,17)],blend(s,W,.3))
  if n=='Grass':q(i,[(x+1,26),(x+8,31+x%5),(x+14,26)],s,D)
  if n=='Cloud':e(i,x+8,21,7,7,h,D)
 r(i,0,7,95,17,h,4,D);r(i,1,8,94,13,c,3);l(i,[(4,9),(91,9)],W)
 for x in range(8,96,16):
  if n in ['Grass','Candy','Cloud']:e(i,x,14,5,4,h);e(i,x,12,4,3,c)
  if n=='Grass':l(i,[(x-3,11),(x-4,9),(x-2,10)],'#c2ff68')
  if n in ['Ice','Candy','Wood']:l(i,[(x-4,14),(x+1,9)],W if n!='Candy' else R,3)
  if n=='Moving':
   a=x+f%8-4;l(i,[(a-2,10),(a+1,12),(a-2,15)],D,2)
  if n in ['Breakable','Crumbling']:l(i,[(x,8),(x+3,12),(x-2,16),(x+2,21)],D,1+f//4)
 if n in ['Breakable','Crumbling'] and f:
  j=new(96,48)
  for a in range(6):
   y=round((f/7)**2*(15+a%3*2));paste(j,i.crop((a*16,0,a*16+16,27)),a*16,y)
  i=j;i.putalpha(i.getchannel('A').point(lambda a:round(a*(1-(f/7)**3))))
 if n=='Disappearing':i.putalpha(i.getchannel('A').point(lambda a:round(a*(1+cos(f*tau/8))/2)))
 return i
for n in materials:
 i=save('Tilesets/Platforms/'+n,platform(n));
 for a,b in enumerate(['Left','Repeat','Right']):save('Tilesets/Modular/'+n+'/'+b,i.crop((32*a,0,32*a+32,48)))
 if n in ['Moving','Crumbling','Breakable','Disappearing']:strip('Tilesets/Loops/'+n,[platform(n,f) for f in range(8)],12,n not in ['Crumbling','Breakable'])
i=new(128,80);q(i,[(14,22),(113,22),(89,51),(74,49),(51,71),(32,45)],'#844361',D);q(i,[(16,24),(74,24),(51,68),(34,44)],'#c26a50');paste(i,platform('Grass'),16,0)
for x in [26,77,99]:l(i,[(x,23),(x,39),(x-4,43)],'#249f74',3);e(i,x-3,35,4,2,G)
save('Tilesets/GrassIsland',i)
for n in ['Spring','RotatingSaw','Spikes','Fireball','Pendulum','Finish']:
 imgs=[]
 for f in range(16):
  t=tau*f/16;i=new();x=32;y=32
  if n=='Spring':spring(i,32,51,round(21+12*cos(t)))
  if n=='Spikes':
   for a in [14,32,50]:q(i,[(a-9,48),(a,21),(a+9,48)],'#aea7d2',D);q(i,[(a-6,46),(a,25),(a,42)],W);q(i,[(a-3,32),(a,23),(a+3,32)],R)
  if n=='RotatingSaw':
   q(i,[(32+round((26-7*(j%2))*sin(t+j*pi/9)),32+round((26-7*(j%2))*cos(t+j*pi/9))) for j in range(18)],'#caccf2',D);e(i,32,32,15,15,A,D);e(i,32,32,9,9,R,D);shine(i,30,30,3)
  if n=='Fireball':q(i,[(19,38),(22,13),(29,24),(33+round(4*sin(t)),4),(42,26),(48,21),(45,43)],R);ball(i,32,40,14,14,O,R);e(i,32,42,9,9,Y)
  if n=='Pendulum':
   x+=round(18*sin(t));y+=round(7*cos(t)**2);l(i,[(32,4),(x,y)],D,4);l(i,[(32,4),(x,y)],W,1);star(i,x,y,14,R,D);e(i,x,y,6,6,Y,D)
  if n=='Finish':
   r(i,10,6,14,60,Y,2,D)
   for a in range(6):
    for b in range(4):
     u=15+a*7;v=9+b*7+round(2*sin(t+a));r(i,u,v,u+6,v+6,[D,W][(a+b)%2])
  imgs.append(i)
 save('Tilesets/Objects/'+n,imgs[0]);
 if n!='Spikes':strip('Tilesets/Loops/'+n,imgs,16)
items=['Coin','Star','SuperSpring','LightningBoost','FeatherWings','CoinMagnet','BubbleShield','RocketJump']
def item(n,f):
 i=new(48);t=tau*f/12;x=24;y=24+round(2*sin(t))
 if n=='Coin':
  a=round(10*abs(cos(t)))+3;e(i,x,y,a+2,14,O,D);e(i,x-1,y-1,a,13,Y);e(i,x-1,y-1,max(1,a-3),10,'#ffa42c','#fff494');r(i,21,y-7,24,y+5,Y,1)
 if n=='Star':star(i,24,y,17,O,D,t*.2-pi/2);star(i,23,y-2,14,Y,None,t*.2-pi/2);shine(i,21,y-4,3)
 if n=='SuperSpring':spring(i,24,37,17+round(4*cos(t)));star(i,24,10+round(-4*cos(t)),5)
 if n=='LightningBoost':q(i,[(26,y-17),(10,y+3),(22,y+3),(17,y+18),(38,y-5),(27,y-5),(34,y-17)],Y,D);l(i,[(26,y-13),(16,y)],W,2)
 if n=='FeatherWings':
  for a in [-1,1]:
   for j in range(3):q(i,[(24,y),(24+a*(20-j*3),y-14+8*j),(24+a*(17-j*3),y-4+8*j),(24,y+11)],W,A)
  star(i,24,y+4,8)
 if n=='CoinMagnet':
  e(i,x,y+2,14,14,R,D);r(i,10,y-13,38,y+1,R,0,D);r(i,11,y-2,37,y+2,R);e(i,x,y+2,5,5,(0,0,0,0),D);r(i,19,y-14,29,y+2,(0,0,0,0));
  for a in [10,29]:r(i,a,y-13,a+9,y-7,C,0,D)
 if n=='BubbleShield':e(i,x,y,16,16,(73,196,255,135),A);e(i,x,y,15,15,None,C);q(i,[(15,y-6),(24,y-10),(33,y-6),(31,y+5),(24,y+11),(17,y+5)],B,W);shine(i,23,y,4)
 if n=='RocketJump':q(i,[(18,y+5),(24,y+18),(30,y+5)],O,D);q(i,[(12,y+11),(15,y-1),(24,y-17),(33,y-1),(36,y+11),(24,y+6)],R,D);r(i,17,y-10,31,y+8,W,5,D);e(i,x,y-2,4,4,C,D)
 shine(i,12+f*2,13+round(cos(t)*4),1+f%3);return i
for a,n in enumerate(items):
 path=('Collectibles/' if a<2 else 'PowerUps/');imgs=[item(n,f) for f in range(12)];save(path+n,imgs[0]);strip(path+'Loops/'+n,imgs,13)
for n in ['JumpBurst','LandingDust','SpeedTrail','RocketFlame','ShieldActivation','CollisionSparks','CollectibleSparkles','Explosion','ScreenImpact','VictoryConfetti']:
 imgs=[]
 for f in range(12):
  u=f/11;t=f*tau/12;i=new(96);x=y=48;g=random.Random(45)
  if n=='ShieldActivation':
   a=round(10+29*min(1,u*1.4));e(i,x,y,a,a,(65,200,255,65),C);e(i,x,y,a-2,a-2,None,W);shine(i,x-a*2//3,y-a*2//3,4)
  if n=='RocketFlame':
   for a,c in enumerate([R,O,Y,W]):q(i,[(34+3*a,14),(62-3*a,14),(57-2*a,42),(48+round(4*sin(t)),80-12*a+round(6*cos(t))),(39+2*a,42)],c)
  for j in range(12):
   v=tau*j/12;d=(9+u*31)*(1-j%2*.24);a=round(48+d*sin(v));b=round(48+d*cos(v));w=max(1,round(5*(1-u)))
   if n in ['JumpBurst','CollisionSparks','ScreenImpact']:
    if n=='JumpBurst' and j not in range(3,10):continue
    if n=='ScreenImpact':a=48+round(45*sin(v));b=48+round(45*cos(v))
    l(i,[(a,b),(a-round(3*w*sin(v)),b-round(3*w*cos(v)))],W if n=='JumpBurst' else [Y,R,W][j%3],w)
   if n=='LandingDust':e(i,48+(-1)**j*round(d*(1-j*.045)),48-round(j*u*1.5),w+2,w,(255,244,213,200))
   if n=='SpeedTrail':r(i,8+int((j*13+f*5)%44),20+5*j,78-j%3*6,22+5*j,[C,W,Y][j%3],1)
   if n=='CollectibleSparkles':shine(i,a,b,1+(w+j)%5,[Y,W][j%2])
   if n=='Explosion':e(i,a,b,w*2,w*2,R);e(i,a,b,w+2,w+2,O);e(i,a,b,w,w,Y)
   if n=='VictoryConfetti':
    for z in range(4):
     xx=g.randint(7,88);yy=(g.randint(0,46)+f*4)%86+4;l(i,[(xx,yy),(xx+round(4*sin(t+j)),yy+3)],[R,C,Y,G,P][(j+z)%5],2)
  if n not in ['RocketFlame','SpeedTrail','ShieldActivation']:i.putalpha(i.getchannel('A').point(lambda a:round(a*min(1,(1-u)*4))))
  imgs.append(i)
 strip('VFX/'+n,imgs,20,n in ['RocketFlame','SpeedTrail'])
font='0e11111f111111 1e11111e11111e 0f10101010100f 1e11111111111e 1f10101e10101f 1f10101e101010 0f10101711110f 1111111f111111 1f04040404041f 0702020212120c 11121418141211 1010101010101f 111b1515111111 11191513111111 0e11111111110e 1e11111e101010 0e11111115120d 1e11111e141211 0f10100e01011e 1f040404040404 1111111111110e 111111110a0a04 1111111515150a 11110a040a1111 11110a04040404 1f01020408101f 0e11131519110e 040c040404040e 1e01010e10101f 1e01010e01011e 1212121f020202 1f10101e01011e 0e10101e11110e 1f010204080808 0e11110e11110e 0e11110f01010e 00040000040000 01010204081010 04040404040004 0000041f040000 0000001f000000 00000000000404 00000000000000'.split();chars='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:/!+-. ';glyph=dict(zip(chars,font))
def text(s,z=2,c=W):
 i=new(len(s)*6+3,11)
 for a,ch in enumerate(s):
  for y,row in enumerate(bytes.fromhex(glyph[ch])):
   for x in range(5):
    if row&(16>>x):i.putpixel((2+6*a+x,2+y),ImageColor.getrgb(c))
 return outline(i).resize((i.width*z,11*z),N)
save('UI/Font/Atlas',text(chars,1));save('UI/Logo',text('UP TO TOP',4,Y))
def panel(w,h,c,z=7):
 i=new(w,h);r(i,0,0,w-1,h-1,D,z);r(i,2,2,w-3,h-3,blend(c,D,.42),z-1);r(i,2,2,w-3,h-6,c,z-1);l(i,[(6,3),(w-7,3)],blend(c,W,.56));return i
for n,w,h,c in [('Panel',238,340,A),('Card',64,74,B),('Selected',64,74,Y),('Row',206,36,'#372b6b'),('Pill',78,28,A),('Slot',44,44,A),('Track',12,288,A),('Handle',20,20,Y),('ToggleOn',46,24,G),('ToggleOff',46,24,A),('ProgressFill',6,8,G)]:
 i=panel(w,h,c,min(8,w//2)) if w>6 else new(w,h,c)
 if 'Toggle' in n:e(i,33 if n=='ToggleOn' else 12,10,8,8,W,D)
 save('UI/Parts/'+n,i)
for n,c in [('Primary',G),('Secondary',B),('Gold',Y),('Danger',R),('Disabled','#88869f')]:
 for state in ['Normal','Pressed']:
  i=new(166,46);paste(i,panel(166,46 if state=='Normal' else 43,c,11),0,3 if state=='Pressed' else 0);save('UI/Buttons/'+n+state,i)
for n in ['Play','Pause','Back','Next','Close','Settings','Shop','Home','Lock','Check','Trophy','Clock','Gift','Flag','Music','Sound','Crown','Retry']:
 i=new(32)
 if n=='Play':q(i,[(8,4),(27,16),(8,27)],W)
 if n=='Pause':
  for x in [7,19]:r(i,x,6,x+5,25,W,1)
 if n in ['Back','Next']:l(i,[(21,5),(10,16),(21,26)],W,5);i=i if n=='Back' else i.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
 if n=='Close':l(i,[(7,7),(24,24)],R,5);l(i,[(7,24),(24,7)],R,5)
 if n=='Settings':
  for a in range(8):e(i,round(16+10*cos(a*pi/4)),round(16+10*sin(a*pi/4)),3,3,W)
  e(i,16,16,10,10,W);e(i,16,16,5,5,A)
 if n in ['Shop','Lock']:e(i,16,12,7,9,None,W);e(i,16,12,6,8,None,W);r(i,5,11,27,27,Y,3);e(i,16,18,3,3,D);r(i,15,18,17,23,D)
 if n=='Shop':r(i,6,13,26,26,O,1);star(i,16,19,7,Y,None)
 if n=='Home':q(i,[(3,15),(16,4),(29,15)],R);r(i,7,15,25,26,W);r(i,14,19,18,26,A)
 if n=='Check':l(i,[(4,16),(12,24),(27,6)],G,5)
 if n=='Trophy':e(i,16,11,13,6,None,Y);r(i,8,4,24,19,Y,5);r(i,14,17,18,25,O);r(i,8,24,24,27,Y);star(i,16,11,5,W,None)
 if n=='Clock':e(i,16,16,12,12,C);e(i,16,16,10,10,W);l(i,[(16,8),(16,16),(22,18)],D,3)
 if n=='Gift':r(i,5,10,26,27,R);r(i,3,9,28,14,K);r(i,14,6,18,27,Y);e(i,12,7,4,3,Y);e(i,20,7,4,3,Y)
 if n=='Flag':i=imgs[0] if False else Image.open(root/'Tilesets/Objects/Finish.png').resize((32,32),N)
 if n=='Music':l(i,[(11,23),(11,8),(25,5),(25,20)],W,3);e(i,8,23,5,4,W);e(i,22,20,5,4,W)
 if n=='Sound':q(i,[(4,12),(10,12),(17,6),(17,26),(10,20),(4,20)],W);ImageDraw.Draw(i).arc((8,6,26,26),300,60,W,3)
 if n=='Crown':q(i,[(4,7),(10,15),(16,4),(22,15),(28,7),(25,25),(7,25)],Y);e(i,16,18,3,3,R)
 if n=='Retry':ImageDraw.Draw(i).arc((5,5,26,26),0,310,W,4);q(i,[(25,3),(25,13),(15,12)],W)
 save('UI/Icons/'+n,outline(i))
for n in ['3','2','1','GO!']:save('UI/Countdown/'+n.replace('!',''),text(n,7,Y))
for n in ['PLAY','SHOP','SETTINGS','CHOOSE','PAUSED','VICTORY','DEFEAT','REWARDS','RANKING','RESUME','RETRY','HOME','CLAIM','BUY','SELECT','RACE','NEXT'] :save('UI/Labels/'+n,text(n))
def get(path):return Image.open(root/(path+'.png')).convert('RGBA')
uis=[]
for mode in ['MainMenu','CharacterSelection','CharacterShop','Settings','RaceHUD','RaceCountdown','PauseMenu','Leaderboard','Victory','Defeat','Rewards']:
 layers=[];ui=new(270,480)
 def add(path,x,y,w=None,h=None,bind=None):
  i=get(path);w=w or i.width;h=h or i.height;x=round(x-w/2);y=round(y-h/2);paste(ui,i.resize((w,h),N),x,y);layers.append(dict(asset=path,x=x,y=y,width=w,height=h,bind=bind))
 def part(n,x,y,*a):add('UI/Parts/'+n,x,y,*a)
 def icon(n,x,y):add('UI/Icons/'+n,x,y)
 def label(s,x,y,z=2,bind=None):
  i=text(s,z);paste(ui,i,x-i.width//2,y-i.height//2);layers.append(dict(text=s,center=[x,y],scale=z,bind=bind))
 def btn(n,y,c='Primary'):add('UI/Buttons/'+c+'Normal',135,y);label(n,135,y-2)
 if mode in ['MainMenu','CharacterSelection','CharacterShop','RaceHUD','RaceCountdown']:
  part('Pill',54,31);add('Collectibles/Coin',29,30,30,30);label('1250',62,30,1,'coins')
 if mode=='MainMenu':
  icon('Settings',237,31);add('UI/Logo',135,116);add('Characters/OrangeSlime',135,207,160,160);btn('PLAY',309);btn('SHOP',365,'Gold');btn('RANKING',421,'Secondary')
 elif mode.startswith('Race'):
  part('Pill',147,31);label('01:28',147,30,2,'timer');icon('Pause',238,30);part('Track',249,239);part('ProgressFill',249,309,6,138,'height');part('Handle',249,240,20,20,'position');icon('Flag',246,82);label('2/6',34,70,2,'rank');
  for a in range(2):part('Slot',38+50*a,432);add('PowerUps/'+items[2+a],38+50*a,431,40,40,'slot'+str(a))
  if mode=='RaceCountdown':add('UI/Countdown/3',135,214,None,None,'countdown')
 else:
  part('Panel',135,243);icon('Close',230,94);label(dict(CharacterSelection='CHOOSE',CharacterShop='SHOP',Settings='SETTINGS',PauseMenu='PAUSED',Leaderboard='RANKING',Victory='VICTORY',Defeat='DEFEAT',Rewards='REWARDS')[mode],135,119)
  if mode.startswith('Character'):
   for a,name in enumerate(names):
    x=65+a%3*70;y=186+a//3*83;part('Selected' if not a else 'Card',x,y);add('Characters/'+name,x,y-6);label(['SLIME','PENGUIN','BUNNY','FROG','GHOST','CHICK'][a] if mode.endswith('Selection') else ['OWNED','200','300','400','500','600'][a],x,y+23,1)
   btn('SELECT' if mode.endswith('Selection') else 'BUY',358)
  if mode=='Settings':
   for a,s in enumerate(['MUSIC','SOUND','VIBRATE']):y=180+56*a;part('Row',135,y);label(s,95,y);part('ToggleOn',204,y)
   btn('BACK',362)
  if mode=='PauseMenu':
   for a,s in enumerate(['RESUME','RETRY','SETTINGS','HOME']):btn(s,175+a*62,['Primary','Gold','Secondary','Danger'][a])
  if mode=='Leaderboard':
   for a,name in enumerate(names):
    y=162+a*41;part('Row',135,y);label(str(a+1),49,y);add('Characters/'+name,81,y,43,43);label(name.upper(),141,y,1,'name'+str(a));label('01:'+str(20+a),211,y,1,'time'+str(a))
  if mode in ['Victory','Defeat','Rewards']:
   if mode=='Rewards':add('UI/Icons/Gift',135,204,96,96)
   else:add('Characters/OrangeSlime/'+mode+'/05',135,205,128,128,'player')
   add('Collectibles/Coin',102,281);label('+100',155,281,2,'reward');btn({'Victory':'NEXT','Defeat':'RETRY','Rewards':'CLAIM'}[mode],351)
 (root/'UI/Layouts').mkdir(exist_ok=True);(root/'UI/Layouts'/(mode+'.json')).write_text(json.dumps(layers,indent=2));uis.append(ui)
board=new(1150,970,D);paste(board,get('UI/Logo'),28,19);paste(board,text('SPRITE LIBRARY   /   01',2,C),829,31)
for k,n in enumerate(names):paste(board,get('Characters/'+n).resize((160,160),N),27+187*k,66)
for a,s in enumerate(scenes):
 b=s.copy();
 for j in range(4):
  x=[36,148,16,118][j];y=401-j*104;paste(b,platform(['Grass','Candy','Basalt','Cosmic'][a]),x,y);paste(b,hero((a+j)%6,0,0),x+16,y-45) if j%2==0 else paste(b,item(items[(a+j)%8],0),x+24,y-47)
 paste(b,obj(['Tree','Lollipop','Crystal','Planet'][a],3),-9,102);paste(board,b,17+a*282,254);paste(board,text(['CLOUDY HILLS','CANDY KINGDOM','LAVA PEAKS','COSMIC HEIGHTS'][a]),24+a*282,220)
for j,n in enumerate(items):paste(board,item(n,0).resize((96,96),N),35+j*141,752)
for j,n in enumerate(['Primary','Gold','Secondary','Danger']):paste(board,get('UI/Buttons/'+n+'Normal'),25+193*j,878);paste(board,text(['PLAY','SHOP','NEXT','RETRY'][j]),80+193*j,888)
for j,n in enumerate(['Trophy','Gift','Crown','Settings','Lock']):paste(board,get('UI/Icons/'+n).resize((54,54),N),797+j*65,872)
board.convert('RGB').save('outputs/Library.png');sheet=new(1080,1440,D)
for a,i in enumerate(uis):paste(sheet,scenes[a%4],a%4*270,a//4*480);paste(sheet,i,a%4*270,a//4*480)
sheet.resize((756,1008)).save('scratch/ui.png')
(root/'manifest.json').write_text(json.dumps(manifest,indent=1));(root/'parallax.json').write_text(json.dumps(layout,indent=2));(root/'UI/Font/metrics.json').write_text(json.dumps(dict(order=chars,firstX=1,y=1,cell=[7,9],advance=6)))
for p in root.rglob('*.json'):
 data=json.loads(p.read_text());
 if p.parent.name=='Layouts':
  for node in data:
   if 'asset' in node:assert node['asset'] in manifest
for path,m in manifest.items():
 im=get(path);assert tuple(m['size'])==im.size
 if 'count' in m:
  w,h=m['frame'];assert im.size==(m['count']*w,h)
  if path.startswith('Animations/'):
   for f in range(m['count']):
    tile=im.crop((f*w,0,f*w+w,h));assert tile.tobytes()==get(path.replace('Animations','Characters')+f'/{f:02}').tobytes();a,b,c,d=tile.getbbox();assert min(a,b,64-c,64-d)>0
print(len(manifest),sum('count' in m for m in manifest.values()))
(root/'README.md').write_text('''# UP TO TOP | race kit

Use a 270 × 480 logical viewport. The 1080 × 1920 environment PNGs have 4 physical pixels per logical pixel on each axis. Display them at one quarter size; all other graphics use logical pixels. Use integer scale, nearest sampling, no mipmaps and lossless alpha. Prefer packing only the strips OR the loose frames in a build.

## Motion
manifest.json keys are case-sensitive relative asset paths without .png. Strips run left to right, one row, no padding. frame = cell width and height, fps = suggested playback rate. pivot is normalized from the top left. Character foot anchor is (32,52), equivalent to (0.5,0.1875) from bottom left. Keep transparent margins. In Unity use multiple sprites and grid-by-cell slicing; in Godot use a horizontal frame grid or load frames into animations. Use untrimmed rects. Trigger Blink occasionally over Idle. Hold last frame of Defeat. Leave vertical travel to physics; takeoff and landing include small pose offsets. Use a stable collision shape independent of pixels.

## Worlds
parallax.json lists layers back to front with suggested camera ratios. For rising camera distance d in logical px draw copies at y = round(d × ratio) modulo 480 and y minus 480. Place Decor or the corresponding Loops, not both. Stagger phases. Mask waterfall ends behind ledges. Place Grass and Flower with local y 55 at the ground, Tree at 70. Use sparse foreground accents on outer edges. The PNG planes do not animate by themselves.

## Platforms
Snap platform top at local y 7. Join Left, any number of Repeat tiles, then Right with 32 px steps. Moving animates tread; drive its transform separately. Trigger break and crumble once, then hide; disable disappearing collider near minimum alpha. Spring loop starts extended, compresses at frame 8 and releases by 16. Use Finish as a marker. Collision shapes, spawning, camera and game logic are not included.

## Interface
UI/Layouts are ordered JSON drawing recipes, not engine scenes. Image rectangles start at top left; text positions are centers. bind marks example data to replace. Draw Atlas cells per metrics.json; the 1px outline overlaps adjacent cell edges. Use uppercase. Add touch areas independently. Remap outer margins to device safe areas. Use center stretch for panels and buttons, preserving 12px corners. Gold, green, blue, red and disabled styles have normal and pressed variants. Menu controls are visuals only.
''')
# Render a short looping motion proof using exported PNG strips
from functools import lru_cache
@lru_cache(None)
def cached(p):return get(p)
def frame(p,f):
 m=manifest[p];w,h=m['frame'];x=f%m['count']*w;return cached(p).crop((x,0,x+w,h))
planes=[[get('Environments/'+name+'/'+n).resize((270,480),N) for n,_ in layout[name]] for name in worlds];proof=[]
for f in range(48):
 out=new(1080,480,D);t=tau*f/48
 for k,name in enumerate(worlds):
  b=new(270,480);d=round(32-32*cos(t))
  for j,layer in enumerate(planes[k]):
   y=round(d*layout[name][j][1]);paste(b,layer,0,y);paste(b,layer,0,y-480)
  for a,n in enumerate(objs[k].split()):
   px,py=[[(140,23),(70,291),(33,291),(2,276),(210,107),(150,222),(60,95),(210,338),(30,42)],[(30,46),(177,92),(1,291),(118,201),(55,291),(158,3)],[(19,300),(126,182),(181,102),(57,46)],[(18,17),(182,59),(156,145),(13,285),(106,291)]][k][a];paste(b,frame('Environments/'+name+'/Loops/'+n,f+a),px,py+round(d*.62))
  for a in range(2):
   x=24+125*a;y=340-184*a+d;paste(b,platform(['Grass','Candy','Basalt','Cosmic'][k]),x,y);z=f%24;u=round(57*sin(pi*z/24));paste(b,frame('Animations/'+names[(2*k+a)%6]+('/Rising' if z<12 else '/Falling'),f),x+16,y-45-u);paste(b,frame('Collectibles/Loops/'+['Coin','Star'][a],f),x+24,y-153)
  paste(out,b,270*k,0)
 proof.append(out.convert('RGB').quantize(256))
proof[0].save('outputs/Motion.gif',save_all=True,append_images=proof[1:],duration=80,loop=0)
