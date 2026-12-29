# Reusable visual casts. No references to actors, UI, input or combat rules.
extends "res://skills/pool.gd"
const Source=preload("res://skills/auras/source.gd")
const Aura=preload("res://skills/auras/field.gd")
const Quake=preload("res://skills/quake.gd")
const Gravity=preload("res://skills/gravity.gd")
const Aegis=preload("res://skills/aegis.gd")
const Bloom=preload("res://skills/bloom.gd")
const Sunshot=preload("res://skills/sunshot.gd")
const Chains=preload("res://skills/chains.gd")

const FAMILIES={"quake":Quake,"gravity":Gravity,"aegis":Aegis,"bloom":Bloom,"sunshot":Sunshot,"chains":Chains}
const ENSEMBLE={
 "tempest":preload("res://skills/tempest.gd"),
 "glacier":preload("res://skills/glacier.gd"),
 "firestorm":preload("res://skills/firestorm.gd"),
 "gate":preload("res://skills/gate.gd"),
 "briar":preload("res://skills/briar.gd"),
 "rift":preload("res://skills/rift.gd"),
 "seraph":preload("res://skills/seraph.gd"),
 "bloodmoon":preload("res://skills/bloodmoon.gd")
}
var equipped:={}

func prepare(host)->void:
 await super.prepare(host)
 if sea:
  for key in FAMILIES:equip(key)
  for key in ENSEMBLE:equip(key)

# The showcase loads the whole catalogue. Heroes can preload just their own selection at spawn.
func equip(key:String)->void:
 if equipped.has(key):return
 if key in FAMILIES or key in ENSEMBLE:
  if not lists.has("filament"):preload("res://skills/filament.gd").setup(self)
  if key in ENSEMBLE:ENSEMBLE[key].setup(self)
  else:FAMILIES[key].setup(self)
 elif key=="tide" and not sea:preload("res://skills/tide.gd").setup(self)
 elif key in Book.AURAS:Aura.setup(self,key)
 elif not Book.ROWS.has(key):return
 equipped[key]=true

# Create once for a bearer, then submit between begin and finish for as long as the field is visible.
func source(key:String,id:int,path:=Callable())->Source:
 if key not in Book.AURAS:return null
 equip(key)
 return Source.new(key,id,on_ground,path)

func aura(owner:Source,position:Vector3,radius:float,seconds:float,color:=Color.WHITE,stop:=-1.)->void:
 if not owner or seconds<0. or radius<=0. or not position.is_finite():return
 if not is_finite(seconds) or not is_finite(radius):return
 if stop>=0. and seconds>=stop+Source.COOL:return
 owner.record(position,seconds)
 var p:=on_ground(position)
 distant=world.cam.position.distance_squared_to(p)>1521.
 salt=owner.seed
 tint=color
 Aura.draw(self,owner,p,radius,seconds,stop)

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
  _:ENSEMBLE[key].cast(self,p,q,radius,t,grip,tip,points)
