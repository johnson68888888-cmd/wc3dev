# Project the front UV islands onto a shallow relief. The forged bevel has its own profile on both sides.
extends RefCounted
const FrameMesh=preload("res://war/frame_mesh.gd")
const MOST=84
const HALF=.52
const EDGE=[Vector2.ZERO,Vector2(.115,.093),Vector2(.223,.225),Vector2(.263,.366),Vector2(.303,.58),
 Vector2(.324,.628),Vector2(.298,.68),Vector2(.32,.878),Vector2(.138,.954),Vector2(.126,.987),
 Vector2(.105,.954),Vector2(.049,.99),Vector2(0.,1.039)]
const LIP=.935
const CREST=(1.+LIP)*.5
const DEPTH=.01
const SLOPES=[-1.,1.,2.,1.,-1.,-2.]
const RAIL=[Vector2(LIP,-DEPTH),Vector2(CREST,-.019),Vector2(1.,-DEPTH),
 Vector2(1.,DEPTH),Vector2(CREST,.019),Vector2(LIP,DEPTH)]
const SPARKS=39
const CENTRE=Vector2(0.,.55)

static func setup(b)->void:
 var stamp:=FrameMesh.new(b.world.folder,"plate",b.world.meshes.plate,false)
 stamp.read()
 b.layer("lion",frame(stamp.arrays,b.parts(SPARKS)),preload("res://hero/iron/lion.gdshader"),MOST,2,frame([]))
 var mat:ShaderMaterial=b.batches.lion.material_override
 mat.set_shader_parameter("bump",b.world.picture("iron-shield-n"))
 mat.set_shader_parameter("runes",b.world.picture("iron-shield-lit"))
 b.layer("ingot",b.bands(7,12),preload("res://hero/iron/ingot.gdshader"),MOST,2,b.bands(3,6))
 b.layer("counter",b.sheet(22,22),preload("res://hero/iron/counter.gdshader"),12,-5,b.sheet(9,9))

static func frame(arrays:Array,embers:Mesh=null)->ArrayMesh:
 var s:=SurfaceTool.new()
 s.begin(Mesh.PRIMITIVE_TRIANGLES)
 if not arrays.is_empty():imprint(s,arrays)
 s.set_normal(Vector3.BACK)
 for sign_x in [-1.,1.]:
  var order:=[0,2,1,2,3,1] if sign_x>0. else [0,1,2,2,1,3]
  for i in EDGE.size()-1:
   var a:Vector2=EDGE[i]*Vector2(sign_x,1.)
   var z:Vector2=EDGE[i+1]*Vector2(sign_x,1.)
   s.set_uv2((a+z)*.5)
   for j in RAIL.size():
    var slope:float=SLOPES[j]
    for index in order:
     var bevel:Vector2=RAIL[(j+index/2)%RAIL.size()]
     var p:=CENTRE.lerp(a if index%2==0 else z,bevel.x)
     s.set_uv(Vector2(float(is_equal_approx(bevel.x,CREST)),slope))
     s.add_vertex(Vector3(p.x,p.y,bevel.y))
 if embers:scatter(s,embers.surface_get_arrays(0))
 return s.commit()

## Sparks share the shield's transform and clock. The far mesh has no sparks.
static func scatter(s:SurfaceTool,a:Array)->void:
 var path:PackedVector3Array=a[Mesh.ARRAY_VERTEX]
 for k in a[Mesh.ARRAY_INDEX]:
  var v:=path[k]
  s.set_uv2(Vector2(v.z,-1.))
  s.set_uv(a[Mesh.ARRAY_TEX_UV][k])
  s.add_vertex(Vector3(v.x,v.y,0.))

## Keep the engraved normals and pack the relief height in Z. A triangle belongs to one shard when it breaks apart.
static func imprint(s:SurfaceTool,a:Array)->void:
 var ids:PackedInt32Array=a[Mesh.ARRAY_INDEX]
 var path:PackedVector3Array=a[Mesh.ARRAY_VERTEX]
 var normals:PackedVector3Array=a[Mesh.ARRAY_NORMAL]
 var tex:PackedVector2Array=a[Mesh.ARRAY_TEX_UV]
 for i in range(0,ids.size(),3):
  var u:=path[ids[i]]
  var v:=path[ids[i+1]]
  var w:=path[ids[i+2]]
  if (v-u).cross(w-u).z>=0.:continue
  var centre:=(u+v+w)/3.
  for j in 3:
   var k:=ids[i+j]
   s.set_normal(normals[k])
   s.set_uv(tex[k])
   s.set_uv2(Vector2(centre.x,centre.y+HALF))
   s.add_vertex(Vector3(path[k].x,path[k].y+HALF,-.1-path[k].z))
