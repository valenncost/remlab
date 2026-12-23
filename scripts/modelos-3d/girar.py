# Renderiza una pieza girando 360° (un JPG por cuadro). Necesita: pip install bpy numpy
# Uso: MALLAS=carpeta[:otra] python3 girar.py id salida azimut elevación lado muestras desde,hasta,total
#   Las de la tienda: 540 px, 12 muestras y 0,96,96. Después, armar-videos.sh.
#   Mallas: las hace piezas.py; las del cliente están en los archivos del proyecto (remlab/mallas-*).
# Colores, encuadre y armado de cada una: armado.py. Azimut y elevación: vueltas.txt.
import bpy,sys,os,json,math,numpy as np
from armado import ARMADO
from mathutils import Vector,Matrix
idp,sal,az,el,W,S=sys.argv[1],sys.argv[2],float(sys.argv[3]),float(sys.argv[4]),int(sys.argv[5]),int(sys.argv[6])
B=next(d+'/'+idp for d in os.environ.get('MALLAS','/tmp/modelos/m').split(':') if os.path.exists(d+'/'+idp+'.v'))
N0,N1,NT=map(int,sys.argv[7].split(','))
v=np.fromfile(B+'.v',np.float32).reshape(-1,3).astype(float);t=np.fromfile(B+'.t',np.uint32).reshape(-1,3).astype(np.int64);c=np.fromfile(B+'.c',np.uint8);o=np.fromfile(B+'.o',np.uint16);J=json.load(open(B+'.json'))
A=ARMADO.get(idp,{});col=A.get('colores') or J['colores'];pie=A.get('piezas')
if pie:
    vs=[];ts=[];cs=[];n=0
    for q in pie:
        m=o==q['o']
        if 'x' in q:x3=v[t].mean(1)[:,0];m&=(x3>q['x'][0])&(x3<q['x'][1])  # solo una parte de la pieza
        tt=t[m];u,inv=np.unique(tt,return_inverse=True);p=v[u].copy()
        k=(p.min(0)+p.max(0))/2
        if 'orig' in q:p-=np.array(q['orig'],float)  # respeta la posición del diseño
        else:p[:,0]-=k[0];p[:,1]-=k[1];p[:,2]-=p[:,2].min()
        if 'rot' in q:
            h=p[:,2].max()/2;p[:,2]-=h;R=np.array(__import__('mathutils').Euler([math.radians(a) for a in q['rot']]).to_matrix());p=p@R.T;p[:,2]-=p[:,2].min()
        if 'rot2' in q:p=p@np.array(__import__('mathutils').Euler([math.radians(a) for a in q['rot2']]).to_matrix()).T
        if 'cen' in q:p+=np.array(q['cen'],float)-(p.min(0)+p.max(0))/2
        p+=np.array(q.get('en',(0,0,0)))
        if 'grupo' in q:g=math.radians(q['grupo'][0]);p=p@np.array([[math.cos(g),math.sin(g),0],[-math.sin(g),math.cos(g),0],[0,0,1]])+np.array(q['grupo'][1],float)
        vs.append(p);ts.append(inv.reshape(-1,3)+n);cs.append(np.full(len(tt),q['c']) if 'c' in q else c[m]);n+=len(p)
    v=np.concatenate(vs);t=np.concatenate(ts);c=np.concatenate(cs)
k=(v.min(0)+v.max(0))/2;v[:,:2]-=k[:2];v[:,2]-=v[:,2].min()
a=math.radians(A.get('giro',0));v[:,:2]=v[:,:2]@np.array([[math.cos(a),math.sin(a)],[-math.sin(a),math.cos(a)]])
tam=v.max(0)-v.min(0);e=1/np.linalg.norm(tam)*2;alto=tam[2]*e;v*=e
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
me=bpy.data.meshes.new('p');me.from_pydata([],[],[])
me.vertices.add(len(v));me.vertices.foreach_set('co',v.astype(np.float32).ravel());me.loops.add(len(t)*3);me.loops.foreach_set('vertex_index',t.astype(np.int32).ravel());me.polygons.add(len(t));me.polygons.foreach_set('loop_start',np.arange(0,len(t)*3,3,dtype=np.int32))
us=sorted(set(c.tolist()));me.polygons.foreach_set('material_index',np.searchsorted(us,c).astype(np.int32));me.update(calc_edges=True);me.validate()
lin=lambda x:x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
def mat(h):
    m=bpy.data.materials.new(h);m.use_nodes=True;N=m.node_tree;b=N.nodes['Principled BSDF'];h=h.lstrip('#')
    r=[lin(int(h[i:i+2],16)/255) for i in(0,2,4)];b.inputs['Base Color'].default_value=(*r,1);b.inputs['Roughness'].default_value=A.get('rug',.42);b.inputs['Subsurface Weight'].default_value=0;b.inputs['Subsurface Radius'].default_value=(.03,.02,.015);b.inputs['Coat Weight'].default_value=A.get('coat',.12);b.inputs['Coat Roughness'].default_value=.35
    # capas de impresión de 0,2 mm
    g=N.nodes.new('ShaderNodeTexCoord');w=N.nodes.new('ShaderNodeTexWave');w.bands_direction='Z';w.inputs['Scale'].default_value=1/(A.get('capa',.28)*e)*.314;u=N.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=.18;u.inputs['Distance'].default_value=.12*e
    if A.get('luna') and h.upper()=='F6F1E4':
        im=N.nodes.new('ShaderNodeTexEnvironment');im.image=bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'luna.jpg'));mp2=N.nodes.new('ShaderNodeMapping');mp2.inputs['Location'].default_value=(0,0,-78*e);N.links.new(g.outputs['Object'],mp2.inputs['Vector']);N.links.new(mp2.outputs['Vector'],im.inputs['Vector'])
        cr=N.nodes.new('ShaderNodeMix');cr.data_type='RGBA';cr.blend_type='MULTIPLY';cr.inputs[0].default_value=1;cr.inputs[7].default_value=(1,.74,.42,1);gm=N.nodes.new('ShaderNodeGamma');gm.inputs[1].default_value=1.8;N.links.new(im.outputs['Color'],gm.inputs[0]);N.links.new(gm.outputs[0],cr.inputs[6]);N.links.new(cr.outputs[2],b.inputs['Emission Color']);N.links.new(cr.outputs[2],b.inputs['Base Color']);b.inputs['Emission Strength'].default_value=5
    N.links.new(g.outputs['Object'],w.inputs['Vector']);N.links.new(w.outputs['Fac'],u.inputs['Height']);N.links.new(u.outputs['Normal'],b.inputs['Normal']);return m
for x in us:me.materials.append(mat(col[x-1] if x-1<len(col) else '#dddddd'))
ob=bpy.data.objects.new('p',me);sc.collection.objects.link(ob)
bpy.context.view_layer.objects.active=ob;ob.select_set(True)
bpy.ops.object.shade_auto_smooth(angle=math.radians(35)) if A.get('suave',1) else None
# piso con curva de estudio
fd=A.get('fondo','#26262a').lstrip('#');mp=bpy.data.materials.new('f');mp.use_nodes=True;b=mp.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*[lin(int(fd[i:i+2],16)/255) for i in(0,2,4)],1);b.inputs['Roughness'].default_value=.55
bpy.ops.mesh.primitive_plane_add(size=9000);bpy.context.object.data.materials.append(mp)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(cam);sc.camera=cam;cam.data.lens=85
AZ,EL=math.radians(az),math.radians(el);d=Vector((math.sin(AZ)*math.cos(EL),-math.cos(AZ)*math.cos(EL),math.sin(EL)))
R=d.to_track_quat('Z','Y').to_matrix();rx,ry=R@Vector((1,0,0)),R@Vector((0,1,0))
rad=float(np.hypot(v[:,0],v[:,1]).max());px=np.array([-rad,rad]);py=v@np.array(ry);ce=ry*float((py.min()+py.max())/2)+d*float((v@np.array(d)).mean())
an=max(px.max()-px.min(),py.max()-py.min());D=an/2/math.tan(cam.data.angle/2)*A.get('aire',1.42)
cam.location=ce+d*D;cam.rotation_euler=R.to_euler()
def luz(az2,el2,dist,tam,w,kel=(1,1,1)):
    l=bpy.data.lights.new('l','AREA');l.size=tam;l.energy=w;l.color=kel;q=bpy.data.objects.new('l',l);sc.collection.objects.link(q)
    a2,e2=AZ+math.radians(az2),math.radians(el2);u=Vector((math.sin(a2)*math.cos(e2),-math.cos(a2)*math.cos(e2),math.sin(e2)));q.location=u*dist+Vector((0,0,alto/2));q.rotation_euler=u.to_track_quat('Z','Y').to_euler()
F=A.get('luz',1)
luz(-48,42,4,2.2,170*F,(1,.96,.9));luz(65,25,4.5,3,45*F,(.9,.95,1));luz(160,40,4,1.6,150*F);luz(-150,30,4,1.2,70*F)
if A.get('led'):
    for z in A['led']:
        l=bpy.data.lights.new('led','POINT');l.energy=5;l.color=(1,.5,.16);l.shadow_soft_size=.04;q=bpy.data.objects.new('led',l);q.location=(0,0,alto*z);sc.collection.objects.link(q)
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=.12
NW=w.node_tree;lp=NW.nodes.new('ShaderNodeLightPath');mx=NW.nodes.new('ShaderNodeMix');mx.inputs[2].default_value=.12;mx.inputs[3].default_value=.0075;NW.links.new(lp.outputs['Is Camera Ray'],mx.inputs[0]);NW.links.new(mx.outputs[0],NW.nodes['Background'].inputs[1])
sc.render.engine='CYCLES';sc.cycles.samples=S;sc.cycles.use_denoising=True;sc.cycles.denoiser='OPENIMAGEDENOISE';sc.cycles.max_bounces=3;sc.cycles.denoising_prefilter='FAST';sc.cycles.denoising_quality='BALANCED';sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.05;sc.render.resolution_x=sc.render.resolution_y=W
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
if A.get('hilos'):sc.render.threads_mode='FIXED'
sc.render.use_persistent_data=True;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;
import time
# gira la cámara con sus luces (el piso y el fondo son parejos): así no se rearma la malla en cada cuadro
eje=bpy.data.objects.new('eje',None);sc.collection.objects.link(eje)
for q in list(sc.collection.objects):
    if q.type=='CAMERA' or (q.type=='LIGHT' and not q.name.startswith('led')):q.parent=eje
for n in range(N0,N1):
    t0=time.time();eje.rotation_euler=(0,0,-2*math.pi*n/NT);sc.render.filepath=f'{sal}/{n:03d}.jpg'
    if not os.path.exists(sc.render.filepath): bpy.ops.render.render(write_still=True)
    print('CUADRO',n,round(time.time()-t0,1),flush=True)

print('OK',idp,[round(x/e) for x in v.max(0)-v.min(0)])
