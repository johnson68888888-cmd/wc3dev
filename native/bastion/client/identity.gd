# Resolve catalog keys once. The transient index is for buffers, never the saved identity.
extends RefCounted
static var troops:Dictionary
static var places:Dictionary
static var heroes:Array[int]
static var lords:Array[int]
# The forms two of them wake into, and in whose place each stands.
static var woken:Array[int]
static var plans:Array[int]
static var halls:Array[int]
static var walls:Array[int]
static var gates:Array[int]

static func load_rows(r:Dictionary)->void:
 preload("res://words/words.gd").catalog(r)
 troops.clear()
 places.clear()
 plans.clear()
 for i in r.units.size():troops[r.units[i].uid]=i
 for i in r.buildings.size():
  var d:Dictionary=r.buildings[i]
  places[d.uid]=i
  if d.uid!="core:cc" and d.get("menu",0)>=0:plans.append(i)
 plans.sort_custom(func(a,b):
  var u:Dictionary=r.buildings[a]
  var v:Dictionary=r.buildings[b]
  var x:int=u.menu if u.uid.begins_with("core:") else 10000
  var y:int=v.menu if v.uid.begins_with("core:") else 10000
  return x<y if x!=y else a<b)
 heroes=[unit("ranger"),unit("iron-guard"),unit("blademaster"),unit("frost-knight")]
 lords=[unit("K24"),unit("N01"),unit("V12"),unit("M33"),unit("R01")]
 woken=[unit("N02"),unit("V13")]
 halls=[site("mercenaryCamp"),site("lordAltar")]
 walls=[site("wall"),site("swall"),site("D01")]
 gates=[site("gate"),site("D02")]

static func site(key:String)->int:
 return places["core:"+key]

static func unit(key:String)->int:
 return troops["core:"+key]

# Which of the five a form of the rules is, whether it has woken or not.
static func lord_of(form:int)->int:
 return form if form<5 else form-4

static func lord_kind(form:int)->int:
 return lords[form] if form<5 else woken[form-5]

static func hero_index(k:int)->int:
 return heroes.find(k)
