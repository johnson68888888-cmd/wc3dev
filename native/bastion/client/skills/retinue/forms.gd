# Pooled bodies and independent equipment. A pose is a fractional palette row, including at attachment sockets.
extends RefCounted
const SURFACE=preload("res://skills/retinue/hide.gdshader")
const SPECIAL={"panther":1,"vajra":2,"lantern":3,"ossuary":4,"fox":5,"kun":6,"dragon":7,"swallow":8,"shell":9,
 "charger":10,"rider":10,"lance":11,"serpent":12}
const FOUR=Mesh.ARRAY_CUSTOM_RGBA_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
const SPARK={
 "panther":Vector3(1.96,.477,.138),"fox":Vector3(1.71,.127,.41),"serpent":Vector3(.12,1.63,1.17),
 "charger":Vector3(1.83,.53,.127),"rider":Vector3(1.58,.474,.159),"rhino":Vector3(1.827,.917,.247),
 "elephant":Vector3(1.86,.71,.18),"swallow":Vector3(.426,1.147,2.17),"ossuary":Vector3(.06,1.32,.819),
 "crane":Vector3(1.641,1.039,.524),"kun":Vector3(.354,.918,2.63)}
var specs:={}
var courses:Dictionary[float,PackedFloat32Array]={}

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
 if spec.has("handle"):
  var h:Array=spec.handle
  mat.set_shader_parameter("handle",Vector4(h[0],h[1],h[2],h[3]))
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
  if SPARK.has(key):remnants(b,key,mat,fields)
  for anchor in spec.anchors:
   spec.anchors[anchor]=PackedFloat32Array(spec.anchors[anchor]).to_byte_array().to_vector3_array()
 assert(file.get_position()==file.get_length())

# One small immutable batch per body. Reuse four skin weights per corner, with no CPU skinning per frame.
func remnants(b,key:String,material:ShaderMaterial,source:Array)->void:
 var count:=1171 if key in ["ossuary","kun","elephant"] else (281 if key=="swallow" else 647)
 var surface:=ArrayMesh.new()
 var points:PackedVector3Array=source[Mesh.ARRAY_VERTEX]
 var skin:PackedFloat32Array=source[Mesh.ARRAY_CUSTOM0]
 var positions:=PackedVector3Array()
 var joints:=PackedFloat32Array()
 var corners:=PackedVector2Array()
 var order:=PackedInt32Array()
 var uv:=PackedVector2Array([Vector2.ZERO,Vector2.RIGHT,Vector2.ONE,Vector2.DOWN])
 for i in count:
  var chosen:=(i*7919+173)%points.size()
  var weights:=skin.slice(4*chosen,4*chosen+4)
  for j in 4:
   positions.append(points[chosen])
   joints.append_array(weights)
  corners.append_array(uv)
  var p:=4*i
  order.append_array(PackedInt32Array([p,p+1,p+2,p,p+2,p+3]))
 var fields:=[]
 fields.resize(Mesh.ARRAY_MAX)
 fields[Mesh.ARRAY_VERTEX]=positions
 fields[Mesh.ARRAY_CUSTOM0]=joints
 fields[Mesh.ARRAY_TEX_UV]=corners
 fields[Mesh.ARRAY_INDEX]=order
 surface.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,fields,[],{},FOUR)
 surface.custom_aabb=AABB(Vector3(-1.5,-1.,-1.5),Vector3(3.,3.,3.))
 var mat:=ShaderMaterial.new()
 mat.shader=preload("res://skills/retinue/remnants.gdshader")
 mat.render_priority=2
 for param in ["fibre","joint_rows","texel","style"]:
  mat.set_shader_parameter(param,material.get_shader_parameter(param))
 mat.set_shader_parameter("spark",SPARK[key])
 b.add_layer("ash-"+key,surface,mat,128,false)

func time(key:String,action:String,phase:float)->float:
 var clip:Dictionary=specs[key].clips[action]
 return clip.base+clip.steps*clampf(phase,0.,1.)

func loop(key:String,action:String,seconds:float)->float:
 return time(key,action,fposmod(seconds/specs[key].clips[action].seconds,1.))

# Base locomotion shares one clock with the upper action. Each spare lane holds 14 bits of row and 10 of weight.
# Quantise once so a rider, a lantern and the actual vertices use identical interpolation.
func layers(key:String,motion:Vector4)->Vector4:
 if motion.y+motion.w<.00049:return Vector4.ZERO
 var x:=snappedf(time(key,"Idle",motion.x),.03125) if motion.y>0. else .0
 var z:=snappedf(time(key,"Walk",motion.z),.03125) if motion.w>0. else .0
 var a:=roundf(motion.y*1023.)
 var c:=minf(1023.-a,roundf(motion.w*1023.))
 return Vector4(x,a/1023.,z,c/1023.)

func anchor(points:PackedVector3Array,at:float)->Vector3:
 var i:=int(at)
 return points[i].lerp(points[mini(i+1,points.size()-1)],at-i)

func socket(key:String,name:String,at:float,mix:=Vector4.ZERO)->Vector3:
 var v:PackedVector3Array=specs[key].anchors[name]
 var point:=anchor(v,at)
 if mix.y+mix.w==.0:return point
 var result:=point*(1.-mix.y-mix.w)
 if mix.y>0.:result+=anchor(v,mix.x)*mix.y
 if mix.w>0.:result+=anchor(v,mix.z)*mix.w
 return result

func place(b,key:String,xf:Transform3D,at:=.0,amount:=1.,glow:=.0,variant:=.0,blend:=Vector4.ZERO)->void:
 if amount<=.001:return
 var data:=Color(at,clampf(amount,0.,1.),glow,variant)
 if blend.y+blend.w<=.0 or blend.y==1. or blend.w==1.:
  if blend.y==1.:data.r=blend.x
  if blend.w==1.:data.r=blend.z
  submit(b,key,xf,data)
  return
 var keep:Color=b.tint
 data.a=-1.-(blend.x*32768.+roundf(blend.y*1023.))
 data.b=clampf(glow,.0,7.99)+8.*roundf(variant)
 b.tint.a=(blend.z*32768.+roundf(blend.w*1023.))/16777216.
 submit(b,key,xf,data)
 b.tint=keep

func submit(b,key:String,xf:Transform3D,data:Color)->void:
 b.emit("rite-"+key,xf.origin,xf.basis,data)
 if not b.distant and data.g>.031 and data.g<.997 and SPARK.has(key):
  b.emit("ash-"+key,xf.origin,xf.basis,data)
