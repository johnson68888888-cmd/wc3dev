# The horde's camps in the wild: a hearth, a totem or an altar with what lies round it, by the strength of its guards.
# One is seen once its ground has been. When its last guard falls the light goes out.
extends Node3D
const House=preload("res://colony/house.gd")
const KINDS=["campfire","campTotem","campAltar"]
var world
var stands:={}

func prepare(view)->void:
 world=view

func clear()->void:
 for s in stands.values():s.queue_free()
 stands.clear()

func update(list:Array)->void:
 for d in list:
  var key:=Vector2(d[0],d[1])
  if not stands.has(key):
   if d[3]<0:continue
   var s:=House.new()
   add_child(s)
   s.raise(world,KINDS[int(d[2])],key)
   stands[key]=s
  stands[key].burns(d[3]>0)

func animate(t:float)->void:
 for key in stands:
  if key.distance_squared_to(world.focus)<8100.:stands[key].animate(t)
