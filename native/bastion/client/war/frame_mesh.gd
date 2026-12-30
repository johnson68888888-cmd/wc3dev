# Unpack actor and structure vertex streams on workers. Only the scene thread creates ArrayMeshes.
extends RefCounted

const LIMIT=preload("res://war/frame_upload.gd").LIMIT
var key:String
var row:Dictionary
var path:String
var building:bool
var tracked:bool
var arrays:=[]
var distant:PackedInt32Array
var defer_far:=false
var near:ArrayMesh
var far:ArrayMesh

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
 var count:=int(row.near if building else row.index)
 arrays[Mesh.ARRAY_INDEX]=file.get_buffer(count*4).to_int32_array()
 if building:distant=file.get_buffer(int(row.far)*4).to_int32_array()
 if tracked:arrays[Mesh.ARRAY_CUSTOM0]=file.get_buffer(n*4).to_float32_array()
 if file.get_position()!=file.get_length():push_error("Unexpected vertex stream length: "+key)

# On a worker this also packs the vertices, the longest part of making a mesh.
func build()->void:
 read()
 near=mesh()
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

func mesh()->ArrayMesh:
 var format:=Mesh.ARRAY_CUSTOM_R_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT if tracked else 0
 var result:=ArrayMesh.new()
 result.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],{},format)
 return result

func far_bytes()->int:
 return int(row.n)*56+int(row.far)*4

func publish(view)->void:
 if building:
  var shapes:Dictionary=view.works.forms.shapes
  if shapes.has(key):return
  shapes[key]=[near,far]
  if waits():view.assets.distant.append(self)
 elif not view.pieces.has(key):view.pieces[key]=near
