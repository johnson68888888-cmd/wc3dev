# Reusable visual casts. No references to actors, UI, input or combat rules.
extends "res://skills/pool.gd"

func cast(key:String,origin:Vector3,target:Vector3,radius:float,seconds:float,event_id:int,
 color:=Color.WHITE,impact:=-1.,grip:=Vector3.INF,tip:=Vector3.INF)->void:
 if seconds<0. or radius<=0. or not Book.ROWS.has(key):return
 var row:Dictionary=Book.ROWS[key]
 var age:=Book.age(row,seconds,impact)
 if age>=row.life:return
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
