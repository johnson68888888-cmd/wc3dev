# Bake one broken front for two instanced draws. Local zero on every slab is a vertex on its outer edge.
extends RefCounted
const RINGS=[.31,.51,.72,.93]
const PLATES=[10,18,26,38]
const SIZE=Vector2(.161,.5)
const CLEAR=.9
const HINGE=.81
const BITE=.019
const SIDES=10
const FAR=6
const SKIN=[Vector2(1.,0.),Vector2(1.,.11),Vector2(.95,.67),Vector2(.84,1.)]
const LIMIT=16
var blocks:=PackedVector4Array()

func setup(b,paint:ShaderMaterial)->void:
 blocks.clear()
 for j in RINGS.size():
  var n:int=PLATES[j]
  for i in n:
   var v:Vector4=b.randoms[(i*17+j*31)%b.randoms.size()]
   var angle:=TAU*(i+.34*v.y)/n+j*2.4
   var size:=lerpf(SIZE.x,SIZE.y,v.w*v.w)
   if j==0:size=minf(size,.29)
   blocks.append(Vector4(angle,RINGS[j]+.061*v.x,size,v.z))
 var pit:ShaderMaterial=b.batches.pit.material_override
 for key in ["course","sockets"]:
  var top:bool=key=="course"
  var mat:=paint if top else pit
  mat.set_shader_parameter("terrain",b.height_field)
  mat.set_shader_parameter("hinge",HINGE)
  mat.set_shader_parameter("bite",BITE)
  mat.set_shader_parameter("clearance",CLEAR)
  b.add_layer(key,bake(b,top,1),mat,LIMIT,top)
  b.reduced[key]="far-"+key
  b.add_layer(b.reduced[key],bake(b,top,FAR),mat,LIMIT,false)

func bake(b,top:bool,stride:int)->ArrayMesh:
 var tool:=SurfaceTool.new()
 tool.begin(Mesh.PRIMITIVE_TRIANGLES)
 var first:=0
 for j in range(0,blocks.size(),stride):
  var stone:=blocks[j]
  tool.set_uv(Vector2(stone.x,stone.y))
  tool.set_uv2(Vector2(stone.z,stone.w))
  tool.set_normal(Vector3.UP)
  tool.add_vertex(Vector3(0.,0.,-HINGE))
  for i in SIDES:
   var v:Vector4=b.randoms[(j*53+i*7)%b.randoms.size()]
   var a:=TAU*i/SIDES
   var point:=Vector2(sin(a),cos(a))*(.54+.46*v.w)
   if i==0:point.y=HINGE
   for k in (SKIN.size() if top else 1):
    var band:Vector2=SKIN[k]
    var p:=point*(band.x-.15*band.y*v.z)
    var vertex:=Vector3(p.x,-band.y,p.y-HINGE)
    tool.add_vertex(Vector3.ZERO if i==0 and k==0 else vertex)
  first+=faces(tool,first,SKIN.size() if top else 1)
 return tool.commit()

static func faces(tool:SurfaceTool,first:int,rows:int)->int:
 for i in SIDES:
  var a:=first+1+i*rows
  var z:=first+1+((i+1)%SIDES)*rows
  for v in [first,z,a]:tool.add_index(v)
  for k in rows-1:
   for v in [a+k,z+k,a+k+1,a+k+1,z+k,z+k+1]:tool.add_index(v)
  if rows>1 and i>0 and i<SIDES-1:
   for v in [first+rows,a+rows-1,z+rows-1]:tool.add_index(v)
 return 1+SIDES*rows
