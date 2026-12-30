# Pooled bodies and independent equipment. A pose is a fractional palette row, including at attachment sockets.
extends RefCounted
const SURFACE=preload("res://skills/retinue/hide.gdshader")
const SPECIAL={"panther":1,"vajra":2,"lantern":3,"ossuary":4,"fox":5,"kun":6,"dragon":7,"swallow":8,"shell":9,
 "charger":10,"rider":10}
const FOUR=Mesh.ARRAY_CUSTOM_RGBA_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
var specs:={}

func prepare(b,keys:Array)->void:
 if keys.is_empty():return
 if specs.is_empty():specs=b.world.read_json("rite-catalog")
 for key in keys:
  if not b.lists.has("rite-"+key):mount(b,key)

func mount(b,key:String)->void:
 var id:="rite-"+key
 var spec:Dictionary=specs[key]
 var n:=int(spec.n)
 var file:=FileAccess.open(b.world.folder+id+".form",FileAccess.READ)
 var fields:=[]
 fields.resize(Mesh.ARRAY_MAX)
 fields[Mesh.ARRAY_VERTEX]=file.get_buffer(n*12).to_vector3_array()
 fields[Mesh.ARRAY_NORMAL]=file.get_buffer(n*12).to_vector3_array()
 fields[Mesh.ARRAY_TEX_UV]=file.get_buffer(n*8).to_vector2_array()
 fields[Mesh.ARRAY_TANGENT]=file.get_buffer(n*16).to_float32_array()
 var skin:=int(spec.rows)>0
 if skin:fields[Mesh.ARRAY_CUSTOM0]=file.get_buffer(n*16).to_float32_array()
 var mat:=ShaderMaterial.new()
 mat.shader=SURFACE
 for pair in [["paint",""],["weave","-n"],["finish","-orm"]]:
  mat.set_shader_parameter(pair[0],b.world.picture(id+pair[1]))
 mat.set_shader_parameter("style",SPECIAL.get(key,0))
 mat.set_shader_parameter("fibre",b.fibre)
 var low:="far-"+id
 b.reduced[id]=low
 for layer in [id,low]:
  var mesh:=ArrayMesh.new()
  var count:=int(spec.near if layer==id else spec.far)
  fields[Mesh.ARRAY_INDEX]=file.get_buffer(count*4).to_int32_array()
  mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,fields,[],{},FOUR if skin else 0)
  mesh.custom_aabb=AABB(Vector3(-1.4,-1.,-1.4),Vector3(2.8,2.7,2.8))
  b.add_layer(layer,mesh,mat,128,true)
 if skin:
  var data:=file.get_buffer(int(spec.rows*spec.bones)*24)
  var img:=Image.create_from_data(int(spec.bones)*3,int(spec.rows),false,Image.FORMAT_RGBAH,data)
  mat.set_shader_parameter("joint_rows",ImageTexture.create_from_image(img))
  mat.set_shader_parameter("texel",Vector2.ONE/Vector2(img.get_size()))
  for anchor in spec.anchors:
   spec.anchors[anchor]=PackedFloat32Array(spec.anchors[anchor]).to_byte_array().to_vector3_array()
 assert(file.get_position()==file.get_length())

func time(key:String,action:String,phase:float)->float:
 var clip:Dictionary=specs[key].clips[action]
 return clip.base+clip.steps*clampf(phase,0.,1.)

func loop(key:String,action:String,seconds:float)->float:
 return time(key,action,fposmod(seconds/specs[key].clips[action].seconds,1.))

func socket(key:String,name:String,at:float)->Vector3:
 var v:PackedVector3Array=specs[key].anchors[name]
 var i:=int(at)
 return v[i].lerp(v[mini(i+1,v.size()-1)],at-i)

func place(b,key:String,xf:Transform3D,at:=.0,amount:=1.,glow:=.0,variant:=.0)->void:
 if amount<=.001:return
 b.emit("rite-"+key,xf.origin,xf.basis,Color(at,clampf(amount,0.,1.),glow,variant))
