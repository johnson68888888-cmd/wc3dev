# What the laboratory shows that belongs to no side: the pack yak, at rest or walking, and one drop of every grade.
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

func raise(host,id:String)->void:
 view=host
 position.y=view.elevation(Vector2.ZERO)
 if id=="yak":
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

func animate(t:float)->void:
 if loot:loot.animate(t*20.)
 if not yak:return
 if yak.walks and not busy:
  yak.position=Vector3.ZERO
  yak.rotation.y=.9
 yak.walks=busy
 yak.at(t)
