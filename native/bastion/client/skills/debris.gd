# Store the three rock silhouettes together. One instance represents up to nine sets of three.
extends RefCounted
const ROCKS=["schist","basalt","wild-pebble"]
const COUNT=27
const SCATTER=0
const HEAVE=1
const RIDGE=2

static func block(world)->ArrayMesh:
 var verts:=PackedVector3Array()
 var uv:=PackedVector2Array()
 var normal:=PackedVector3Array()
 var part:=PackedVector2Array()
 var indices:=PackedInt32Array()
 var shapes:=[]
 for id in ROCKS:shapes.append(world.mesh_for(id).surface_get_arrays(0))
 for i in COUNT:
  var j:=i%ROCKS.size()
  var shape:Array=shapes[j]
  var first:=verts.size()
  verts.append_array(shape[Mesh.ARRAY_VERTEX])
  normal.append_array(shape[Mesh.ARRAY_NORMAL])
  uv.append_array(shape[Mesh.ARRAY_TEX_UV])
  for k in shape[Mesh.ARRAY_INDEX]:indices.append(first+k)
  for k in verts.size()-first:part.append(Vector2(i,j))
 var a:=[]
 a.resize(Mesh.ARRAY_MAX)
 a[Mesh.ARRAY_VERTEX]=verts
 a[Mesh.ARRAY_NORMAL]=normal
 a[Mesh.ARRAY_TEX_UV]=uv
 a[Mesh.ARRAY_TEX_UV2]=part
 a[Mesh.ARRAY_INDEX]=indices
 var mesh:=ArrayMesh.new()
 mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,a)
 return mesh

static func setup(b)->void:
 var mat:=ShaderMaterial.new()
 mat.shader=preload("res://skills/rock.gdshader")
 for i in ROCKS.size():mat.set_shader_parameter("paint"+str(i),b.world.picture(ROCKS[i]))
 var draws:=PackedVector4Array(b.randoms)
 var img:=Image.create_from_data(draws.size(),1,false,Image.FORMAT_RGBAF,draws.to_byte_array())
 mat.set_shader_parameter("samples",ImageTexture.create_from_image(img))
 mat.set_shader_parameter("fibre",b.fibre)
 mat.set_shader_parameter("terrain",b.height_field)
 mat.set_shader_parameter("stride",COUNT)
 b.add_layer("stones",block(b.world),mat,128,true)

# The three diagonal entries carry radius, launch force and size. All groups use the same terrain and seed.
static func toss(b,p:Vector3,r:float,t:float,kind:int,life:float,seed:int,style:int,count:int,power:float,size:float)->void:
 var axis:=Basis.from_scale(Vector3(r,power,size))
 var n:int=b.randoms.size()
 var key:=posmod(seed,n)
 var code:=count*16+style*4+kind
 if b.world.active_land<0:code=-code
 for i in ceili(count/float(COUNT)):
  b.emit("stones",p,axis,Color(code,t,key+i*n,life))
