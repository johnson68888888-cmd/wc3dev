# The two bodies the father's laments need and no baked mesh has: a rib, and a bell that is already in pieces.
extends RefCounted
const PIECES:=46
const ROUND:=56
const RISE:=22
# Height and radius of the bell from its lip to its crown, in heights of the bell.
const OUTER=[[0.,.53],[.035,.515],[.09,.455],[.18,.4],[.32,.352],[.5,.325],[.66,.305],[.78,.268],[.86,.2],[.905,.1],
 [.915,.02]]

static func hashed(a:float,b:float)->float:
 var x:=sin(a*127.1+b*311.7)*43758.5453
 return x-floorf(x)

static func pack(at:PackedVector3Array,up:PackedVector3Array,uv:PackedVector2Array,ix:PackedInt32Array,
 own:=PackedFloat32Array(),tint:=PackedColorArray())->ArrayMesh:
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=at
 data[Mesh.ARRAY_NORMAL]=up
 data[Mesh.ARRAY_TEX_UV]=uv
 data[Mesh.ARRAY_INDEX]=ix
 var flags:=0
 if not own.is_empty():
  data[Mesh.ARRAY_CUSTOM0]=own
  data[Mesh.ARRAY_COLOR]=tint
  flags=Mesh.ARRAY_CUSTOM_RGBA_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
 var out:=ArrayMesh.new()
 out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data,[],{},flags)
 return out

# Rooted at y 0, one metre high: it bows out towards -z, then its worn point bends over towards +z.
static func rib()->ArrayMesh:
 var at:=PackedVector3Array()
 var up:=PackedVector3Array()
 var uv:=PackedVector2Array()
 var ix:=PackedInt32Array()
 var line:=func(f:float)->Vector3:
  var a:=lerpf(-.5,1.75,f)
  return Vector3(.03*sin(f*5.),(sin(a)+.479)/1.479,(.878-cos(a))*.62)
 for i in 27:
  var f:=i/26.
  var p:Vector3=line.call(f)
  var way:Vector3=((line.call(f+.01) as Vector3)-(line.call(f-.01) as Vector3)).normalized()
  var side:=Vector3.RIGHT
  var out:=side.cross(way).normalized()
  # Thick at the root, a flat blade in the middle, a splintered point.
  var wide:=lerpf(.085,.105,sin(PI*f))*(1.-pow(f,5.)*.93)
  var deep:=lerpf(.075,.036,minf(f*2.2,1.))*(1.-pow(f,5.)*.9)
  for j in 13:
   var a:=TAU*j/12.
   var knot:=1.+.1*sin(f*17.+j*1.3)+.12*(hashed(i,j%12)-.5)
   # A groove runs along its inner side.
   knot*=1.-.28*exp(-8.*(1.-cos(a-PI*.5)))
   at.append(p+(side*cos(a)*wide+out*sin(a)*deep)*knot)
   up.append((side*cos(a)*deep+out*sin(a)*wide).normalized())
   uv.append(Vector2(j/12.,f))
   if i<26 and j<12:
    var q:=i*13+j
    ix.append_array([q,q+1,q+14,q+14,q+13,q])
 return pack(at,up,uv,ix)

static func radius(h:float)->float:
 for i in OUTER.size()-1:
  if h<=OUTER[i+1][0]:
   return lerpf(OUTER[i][1],OUTER[i+1][1],(h-OUTER[i][0])/(OUTER[i+1][0]-OUTER[i][0]))
 return .02

# Shards with a thickness that fit together. CUSTOM0 is the middle of a shard and its own number. COLOR
# holds how far each of the three sides of a face is, where that side is a break. UV.y tells
# the outside 0, the broken edge .5 and the inside 1.
const WHOLE:=[Color.WHITE,Color.WHITE,Color.WHITE,Color.WHITE]

static func bell()->ArrayMesh:
 var seeds:=bell_seeds()
 var spot:=func(i:int,j:int)->Vector2:
  var k:=i%ROUND
  var edge:=0. if j==0 or j==RISE else 1.
  return Vector2((i+.55*(hashed(k,j)-.5))/ROUND,(j+.55*edge*(hashed(k+70,j)-.5))/RISE)
 var place:=func(p:Vector2,inside:bool)->Vector3:
  var h:=p.y*.915
  var r:=radius(h)
  if inside:
   var thick:=.034+.03*exp(-h*22.)
   r=maxf(r-thick,.004)
   h=minf(h,.915-thick)
  return Vector3(sin(p.x*TAU)*r,h,cos(p.x*TAU)*r)
 var of:=nearest_shard(seeds)
 var faces:=[]
 var rims:={}
 bell_faces(spot,of,faces,rims)
 var middle:=[]
 for n in PIECES:middle.append([Vector3.ZERO,0])
 for f in faces:
  for v in f[1]:
   middle[f[0]][0]+=place.call(spot.call(v.x,v.y),false)
   middle[f[0]][1]+=1
 var at:=PackedVector3Array()
 var up:=PackedVector3Array()
 var uv:=PackedVector2Array()
 var ix:=PackedInt32Array()
 var own:=PackedFloat32Array()
 var tint:=PackedColorArray()
 var put:=func(p:Array,n:Array,owner:int,broken:Array,part:float)->void:
  var c:Vector3=middle[owner][0]/maxf(middle[owner][1],1.)
  var base:=at.size()
  for k in p.size():
   at.append(p[k])
   up.append(n[k])
   uv.append(Vector2(0.,part))
   tint.append(broken[k])
   own.append_array([c.x,c.y,c.z,owner])
  for k in range(2,p.size()):ix.append_array([base,base+k-1,base+k])
 bell_shell(faces,rims,spot,place,put)
 bell_fittings(middle,put)
 return pack(at,up,uv,ix,own,tint)

static func bell_seeds()->Array:
 var seeds:=[]
 for i in PIECES:
  seeds.append(Vector2(fposmod(i*.61803+.05*hashed(i,1.),1.),pow((i+.5)/PIECES,1.15)))
 return seeds

static func nearest_shard(seeds:Array)->Callable:
 var of:=func(p:Vector2)->int:
  var best:=0
  var near:=9.
  for n in PIECES:
   var s:Vector2=seeds[n]
   var dx:=absf(p.x-s.x)
   dx=minf(dx,1.-dx)*TAU*(.12+radius(s.y*.915))
   var d:=Vector2(dx,p.y-s.y).length()
   if d<near:
    near=d
    best=n
  return best
 return of

static func bell_faces(spot:Callable,of:Callable,faces:Array,rims:Dictionary)->void:
 for j in RISE:
  for i in ROUND:
   var c:=[Vector2i(i,j),Vector2i(i+1,j),Vector2i(i+1,j+1),Vector2i(i,j+1)]
   for t in ([[0,1,2],[0,2,3]] if (i+j)%2==0 else [[0,1,3],[1,2,3]]):
    var tri:=[c[t[0]],c[t[1]],c[t[2]]]
    var mid:=Vector2.ZERO
    for v in tri:mid+=(spot.call(v.x,v.y) as Vector2)/3.
    var owner:int=of.call(mid)
    faces.append([owner,tri])
    for e in 3:
     var a:Vector2i=tri[e]
     var b:Vector2i=tri[(e+1)%3]
     rims[[a.x%ROUND,a.y,b.x%ROUND,b.y]]=owner

static func bell_shell(faces:Array,rims:Dictionary,spot:Callable,place:Callable,put:Callable)->void:
 for f in faces:
  var outer:=[]
  var inner:=[]
  var n:=[]
  var back:=[]
  var torn:=[Color.WHITE,Color.WHITE,Color.WHITE]
  for e in 3:
   var a:Vector2i=f[1][e]
   var b:Vector2i=f[1][(e+1)%3]
   if a.y==b.y and (a.y==0 or a.y==RISE) or rims.get([b.x%ROUND,b.y,a.x%ROUND,a.y],-1)==f[0]:continue
   for k in 3:
    var c:Color=torn[k]
    c[e]=1. if k==(e+2)%3 else 0.
    torn[k]=c
  for v in f[1]:
   var s:Vector2=spot.call(v.x,v.y)
   outer.append(place.call(s,false))
   inner.append(place.call(s,true))
   var slope:=(radius(maxf(s.y*.915-.02,0.))-radius(minf(s.y*.915+.02,.915)))/.04
   var way:=Vector3(sin(s.x*TAU),slope,cos(s.x*TAU)).normalized()
   n.append(way)
   back.append(-way)
  # Godot takes clockwise faces for the front ones.
  put.call([outer[0],outer[2],outer[1]],[n[0],n[2],n[1]],f[0],[torn[0],torn[2],torn[1]],0.)
  put.call(inner,back,f[0],torn,1.)
  for e in 3:
   var a:Vector2i=f[1][e]
   var b:Vector2i=f[1][(e+1)%3]
   if rims.get([b.x%ROUND,b.y,a.x%ROUND,a.y],-1)==f[0]:continue
   var o:=(e+1)%3
   var flat_:Vector3=((outer[o] as Vector3)-(outer[e] as Vector3)).cross((inner[e] as Vector3)-(
    outer[e] as Vector3)).normalized()
   put.call([outer[e],outer[o],inner[o],inner[e]],[flat_,flat_,flat_,flat_],f[0],WHOLE,.5)

static func bell_fittings(middle:Array,put:Callable)->void:
 # The loop it hangs by, and its clapper.
 var lathe:=func(points:Array,owner:int)->void:
  for i in points.size()-1:
   for j in 10:
    var ring:=[]
    var ways:=[]
    for q in [[i,j],[i+1,j],[i+1,j+1],[i,j+1]]:
     var p:Array=points[q[0]]
     var a:float=TAU*q[1]/10.
     ring.append(Vector3(sin(a)*p[1],p[0],cos(a)*p[1]))
     ways.append(Vector3(sin(a),.2,cos(a)).normalized())
    put.call(ring,ways,owner,WHOLE,0.)
 middle.append([Vector3(0.,.95,0.),1])
 middle.append([Vector3(0.,.12,0.),1])
 lathe.call([[.9,.07],[.93,.075],[.95,.04],[1.,.05],[1.01,.01]],PIECES)
 lathe.call([[-.05,.01],[-.04,.05],[.03,.085],[.09,.06],[.12,.02],[.85,.014]],PIECES+1)
