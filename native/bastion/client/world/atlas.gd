# Load shared vertex tracks and picture names once per battlefield.
extends "res://geometry.gd"
const Assets=preload("res://frame_assets.gd")
const FrameMesh=preload("res://war/frame_mesh.gd")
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

func rewrite(code:String,source:String,replacement:String)->String:
 if not code.contains(source):push_error("Missing shader source: "+source)
 return code.replace(source,replacement)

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
 return variant(source,"tracks",func(code):return rewrite(code,"VERTEX_ID","int(CUSTOM0.x)"))

func mesh_for(key:String)->ArrayMesh:
 if not pieces.has(key):
  file_reads+=1
  var data:=FrameMesh.new(folder,key,meshes[key],false,tracks.has(key))
  data.read()
  pieces[key]=data.mesh()
 return pieces[key]

func load_pose(key:String)->void:
 if pose_textures.has(key) or streams.has(key):return
 var pose:=Assets.pose_for(self,key)
 file_reads+=1
 pose.decode()
 texture_bytes+=pose.image.get_data_size()
 pose_textures[key]=ImageTexture.create_from_image(pose.image)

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
