# Load the original textured formation meshes and play the five rig clips from the common battle clock.
extends Node3D
const ACTOR=preload("res://actor.gdshader")
var folder:String
var meta:Dictionary
var meshes:Dictionary
var groups:Array
var soldiers:Array=[]
var lords:Array=[]
var hammer:MultiMesh
var cohorts:Array=[]
var detail_sets:Array=[]
var mid:=false
var population:=Vector2i.ZERO
var ms_sim:=0.0

var shadows:Array=[]
var contacts:MultiMesh

func imprints(count:int,shader:Shader)->MultiMesh:
 var node:=MultiMeshInstance3D.new()
 var m:=MultiMesh.new()
 m.transform_format=MultiMesh.TRANSFORM_3D
 m.use_custom_data=true
 m.mesh=QuadMesh.new()
 m.instance_count=count
 m.custom_aabb=AABB(Vector3(-112,-8,-70),Vector3(224,38,140))
 node.multimesh=m
 var mat:=ShaderMaterial.new()
 mat.shader=shader
 node.material_override=mat
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(node)
 return m
func read_json(file:String):
 return JSON.parse_string(FileAccess.get_file_as_string(folder+file+".json"))

func picture(key:String)->Texture2D:
 var img:=Image.load_from_file(folder+key+".png")
 img.generate_mipmaps()
 return ImageTexture.create_from_image(img)

func mesh_for(key:String)->ArrayMesh:
 var desc:Dictionary=meshes[key]
 var count:=int(desc.n)
 var f:=FileAccess.open(folder+key+".meshbin",FileAccess.READ)
 var fields:=[]
 fields.resize(Mesh.ARRAY_MAX)
 fields[Mesh.ARRAY_VERTEX]=f.get_buffer(count*12).to_vector3_array()
 fields[Mesh.ARRAY_NORMAL]=f.get_buffer(count*12).to_vector3_array()
 fields[Mesh.ARRAY_TEX_UV]=f.get_buffer(count*8).to_vector2_array()
 fields[Mesh.ARRAY_INDEX]=f.get_buffer(int(desc.index)*4).to_int32_array()
 var result:=ArrayMesh.new()
 result.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,fields)
 return result

func material_for(key:String,single:bool,tint:Vector3)->ShaderMaterial:
 var desc:Dictionary=meshes[key]
 var bytes:=FileAccess.get_file_as_bytes(folder+key+".vat")
 var tex:=Image.create_from_data(int(desc.width),int(desc.poses*desc.rows*2),false,Image.FORMAT_RGBAH,bytes)
 var m:=ShaderMaterial.new()
 m.shader=ACTOR
 m.set_shader_parameter("paint",picture(key.trim_suffix("-mid").trim_suffix("-shade")))
 m.set_shader_parameter("poses",ImageTexture.create_from_image(tex))
 m.set_shader_parameter("width",int(desc.width))
 m.set_shader_parameter("rows",int(desc.rows))
 m.set_shader_parameter("single",single)
 m.set_shader_parameter("tint",tint)
 return m

func setup(dir:String)->void:
 folder=dir
 meta=read_json("scenario")
 meshes=read_json("geometry")
 groups=read_json("groups")
 var colors:=[Vector3(.91,1.05,.85),Vector3(.94,1.04,.84),Vector3(1,.93,.85),Vector3(.97,.9,.72),
  Vector3(1.3,1.48,1.72),Vector3(1.28,1.45,1.65),Vector3(1.28,1.4,1.62),Vector3(1.3,1.4,1.67)]
 for i in groups.size():
  var row:Dictionary=groups[i]
  if i<4:shadows.append(imprints(int(row.n),preload("res://blob.gdshader")))
  soldiers.append(batch(row.name,int(row.n),colors[i]))
 contacts=imprints(96,preload("res://contacts.gdshader"))
 hammer=batch("hammer",1000,Vector3.ONE)
 for i in range(4,8):
  shadows.append(batch(groups[i].name+"-shade",int(groups[i].n),Vector3.ONE))
 for i in meta.casts.size():
  var key:String=meta.casts[i].id
  lord(key,i)
  if key=="N01":lord("W03",i)
  if key=="V12":lord("W14",i)

func batch(key:String,n:int,tint:Vector3)->MultiMesh:
 var node:=MultiMeshInstance3D.new()
 node.name=key
 var m:=MultiMesh.new()
 m.transform_format=MultiMesh.TRANSFORM_3D
 m.use_custom_data=true
 m.mesh=mesh_for(key)
 m.instance_count=n
 m.custom_aabb=AABB(Vector3(-110,-8,-65),Vector3(220,35,130))
 node.multimesh=m
 node.material_override=material_for(key,false,tint)
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(node)
 if key.ends_with("-shade"):
  node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
 else:detail_sets.append([node,m.mesh,node.material_override,mesh_for(key+"-mid"),material_for(key+"-mid",false,tint)])
 cohorts.append(node.material_override)
 return m

func detail(enabled:bool)->void:
 if enabled==mid:return
 mid=enabled
 for i in detail_sets.size():
  var pair:Array=detail_sets[i]
  pair[0].multimesh.mesh=pair[3 if mid else 1]
  pair[0].material_override=pair[4 if mid else 2]
  cohorts[i]=pair[0].material_override

func lord(key:String,i:int)->void:
 var node:=MeshInstance3D.new()
 node.name=key
 node.mesh=mesh_for(key)
 node.material_override=material_for(key,true,Vector3(1.19,1.16,1.18))
 node.custom_aabb=AABB(Vector3(-24,-20,-24),Vector3(48,60,48))
 add_child(node)
 lords.append([node,i,int(meshes[key].poses)-1])

func unpack(packet:PackedByteArray)->int:
 var start:=16
 var index:=int(packet.decode_float(0))
 ms_sim=packet.decode_float(4)
 population=Vector2i(int(packet.decode_float(8)),int(packet.decode_float(12)))
 for i in groups.size():
  var stop:=start+int(groups[i].n)*64
  var data:=packet.slice(start,stop).to_float32_array()
  soldiers[i].buffer=data
  shadows[i].buffer=data
  if i==5:hammer.buffer=data
  start=stop
 contacts.buffer=packet.slice(start).to_float32_array()
 return index

func animate(clock:float,lag:float)->void:
 for mat in cohorts:mat.set_shader_parameter("backtime",lag)
 var time:=clampf(clock*20.,0.,120.)
 var a:=int(time)
 var b:=mini(120,a+1)
 for l in lords:
  var node:MeshInstance3D=l[0]
  var i:int=l[1]
  var row:Dictionary=meta.casts[i]
  var p:Array=meta.poses[a][i]
  var q:Array=meta.poses[b][i]
  var u:=time-a
  var tr:=Vector3(p[0],p[5]*row.k+row.y,p[1]).lerp(Vector3(q[0],q[5]*row.k+row.y,q[1]),u)
  node.position=tr
  node.rotation.y=lerp_angle(p[2],q[2],u)-PI/2
  node.scale=Vector3.ONE*float(row.k)
  node.material_override.set_shader_parameter("pose",minf(time,l[2]))
