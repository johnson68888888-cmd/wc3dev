# The layer of pieces torn out of the ground (src/deeds/show/sod.rs). Its paint is that of the land it lies on.
extends RefCounted
const Ground=preload("res://hero/iron/ground.gd")
const BORROWED=["fine_alb","fine_nrm","coarse_alb","coarse_nrm","weights","wide","square","span","realm","tundra",
 "rainy"]
var world
var node:MultiMeshInstance3D
var paint:=ShaderMaterial.new()
var from:=[]

func _init(canvas)->void:
 world=canvas.world
 paint.shader=preload("res://deeds/sod.gdshader")
 paint.set_shader_parameter("fibre",preload("res://fire/hearth.gd").weave())
 var mesh:ArrayMesh=Ground.turned([Vector2(.5,0.),Vector2(.97,0.),Vector2(1.,.06),Vector2(.97,.45),Vector2(.8,1.)],true)
 node=world.batch(mesh,paint,true)
 node.multimesh.custom_aabb=AABB(Vector3(-600,-60,-600),Vector3(1200,200,1200))
 node.hide()

func present(rows:PackedFloat32Array)->void:
 if not rows.is_empty():
  Ground.borrow(self)
  if Ground.paint!=null and from!=Ground.painted_from:
   from=Ground.painted_from
   for key in BORROWED:
    var value=Ground.paint.get_shader_parameter(key)
    if value!=null:paint.set_shader_parameter(key,value)
 world.upload(node,rows)
