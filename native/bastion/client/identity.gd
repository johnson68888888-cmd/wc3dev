# Resolve catalog keys once. The transient index is for buffers, never the saved identity.
extends RefCounted
static var troops:Dictionary
static var places:Dictionary
static var heroes:Array[int]
static var lords:Array[int]
static var plans:Array[int]
static var halls:Array[int]
static var walls:Array[int]

static func load_rows(r:Dictionary)->void:
 troops.clear()
 places.clear()
 plans.clear()
 for i in r.units.size():troops[r.units[i].uid]=i
 for i in r.buildings.size():
  var d:Dictionary=r.buildings[i]
  places[d.uid]=i
  if d.uid!="core:cc":plans.append(i)
 plans.sort_custom(func(a,b):
  var u:Dictionary=r.buildings[a]
  var v:Dictionary=r.buildings[b]
  var x:int=u.menu if u.uid.begins_with("core:") else 10000
  var y:int=v.menu if v.uid.begins_with("core:") else 10000
  return x<y if x!=y else a<b)
 heroes=[unit("ranger"),unit("iron-guard"),unit("blademaster"),unit("frost-knight")]
 lords=[unit("K24"),unit("N01"),unit("V12"),unit("M33"),unit("R01")]
 halls=[site("mercenaryCamp"),site("lordAltar")]
 walls=[site("wall"),site("swall")]

static func site(key:String)->int:
 return places["core:"+key]

static func unit(key:String)->int:
 return troops["core:"+key]

static func hero_index(k:int)->int:
 return heroes.find(k)
