# Trzy świece zapłonowe jako świece urodzinowe. blender -b -P plug.py -- <tryb> <klatki...>
import bpy, sys, math, os
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]; MODE=args[0]; OUT=args[1]
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def mat(name,base,metal=0,rough=.3,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*base,1); b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m,b
def bump(m,b,scale,strength,rough=(.0,.0),tex='ShaderNodeTexNoise',stretch=(1,1,1)):
    nt=m.node_tree; c=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=stretch
    n=nt.nodes.new(tex); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=8
    bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=strength; bp.inputs['Distance'].default_value=.02
    nt.links.new(c.outputs['Object'],mp.inputs[0]); nt.links.new(mp.outputs[0],n.inputs['Vector']); nt.links.new(n.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal'])
    if rough!=(0,0):
        r=nt.nodes.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value=rough[0]; r.inputs['To Max'].default_value=rough[1]; nt.links.new(n.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs['Roughness'])
steel,b=mat('steel',(.62,.60,.58),1,.28); bump(steel,b,9,.08,(.18,.42),stretch=(1,1,7))
nick,b=mat('nickel',(.72,.68,.62),1,.22); bump(nick,b,30,.12,(.15,.40))
cer,b=mat('ceramic',(.86,.84,.80),0,.12,Coat_Weight=.6,Coat_Roughness=.05); bump(cer,b,3,.015)
cop,b=mat('copper',(.85,.42,.22),1,.25)
red,b=mat('red',(.55,.01,.006),0,.25,Coat_Weight=.5)
def lathe(name,pts,m,seg=128,smooth=True):
    v=[];f=[]
    for r,z in pts:
        for i in range(seg): a=2*math.pi*i/seg; v.append((r*math.cos(a),r*math.sin(a),z))
    for j in range(len(pts)-1):
        for i in range(seg): i2=(i+1)%seg; f.append((j*seg+i,j*seg+i2,(j+1)*seg+i2,(j+1)*seg+i))
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new(name,me); me.materials.append(m); sc.collection.objects.link(o)
    for p in me.polygons: p.use_smooth=smooth
    if smooth: o.modifiers.new('e','EDGE_SPLIT').split_angle=math.radians(38)
    return o
def plug(x,y,yaw,tag):
    P=[]; e=bpy.data.objects.new('P'+tag,None); sc.collection.objects.link(e)
    # od dołu: końcówka, ceramika z żebrami, czerwony pas, sześciokąt, kołnierz, gwint, elektrody u góry (jak knot)
    P.append(lathe('term',[(0,0),(.17,0),(.20,.03),(.20,.10),(.15,.15),(.15,.22),(.20,.27),(.20,.34),(.17,.38),(.13,.40)],steel))
    c=[(.13,.38),(.24,.40),(.27,.44)]; z=.48
    for k in range(5): c+=[(.27,z),(.305,z+.025),(.315,z+.05),(.305,z+.075),(.27,z+.10),(.262,z+.125)]; z+=.15
    c+=[(.285,z+.02),(.30,z+.05),(.30,z+.42),(.34,z+.47),(.38,z+.50),(.40,z+.56)]; P.append(lathe('cer',c,cer)); zr=z+.13
    P.append(lathe('band',[(.3005,zr),(.303,zr+.004),(.303,zr+.13),(.3005,zr+.134)],red)); zh=z+.55
    hx=lathe('hex',[(.40,zh-.02),(.50,zh),(.555,zh+.035),(.555,zh+.33),(.50,zh+.37),(.42,zh+.39)],steel,6,False); bv=hx.modifiers.new('b','BEVEL'); bv.width=.012; bv.segments=3; P.append(hx)
    zc=zh+.39; P.append(lathe('col',[(.42,zc-.02),(.44,zc+.02),(.44,zc+.10),(.47,zc+.12),(.47,zc+.16),(.44,zc+.18),(.36,zc+.19)],steel)); P.append(lathe('wash',[(.36,zc+.19),(.45,zc+.195),(.465,zc+.22),(.45,zc+.245),(.34,zc+.25)],cop))
    # gwint śrubowy
    zt=zc+.25; L=.78; n=13; seg=96; v=[];f=[]; prof=[(.305,0),(.312,.012),(.348,.030),(.348,.036),(.312,.054),(.305,.06)]; T=n*seg
    for i in range(T+1):
        a=2*math.pi*i/seg; zz=zt+.02+(L-.10)*i/T
        for r,dz in prof: v.append((r*math.cos(a),r*math.sin(a),zz+dz*.93))
    q=len(prof)
    for i in range(T):
        for j in range(q-1): f.append((i*q+j,(i+1)*q+j,(i+1)*q+j+1,i*q+j+1))
    me=bpy.data.meshes.new('thr'); me.from_pydata(v,[],f); me.materials.append(steel); o=bpy.data.objects.new('thr',me); sc.collection.objects.link(o); P.append(o)
    P.append(lathe('core',[(.30,zt-.02),(.306,zt),(.306,zt+L),(.29,zt+L+.03),(.235,zt+L+.03),(.225,zt+L),(.215,zt+L-.18)],steel)); ze=zt+L
    P.append(lathe('nose',[(.21,ze-.2),(.165,ze-.05),(.135,ze+.07),(.12,ze+.095),(.07,ze+.10)],cer)); P.append(lathe('cent',[(.07,ze+.05),(.07,ze+.17),(.062,ze+.18),(0,ze+.18)],nick))
    # elektroda boczna: pręt wygięty nad środkiem
    cu=bpy.data.curves.new('g','CURVE'); cu.dimensions='3D'; s=cu.splines.new('BEZIER'); s.bezier_points.add(2)
    for p,(co,l,r) in zip(s.bezier_points,[((.262,0,ze+.0),(0,0,-.05),(0,0,.12)),((.16,0,ze+.345),(.085,0,0),(-.06,0,0)),((-.065,0,ze+.345),(.06,0,0),(-.02,0,0))]):
        p.co=co; p.handle_left=Vector(co)+Vector(l); p.handle_right=Vector(co)+Vector(r)
    bpy.ops.mesh.primitive_plane_add(); pl=bpy.context.object; bpy.data.objects.remove(pl)
    pr=bpy.data.curves.new('pr','CURVE'); ps=pr.splines.new('POLY'); ps.points.add(3); ps.use_cyclic_u=True
    for p,(a,bb) in zip(ps.points,[(-.030,-.062),(.030,-.062),(.030,.062),(-.030,.062)]): p.co=(a,bb,0,1)
    po=bpy.data.objects.new('pr',pr); sc.collection.objects.link(po); cu.bevel_mode='OBJECT'; cu.bevel_object=po; cu.use_fill_caps=True; cu.resolution_u=24; cu.materials.append(nick); o=bpy.data.objects.new('g',cu); sc.collection.objects.link(o); o.modifiers.new('b','BEVEL').width=.008; P.append(o)
    for p in P: p.parent=e
    e.location=(x,y,0); e.rotation_euler=(0,0,yaw); return ze
ZE=0; XS=[-1.28,0,1.28] if MODE!='macro' else [0]
for i,x in enumerate(XS): ZE=plug(x,0,math.radians([205,200,196][i] if len(XS)>1 else 214),str(i))
print('ZE',ZE)
# podłoga hali: ciemna, mokra, z czerwonymi pasami najazdu
fl,b=mat('floor',(.022,.021,.022),0,.2,Specular_IOR_Level=.6); bump(fl,b,2.2,.10,(.06,.34)); bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(fl)
if MODE!='macro':
    fr,b=mat('fred',(.42,.006,.004),0,.3); bump(fr,b,2.2,.10,(.10,.40))
    for x in (-2.15,2.15): bpy.ops.mesh.primitive_plane_add(size=1,location=(x,8,.002)); o=bpy.context.object; o.scale=(.34,40,1); o.data.materials.append(fr)
# czas filmu: siatka 0,08 + 0,5 k; iskry we wstępie, świece na trzech ostatnich akcentach
FPS=60; T0=0.0 if MODE=='macro' else 41.5; T1=6.2 if MODE=='macro' else 50.05; N=int(round((T1-T0)*FPS)); fr_of=lambda t:(t-T0)*FPS+1
SP=[(.10,.55),(1.10,.6),(2.10,1.0),(2.18,.5),(3.10,.9),(3.60,.6),(4.10,1.3),(4.18,.7),(4.60,.9),(5.10,1.3),(5.35,1.1),(5.60,1.6),(5.72,1.2),(5.84,1.8),(5.94,2.2),(6.02,3.0)]
ACC=[42.08,44.09,46.08]
import random
def h(a,b): return random.Random(a*7919+b*104729).random()
def n1(x,s):
    i=math.floor(x); f=x-i; u=f*f*(3-2*f); return (h(i,s)*(1-u)+h(i+1,s)*u)*2-1
def spark(t): return sum(a*math.exp(-(t-q)/.045)*(.65+.35*h(int(t*60),3)) for q,a in SP if q<=t<q+.4)
def flame(t,i):
    d=t-ACC[i]
    if d<0: return 0
    return (1-math.exp(-d/.16))*(1+.10*n1(t*9,i)+.07*n1(t*21,i+5))+1.6*math.exp(-d/.10)
def area(name,loc,tgt,size,pw,col,sy=None):
    l=bpy.data.lights.new(name,'AREA'); l.energy=pw; l.color=col; l.size=size
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new(name,l); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return l
vl=sc.view_layers[0]; zt=1.8 if MODE!='macro' else 3.0
R=[area('r1',(-4.2,3.4,zt+1.6),(0,0,zt),.7,300,(.72,.84,1),5),area('r2',(4.2,3.0,zt+1.2),(0,0,zt),.5,230,(1,.26,.16),5),area('r3',(0,5,6.5),(0,0,1.5),3,110,(.8,.88,1),.6)]
FL=[]
for i,x in enumerate(XS):
    l=bpy.data.lights.new(f'f{i}','POINT'); l.color=(1,.50,.17) if MODE!='macro' else (.50,.68,1); l.shadow_soft_size=.13 if MODE!='macro' else .03; o=bpy.data.objects.new(f'f{i}',l); sc.collection.objects.link(o); o.location=(x-.04,-.30,ZE+.72) if MODE!='macro' else (.02,-.06,ZE+.255); FL.append(l)
    if MODE!='macro':
        l2=bpy.data.lights.new(f'g{i}','POINT'); l2.color=(1,.46,.14); l2.shadow_soft_size=.35; o=bpy.data.objects.new(f'g{i}',l2); sc.collection.objects.link(o); o.location=(x+.1,-1.5,ZE+.25); FL.append(l2)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1)
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.dof.use_dof=True
sc.render.resolution_x=1080; sc.render.resolution_y=1920; sc.render.fps=FPS
S5=lambda x:(lambda x:x*x*x*(x*(x*6-15)+10))(min(1,max(0,x)))
OE=lambda x:1-2**(-10*min(1,max(0,x))) if x<1 else 1
V=Vector
def camera(t):
    if MODE=='macro':
        u=S5(t/6.08)*.75+.25*min(1,t/6.08); z=max(0,(t-5.05)/1.05)**3; p=V((-2.3,-4.1,ZE+1.15)).lerp(V((.35,-3.3,ZE+.42)),u); g=V((0,0,ZE-.16)).lerp(V((.01,0,ZE+.20)),u); gap=V((.02,0,ZE+.262))
        p=p.lerp(gap+(p-gap)*.10,min(.97,z)); g=g.lerp(gap,min(1,z*1.6)); return p,g,(p-gap).length,85,1.8+3*z
    dr=t-41.5; P=[V((x-.42+.05*dr,-4.35,ZE+.62)) for x in XS]; G=[V((x+.02,0,ZE+.28)) for x in XS]
    a=S5((t-43.25)/.92); b=S5((t-45.2)/.96); p=P[0].lerp(P[1],a).lerp(P[2],b); g=G[0].lerp(G[1],a).lerp(G[2],b)
    c=OE((t-46.08)/2.3); c=c*.97+.03*min(1,max(0,(t-46.08)/3.9)); p=p.lerp(V((0,-11.2,2.35)),c); g=g.lerp(V((0,0,2.95)),c); return p,g,(p-V((p.x if c<.3 else 0,0,ZE))).length,50,2.0+2.4*c
def apply(t):
    p,g,f,L,ap=camera(t); co.location=p; co.rotation_euler=(g-p).to_track_quat('-Z','Y').to_euler(); cam.dof.focus_distance=f; cam.lens=L; cam.dof.aperture_fstop=ap
    if MODE=='macro':
        FL[0].energy=34*spark(t); k=.10+.25*min(1,t/5)+.25*S5((t-4)/2); R[0].energy=300*k; R[1].energy=260*k; R[2].energy=60*k
    else:
        for i in range(3): e=flame(t,i); FL[2*i].energy=150*e; FL[2*i+1].energy=34*e
        k=.10*S5((t-41.5)/.5)+.45*S5((t-46.0)/1.2); R[0].energy=300*k; R[1].energy=300*k; R[2].energy=160*k
sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='GPU'; pf=bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type='OPTIX'; pf.get_devices()
for d in pf.devices: d.use=d.type!='CPU'
cy.samples=int(os.environ.get('SPP','64')); cy.use_adaptive_sampling=True; cy.adaptive_threshold=.02; cy.use_denoising=True; cy.denoiser='OPTIX'; cy.max_bounces=5; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=4; sc.render.use_persistent_data=True
sc.view_settings.view_transform='Standard'; im=sc.render.image_settings; im.file_format='JPEG'; im.quality=97
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
import json; from bpy_extras.object_utils import world_to_camera_view as wv
pos=[]
for f in range(N):
    apply(T0+f/FPS); bpy.context.view_layer.update(); pos.append([[round(float(c),2) for c in (lambda q:(q.x*1080,(1-q.y)*1920,q.z))(wv(sc,co,Vector((x+dx,0,ZE+dz))))] for x in XS for dx,dz in ((0,.18),(0,.315),(0,1.3))])
json.dump({'t0':T0,'fps':FPS,'pos':pos},open(OUT+'_pos.json','w'))
if args[2]=='t': fs=[int(round((float(x)-T0)*FPS)) for x in args[3:]]
else: fs=range(int(args[3]),N,int(args[4]))
for f in fs:
    sc.render.filepath=f'{OUT}_{f:04d}.jpg'
    if os.path.exists(sc.render.filepath) and args[2]!='t': continue
    apply(T0+f/FPS); bpy.ops.render.render(write_still=True)
