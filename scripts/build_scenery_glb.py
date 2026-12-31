"""Riptide architectural kit. Run with Blender 5 in background; dimensions in metres."""
import math, random
from pathlib import Path
from math import pi, sin, cos, tau
import bpy, bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
rng=random.Random(771)
out=Path(__file__).resolve().parents[1]/"assets/models/riptide_scenery.glb"
ash=0x48565b
iron=0x2e393d
deep=0x19252b
zinc=0x939a97
bolt=0xc5bea6
ochre=0xcb842d
oxide=0x844725
ivory=0xe0dcc2
material=bpy.data.materials.new("Brushed_Scenery")
material.use_nodes=True
bs=material.node_tree.nodes.get("Principled BSDF")
bs.inputs["Metallic"].default_value=.22
bs.inputs["Roughness"].default_value=.67
bs.inputs["Base Color"].default_value=(1,1,1,1)
P=[];F=[];C=[];S=[]
def point(v):return Vector((v[0],-v[2],v[1]))
def color(hexcode):
    return tuple(((hexcode>>k & 255)/255.)**2.2 for k in (16,8,0))
def emit(v,f,c,smooth=False):
    n=len(P)
    P.extend(v); C.extend([color(c)]*len(v))
    F.extend([tuple(n+j for j in face) for face in f])
    S.extend([smooth]*len(f))
def part(bm,c,bevel=0):
    if bevel:
        bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bevel,segments=1,affect='EDGES',clamp_overlap=True)
    bm.verts.index_update()
    emit([v.co.copy() for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces],c)
    bm.free()
def box(c,x,y,z,w,h,d,b=0,rot=0,tilt=0):
    bm=bmesh.new()
    m=Matrix.Translation(point((x,y,z))) @ Matrix.Rotation(rot,4,'Z') @ Matrix.Rotation(tilt,4,'X')
    bmesh.ops.create_cube(bm,size=1,matrix=m @ Matrix.Diagonal((w,d,h,1)))
    part(bm,c,b)
def pipe(c,a,b,r,r2=None,n=8):
    a,b=point(a),point(b)
    q=Vector((0,0,1)).rotation_difference(b-a)
    bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=n,radius1=r,radius2=r if r2 is None else r2,
                          depth=(b-a).length,matrix=Matrix.Translation((a+b)*.5) @ q.to_matrix().to_4x4())
    part(bm,c)
def cable(c,points,r,n=7):
    # Parallel-transport frames keep bends watertight, with welded normals.
    line=list(map(point,points));verts=[];faces=[]
    for j,p in enumerate(line):
        t=(line[min(j+1,len(line)-1)]-line[max(0,j-1)]).normalized()
        u=t.orthogonal().normalized() if j==0 else (u-u.dot(t)*t).normalized()
        v=t.cross(u)
        for i in range(n):
            a=tau*i/n
            verts.append(p+r*(cos(a)*u+sin(a)*v))
            if j:
                a=(j-1)*n+i;b=(j-1)*n+(i+1)%n
                faces.append((a,b,b+n,a+n))
    emit(verts,faces,c,True)
def washer(x,y,z,c=bolt,r=.027):
    pipe(c,(x,y,z),(x,y,z+.024),r,n=6)
def finish(name,detail=True):
    mesh=bpy.data.meshes.new(name+'Geometry')
    mesh.from_pydata(P,[],F)
    mesh.update()
    for f,s in zip(mesh.polygons,S):f.use_smooth=s
    # Short hemisphere rays bake dirt into seams, recesses, joints and folds.
    tree=BVHTree.FromPolygons(P,F)
    directions=[Vector((cos(i*2.4),sin(i*2.4),.08+i*.171)).normalized() for i in range(9)]
    attr=mesh.color_attributes.new(name='Col',type='BYTE_COLOR',domain='POINT')
    for v,base in zip(mesh.vertices,C):
        p=v.co;N=v.normal
        occ=0.
        if detail and N.length>.5:
            q=Vector((0,0,1)).rotation_difference(N)
            for a in directions:
                dis=tree.ray_cast(p+N*.003,q@a,.51)[3]
                if dis is not None: occ+=1-dis/.51
        g=(1-.066*occ)*rng.uniform(.92,1.044)
        attr.data[v.index].color=(*(min(1,t*g) for t in base),1.)
    mesh.color_attributes.active_color=attr
    mesh.materials.append(material)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    print("Kit",name,len(P),len(F))
    P.clear();F.clear();C.clear();S.clear()

# Tapered Jersey barrier with cast feet, drainage gaps, sling sockets and chipped reflectors.
def barrier():
    for x in [-.98,0,.98]:
        box(0x7a7b70,x,.07,0,.61,.14,.72,.03)
    section=[(-.356,.11),(-.355,.203),(-.192,.416),(-.142,.816),(-.107,.872),
             (.107,.872),(.142,.816),(.192,.416),(.355,.203),(.356,.11)]
    bm=bmesh.new()
    rings=[[bm.verts.new(point((x,y,z))) for z,y in section] for x in [-1.33,1.33]]
    for ring in rings:bm.faces.new(ring)
    for j in range(10):
        k=(j+1)%10
        bm.faces.new([rings[0][j],rings[0][k],rings[1][k],rings[1][j]])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);part(bm,0x9c9a8e,.015)
    for s in [-1,1]:
        box(iron,0,.621,s*.179,2.552,.294,.04,.009,tilt=s*.12)
        for j in range(10):
            box(0xd8a33a,-1.11+j*.246,.623,s*.209,.119,.271,.021,.005,-.39,tilt=s*.114)
        for x in [-1.174,1.174]:
            pipe(zinc,(x,.323,s*.27),(x,.323,s*.286),.045)
            pipe(deep,(x,.323,s*.286),(x,.323,s*.291),.028)
        cable(iron,[(s*.83+.088*cos(i*pi/10),.861+.092*sin(i*pi/10),0) for i in range(11)],.014)
    finish('CastDivider')
barrier()
# Guard station roller, foot flange, safety bollards, junction box and protected signal stack.
for y,h,r,c in [(0,.076,.202,iron),(.076,.076,.173,zinc),(.152,.282,.146,deep),(.434,.166,.146,ochre),
                (.6,.203,.146,deep),(.803,.115,.146,ochre),(.918,.09,.155,iron),(1.008,.061,.132,ivory)]:
    pipe(c,(0,y,0),(0,y+h,0),r,n=12)
for i in range(6):
    x,z=.174*cos(i*pi/3),.174*sin(i*pi/3)
    pipe(zinc,(x,.072,z),(x,.093,z),.016,n=6)
finish('RoadPin')
for s in [-1,1]:
    # Full-depth returns, web, welded ribs.
    box(ash,s*.249,2.266,0,.073,4.4,.722,.014)
    for z in [-.344,.344]:
        box(iron,s*.28,2.293,z,.106,4.39,.07,.014)
    for y in [.93,1.86,2.948,3.783]:
        box(zinc,s*.275,y,0,.09,.062,.75,.014)
        washer(s*.272,y,.377)
box(ash,0,.4,0,.795,.799,.932,.05)
box(zinc,0,.805,0,.891,.094,1.009,.02)
box(iron,0,1.66,.37,.45,1.398,.159,.029)
for j in range(5):
    box(ochre,0,1.063+j*.255,.467,.411,.111,.044,.009)
box(iron,0,3.195,.363,.43,1.038,.183,.046)
for j,c in enumerate([0x567665,0x846233,0xc84025]):
    y=2.916+.275*j
    pipe(deep,(0,y,.455),(0,y,.546),.133,n=14)
    pipe(c,(0,y,.549),(0,y,.59),.104,.088,14)
    cable(ash,[(.139*cos(k*pi/10),y+.136*sin(k*pi/10),.576) for k in range(11)],.024)
for x in [-.364,-.44]:
    cable(ash,[(x,1,.024),(x,3.76,.024),(x,3.845,.061),(x+.116,3.891,.109),(.03,3.891,.118)],.03)
finish('SignalPost')

# Riveted box truss and suspended floodlights, origin on roof fascia.
for z in [-.11,.11]:
    for y in [-.228,.228]:
        box(ash,0,y,z,8.96,.068,.092,.012)
    for i in range(20):
        box(0x69757b,-4.256+i*.448,0,z,.061,.623,.049,0,(-1)**i*.783)
for j in range(-5,6):
    box(iron,j*.858,0,0,.054,.51,.31,.009)
    for y in [-.18,.18]:washer(j*.858,y,.152)
for s in [-1,1]:
    box(ochre,4.405*s,0,0,.15,.54,.356,.017)
    cable(deep,[(s*(1.791+2.37*t/16),-.191-.25*sin(pi*t/16),-.078) for t in range(17)],.022)
finish('GateTruss')

# Arched pressed-metal hood, including a folded drip edge. Mounted over the entrance.
for i in range(8):
    t=(i+.5)/8
    box(0x636e69 if i%2 else 0x556361,0,.276-.29*t*t,t*1.17,4.044,.058,.162,.007,tilt=-.454*t)
for x in [-1.989,-1.298,-.648,0,.648,1.298,1.989]:
    cable(iron,[(x,.308-.291*(j/12)**2,1.169*j/12) for j in range(13)],.033)
for s in [-1,1]:
    x=s*1.846
    box(ash,x,.287,.04,.13,.79,.069,.021)
    for y in [.536,.641]:washer(x,y,.076)
    pipe(zinc,(x,.609,.085),(x,.02,1.098),.022)
    pipe(iron,(x,.246,.704),(x,.125,.917),.042)
    box(ash,x,-.041,1.157,.124,.17,.19,.021)
box(iron,0,-.048,1.168,4.107,.151,.108,.02)
box(0xb18c56,0,-.08,1.229,4.007,.024,.018)
finish('RainHood')

# Roll-up door housing with a clutch, guide tracks and wall switches.
for s in [-1,1]:
    x=s*1.46
    box(iron,x,1.404,.064,.181,2.808,.149,.022)
    box(zinc,x-s*.044,1.417,.141,.029,2.786,.02)
    box(0x595e54,x,.195,.079,.236,.39,.184,.025)
    for j in range(5):washer(x+s*.036,.23+j*.564,.157,r=.02)
    box(ash,x,2.754,.157,.14,.339,.366,.034)
    pipe(zinc,(x-.095,2.788,.163),(x+.095,2.788,.163),.10,n=16)
pipe(ash,(-1.401,2.775,.104),(1.401,2.775,.104),.125,n=16)
for i in range(15):
    x=-1.304+i*.186
    pipe(iron,(x,2.775,.104),(x+.036,2.775,.104),.136,n=12)
box(iron,1.506,1.225,.195,.216,.356,.137,.03)
for i,c in enumerate([oxide,0x58947b]):
    pipe(c,(1.506,1.149+i*.156,.263),(1.506,1.149+i*.156,.296),.052,n=12)
finish('DoorJamb')

# Motorised shutters above the open firing windows. Sides do not span the sightline.
for x in [-1.18,1.18]:
    box(ash,x,-.15,.17,.081,.498,.359,.013)
    pipe(zinc,(x,-.374,0),(x,.014,.424),.027)
    for y in [-.322,-.115]:washer(x,y,.363,r=.019)
for k in range(5):
    box(0x7a8785 if k%2 else 0x87938e,0,.094-k*.046,.108+k*.144,2.54,.039,.192,.007,tilt=-.259)
box(iron,0,-.093,.804,2.61,.086,.079,.011)
finish("Sunbreak")
# Recessed side-mounted motor and compressor. Impeller blades sit behind a wire guard.
box(zinc,0,.0,.122,1.071,.712,.324,.052)
box(ash,0,.012,.286,.993,.614,.041,.018)
pipe(deep,(-.139,0,.297),(-.139,0,.326),.286,n=24)
for i in range(7):
    a=i*tau/7
    box(0x556365,-.139+.159*cos(a),.159*sin(a),.341,.222,.078,.021,.009,a+.414)
for r in [.093,.153,.218,.284]:
    cable(iron,[(-.139+r*cos(i*tau/22),r*sin(i*tau/22),.388) for i in range(23)],.008,5)
for i in range(3):
    box(iron,-.139,0,.402,.589,.017,.015,0,i*pi/3)
pipe(zinc,(-.139,0,.377),(-.139,0,.419),.044,n=12)
for j in range(9):box(iron,.339,.216-.054*j,.323,.243,.024,.052,0,tilt=.28)
for s in [-1,1]:
    box(iron,s*.37,-.394,.17,.077,.088,.479,.009)
    pipe(ash,(s*.37,-.654,0),(s*.37,-.406,.322),.024)
    cable(oxide if s>0 else ash,[(.49,.065*s,.14),(.61,.065*s,.14),(.714,.092*s-.052,.14),
            (.763,.078*s-.209,.14),(.77,.078*s-.525,.133),(.811,.078*s-.586,.01)],.023)
finish("Condenser")

# Tufted reeds, with browned arched blades and asymmetric flower spikes.
for i in range(43):
    a=rng.random()*tau
    x,z=rng.uniform(-.47,.47),rng.uniform(-.21,.21)
    h=rng.uniform(.115,.48);w=rng.uniform(.007,.021)
    r=rng.uniform(.043,.233)
    verts=[]
    for j in range(4):
        t=j/3
        for sign in (-1,1):
            width=sign*w*(1-.986*t**2)
            verts.append(point((x+cos(a)*r*t*t+width*sin(a),h*(t-.31*t**3)-.009,z+sin(a)*r*t*t-width*cos(a))))
    emit(verts,[(2*j,2*j+1,2*j+3,2*j+2) for j in range(3)],rng.choice([0x61632f,0x50572c,0x807537,0x9f8c48,0x4a532d]))
    if i%11==0:
        pipe(0x806333,(x,0,z),(x+.057,h,z),.006,n=4)
        pipe(0xa5854b,(x+.057,h,z),(x+.092,h+.117,z),.02,.002,5)
finish("Reeds",False)

# Distant conifer silhouette made from overlapping swept branch sprays.
pipe(0x403d2d,(0,0,0),(0,1.08,0),.026,.004,n=7)
for j in range(40):
    t=j/40.;a=j*2.399
    h=.234+t*.84;w=(.245-.19*t)*rng.uniform(.69,1.22)
    v=Vector((cos(a),0,sin(a)));u=Vector((-sin(a),0,cos(a)))
    def twig(length,spread,drop):
        return point(v*w*length+u*w*spread+Vector((0,h+w*drop,0)))
    verts=[twig(0,0,.37),twig(.48,-.59,-.19),twig(.49,0,.165),twig(.47,.58,-.155),
           twig(.88,-.38,-.408),twig(1.04,0,-.27),twig(.82,.32,-.315)]
    emit(verts,[(0,1,2),(0,2,3),(2,1,4),(2,4,5),(2,5,6),(2,6,3)],
            rng.choice([0x233e34,0x3c5036,0x405a42,0x354d39]))
finish("Pine",False)

# Three high-tension canvas sacks. Uneven radial sections bulge between sewn ends.
for i in range(3):
    verts=[];faces=[];n=12
    for j in range(9):
        t=(j-4)/4.;c=.16+.84*(1-abs(t)**4)**.5
        for k in range(n):
            a=tau*k/n
            dz=cos(a)*.374*(.958+.037*sin(j*2+k*5))
            dy=sin(a)*.196*c+.016*cos(a*4+j*3)
            verts.append(point((i-1+.505*t,.149+dy,dz+.022*t)))
            if j:
                u=(j-1)*n+k;v=(j-1)*n+(k+1)%n
                faces.append((u,u+n,v+n,v))
    faces.extend([tuple(range(n)),tuple(range(9*n-1,8*n-1,-1))])
    emit(verts,faces,[0x958866,0x887b56,0x807452][i],True)
    cable(0x534f39,[(i-1+.50*t/4,.152+.013*cos(4*t),.371) for t in range(-4,5)],.007,5)
finish('SackRow')

# Clamped rain leader with a double offset, shoe, spigot and cleanout.
cable(0x768385,[(0,.132,.409),(0,.153,.322),(0,.221,.223),(0,.295,.197),
    (0,.451,.196),(0,3.383,.196),(0,3.51,.171),(0,3.71,.079),(0,3.78,.065),(0,3.935,.065)],.078,10)
pipe(deep,(0,.132,.39),(0,.129,.417),.071,n=10)
for y in [.407,1.34,2.81,3.336]:
    box(iron,0,y,.073,.225,.077,.156,.009)
    pipe(iron,(0,y-.038,.196),(0,y+.038,.196),.093,n=10)
    pipe(zinc,(0,y-.013,.196),(0,y+.013,.196),.095,n=10)
    for s in [-1,1]:washer(s*.096,y,.135,r=.019)
pipe(iron,(0,3.726,.066),(0,3.93,.066),.085,.147,10)
finish('RainLeader')

# Pressed cab, sloping split windshield and framed doors. Centred over front axle.
cab=0x984830
glass=0x263942
box(cab,0,1.349,0,2.869,1.018,2.246,.108)
box(cab,0,2.026,-.21,2.782,1.536,1.764,.139)
box(glass,0,2.244,.735,2.585,.921,.213,.048,tilt=-.303)
box(iron,0,2.238,.855,.066,.918,.028,.006,tilt=-.303)
box(cab,0,2.797,-.168,2.903,.154,1.957,.069)
box(deep,0,1.435,1.122,1.896,.618,.102,.035)
for j in range(6):
    box(ash,0,1.213+j*.083,1.192,1.842,.033,.058,.008)
box(iron,0,.842,1.119,3.023,.281,.264,.058)
for s in [-1,1]:
    box(glass,1.389*s,2.233,-.158,.039,.843,1.447,.019)
    box(iron,1.411*s,2.233,.352,.036,.827,.054)
    box(iron,1.446*s,1.653,-.766,.069,.081,.282,.019)
    box(iron,1.162*s,1.339,1.123,.421,.408,.13,.043)
    box(ivory,1.162*s,1.398,1.204,.352,.183,.061,.027)
    box(ochre,1.162*s,1.226,1.204,.352,.085,.061,.018)
    box(ochre,1.114*s,2.917,.452,.167,.092,.147,.026)
    cable(iron,[(s*1.382,2.622,.488),(s*1.616,2.622,.53),(s*1.669,2.576,.55),
                (s*1.669,2.074,.55),(s*1.422,1.874,.55)],.026)
    box(deep,s*1.652,2.347,.546,.186,.392,.084,.039)
    cable(iron,[(s*.224,1.881,1.001),(s*.656,2.013,.931),(s*.981,2.101,.892)],.021)
    box(cab,s*1.502,1.221,.251,.425,.122,1.556,.042)
    box(iron,s*1.455,.626,-.872,.354,.08,.732,.021)
finish('HaulerCab')

# Building envelopes. Local origin at finished floor level and +Z toward street.
# All openings are clear spans, including the two side doors and firing bays.
slate=0x344550
limestone=0xb8b19d
glaze=0x456373
lead=0x546367
def polygon(c,verts):
    emit(list(map(point,verts)),[tuple(range(len(verts)))],c)

def ribbon(c,a,b,smooth=False):
    n=len(a)
    emit(list(map(point,a+b)),[(i,i+1,i+1+n,i+n) for i in range(n-1)],c,smooth)

def outline(y,w,d,r):
    ring=[]
    for x,z,a in [(w-r,d-r,0),(r-w,d-r,pi/2),(r-w,r-d,pi),(w-r,r-d,1.5*pi)]:
        for j in range(8):
            t=a+pi*j/14
            ring.append((x+r*cos(t),y,z+r*sin(t)))
    return ring+[ring[0]]

def course(y,w,d,r,profile):
    last=None
    for dy,offset,c in profile:
        ring=outline(y+dy,w+offset,d+offset,r+offset)
        if last:ribbon(c,last,ring,True)
        last=ring

def ring_beam(y,w,d,r,h,face,cap):
    course(y,w,d,r,[(0,-.18,0),(0,.02,deep),(.055,.083,cap),
           (h-.063,.083,face),(h-.042,.103,deep),(h,.103,cap),(h,-.18,cap)])

def pier(s,x,z,w,depth,profile):
    last=None
    for y,dx,dd,c in profile:
        a,b=x+dx,depth+dd
        chamfer=.068
        pts=[(-w,0),(w,0),(w,b-chamfer),(w-chamfer,b),(-w+chamfer,b),(-w,b-chamfer),(-w,0)]
        row=[(s*(a+u),y,z+v) for u,v in pts]
        if last:ribbon(c,last,row)
        last=row
    polygon(c,row[:-1])

def bridge(c,a,b,width):
    # Beams in a vertical plane. Six faces, square cut ends.
    dx,dy=b[0]-a[0],b[1]-a[1]
    angle=math.atan2(dy,dx)
    bm=bmesh.new()
    m=Matrix.Translation((point(a)+point(b))*.5) @ Matrix.Rotation(-angle,4,'Y')
    bmesh.ops.create_cube(bm,size=1,matrix=m @ Matrix.Diagonal((math.hypot(dx,dy),width,width,1)))
    part(bm,c)

# Barrel vault in standing seam steel. A recessed fanlight spans each end.
def vault(width,depth,rise,datum):
    def arc(z,offset=0):
        return [(width*sin(i*pi/48),datum+offset+rise*(cos(i*pi/48)-.5)*2,z) for i in range(-16,17)]
    for j in range(14):
        a=-depth+2*depth*j/14
        b=-depth+2*depth*(j+1)/14
        ribbon([lead,0x57666b,0x556369][j%3],arc(a),arc(b),True)
        ribbon(iron,arc(a),arc(a,.065))
        ribbon(zinc,arc(a,.065),arc(a+.039,.065))
        ribbon(iron,arc(a+.039,.065),arc(a+.039))
    for s in (-1,1):
        end=4.493*s
        curve=arc(end)
        for i,(a,b) in enumerate(zip(curve,curve[1:])):
            ribbon(0x32474e if i%3 else 0x415961,[a,b],[(a[0],datum-.01,end),(b[0],datum-.01,end)])
        for i in range(1,32,2):
            x,y,_=curve[i]
            box(ash,x,(datum+y)*.5,end+.054*s,.052,y-datum,.095)
        for h in [.51,1.064,1.621]:
            span=max(0,1-(.5+h/(2*rise))**2)**.5*width
            box(iron,0,datum+h,end+.12*s,span*2,.051,.083)
        for j in range(-2,3):
            x=j*1.95
            bridge(iron,(x,datum,end+.184*s),(x*.72,datum+rise*(1-.029*j*j),end+.184*s),.107)
        edge=s*depth
        ribbon(oxide,arc(edge,-.194),arc(edge,.084))
        ribbon(iron,arc(edge,-.194),arc(edge-.322*s,-.194))
        cable(0xba7643,arc(edge,.092),.047,5)
        box(iron,0,datum+.022,end+s*.18,11.33,.18,.265)
    for s in (-1,1):
        x=s*width*.866
        box(ash,x,datum-.063,0,.244,.214,depth*2,.043)
        pipe(zinc,(x,datum,depth),(x,datum,-depth),.101,n=10)

vault(6.55,4.865,2.205,4.522)
for s in (-1,1):
    pier(s,4.927,4.405,.222,.307,[(0,0,.073,iron),(.6,0,.073,iron),(.852,0,-.046,oxide),
             (3.33,0,-.046,oxide),(4.48,.186,.026,iron)])
finish('VaultHall')

# Sawtooth roof with sloped clerestories, folded steel mullions and masonry end walls.
D=3.89;roof=D+3.53
for x0 in [-5.51,0]:
    x1=x0+5.51; apex=x0+4.473
    for a,b,c in [(x0,apex,0x545d5d),(x1,apex,0x658997)]:
        ribbon(c,[(a,roof,-4.87),(b,roof+1.89,-4.87)],[(a,roof,4.87),(b,roof+1.89,4.87)])
        for j in range(13):
            z=-4.84+j*.806
            bridge(iron,(a,roof,z),(b,roof+1.93,z),.068)
        for s in [-1,1]:
            z=s*4.515
            polygon(0x835441,[(a,roof,z),(b,roof,z),(b,roof+1.89,z)])
            bridge(iron,(a,roof,s*4.86),(b,roof+1.89,s*4.86),.183)
            if a==x0:
                for j in range(5):
                    x=a+1.43+j*.631
                    h=(x-a)*.42-.271
                    box(0x344951,x,roof+.102+h/2,z+s*.054,.569,h,.088)
                    box(ash,x,roof+.294,z+s*.106,.59,.041,.052)
        box(iron,a,roof+.017,0,.273,.166,9.81)
    box(zinc,apex,roof+1.924,0,.208,.124,9.81)
# Wraparound industrial bond course.
ring_beam(D+.03,5.435,4.617,.4,.356,0x874936,0xb08a64)
for s in [-1,1]:
    pier(s,4.908,4.456,.283,.377,[(0,0,.058,deep),(.683,0,.058,ash),(.928,0,0,limestone),
        (D+.55,0,0,0x814b36),(D+.69,0,-.055,limestone),(roof-.44,0,-.055,0x884933),(roof,0,.015,limestone)])
    for j in range(17):
        box(0x55392c,s*4.91,.98+j*.363,4.833 if j<10 else 4.778,.421,.019,.025)
finish('FreightWorks')

# Hospital block with continuous curved spandrels, ceramic fascia and a coved roof.
D=3.94; roof=D+3.53
jade=0x296a64;ceramic=0xd0d3c7
ring_beam(D+.028,5.645,4.937,1.041,.897,ceramic,jade)
ring_beam(roof-.294,5.763,4.89,1.007,.829,jade,ceramic)
ring_beam(roof+.497,5.796,4.932,1.04,.166,ceramic,ceramic)
for s in [-1,1]:
    for e in [-1,1]:
        p=[(s*(4.68+1.027*cos(j*pi/22)),e*(3.988+1.022*sin(j*pi/22))) for j in range(12)]
        for y,h,c in [(.06,.43,ash),(.49,3.46,ceramic),(D+.89,2.4,jade)]:
            ribbon(c,[(x,y,z) for x,z in p],[(x,y+h,z) for x,z in p],True)
        for y in [.92,1.66,2.4,3.14,D+1.08,D+2.218]:
            cable(lead,[(x,y,z) for x,z in p],.018,5)
        box(ash,s*5.551,2,e*3.98,.311,3.88,.083)
        box(jade,s*4.681,2,e*4.721,.074,3.88,.58)
finish('WardBlock')

# Signal room with a splayed upper storey and inset side returns.
D=4.34;roof=D+3.53
course(D,5.54,4.81,.451,[(0,-.25,0),(.19,.18,iron),(.25,.205,lead),
    (.85,.304,slate),(.88,.32,deep),(.964,.32,zinc),(.964,-.37,iron)])
course(roof,5.75,5.01,.771,[(-.37,-.36,0),(-.367,.323,deep),(-.304,.396,zinc),
    (.201,.156,slate),(.25,.176,iron),(.28,-.42,ash)])
for s in [-1,1]:
    for j in range(5):
        x=s*(.18+1.55*j/2)
        bridge(lead,(x,D+.21,5.047),(x+.324*s,D+.87,5.134),.044)
    for end in [-1,1]:
        z=4.5*end
        a=(s*4.52,D+.954,z+end*.56);b=(s*5.7,D+.954,end*3.73)
        u=(s*4.603,roof-.354,end*5.296);v=(s*5.99,roof-.354,end*3.76)
        ribbon(glaze,[a,b],[u,v])
        for k in range(5):
            def along(m,n):return tuple(i+(j-i)*k/4 for i,j in zip(m,n))
            pipe(iron,along(a,b),along(u,v),.069,n=6)
        box(iron,s*4.538,D+2.057,end*4.821,.107,2.213,.764)
        box(iron,s*5.574,D+2.06,end*3.746,.684,2.21,.135)
finish('SignalGallery')

# Battered blast wall, splayed casemates, sealed turret with bevelled skirt.
cast=0x766f5e
for s in [-1,1]:
    pier(s,4.913,4.436,.425,.35,[(0,.122,.353,iron),(.308,.122,.353,ash),
        (2.795,0,-.13,cast),(3.637,0,-.13,cast),(4.113,-.084,.271,iron)])
    for x in [-3.54,3.61]:
        z=x
        ribbon(cast,[(s*5.875,.06,z-.53),(s*5.875,.06,z+.53)],
            [(s*5.323,3.73,z-.44),(s*5.323,3.73,z+.44)])
        for side in [-1,1]:
            polygon(0x695f51,[(s*5.242,.06,z+.53*side),(s*5.875,.06,z+.53*side),
                (s*5.323,3.73,z+.44*side),(s*5.242,3.73,z+.44*side)])
course(4.09,5.606,4.78,.541,[(-.375,-.242,0),(-.225,.096,deep),(-.075,.18,iron),
           (.153,.106,cast),(.213,-.31,ash)])
for y,r,h,end,c in [(0,3.119,.247,3.021,iron),(.247,3.021,.716,2.485,0x646953),
        (.963,2.485,.117,2.59,ash),(1.08,2.417,.396,2.411,deep),(1.476,2.81,.132,2.81,iron),
        (1.608,2.81,.51,1.683,0x71735f),(2.118,1.698,.075,1.683,ash)]:
    pipe(c,(-.81,4.09+y,-.07),(-.81,4.09+y+h,-.07),r,end,32)
for j in range(16):
    t=j*pi/8
    box(lead,-.81+2.436*cos(t),5.363,-.07+2.436*sin(t),.155,.48,.13,rot=-t)
finish('Casemate')

# Archive: fluted masonry piers, recessed segmental arches and continuous coping.
D=4.64;roof=D+3.53
stone=0x9e9484
ring_beam(roof-.167,5.578,4.806,.454,.464,stone,lead)
ring_beam(D+.253,5.45,4.688,.378,.322,stone,ash)
for s in (-1,1):
    pier(s,4.833,4.426,.266,.517,[(0,0,.081,lead),(.64,0,.081,stone),(.84,0,-.049,limestone),
       (roof-.79,0,-.049,stone),(roof-.456,0,.146,limestone),(roof-.177,0,.146,ash)])
    for i in range(-1,2):
        pipe(0x73695c,(s*4.833+i*.106,.97,4.889),(s*4.833+i*.106,roof-.85,4.889),.023,n=7)
    # Return arches line the end walls above the open windows.
    for middle in [-1.48,1.48]:
        def section(radius,x):
            return [(s*x,D+2.375+.516*radius*sin(i*pi/16),middle+radius*cos(i*pi/16)) for i in range(17)]
        ribbon(stone,section(1.16,5.577),section(1.407,5.577))
        ribbon(lead,section(1.16,5.577),section(1.16,5.278))
        ribbon(limestone,section(1.407,5.577),section(1.407,5.278))
    for j in [-2.827,0,2.827]:
        box(stone,s*5.439,D+1.684,j,.317,1.491,.32,.043)
        box(limestone,s*5.477,D+2.361,j,.398,.128,.443,.021)
    for j in range(5):
        box(stone,4.278*s,roof+.321,2.138-j*1.339,.345,.56,.842,.055)
finish('RecordHouse')

bpy.ops.export_scene.gltf(filepath=str(out),export_format="GLB",export_yup=True,
    export_animations=False,export_texcoords=False,export_normals=True,
    export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True)
print("Exported",out,out.stat().st_size)
