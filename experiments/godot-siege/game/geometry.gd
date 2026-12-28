# Shared material, mesh and vertex-animation readers for both native clients.
extends Node3D
const ACTOR=preload("res://actor.gdshader")
var folder:String
var meshes:Dictionary
func read_json(file:String):
 return JSON.parse_string(FileAccess.get_file_as_string(folder+file+".json"))

# A picture from the pack: compressed for the card with all its levels, or an ordinary one.
static func unpack(path:String)->Image:
 if FileAccess.file_exists(path+".bc7"):
  var f:=FileAccess.open(path+".bc7",FileAccess.READ)
  var wide:=f.get_32()
  var high:=f.get_32()
  return Image.create_from_data(wide,high,true,Image.FORMAT_BPTC_RGBA,f.get_buffer(f.get_length()-8))
 var img:=Image.load_from_file(path+".png")
 img.generate_mipmaps()
 return img

func picture(key:String)->Texture2D:
 return ImageTexture.create_from_image(unpack(folder+key))

# The model's own relief, finish and light, and what of its painting shines.
func dress(m:ShaderMaterial,key:String)->void:
 var desc:Dictionary=meshes[key]
 if not desc.has("skin"):return
 var skin:Dictionary=desc.skin
 m.set_shader_parameter("finished",true)
 m.set_shader_parameter("finish",Vector4(skin.finish[0],skin.finish[1],skin.finish[2],skin.finish[3]))
 m.set_shader_parameter("surface_map",picture(key+"-orm"))
 if skin.has("relief"):
  m.set_shader_parameter("relief",true)
  m.set_shader_parameter("bumps",picture(key+"-n"))
 if skin.has("lit") and desc.has("glow"):
  m.set_shader_parameter("glow_mask",picture(key+"-lit"))
  m.set_shader_parameter("glow_power",desc.glow)
 if not skin.has("shine"):return
 var s:Dictionary=skin.shine
 var four:=func(a:Array)->Vector4:return Vector4(a[0],a[1],a[2],a[3])
 m.set_shader_parameter("shine_by",four.call(s.by))
 m.set_shader_parameter("shine_edge",four.call(s.edge))
 m.set_shader_parameter("shine_gate",Vector3(s.gate[0],s.gate[1],s.gate[2]))
 m.set_shader_parameter("shine_light",Vector2(s.light[0],s.light[1]))
 var hue:Array=s.get("hue",s.get("wash",[0,0,0]))
 m.set_shader_parameter("shine_hue",Vector4(hue[0],hue[1],hue[2],1. if s.has("hue") else (2. if s.has("wash") else 0.)))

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
 var tex:=Image.create_from_data(int(desc.width),int(desc.poses*desc.rows),false,Image.FORMAT_RGBAH,bytes)
 var m:=ShaderMaterial.new()
 m.shader=ACTOR
 m.set_shader_parameter("paint",picture(key.trim_suffix("-mid").trim_suffix("-shade").trim_suffix("-mass").trim_suffix("-horizon").trim_suffix("-shadow")))
 m.set_shader_parameter("poses",ImageTexture.create_from_image(tex))
 m.set_shader_parameter("width",int(desc.width))
 m.set_shader_parameter("rows",int(desc.rows))
 m.set_shader_parameter("single",single)
 m.set_shader_parameter("tint",tint)
 return m
