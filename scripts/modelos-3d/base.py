# Herramientas para modelar piezas por código, en milímetros, con Z hacia arriba y el frente hacia -Y.
# Necesita: pip install bpy numpy shapely scikit-image scipy
import bpy,json,math,numpy as np
from shapely.geometry import Polygon,LineString,Point,box,MultiPolygon
from shapely.ops import unary_union
from shapely import affinity as af
PI=math.pi;D=__import__('os').environ.get('MALLAS','/tmp/modelos/m/')
class Pieza:
    def __init__(s):s.v=[];s.t=[];s.c=[];s.n=0
    def mas(s,m,c=1):
        v,t=m;s.v.append(np.asarray(v,float));s.t.append(np.asarray(t,int)+s.n);s.c.append(np.full(len(t),c));s.n+=len(v);return s
    def guardar(s,i,colores):
        v=np.concatenate(s.v).astype(np.float32);t=np.concatenate(s.t).astype(np.uint32);c=np.concatenate(s.c).astype(np.uint8)
        v.tofile(D+i+'.v');t.tofile(D+i+'.t');c.tofile(D+i+'.c');np.zeros(len(t),np.uint16).tofile(D+i+'.o');json.dump({'colores':colores},open(D+i+'.json','w'));print(i,len(t),(v.max(0)-v.min(0)).round())
def mov(m,d):return m[0]+np.array(d,float),m[1]
def rot(m,g,eje,o=(0,0,0)):
    a=math.radians(g);c,s=math.cos(a),math.sin(a);R={'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[eje]
    o=np.array(o,float);return (m[0]-o)@np.array(R).T+o,m[1]
def espejo(m,k):v=m[0].copy();v[:,k]*=-1;return v,m[1][:,::-1]
def rejilla(A,cerrado=True,tapas=True):
    # A: anillos (n,k,3)
    n,k=A.shape[:2];v=A.reshape(-1,3);t=[]
    j=np.arange(k if cerrado else k-1);j2=(j+1)%k
    for i in range(n-1):
        a,b,c,d=i*k+j,i*k+j2,(i+1)*k+j2,(i+1)*k+j;t+=[np.c_[a,b,c],np.c_[a,c,d]]
    if tapas and cerrado:
        v=np.r_[v,[A[0].mean(0),A[-1].mean(0)]];t+=[np.c_[j2,j,np.full(k,n*k)],np.c_[(n-1)*k+j,(n-1)*k+j2,np.full(k,n*k+1)]]
    return v,np.concatenate(t)
def camino(P,R,paso=1.2,cerrado=False):
    # polilínea con esquinas redondeadas (radio por punto)
    P=[np.array(p,float) for p in P];n=len(P);R=R if hasattr(R,'__len__') else [R]*n;o=[]
    for i,p in enumerate(P):
        if not cerrado and i in(0,n-1):o.append(p[None]);continue
        a,b=P[i-1]-p,P[(i+1)%n]-p;la,lb=np.linalg.norm(a),np.linalg.norm(b);a/=la;b/=lb;an=math.acos(np.clip(a@b,-1,1))
        if R[i]<=0 or abs(an-PI)<1e-3:o.append(p[None]);continue
        d=min(R[i]/math.tan(an/2),la*.499,lb*.499);r=d*math.tan(an/2);bi=(a+b)/np.linalg.norm(a+b);c=p+bi*r/math.sin(an/2)
        u=p+a*d-c;w=p+b*d-c;f=PI-an;m=max(4,int(f*r/paso)+2);e=np.linspace(0,1,m)[:,None]
        o.append(c+(np.sin((1-e)*f)*u+np.sin(e*f)*w)/math.sin(f))
    q=np.concatenate(o)
    if cerrado:q=np.r_[q,q[:1]]
    # remuestreo parejo
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];k=np.r_[True,np.diff(s)>1e-6];q,s=q[k],s[k];u=np.linspace(0,s[-1],max(8,int(s[-1]/paso)))
    return np.c_[[np.interp(u,s,q[:,a]) for a in range(3)]].T
def tubo(q,r,k=28,tapas=True,cerrado=False,forma=None):
    q=np.asarray(q,float);r=np.full(len(q),float(r)) if np.isscalar(r) else np.asarray(r,float)
    if cerrado:q=q[:-1];r=r[:-1]
    T=np.gradient(q,axis=0) if not cerrado else np.roll(q,-1,0)-np.roll(q,1,0);T/=np.linalg.norm(T,axis=1)[:,None]
    if tapas and not cerrado:
        e=np.linspace(PI/2,0,8)[:-1];i=[(q[0]-T[0]*r[0]*math.sin(x),max(r[0]*math.cos(x),.01),T[0]) for x in e];f=[(q[-1]+T[-1]*r[-1]*math.sin(x),max(r[-1]*math.cos(x),.01),T[-1]) for x in e[::-1]]
        q=np.r_[[x[0] for x in i],q,[x[0] for x in f]];r=np.r_[[x[1] for x in i],r,[x[1] for x in f]];T=np.r_[[x[2] for x in i],T,[x[2] for x in f]]
    N=np.zeros_like(T);u=np.array([0,1,0.]) if abs(T[0][1])<.9 else np.array([1,0,0.]);u=u-T[0]*(u@T[0]);N[0]=u/np.linalg.norm(u)
    for i in range(1,len(T)):u=N[i-1]-T[i]*(N[i-1]@T[i]);N[i]=u/np.linalg.norm(u)
    B=np.cross(T,N);a=np.arange(k)*2*PI/k;f=forma(a) if forma else np.ones(k)
    A=q[:,None]+(r[:,None]*f)[...,None]*(np.cos(a)[None,:,None]*N[:,None]+np.sin(a)[None,:,None]*B[:,None])
    if cerrado:A=np.r_[A,A[:1]]
    return rejilla(A,True,not cerrado)
def revol(P,n=128,f=None):
    # P: perfil (r,z); f(ángulo,z) multiplica el radio
    P=np.array(P,float);a=np.arange(n)*2*PI/n;R=P[:,:1]*(f(a[None],P[:,1:]) if f else np.ones((1,n)));return rejilla(np.stack([R*np.cos(a),R*np.sin(a),np.repeat(P[:,1:],n,1)],-1))
def redondo(P,r,n=6):
    # perfil abierto con esquinas redondeadas
    return camino([(x,0,z) for x,z in P],[r if not hasattr(r,'__len__') else r[i] for i in range(len(P))],.8)[:,[0,2]]
def ext(p,h,b=0,res=3):
    # extruye un polígono (con agujeros) de z=0 a h, con canto redondeado b
    cu=bpy.data.curves.new('c','CURVE');cu.dimensions='2D';cu.fill_mode='BOTH';cu.extrude=h/2-b;cu.bevel_depth=b;cu.bevel_resolution=res;cu.offset=-b
    for g in (p.geoms if hasattr(p,'geoms') else [p]):
        for an in [g.exterior,*g.interiors]:
            q=np.array(an.coords)[:-1];s=cu.splines.new('POLY');s.points.add(len(q)-1);s.points.foreach_set('co',np.c_[q[:,:2],np.zeros(len(q)),np.ones(len(q))].ravel().astype(np.float32));s.use_cyclic_u=True
    return _malla(cu,h/2)
def texto(s,tam,h,fuente,b=0):
    cu=bpy.data.curves.new('t','FONT');cu.body=s;cu.size=tam;cu.extrude=h/2;cu.align_x='CENTER';cu.align_y='CENTER';cu.font=bpy.data.fonts.load(fuente,check_existing=True);return _malla(cu,h/2)
def _malla(cu,dz):
    ob=bpy.data.objects.new('o',cu);bpy.context.scene.collection.objects.link(ob);bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()));me.calc_loop_triangles()
    v=np.zeros(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',v);t=np.zeros(len(me.loop_triangles)*3,np.int32);me.loop_triangles.foreach_get('vertices',t);bpy.data.objects.remove(ob)
    return v.reshape(-1,3).astype(float)+[0,0,dz],t.reshape(-1,3)
def parado(m):return rot(m,90,'x')  # dibujo XY -> plano XZ, espesor hacia -Y
def lado(m):v=m[0];return np.c_[v[:,2],v[:,0],v[:,1]],m[1]  # dibujo (y,z), espesor hacia +X
def rrect(w,h,r,cx=0,cy=0):return box(cx-w/2+r,cy-h/2+r,cx+w/2-r,cy+h/2-r).buffer(r,quad_segs=10)
def sdf(f,lo,hi,h):
    from skimage.measure import marching_cubes
    lo,hi=np.array(lo,float),np.array(hi,float);ej=[np.arange(a,b,h,dtype=np.float32) for a,b in zip(lo,hi)];X=np.meshgrid(*ej,indexing='ij');v,t,_,_=marching_cubes(f(*X),0);return v*h+lo,t[:,::-1]
