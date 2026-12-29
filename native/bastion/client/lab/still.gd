# Neutral standalone exhibits use the same surfaces as the battlefield.
extends Node3D
const Yak=preload("res://frontier/yak.gd")
const Trophies=preload("res://gear/trophies.gd")
const GAP:=1.54
var view
var busy:=false
var open:=false
var target=null
var row:={}
var good:={}
var yak
var loot
var tree:ShaderMaterial
var relic:=false
var extent:=1.7

func raise(host,id:String)->void:
 view=host
 position.y=view.elevation(Vector2.ZERO)
 if id=="birch" or id.begins_with("siege-"):
  exhibit(id)
  return
 if id=="yak":
  extent=3.8
  yak=Yak.new()
  add_child(yak)
  yak.raise(view)
  return
 loot=Trophies.new()
 add_child(loot)
 loot.top_level=true
 loot.prepare(view)
 var ground:=[]
 for q in 5:ground.append({"id":q+1,"q":q,"set":null,"p":[(q-2)*GAP,0.]})
 loot.update({"cargo":1,"items":{"ground":ground}},true)

func exhibit(id:String)->void:
 var node:MeshInstance3D
 if id=="birch":
  node=MeshInstance3D.new()
  node.mesh=view.mesh_for("birch0")
  tree=view.field.deciduous(view,"birch")
  node.material_override=tree
  extent=6.08
 else:
  var name_key:=id.trim_prefix("siege-")
  node=view.field.salvage.show(view,name_key)
  node.scale=Vector3.ONE*3.25
  node.position.y=-.04
  if name_key=="wreck":node.rotation.y=.56
  if name_key=="log":node.rotation.y=-.7
  if name_key=="arms":node.position.y=-.28
  extent=maxf(1.1,node.mesh.get_aabb().size.y*3.25)
  relic=true
 add_child(node)

func animate(t:float)->void:
 if tree:tree.set_shader_parameter("seconds",t)
 if relic:view.field.salvage.tick(t)
 if loot:loot.animate(t*20.)
 if not yak:return
 if yak.walks and not busy:
  yak.position=Vector3.ZERO
  yak.rotation.y=.9
 yak.walks=busy
 yak.at(t)
