# Shared material, mesh and vertex-animation readers for both native clients.
extends Node3D
const ACTOR=preload("res://actor.gdshader")
var folder:String
var meshes:Dictionary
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
 m.set_shader_parameter("paint",picture(key.trim_suffix("-mid").trim_suffix("-shade").trim_suffix("-mass").trim_suffix("-horizon").trim_suffix("-shadow")))
 m.set_shader_parameter("poses",ImageTexture.create_from_image(tex))
 m.set_shader_parameter("width",int(desc.width))
 m.set_shader_parameter("rows",int(desc.rows))
 m.set_shader_parameter("single",single)
 m.set_shader_parameter("tint",tint)
 return m
