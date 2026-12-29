# Load shared vertex tracks and picture names once per battlefield.
extends "res://geometry.gd"
var aliases:Dictionary={}
var tracks:Dictionary={}
var pose_textures:Dictionary={}
var variants:Dictionary={}
var pieces:={}
var streams:={}
var file_reads:=0
var texture_bytes:=0

func read_json(file:String):
 file_reads+=1
 return super.read_json(file)

func base_of(key:String)->String:
 var whole:=key.trim_suffix("-mid").trim_suffix("-shade").trim_suffix("-mass").trim_suffix("-horizon")
 return whole.trim_suffix("-shadow")

func prepare_atlas()->void:
 if not FileAccess.file_exists(folder+"atlas.json"):return
 var atlas:Dictionary=read_json("atlas")
 aliases=atlas.aliases
 tracks=atlas.tracks

# One changed copy of a shader for everybody who wants the same change.
func variant(source:Shader,change:String,edit:Callable)->Shader:
 var tag:=[source,change]
 if not variants.has(tag):
  variants[tag]=Shader.new()
  variants[tag].code=edit.call(source.code)
 return variants[tag]

# Keep the same shaders for raw bakes and layers that address vertices directly.
func pose_shader(key:String,source:Shader)->Shader:
 if not tracks.has(key):return source
 return variant(source,"tracks",func(code):return code.replace("VERTEX_ID","int(CUSTOM0.x)"))

func mesh_for(key:String)->ArrayMesh:
 if not pieces.has(key):
  file_reads+=1
  pieces[key]=tracked_mesh(key) if tracks.has(key) else super.mesh_for(key)
 return pieces[key]

func tracked_mesh(key:String)->ArrayMesh:
 var spec:Dictionary=meshes[key]
 var n:=int(spec.n)
 var input:=FileAccess.open(folder+key+".meshbin",FileAccess.READ)
 var arrays:=[]
 arrays.resize(Mesh.ARRAY_MAX)
 arrays[Mesh.ARRAY_VERTEX]=input.get_buffer(n*12).to_vector3_array()
 arrays[Mesh.ARRAY_NORMAL]=input.get_buffer(n*12).to_vector3_array()
 arrays[Mesh.ARRAY_TEX_UV]=input.get_buffer(n*8).to_vector2_array()
 arrays[Mesh.ARRAY_INDEX]=input.get_buffer(int(spec.index)*4).to_int32_array()
 arrays[Mesh.ARRAY_CUSTOM0]=input.get_buffer(n*4).to_float32_array()
 var format:=Mesh.ARRAY_CUSTOM_R_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
 var result:=ArrayMesh.new()
 result.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],{},format)
 return result

func load_pose(key:String)->void:
 if pose_textures.has(key) or streams.has(key):return
 var grid:Dictionary=tracks.get(key,meshes[key])
 file_reads+=1
 var bytes:=FileAccess.get_file_as_bytes(folder+key+".vat")
 texture_bytes+=bytes.size()
 var height:=int(grid.rows)*int(meshes[key].poses)
 var image:=Image.create_from_data(int(grid.width),height,false,Image.FORMAT_RGBAH,bytes)
 pose_textures[key]=ImageTexture.create_from_image(image)

# Batch tint, gear and mod overrides are local to the material. Poses are immutable, even for shadows.
func material_for(key:String,single:bool,tint:Vector3)->ShaderMaterial:
 var grid:Dictionary=tracks.get(key,meshes[key])
 var m:=ShaderMaterial.new()
 m.shader=pose_shader(key,ACTOR)
 m.set_shader_parameter("paint",picture(base_of(key)))
 m.set_shader_parameter("width",int(grid.width))
 if streams.has(key):
  var stream=streams[key]
  stream.wearers.append(m)
  stream.apply(m)
 else:
  load_pose(key)
  m.set_shader_parameter("poses",pose_textures[key])
  m.set_shader_parameter("rows",int(grid.rows))
 m.set_shader_parameter("single",single)
 m.set_shader_parameter("tint",tint)
 return m
