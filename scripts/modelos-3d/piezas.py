# Las piezas que no tienen archivo del cliente, modeladas a partir de sus fotos. Son aproximadas:
# si llega el STL o 3MF de una, se usa ese. Uso: python3 piezas.py [nombre ...] (sin nombres, todas).
from base import *
import sys
def luna():
    p=Pieza();th=np.linspace(PI,0,120);z0=78;m=revol(np.c_[75*np.sin(th)+1e-3,75*np.cos(th)+z0],240)
    if '--relieve' in sys.argv: # para el GLB, que no lleva imagen: los cráteres van en la forma
        im=bpy.data.images.load(__file__.replace('piezas.py','luna.jpg'));w,h=im.size;g=np.array(im.pixels[:]).reshape(h,w,4)[...,0];g=__import__('scipy.ndimage',fromlist=['x']).gaussian_filter(g,5,mode=('nearest','wrap'));q=m[0]-[0,0,z0];n=np.linalg.norm(q,axis=1)+1e-9;q/=n[:,None]
        k=g[np.clip(((np.arcsin(np.clip(q[:,2],-1,1))/PI+.5)*h).astype(int),0,h-1),((np.arctan2(q[:,1],-q[:,0])/2/PI+.5)*w).astype(int)%w];m=(m[0]+q*((k-.6)*6*np.clip(1.6-1.6*np.abs(q[:,2]),0,1))[:,None],m[1])
    p.mas(m,1);p.mas(revol([(.01,0),(50,0),(54,2),(54,5),(48,8),(30,10)],96),2);p.guardar('luna',['#F6F1E4','#F1ECE0'])
def exhibidor():
    p=Pieza();M,C,N=1,2,3
    def disco(poli,z,h,cre=3.2):
        p.mas(mov(ext(poli,h-3,.8),(0,0,z)),M);p.mas(mov(ext(poli.buffer(.5),4,1.6),(0,0,z+h-4)),C);p.mas(mov(ext(poli.buffer(-6),1.2,.3),(0,0,z+h-.7)),M)
    g=lambda x,y,r:Point(x,y).buffer(r,quad_segs=48)
    p.mas(ext(g(0,0,121),9,1),N);disco(g(0,0,125),7,16)
    disco(g(8,-22,54),78,18);p.mas(revol([(0.01,20),(13,20),(13,80),(.01,80)],48),C);v=p.v[-1];v+=[8,-22,0]
    x=np.linspace(-70,70,60);k=LineString(np.c_[x,52+24*np.cos(x/70*PI/2)]).buffer(34,quad_segs=32).buffer(25).buffer(-25);disco(k,175,20)
    for s in(-1,1):
        w=revol([(.01,20),(13.5,20),(13.5,178),(.01,178)],48);p.mas(mov(w,(s*68,54,0)),C)
    p.guardar('exhibidor',['#5B322E','#EBD2A6','#202022'])
def cactus():
    p=Pieza();est=lambda n:(lambda a:1-.075*np.abs(np.sin(a*n/2))**.6*1+.0)
    est=lambda n:(lambda a:.93+.07*np.abs(np.cos(a*n/2))**.7)
    p.mas(tubo(camino([(0,0,60),(0,0,231)],0,1),27.5,288,forma=est(36)),1)
    for x,zt,zh,r in((-66,231,175,17.2),(64,190,141,16.4)):p.mas(tubo(camino([(np.sign(x)*14,0,zh),(x,0,zh),(x,0,zt)],[0,30,0],1),r,216,forma=est(27)),1);s=np.sign(x);p.mas(tubo(np.array([(s*24.5,0,zh),(s*28.5,0,zh)]),r+1,64,tapas=False),1)
    p.mas(revol(redondo([(.01,0),(80,0),(80,23),(75.5,23),(74,6),(33,6),(30.5,10),(30.5,66),(27,66),(27,60),(.01,60)],[0,3,2,2,6,5,5,2,1,0,0]),160),2);p.guardar('cactus',['#4F6E35','#C99A78'])
def choclo():
    p=Pieza();rng=np.random.default_rng(3);R=31;H=9.6;N=17
    def grano(w,h,d):
        # caja redondeada: superelipsoide
        u=np.linspace(-PI/2,PI/2,15);a=np.arange(28)*2*PI/28;s=lambda x,e:np.sign(x)*np.abs(x)**e
        return rejilla(np.stack([w/2*s(np.cos(u),.45)[:,None]*s(np.cos(a),.42),d/2*s(np.cos(u),.45)[:,None]*s(np.sin(a),.42),np.repeat(h/2*s(np.sin(u),.5)[:,None],28,1)],-1))
    z=16;zs=[]
    for i in range(N+4):
        rr=np.interp(i,[0,1,2,14,16,18,19,20],[21,27,R,R,28.5,24.5,19.5,13]);n=int(np.interp(rr,[13,19.5,24.5,28.5,31],[6,8,10,11,12]));w=2*PI*(rr+1)/n*.95
        for j in range(n):
            g=rot(mov(grano(w,H*.97,13),(0,-(rr-1.5+rng.normal()*.25),z)),360/n*(j+.5*(i%2))+i*3.0,'z');p.mas(g,1)
        zs.append(z);z+=H*.86
    p.mas(revol([(.01,8),(19,9),(26,20),(26,150),(20,170),(10,z-2),(.01,z)],48),1);p.mas(revol(redondo([(.01,z-6),(10.5,z-6),(9.5,z+3),(1.6,z+17),(.01,z+18)],[0,1,2,2,0]),64),1);p.mas(revol(redondo([(.01,0),(8,0),(8.6,14),(.01,14)],[0,1,0,0]),64),1);p.guardar('choclo',['#F2C108'])
def celular():
    p=Pieza();q=camino([(0,0,2.8),(36,0,88),(86,0,2.8),(112,0,21)],[0,11,8,0],1)
    q=q[:,[1,0,2]]*[1,-1,1]
    for i in range(15):p.mas(tubo(q+[(i-7)*5.1,0,0],2.95,20),1)
    p.guardar('celular',['#BC8450'])
def vertical():
    p=Pieza();r=11.2;s=26.6;zb,zt=r,112-r
    for y,m in((-19,1),(19,-1)):
        P=[(-3*s,y,zb)];
        for i in range(7):
            x=(i-3)*s;a=[(x,y,zt),(x,y,zb)] if i%2 else [(x,y,zb),(x,y,zt)];P+=a
        P=P[1:];p.mas(tubo(camino([(m*a,b,c) for a,b,c in P],s/2,1),r,36),1)
    p.mas(mov(ext(rrect(6*s+8,40,4),3.5,.6),(0,0,0)),1);p.guardar('vertical',['#E0834A'])
def auriculares():
    p=Pieza();r=8.6;d=14
    base=[(0,0,r),(0,-0,r)];n=6
    for i in range(n):
        x=(i-(n-1)/2)*d;bajo=[(x,52,r),(x,-52,r),(x,-52,r+27),(x,52,r+36)]
        arr=[(x,52,232),(x,14,226),(x,-34,224),(x,-46,226),(x,-46,243)]
        if i in(0,n-1):p.mas(tubo(camino(bajo+arr,[0,13,13,14,14,20,20,9,0],1),r,32),1)
        else:p.mas(tubo(camino(bajo+[(x,52,64)],[0,13,13,12,0],1),r,32),1);p.mas(tubo(camino([(x,46,231)]+arr[1:],[0,20,20,9,0],1),r,32),1)
    p.guardar('auriculares',['#EFECE2'])
def columna():
    p=Pieza();p.mas(ext(rrect(92,92,1.5),4,.6),1);p.mas(mov(ext(rrect(58,58,1),7,.6),(0,0,4)),1)
    p.mas(revol(redondo([(.01,11),(28,11),(28,17),(25,18.5),(25,22),(.01,22)],[0,2.8,2.8,.5,1.5,0]),96),1)
    n=16;f=lambda a,z:1-.085*np.clip(np.cos(a*n)*1.6+.35,0,1)**.8*np.clip((z-25)/5,0,1)**.5*np.clip((172-z)/5,0,1)**.5
    z=np.r_[21,22,np.linspace(24,32,14),np.linspace(34,164,40),np.linspace(165,174,16),177];p.mas(revol(np.c_[np.interp(z,[21,24,177],[25,23.6,20.8]),z],384,f),1)
    p.mas(revol(redondo([(.01,176),(21.5,176),(24,179),(21.5,182),(22,184),(27,189),(22,193),(.01,193)],[0,1,2.4,1,1,4,1,0]),96),1)
    x=np.linspace(-52,52,60);arr=202+20*(1-(x/52)**2);pf=Polygon(np.r_[np.c_[x,arr],[(52,196),(-52,196)]]);vol=unary_union([pf]+[Point(s*46,198).buffer(11.5,quad_segs=24) for s in(-1,1)]).buffer(-1.5).buffer(1.5)
    W=52;m=mov(parado(ext(vol,W,.8)),(0,W/2,0));
    # apoyo cóncavo de lado a lado
    v=m[0];p.mas(ext_c(vol,W),1)
    for c in(-1,1):
        for s in(-1,1):
            t=np.linspace(0,2.35*2*PI,130);rr=10.4*(1-t/t[-1]*.86);q=np.c_[s*(46+rr*np.sin(t)*1),np.full(130,c*(W/2+.1)),198+rr*np.cos(t)];p.mas(tubo(q,1.1,12),1)
        x=np.linspace(-44,44,60);p.mas(tubo(np.c_[x,np.full(60,c*(W/2+.1)),200+18*(1-(x/50)**2)],1,12),1);p.mas(tubo(np.c_[x[8:-8],np.full(44,c*(W/2+.1)),np.full(44,200.)],1,12),1)
    p.guardar('columna',['#EDEAE0'])
def ext_c(pol,W):
    # prisma en Y con el borde de arriba hundido al medio
    q=np.array(pol.exterior.segmentize(1.5).coords)[:-1];Y=np.linspace(-W/2,W/2,25);A=np.stack([np.c_[q[:,0],np.full(len(q),y),q[:,1]-np.clip((q[:,1]-198)/12,0,1)*np.where(q[:,1]>199,1,0)*6*(1-(2*y/W)**2)] for y in Y]);v,t=rejilla(A,True,False)
    a=parado(ext(pol,.4,.05));c=mov(a,(0,-W/2+.2,0));b=mov(a,(0,W/2+.2,0));return np.r_[v,c[0],b[0]],np.r_[t,c[1]+len(v),b[1]+len(v)+len(c[0])]
def arco():
    p=Pieza();r=5.6
    def bucle(w,h,z=None,n=1.):return camino([(-w,0,0),(-w,h,0),(w,h,0),(w,0,0)],w*.999,1)
    # respaldo: tres arcos encajados, inclinados, que abajo se doblan y cierran en la base
    for i in range(3):
        w=31-i*9.3;L=122-i*9.3
        q=[(-w,-30+i*9.3,0),(-w,8,0),(-w,8+L*.33,L),(w,8+L*.33,L),(w,8,0),(w,-30+i*9.3,0)]
        Q=camino([(-w,0,0),(-w,L+w*0,0),(w,L,0),(w,0,0)],w*.998,1)  # plano (x,s)
        s=Q[:,1];x=Q[:,0];B=camino([(0,0,0),(0,-34,0),(0,-34+130*math.sin(math.radians(24)),130*math.cos(math.radians(24)))],[0,18,0],.5)
        su=np.r_[0,np.cumsum(np.linalg.norm(np.diff(B,axis=0),axis=1))];F=lambda s:np.c_[[np.interp(s,su,B[:,k]) for k in range(3)]].T
        # abajo: medio círculo acostado
        t=np.linspace(0,PI,40)[1:-1];semi=np.c_[w*np.cos(t),w*np.sin(t)*.9,np.zeros(38)]
        up=np.c_[x,F(s)[:,1],F(s)[:,2]];q=np.r_[up,semi];q=np.r_[q,q[:1]];q[:,2]+=r
        p.mas(tubo(camino(list(q[:-1:2]),0,1.2,True),r,28,cerrado=True),1)
    def ovalo(w,l,n=90):t=np.linspace(0,2*PI,n+1);return np.c_[w*np.sign(np.cos(t))*np.abs(np.cos(t))**.8,l*np.sign(np.sin(t))*np.abs(np.sin(t))**.8,0*t]
    o=ovalo(40,36);p.mas(tubo(o+[0,-6,r],r,28,cerrado=True),1)
    o2=ovalo(40,36);o2=rot((o2,None),-38,'x')[0];o2[:,2]-=o2[:,2].min();p.mas(tubo(o2+[0,-14,r],r,28,cerrado=True),1)
    p.guardar('arco',['#EBC90E'])
def desarmable():
    p=Pieza()
    b=LineString([(0,40),(40,40),(52,12),(104,6),(108,18)]).buffer(4,join_style=1);b=unary_union([LineString([(2,4),(2,41)]).buffer(4),LineString([(2,41),(44,41),(56,20)]).buffer(4),LineString([(2,7),(50,7),(58,10)]).buffer(4),LineString([(44,41),(58,8),(108,4),(112,16)]).buffer(4)]).buffer(-1).buffer(1)
    b=b.buffer(2).buffer(-2)
    for s in(-1,1):
        m=mov(parado(ext(b,9,1)),(5,4.5,0));m=rot(m,-90+s*43,'z');p.mas(m,1)
    p.mas(mov(revol(redondo([(.01,0),(6.5,0),(6.5,47),(.01,47)],[0,1,1,0]),48),(0,0,0)),1);p.guardar('desarmable',['#2A2B2E'])
def hexagonal():
    p=Pieza();A=54;W=2.6;R=A/math.sqrt(3);hx=lambda r:Polygon([(r*math.cos(k*PI/3),r*math.sin(k*PI/3)) for k in range(6)])
    for an,h in((None,34),(270,26),(210,52),(150,64),(90,84),(30,58)):
        c=(0,0) if an is None else ((A-W/2)*math.cos(math.radians(an)),(A-W/2)*math.sin(math.radians(an)))
        p.mas(mov(ext(hx(R-.6),h-17),(*c,0)),1);p.mas(mov(ext(hx(R).difference(hx(R-W*1.155)),h,.35),(*c,0)),1)
    p.guardar('hexagonal',['#2B2C2F'])
SER='/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'
def tablet():
    p=Pieza();r=11.5;s=21;X=[(k-1.5)*s for k in range(4)]
    c=[(-78,r),(54,r),(54,140),(12,140),(-20,42),(-44,42),(-52,92)]
    y=lambda x,L:[(x,a,b) for a,b in L];P=y(X[0],c)+y(X[1],c[::-1])+y(X[2],c)+y(X[3],c[::-1])
    k=[0,20,21,21,12,12,s/2];R=k[:-1]+[s/2]+[s/2]+k[:-1][::-1];R[-1]=s/2;R2=[s/2]+k[1:-1]+[s/2,s/2]+k[1:-1][::-1]+[0]
    p.mas(tubo(camino(P,R+R2,1),r,40),1);p.guardar('tablet',['#A9DDB0'])
def notebook():
    p=Pieza();lad=Polygon([(125,0),(125,20),(112,86),(104,90),(96,88),(-112,17),(-118,36),(-127,35),(-128,6),(-120,0),(-88,0),(-84,3),(98,3),(102,0)]).buffer(-3).buffer(3).buffer(1.5).buffer(-1.5)
    tri=Polygon([(119,8),(107,80),(-84,14),(-84,8)]).buffer(-3.5).buffer(2)
    tra=unary_union([LineString([(20,4),(68,64)]).buffer(3.6),LineString([(-6,42),(22,4)]).buffer(3.6),LineString([(20,4),(-24,36)]).buffer(.1)])
    a=11.5;H=[]
    for i in range(-16,17):
        for j in range(-2,12):
            cx,cy=i*a*.866+3,j*a+(i%2)*a/2;H.append(Polygon([(cx+a*.475*math.cos(k*PI/3),cy+a*.475*math.sin(k*PI/3)) for k in range(6)]))
    ag=unary_union(H).intersection(tri).difference(tra);ag=MultiPolygon([g for g in ag.geoms if g.area>3]);mar=lad.difference(tri).union(tri.intersection(tra))
    ln=tri.buffer(4.4);ln=ln.difference(ln.buffer(-2.1))
    for s in(-1,1):
        x=s*128-5.5;p.mas(mov(lado(ext(mar.buffer(0),11,.8)),(x,0,0)),1);p.mas(mov(lado(ext(tri.buffer(1).difference(ag),5,.2)),(x+3,0,0)),1);p.mas(mov(lado(ext(ln,.8,.1)),(x+(10.7 if s>0 else -.5),0,0)),2)
    for y,z,w,g in((66,70,26,18.5),(108,5,16,0),(-106,8,18,18.5)):p.mas(rot(mov(ext(rrect(250,w,1),5,.6),(0,y,z)),g,'x',(0,y,z)),1)
    p.guardar('notebook',['#2A2B2E','#F2F2F0'])
def reloj():
    p=Pieza();n=360;F=27;U=np.linspace(-1,1,121);W=43
    def anillo(L,r,yo=0):
        # estadio de largo 2L y radio r: puntos (s,t) y normal
        a=np.linspace(0,2*PI,n,endpoint=False);per=4*L+2*PI*r;q=np.linspace(0,per,n,endpoint=False);o=[]
        for d in q:
            if d<2*L:o.append((-L+d,r,0,1))
            elif d<2*L+PI*r:g=PI/2-(d-2*L)/r;o.append((L+r*math.cos(g),r*math.sin(g),math.cos(g),math.sin(g)))
            elif d<4*L+PI*r:o.append((L-(d-2*L-PI*r),-r,0,-1))
            else:g=-PI/2-(d-4*L-PI*r)/r;o.append((-L+r*math.cos(g),r*math.sin(g),math.cos(g),math.sin(g)))
        return np.array(o)
    A=[]
    for u in U:
        e=.5+.5*math.cos(PI*min(1,abs(u)/.86));b=max(0,(abs(u)-.93)/.07);r=25-10.5*e-1.6*b**2;q=anillo(F-1*e,r)
        d=np.zeros(n);bor=(.40+.42*(1-np.clip(np.abs(q[:,0])/F,0,1)**1.6*.0-np.clip(np.abs(q[:,0])/F,0,1)**2*.0));z=np.clip((abs(u)-(.42+.36*(np.abs(q[:,0])/F)**2))/.05,0,1)*np.clip((.9-abs(u))/.03,0,1)*np.clip((F-np.abs(q[:,0]))/3,0,1)
        x=u*W;k=5.2;t1=((x+q[:,0])/k)%1;t2=((x-q[:,0])/k)%1;d=z*(1.7*np.minimum(1,2.6*np.minimum(np.minimum(t1,1-t1),np.minimum(t2,1-t2)))-.5)
        A.append(np.c_[np.full(n,x),q[:,0]+q[:,2]*d,q[:,1]+q[:,3]*d])
    A=np.array(A);I=[np.c_[np.full(n,x),anillo(F,19.6)[:,:2]] for x in(W,W-1,-W+1,-W)];A=np.concatenate([A,np.array(I)]);A=np.concatenate([A,A[:1]]);m=[rejilla(A,True,False)]
    ln=[np.c_[np.full(n,s*(W+.15)),anillo(F,20.9)[:,:2]] for s in(-1,1)]
    li=[tubo(np.r_[q,q[:1]],1.05,10,cerrado=True) for q in ln]
    # largo hacia -Y y abajo: inclinado 52°
    col=lambda m:mov(rot(m,52,'x'),(0,-6,86))
    p.mas(col(m[0]),1);[p.mas(col(q),2) for q in li]
    base=Polygon([(-52,0),(46,0),(46,11),(-52,11)]).buffer(-3).buffer(3);p.mas(mov(lado(ext(base,86,1)),(-43,0,0)),1)
    for s in(-1,1):p.mas(mov(lado(ext(LineString([(-44,5.5),(38,5.5)]).buffer(1.5),.8,.1)),(s*43-.4,0,0)),2)
    a=Polygon([(40,6),(40,16),(30,34),(27,58),(24,92),(12,86),(6,62),(12,40),(12,24),(4,6)]);c=Polygon([(2,6),(-2,30),(6,48),(10,62),(-6,66),(-16,58),(-18,40),(-26,22),(-44,10),(-44,6)])
    pat=unary_union([a,c,box(-44,5,42,10)]).buffer(-3).buffer(6).buffer(-3);es=af.translate(af.rotate(LineString([(-27,0),(27,0)]).buffer(20.5,quad_segs=32),52,origin=(0,0)),-6,86);pat=pat.difference(es);pat=max(pat.geoms,key=lambda g:g.area) if hasattr(pat,'geoms') else pat;p.mas(mov(lado(ext(pat,34,1)),(-41,0,0)),1)
    p.guardar('reloj',['#2A2B2E','#F28A1E'])
def queso():
    rng=np.random.default_rng(8);h=30;H=[]
    for f in range(4):
        q=[]
        for _ in range(900):
            r=rng.choice([2,2.6,3.2,4,5.2,6.5],p=[.22,.25,.22,.16,.1,.05]);x,z=rng.uniform(-28,28),rng.uniform(4,58)
            if all(math.hypot(x-a,z-b)>r+c+1.2 for a,b,c in q) and len(q)<19:q.append((x,z,r))
        for x,z,r in q:v=(x,-h-r*.25);g=f*PI/2;H.append((v[0]*math.cos(g)-v[1]*math.sin(g),v[0]*math.sin(g)+v[1]*math.cos(g),z,r*1.03))
    def f(X,Y,Z):
        d=np.maximum(np.maximum(np.abs(X)-h+1.2,np.abs(Y)-h+1.2),np.abs(Z-30)-30+1.2);q=lambda a,b:np.maximum(np.abs(a)-b,0);d=np.where(d>0,np.sqrt(q(X,h-1.2)**2+q(Y,h-1.2)**2+q(Z-30,28.8)**2),d)-1.2
        for a,b,c,r in H:
            s=np.s_[:]; d=np.maximum(d,r-np.sqrt((X-a)**2+(Y-b)**2+(Z-c)**2))
        g=-np.radians(52)*Z/60;x=X*np.cos(g)-Y*np.sin(g);y=X*np.sin(g)+Y*np.cos(g);n=16;R=np.hypot(x,y);A=np.arctan2(y,x);k=2*PI/n;i=np.round(A/k);a=A-i*k;u=R*np.cos(a);w=R*np.sin(a)
        c0=np.where(i%2==0,17.,24.);c=np.abs(np.hypot(u-c0,w-1.6)-2.7);lin=np.where((np.hypot(u-c0,w-1.6)<2.7),9,np.abs(w));c=np.where((np.abs(w)<.8)&(w<1.2)&(np.abs(u-c0)<1.6),9,c)
        g=np.minimum(lin,c)-.38;return np.maximum(d,-np.maximum(g,1.2-R*.0-9))
    p=Pieza();p.mas(sdf(f,(-31.5,-31.5,-1),(31.5,31.5,61.5),.33),1);p.guardar('queso',['#F4CF2B'])
def galletita():
    p=Pieza();W,L=46,60
    def tapa():
        o=[box(-W/2+3,-L/2+3,W/2-3,L/2-3)]
        for sx in(-1,1):
            for sy in(-1,1):o.append(Point(sx*(W/2-4),sy*(L/2-4)).buffer(6.6,quad_segs=16))
        for k in range(5):
            y=(k-2)*7.6
            for s in(-1,1):o.append(LineString([(s*(W/2-6),y),(s*(W/2-1.6),y)]).buffer(3.45))
        for k in range(3):
            x=(k-1)*8.2
            for s in(-1,1):o.append(LineString([(x,s*(L/2-6)),(x,s*(L/2-1.6))]).buffer(3.7))
        t=unary_union(o).buffer(.5).buffer(-.5);return t
    t=tapa();a=ext(t,6.6,2.2,5);c=ext(unary_union([Point(q).buffer(.6) for q in[(0,0)]]).union(rrect(W-9,L-9,4)),3.6,.2)
    p.mas(a,1);p.mas(mov(c,(0,0,1)),1);p.mas(mov(a,(0,0,15.4)),1);p.mas(mov(c,(0,0,16.6)),1);p.mas(mov(ext(rrect(20,30,6),14,.4),(0,0,4)),1);p.mas(mov(ext(Point(0,0).buffer(12.5,quad_segs=32),14,.2),(0,0,4)),1)
    for j in range(5):
        for i in range(3):p.mas(mov(revol([(.01,0),(.95,0),(.95,.35),(.01,.35)],20),((i-1)*9.5+(4.75 if j%2 else 0)-2.4,(j-2)*8.6,21.72)),2)
    p.guardar('galletita',['#E5A833','#9A6A1C'])
def estrella(r,ri=.36,n=8,k=160):a=np.arange(k)*2*PI/k;f=ri+(1-ri)*(.5+.5*np.cos(a*n))**.75;return a,r*f
def rotini(r,L,vuelta=130):
    a,f=estrella(r,.42);z=np.r_[0,np.linspace(.5,L-.5,40),L];e=np.r_[.94,np.ones(40),.94];g=np.radians(vuelta)*z/L;return rejilla(np.stack([(f*e[:,None])*np.cos(a+g[:,None]),(f*e[:,None])*np.sin(a+g[:,None]),np.repeat(z[:,None],len(a),1)],-1))
def pasta():
    p=Pieza();G,B,F=1,2,3;W,D,H=98,34,126;ox,oy=-30,30
    def pon(m,c):p.mas(rot(mov(m,(ox,oy,0)),-14,'z',(ox,oy,0)),c)
    sx=[-29,0,29];a,f=estrella(11,.3);st=[Polygon(np.c_[f*np.cos(a)+x,f*np.sin(a)]) for x in sx]
    tap=box(-W/2,-D/2,W/2,D/2).difference(unary_union(st));pon(mov(ext(tap,4,.4),(0,0,H-4)),G);pon(ext(box(-W/2,-D/2,W/2,D/2),5,.4),G);pon(mov(ext(box(-W/2,-D/2,W/2,D/2).buffer(-.5),.6,0),(0,0,5)),G)
    fr=box(-W/2,0,W/2,H).difference(box(-13,47,13,79));pon(mov(parado(ext(fr,3,.4)),(0,-D/2+3,0)),G)
    ma=box(-16,44,16,82).difference(box(-12,48,12,78));pon(mov(parado(ext(ma,1.2,.2)),(0,-D/2+4,0)),G)
    tr=box(-W/2,0,W/2,H).difference(unary_union([box(x-5.5,24,x+5.5,88) for x in sx]));pon(rot(mov(parado(ext(tr,3,.4)),(0,-D/2+3,0)),180,'z'),G)
    for s in(-1,1):pon(mov(lado(ext(box(-D/2,0,D/2,H),3,.4)),(s*W/2-(3 if s>0 else 0),0,0)),G)
    cara=lambda m,g,x,z,d:pon(rot(mov(parado(m),(x,-d,z)),g,'z'),G)
    cara(texto('PASTA',19,1.2,SER),0,0,99,D/2);cara(texto('Rotini',17,1.2,SER),0,0,30,D/2)
    for g,L in((90,('Rigatoni','Farfalle','Macaroni')),(-90,('Penne','Ravioli','Spaghetti'))):
        for k,t in enumerate(L):
            cara(texto(t,6.6,.9,SER),g,0,108-k*38,W/2);z=93-k*38
            q=[LineString([(-5,-5),(5,5)]).buffer(3),box(-6,-6,6,6),unary_union([box(x-.6,-10,x+.6,8) for x in(-4,-2,0,2,4)])][k] if g<0 else [LineString([(-5,-5),(5,5)]).buffer(3),Polygon([(-8,-6),(0,-1.5),(8,-6),(8,6),(0,1.5),(-8,6)]),LineString([(-5,3),(-3,-3),(3,-3),(5,3)]).buffer(2.4)][k]
            cara(ext(q if (k==2 and g<0) else q.difference(q.buffer(-.9)),.9,0),g,0,z,W/2)
    for x in sx:
        for k in range(4):cara(ext(box(-9+k*1.1,0,9-k*1.1,1.1),.9,0),180,x,95-k*2-1,D/2);cara(ext(box(-7.5+k*.7,0,7.5-k*.7,1),.9,0),180,x,21-k*1.9,D/2)
        q=box(-9,6,9,13);cara(ext(q.difference(q.buffer(-.9)),.9,0),180,x,-1.5,D/2);c=Point(0,0).buffer(7);cara(ext(c.difference(c.buffer(-.9)),.9,0),180,x,107,D/2)
        for k in range(3):pon(mov(rotini(10.4,30),(x,0,6+31*k)),B)
    bx,by=62,-50;pb=redondo([(.01,0),(32,0),(50,20),(51,46),(46.5,46),(45,20),(30,5),(.01,5)],[0,4,22,2,2,20,6,0]);p.mas(mov(revol(pb,160),(bx,by,0)),B)
    for x,y,g in((-52,-30,0),(-29,-36,40),(-40,-54,20),(-14,-54,65)):p.mas(mov(rot(rotini(10.8,30),g,'z'),(x,y,0)),B)
    # tenedor parado en el bol
    a=np.arange(8)*2*PI/8;z=np.linspace(0,30,30)
    for k in a:g=k+np.radians(130)*z/30;p.mas(mov(tubo(np.c_[10.6*np.cos(g),10.6*np.sin(g),z],1.7,12),(bx-4,by+4,6)),F)
    p.mas(mov(revol(redondo([(.01,29),(12.3,29),(12.3,33),(7,37),(.01,38)],[0,1,2,3,0]),64),(bx-4,by+4,6)),F)
    p.mas(mov(tubo(camino([(0,0,36),(-5,0,58),(6,0,84),(-1,0,112)],[0,30,30,0],1),np.r_[np.linspace(3,3.6,10),np.full(1,3.6)][0]*1.15,20),(bx-4,by+4,6)),F)
    p.guardar('pasta',['#4DB356','#F3EFE4','#8B8D90'])
def modular():
    p=Pieza();V,G=1,2
    def cubeta(w,d,r,h1,h2,yd,paso,divy=None,divx=()):
        # w ancho, d fondo (frente en y=0); el borde sube de h1 a h2; paso: salto en el tabique
        def f(X,Y,Z):
            qx,qy=np.abs(X)-w/2+r,np.abs(Y-d/2)-d/2+r;pl=np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r;t=1.35
            par=np.abs(pl+t)-t;B1=h1+(paso-14-h1)*np.clip(Y/yd,0,1) if divy else h1+(h2-h1)*np.clip(Y/(d*.8),0,1);top=np.where(Y<yd-1.35,B1,paso+(h2-paso)*np.clip((Y-yd)/(d*.86-yd),0,1)) if divy else B1
            o=np.maximum(par,(Z-top)*.75);o=np.minimum(o,np.maximum(pl,Z-3))
            tab=np.maximum(np.abs(Y-yd)-1.35,Z-(paso if divy else paso));o=np.minimum(o,np.maximum(tab,pl))
            if divy:
                o=np.minimum(o,np.maximum(np.maximum(np.abs(Y-divy)-1.2,Z-(paso+(h2-paso)*np.clip((divy-yd)/(d*.86-yd),0,1)-1)),pl))
                for x in divx:o=np.minimum(o,np.maximum(np.maximum(np.maximum(np.abs(X-x)-1.2,divy-Y),(Z-top+1)*.75),pl))
            return np.maximum(o,-Z)
        return sdf(f,(-w/2-2,-2,-1),(w/2+2,d+2,h2+2),.75)
    tr=Polygon([(-122,-42),(-104,-54),(108,-54),(118,-46),(118,46),(108,54),(-112,54),(-122,44)]).buffer(-6).buffer(6)
    m=[];m.append((ext(tr,5,1),V));m.append((ext(tr.difference(tr.buffer(-3.5)),11,1.2),V))
    m.append((mov(cubeta(150,92,15,10,94,36,60,66,(-36,30)),(38,-48,4)),V));m.append((mov(cubeta(66,84,13,9,58,46,38),(-76,-46,4)),G))
    # estriado de los costados
    for k in range(9):m.append((mov(ext(box(-.7,-.9,.7,.9),60-0*k,.2),(-37.4,2+k*4.6,6)),V))
    for q,c in m:p.mas(mov(q,(-52,0,0)),c)
    s=[]
    W=74;per=camino([(0,-46,5),(0,46,5),(0,16,158),(0,-12,150),(0,-22,118)],[0,16,13,9,0],1)[:,1:];cin=LineString(per).buffer(3.4,cap_style=2);s.append(mov(lado(ext(cin,W,1)),(-W/2,0,0)))
    b=rrect(W,96,13,0,-2);s.append(ext(b.difference(rrect(W-14,58,8,0,-14)),11,1.4));s.append(ext(b.buffer(-2),6,.3))
    nerv=LineString(per[(per[:,1]>7)&(per[:,0]>8)]).buffer(10,cap_style=2).intersection(Polygon(per));nerv=max(nerv.geoms,key=lambda g:g.area) if hasattr(nerv,'geoms') else nerv
    for k in range(5):s.append(mov(lado(ext(nerv,2.6,.4)),(-W/2+7+k*14.3,0,0)))
    bor=LineString(per).buffer(6.5,cap_style=2)
    ran=LineString([(0,14),(0,42)]).buffer(3.4);dis=unary_union([Point(0,0).buffer(36,quad_segs=48),Polygon([(-37,44),(37,44),(35,8),(-35,8)])]).buffer(-1).buffer(1).difference(ran);pl=[parado(ext(dis,5,.8))]
    an=Point(0,0).buffer(36.5,quad_segs=48).difference(Point(0,0).buffer(30.5,quad_segs=48)).difference(box(-3.4,0,3.4,60));pl.append(mov(parado(ext(an,9,2)),(0,0,0)))
    for q in pl:s.append(mov(rot(q,-15,'x'),(0,-25,104)))
    for q in s:p.mas(mov(rot(q,-22,'z'),(122,2,0)),V)
    p.guardar('modular',['#8AA63A','#B9BCC2'])
def cisne():
    p=Pieza();nu,nv=160,97;xs=np.linspace(-138,112,nu)
    f=lambda k,v:(lambda x:__import__('scipy.interpolate',fromlist=['x']).PchipInterpolator(k,v)(x))
    w=f([-138,-125,-95,-40,10,60,95,108,112],[15,32,57,76,80,66,40,20,8]);b=f([-138,-120,-90,-50,0,40,75,100,112],[118,70,32,8,0,3,22,62,100]);t=f([-138,-110,-70,-30,10,45,75,100,112],[140,122,100,92,104,120,118,122,128])
    def S(x,v,d=0.):
        # v: -1 borde izquierdo, 0 quilla, 1 borde derecho
        x=np.asarray(x,float);v=np.asarray(v,float);a=v*PI/2;W,B,T=w(x),b(x),t(x);return np.stack([x,W*np.sign(np.sin(a))*np.abs(np.sin(a))**.8,T-(T-B)*np.abs(np.cos(a))**.9],-1)
    def SN(x,v,d):
        e=1e-2;x=np.clip(x,-137.5,111.5);v=np.clip(v,-.999,.999);q=S(x,v);n=np.cross(S(np.clip(x+.5,-138,112),v)-S(np.clip(x-.5,-138,112),v),S(x,v+e)-S(x,v-e));n/=np.linalg.norm(n,axis=-1)[...,None]+1e-9;c=np.array([0,0,95.]);c=np.stack([np.clip(x,-90,70),0*x,0*x+100],-1);g=np.sign(((q-c)*n).sum(-1));return q+n*(g*d)[...,None]
    X,Vv=np.meshgrid(xs,np.linspace(-1,1,nv),indexing='ij');A=S(X,Vv);I=SN(X,Vv,-5+0*X);I[:,0]=A[:,0]-[0,-4,0];I[:,-1]=A[:,-1]-[0,4,0];p.mas(rejilla(np.concatenate([A,I[:,::-1]],1),True,True),1)
    # borde redondeado
    for s in(-1,1):q=S(xs,s*1.+0*xs);p.mas(tubo(q-[0,s*2.2,0],3.2,14),1)
    def pluma(x0,v0,L,An,gi,al=3.4,s=1):
        # hoja apoyada en la superficie: sale de (x0,v0) hacia la cola, curvada
        l=np.linspace(0,1,26);c=np.linspace(-1,1,15);LL,C=np.meshgrid(l,c,indexing='ij');an=An*np.sin(PI*np.clip(LL,0,1)**.8)**.75*(1-.12*LL);g=math.radians(gi)+.35*(LL-.5)
        dx=-(LL*L*np.cos(g))+C*an*np.sin(g);dy=LL*L*np.sin(g)+C*an*np.cos(g);x=x0+dx;ar=(w(np.clip(x,-138,112))+(t(np.clip(x,-138,112))-b(np.clip(x,-138,112))))*.95;v=v0+dy/ar
        h=al*(.35+.75*LL)*(1-np.abs(C)**2.6*.75)-.9*np.exp(-(C/.09)**2)-.35*(np.sin((LL*16+np.abs(C)*3)*PI)**2)*(1-np.abs(C));return SN(x,s*np.clip(v,.02,1.03),h)
    for s in(-1,1):
        for j,v0 in enumerate(np.linspace(.12,.70,5)):
            for x0 in np.arange(100-(j%2)*17-abs(v0-.5)*8,-100,-46):
                m=rejilla(pluma(x0,v0,74,15.5,14,6.6-j*.2,s),False,False);p.mas(m,1)
        for x0,v0,L,An,gi in((104,.62,92,15,14),(66,.80,96,15,10),(20,.86,90,14,7),(-30,.88,90,13,6),(-66,.86,78,12,8)):p.mas(rejilla(pluma(x0,v0,L,An,gi,6.4,s),False,False),1)
    c=camino([(72,0,78),(104,0,104),(106,0,140),(82,0,172),(68,0,200),(84,0,222),(106,0,219),(117,0,196)],[0,30,30,40,18,16,14,0],1.2);u=np.linspace(0,1,len(c));p.mas(tubo(c,np.interp(u,[0,.15,.3,.5,.7,.85,.94,1],[40,36,27,19,15.5,15,17,14.5]),48),1)
    a=np.arange(32)*2*PI/32;q=[]
    for k,(x,z,rx,ry) in enumerate(((117,200,11,11),(120,188,8.5,9),(122,176,5.5,7),(123,162,4,5.4),(123,150,2.4,3.6),(122.5,146,.2,.3))):q.append(np.c_[x+rx*np.cos(a),ry*np.sin(a),z+rx*np.cos(a)*.25])
    p.mas(rejilla(np.array(q)[::-1]),1);es=lambda c,r:mov(revol(np.c_[r*np.sin(np.linspace(PI,0,20))+1e-3,r*np.cos(np.linspace(PI,0,20))],32),c)
    p.mas(es((126,0,192),5),1);[p.mas(es((115,s*12.6,203),3),1) for s in(-1,1)]
    p.guardar('cisne',['#EEE8DA'])
def mandarina():
    # Hecha mirando la pieza, para la vista 3D y la realidad aumentada (el archivo del autor no se publica)
    p=Pieza();R=33;t=np.linspace(0,PI/2,40);T=np.linspace(PI,PI/2,40);z0=26
    ex=np.c_[R*np.sin(T)+1e-3,np.maximum(z0+R*.92*np.cos(T),0)];ex[-1,0]=R
    p.mas(revol(np.r_[ex,[(R,z0+1),(R-1.6,z0+1.4)]],128),1);p.mas(revol([(R-1.5,z0+1.3),(R-4.4,z0+.8),(R-5,z0-4),(.01,z0-8)],128),2)
    n=12;f=lambda a,z:1-.2*np.abs(np.cos(a*n/2))**14*np.clip((z0+25-z)/9,.35,1)
    e=np.linspace(0,1,50);r=(R-5.4)*np.sin(np.linspace(PI*.62,0.09,50));z=z0+2+24*np.cos(np.linspace(PI*.62,0.09,50));p.mas(revol(np.r_[np.c_[r,z],[(1.6,z[-1]-3),(.01,z[-1]-5)]],384,f),1)
    q=[];d=(66,22,0);th=np.linspace(PI/2,0,48);pf=np.c_[R*np.sin(th)+1e-3,31*np.cos(th)-1.6*np.exp(-(R*np.sin(th)/5)**2)];g=lambda a,z:1-.02*np.abs(np.cos(a*2.5))**6*np.clip((z-20)/10,0,1)
    p.mas(mov(revol(np.r_[[(.01,.4),(R-3,.4),(R-1,0)],pf],160,g),d),1)
    a=np.arange(80)*2*PI/80;h=2.4+2.4*(.5+.5*np.cos(5*a))**2;p.mas(mov(ext(Polygon(np.c_[h*np.cos(a),h*np.sin(a)]),1.3,.3),(d[0],d[1],29.4)),3);p.mas(mov(revol(redondo([(.01,0),(1.7,0),(1.4,3),(.01,3)],[0,0,.6,0]),24),(d[0],d[1],29.4)),3)
    p.guardar('mandarina',['#EF7A1C','#F6E68F','#2F9E58'])
if __name__=='__main__':
    todas='luna exhibidor cactus choclo celular vertical auriculares columna arco desarmable hexagonal tablet notebook reloj queso galletita pasta modular cisne mandarina'.split()
    for n in [a for a in sys.argv[1:] if a[0]!='-'] or todas:globals()[n]()
