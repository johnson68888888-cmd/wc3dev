# Load shared vertex tracks and picture names once per battlefield.
extends "res://world/recast.gd"
const Assets=preload("res://frame_assets.gd")
const FrameMesh=preload("res://war/frame_mesh.gd")
var aliases:Dictionary={}
var tracks:Dictionary={}
var pose_textures:Dictionary={}
var swing_textures:Dictionary={}
var pieces:={}
var streams:={}
var file_reads:=0
var texture_bytes:=0

func read_json(file:String):
 file_reads+=1
 return super.read_json(file)

func base_of(key:String)->String:
 if meshes.has(key) and meshes[key].has("cloth"):return meshes[key].cloth
 var whole:=key.trim_suffix("-mid").trim_suffix("-shade").trim_suffix("-mass").trim_suffix("-horizon")
 return whole.trim_suffix("-shadow")

func prepare_atlas()->void:
 if not FileAccess.file_exists(folder+"atlas.json"):return
 var atlas:Dictionary=read_json("atlas")
 aliases=atlas.aliases
 tracks=atlas.tracks

# A solid tool and the fingers holding it travel along the same arc between key poses.
func swing_table(key:String)->Texture2D:
 if not swing_textures.has(key):
  var rig:Dictionary=meshes[key]
  var gloves:Dictionary=rig.get("gloves",{})
  var items:Array=gloves.get("items",[key])
  var img:=Image.create(5*items.size(),int(rig.poses),false,Image.FORMAT_RGBAF)
  img.fill(Color(0,0,0,0))
  for slot in items.size():
   for row in meshes[items[slot]].swings:
    if slot==1 and items[1]==items[0] and not row[0] in gloves.together:continue
    var turn:=Vector3(row[7],row[8],row[9])
    var q:=Quaternion(turn.normalized(),-turn.length())
    var y:=int(row[0])
    img.set_pixel(slot*5,y,Color(row[1],row[2],row[3],turn.x))
    img.set_pixel(slot*5+1,y,Color(row[4],row[5],row[6],turn.y))
    img.set_pixel(slot*5+2,y,Color(row[10],row[11],row[12],turn.z))
    img.set_pixel(slot*5+3,y,Color(q.x,q.y,q.z,q.w))
    img.set_pixel(slot*5+4,y,Color(row[13],row[14],row[15],0))
  texture_bytes+=img.get_data_size()
  swing_textures[key]=ImageTexture.create_from_image(img)
 return swing_textures[key]

func swinging(key:String)->bool:
 var rig:Dictionary=meshes.get(key,{})
 return rig.has("swings") or rig.has("gloves")

# Keep the same shaders for raw bakes and layers that address vertices directly.
func pose_shader(key:String,source:Shader,ranked:=false)->Shader:
 if swinging(key) and (source==ACTOR or source==preload("res://war/titan.gdshader")):
  var gloves:bool=meshes[key].has("gloves")
  source=variant(source,"gloves" if gloves else "swings",rigid_swings.bind(gloves))
 if not ranked and not tracks.has(key):return source
 return variant(source,"tracks",tracked)

func mesh_for(key:String,ranked:=false)->ArrayMesh:
 if not pieces.has(key):
  file_reads+=1
  get("images").waited.meshes[key]=true
  var data:=FrameMesh.new(folder,key,meshes[key],false,tracks.has(key))
  data.build()
  data.publish(self)
 return pieces[key+"|ranks" if ranked else key]

func load_pose(key:String)->void:
 if pose_textures.has(key) or streams.has(key):return
 var pose:=Assets.pose_for(self,key)
 file_reads+=1
 get("images").waited.poses[key]=true
 pose.decode()
 texture_bytes+=pose.image.get_data_size()
 pose_textures[key]=ImageTexture.create_from_image(pose.image)

# Batch tint, gear and mod overrides are local to the material. Poses are immutable, even for shadows.
func material_for(key:String,single:bool,tint:Vector3,ranked:=false)->ShaderMaterial:
 var grid:Dictionary=tracks.get(key,meshes[key])
 var m:=ShaderMaterial.new()
 m.shader=pose_shader(key,ACTOR,ranked)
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
 if swinging(key):m.set_shader_parameter("swings",swing_table(key))
 return m
