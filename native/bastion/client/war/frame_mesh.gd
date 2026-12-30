# Unpack actor and structure vertex streams on workers. Only the scene thread publishes them.
extends RefCounted

const LIMIT=preload("res://war/frame_upload.gd").LIMIT
var key:String
var row:Dictionary
var path:String
var building:bool
var tracked:bool
var arrays:=[]
var formation:=[]
var distant:PackedInt32Array
var defer_far:=false
var near:ArrayMesh
var far:ArrayMesh
var ranked:ArrayMesh

func _init(root:String,id:String,info:Dictionary,structure:bool,tracks:=false)->void:
 key=id
 row=info
 building=structure
 tracked=tracks
 path=root+key+(".bin" if building else ".meshbin")

func read()->void:
 var file:=FileAccess.open(path,FileAccess.READ)
 var n:=int(row.n)
 arrays.resize(Mesh.ARRAY_MAX)
 for slot in [Mesh.ARRAY_VERTEX,Mesh.ARRAY_NORMAL]:
  arrays[slot]=file.get_buffer(n*12).to_vector3_array()
 if building:arrays[Mesh.ARRAY_TANGENT]=file.get_buffer(n*16).to_float32_array()
 arrays[Mesh.ARRAY_TEX_UV]=file.get_buffer(n*8).to_vector2_array()
 if building:arrays[Mesh.ARRAY_TEX_UV2]=coverage(file,n)
 if row.has("gloves"):
  var data:=Marshalls.base64_to_raw(row.gloves.weights)
  arrays[Mesh.ARRAY_COLOR]=data.decompress(n*16,FileAccess.COMPRESSION_DEFLATE).to_color_array()
 var count:=int(row.near if building else row.index)
 arrays[Mesh.ARRAY_INDEX]=file.get_buffer(count*4).to_int32_array()
 if building:distant=file.get_buffer(int(row.far)*4).to_int32_array()
 if tracked:arrays[Mesh.ARRAY_CUSTOM0]=file.get_buffer(n*4).to_float32_array()
 if file.get_position()!=file.get_length():push_error("Unexpected vertex stream length: "+key)
 if row.has("ranks"):read_ranks()

# Map the same source vertex to the same pose column in both raw and packed builds.
func read_ranks()->void:
 var file:=FileAccess.open(path.get_basename()+".ranks",FileAccess.READ)
 var n:=int(row.ranked)
 var ids:=file.get_buffer(n*4).to_int32_array()
 formation.resize(Mesh.ARRAY_MAX)
 for slot in [Mesh.ARRAY_VERTEX,Mesh.ARRAY_NORMAL]:
  var original:PackedVector3Array=arrays[slot]
  var subset:=PackedVector3Array()
  subset.resize(n)
  for i in n:subset[i]=original[ids[i]]
  formation[slot]=subset
 if row.has("gloves"):
  var colors:=PackedColorArray()
  colors.resize(n)
  for i in n:colors[i]=arrays[Mesh.ARRAY_COLOR][ids[i]]
  formation[Mesh.ARRAY_COLOR]=colors
 var columns:=PackedFloat32Array()
 columns.resize(n)
 if tracked:
  var table:PackedFloat32Array=arrays[Mesh.ARRAY_CUSTOM0]
  for i in n:columns[i]=table[ids[i]]
 else:
  for i in n:columns[i]=ids[i]
 formation[Mesh.ARRAY_CUSTOM0]=columns
 formation[Mesh.ARRAY_TEX_UV]=file.get_buffer(n*8).to_vector2_array()
 formation[Mesh.ARRAY_INDEX]=file.get_buffer(int(row.ranks)*4).to_int32_array()
 if file.get_position()!=file.get_length():push_error("Unexpected formation length: "+key)

# On a worker this also packs the vertices, the longest part of making a mesh.
func build()->void:
 read()
 near=mesh()
 if not formation.is_empty():ranked=mesh(formation,true)
 if not building:return
 arrays[Mesh.ARRAY_INDEX]=distant
 # Until the distant version is available, sites can use full detail at either distance.
 far=near if waits() else mesh()

func waits()->bool:
 return defer_far and far_bytes()<=LIMIT

func coverage(file:FileAccess,n:int)->PackedVector2Array:
 var light:=file.get_buffer(n*4).to_float32_array()
 var map:=PackedVector2Array()
 map.resize(n)
 if row.get("masked",false):
  var weights:=file.get_buffer(n*4).to_float32_array()
  for i in n:map[i]=Vector2(light[i],weights[i])
 else:
  for i in n:map[i]=Vector2(light[i],0.)
 return map

func mesh(fields:Array=arrays,custom:bool=tracked)->ArrayMesh:
 var format:=Mesh.ARRAY_CUSTOM_R_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT if custom else 0
 var result:=ArrayMesh.new()
 result.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,fields,[],{},format)
 return result

func far_bytes()->int:
 return int(row.n)*56+int(row.far)*4

func publish(view)->void:
 if building:
  var shapes:Dictionary=view.works.forms.shapes
  if shapes.has(key):return
  shapes[key]=[near,far]
  if waits():view.assets.distant.append(self)
 elif not view.pieces.has(key):
  view.pieces[key]=near
  if ranked:view.pieces[key+"|ranks"]=ranked
