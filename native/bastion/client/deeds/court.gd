# The great single things of the arcane court's master: the star carved in the ground and the lion. The simulation
# library says where and how far each is.
extends Node3D
const WHOLE:=AABB(Vector3(-600,-60,-600),Vector3(1200,200,1200))
var world
var carving:=MeshInstance3D.new()
var lions:Array[MeshInstance3D]=[]

func build(host,painter)->void:
 world=host
 var plane:=PlaneMesh.new()
 plane.size=Vector2.ONE*14.
 plane.subdivide_width=27
 plane.subdivide_depth=27
 carving.mesh=plane
 carving.material_override=painter.ink(preload("res://deeds/carving.gdshader"),2)
 add(carving,false)
 var desc:Dictionary=world.meshes.BEAST
 var rows:=PackedVector3Array()
 for pose in desc.anchors:
  for p in pose:rows.append(Vector3(p[0],p[1],p[2]))
 world.sim.rig(60000,PackedStringArray(desc.sockets),rows)
 var plain:ShaderMaterial=world.material_for("BEAST",true,Vector3.ONE)
 var mesh:ArrayMesh=world.mesh_for("BEAST")
 for i in 2:
  var m:=ShaderMaterial.new()
  m.shader=preload("res://deeds/lion.gdshader")
  for key in ["paint","poses","width","rows"]:m.set_shader_parameter(key,plain.get_shader_parameter(key))
  var node:=MeshInstance3D.new()
  node.mesh=mesh
  node.material_override=m
  add(node,true)
  lions.append(node)

func add(node:MeshInstance3D,shadow:bool)->void:
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 node.custom_aabb=WHOLE
 node.hide()
 add_child(node)

func present(row:PackedFloat32Array)->void:
 carving.visible=row[7]>0.
 if carving.visible:
  carving.material_override.set_shader_parameter("seat",Vector4(row[0],row[1],row[2],row[3]))
  carving.material_override.set_shader_parameter("life",Vector4(row[4],row[5],row[6],row[7]))
 for i in 2:
  var j:=8+i*12
  var node:=lions[i]
  node.visible=row[j+5]>0.
  if not node.visible:continue
  var tall:=row[j+5]
  node.transform=Transform3D(Basis(Vector3.UP,row[j+3]-PI*.5).scaled(Vector3.ONE*tall*.5),Vector3(row[j],row[j+1],row[j+2]))
  var m:ShaderMaterial=node.material_override
  m.set_shader_parameter("pose",row[j+4])
  m.set_shader_parameter("gone",row[j+6])
  m.set_shader_parameter("grain",7./tall)
  m.set_shader_parameter("front",Vector4(row[j+8],row[j+9],row[j+10],row[j+11]))
