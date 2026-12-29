# One instanced batch per species and distance. Neighbouring blocks can trade batches without replanting.
extends RefCounted

const Batches=preload("res://world/batches.gd")
const BRUSH=preload("res://world/understory.gdshader")
var crops:Array[MultiMesh]=[]
var ink:Array[ShaderMaterial]=[]
var packed:Array[PackedFloat32Array]=[]

func prepare(field,view,parent,close:bool)->void:
 var fine:Dictionary=view.read_json("prop-detail") if close else {}
 for i in parent.KINDS.size():
  await view.breathe()
  packed.append(PackedFloat32Array())
  var node:=MultiMeshInstance3D.new()
  var m:=Batches.instances()
  var name_key:String=parent.KINDS[i]
  if i>=parent.SHARED:
   var stock=field.salvage
   m.mesh=stock.mesh(view,name_key,not close)
   node.material_override=stock.material(view,name_key)
   node.lod_bias=1. if close else .47
  else:
   var key:="wild-"+name_key
   var mat:ShaderMaterial=field.paint(BRUSH)
   mat.set_shader_parameter("leaf",i<3)
   if close:
    var row:Dictionary=fine["prop-ground-"+name_key]
    m.mesh=view.works.forms.shape(row)[1]
    align(view,mat,row.paint,key,m.mesh.get_aabb())
   else:
    m.mesh=view.mesh_for(key)
    mat.set_shader_parameter("base_map",view.picture(key))
    mat.set_shader_parameter("stand",view.meshes[key].min[1])
   ink.append(mat)
   node.material_override=mat
  node.multimesh=m
  if not close:node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  parent.add_child(node)
  crops.append(m)

# The display prop has a centred, grounded pivot. Recover the field mesh's placement in the same patch.
func align(view,mat:ShaderMaterial,paint:String,key:String,box:AABB)->void:
 var src:AABB=view.mesh_for(key).get_aabb()
 var pivot:=src.get_center()
 pivot.y=0.
 var size:=src.size[src.size.max_axis_index()]/box.size[box.size.max_axis_index()]
 mat.set_shader_parameter("base_map",view.picture(paint))
 mat.set_shader_parameter("relief",view.picture(paint+"-n"))
 mat.set_shader_parameter("units",size)
 mat.set_shader_parameter("pivot",pivot)

func clear()->void:
 for i in packed.size():packed[i].clear()

func append(block:Array)->void:
 for i in packed.size():packed[i].append_array(block[i])

func publish()->void:
 for k in crops.size():
  var m:=crops[k]
  var count:=packed[k].size()>>4
  if m.instance_count!=count:m.instance_count=count
  if count:m.buffer=packed[k]
