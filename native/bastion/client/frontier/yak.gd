# The pack yak: it breathes by the forest depot, and walks a ring in the laboratory (tools/yak.mjs).
extends Node3D
const KEY="caravan-yak"
const RING=2.2
static var form:=[]
var gait:Dictionary
var body:MultiMesh
var walks:=false
var trail:=0.

func raise(host)->void:
 gait=host.meshes[KEY].gait
 if form.is_empty():
  var ink:ShaderMaterial=host.material_for(KEY,false,Vector3.ONE)
  ink.set_shader_parameter("loose",true)
  host.dress(ink,KEY)
  form=[host.mesh_for(KEY),ink]
 var node:=MultiMeshInstance3D.new()
 body=MultiMesh.new()
 body.transform_format=MultiMesh.TRANSFORM_3D
 body.use_custom_data=true
 body.mesh=form[0]
 body.instance_count=1
 body.set_instance_transform(0,Transform3D(Basis(Vector3.UP,-PI*.5).scaled(Vector3.ONE*float(gait.scale)),Vector3.ZERO))
 node.multimesh=body
 node.material_override=form[1]
 node.custom_aabb=AABB(Vector3(-4,-1,-4),Vector3(8,6,8))
 add_child(node)
 at(0.)

func at(t:float)->void:
 var k:=int(walks)
 var n:=int(gait.poses[k])
 var share:=fposmod(t/float(gait.seconds[k]),1.)
 body.set_instance_custom_data(0,Color(float(k*gait.poses[0])+share*(n-1),0.,0.,128.))
 if not walks:return
 var turn:=t*float(gait.stride)*float(gait.scale)/float(gait.seconds[1])/RING
 position=Vector3(sin(turn),0.,cos(turn))*RING
 rotation.y=turn+PI*.5
