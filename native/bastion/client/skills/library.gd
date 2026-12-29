# Reusable visual casts. No references to actors, UI, input or combat rules.
extends "res://skills/pool.gd"
const Quake=preload("res://skills/quake.gd")
const Gravity=preload("res://skills/gravity.gd")
const Aegis=preload("res://skills/aegis.gd")
const Bloom=preload("res://skills/bloom.gd")
const Sunshot=preload("res://skills/sunshot.gd")
const Chains=preload("res://skills/chains.gd")

const FAMILIES={"quake":Quake,"gravity":Gravity,"aegis":Aegis,"bloom":Bloom,"sunshot":Sunshot,"chains":Chains}
var equipped:={}

func prepare(host)->void:
 await super.prepare(host)
 if sea:
  for key in FAMILIES:equip(key)

# The showcase loads the whole catalogue. Heroes can preload just their own selection at spawn.
func equip(key:String)->void:
 if equipped.has(key):return
 if key in FAMILIES:
  if not lists.has("filament"):preload("res://skills/filament.gd").setup(self)
  FAMILIES[key].setup(self)
 elif key=="tide" and not sea:preload("res://skills/tide.gd").setup(self)
 elif not Book.ROWS.has(key):return
 equipped[key]=true

func cast(key:String,origin:Vector3,target:Vector3,radius:float,seconds:float,event_id:int,
 color:=Color.WHITE,impact:=-1.,grip:=Vector3.INF,tip:=Vector3.INF,points:=PackedVector3Array())->void:
 if seconds<0. or radius<=0. or not Book.ROWS.has(key):return
 var row:Dictionary=Book.ROWS[key]
 var age:=Book.age(row,seconds,impact)
 if age>=row.life:return
 equip(key)
 var p:=on_ground(origin)
 var q:=on_ground(target)
 var t:float=age-row.hit
 distant=world.cam.position.distance_to(q)>39.
 salt=posmod(event_id,65521)
 tint=color
 match key:
  "pillar":preload("res://skills/pillar.gd").cast(self,q,radius,t)
  "tide":preload("res://skills/tide.gd").cast(self,p,q,radius,t,grip)
  "rain":preload("res://skills/rain.gd").cast(self,p,q,radius,t)
  "storm":preload("res://skills/storm.gd").cast(self,p,q,radius,t,grip,tip)
  "current":preload("res://skills/current.gd").cast(self,p,q,radius,t)
  "dash","ink":preload("res://skills/wake.gd").cast(self,p,q,radius,t,key=="ink")
  "quake":Quake.cast(self,p,q,radius,t,grip,tip)
  "gravity":Gravity.cast(self,p,q,radius,t,grip,tip)
  "aegis":Aegis.cast(self,p,q,radius,t,tip,points)
  "bloom":Bloom.cast(self,p,q,radius,t,grip,points)
  "sunshot":Sunshot.cast(self,p,q,radius,t,grip,tip,points)
  "chains":Chains.cast(self,p,q,radius,t,grip,tip)
