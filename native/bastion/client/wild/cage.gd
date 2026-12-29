# The library's prison of thorns, grown out of the stag's blood: long boughs bend shut round the circle and shoots wind
# round whoever stands in it.
extends RefCounted
const Pace=preload("res://skills/pace.gd")
const Briar=preload("res://skills/briar.gd")
const UP=Vector3.UP
## What turns the green of its sap into his red.
const SAP=Color(1.5,.07,.14)
const HELD=3
const SLIM=.42
static var held:={}

## `t` counts from the blow.
static func shut(b,p:Vector3,r:float,t:float,d:Dictionary,id:int)->void:
 var row:Dictionary=Pace.Book.ROWS.briar
 var due:=Pace.fit("briar",t+d.warn,[d.warn,d.warn+.12,d.warn+.55,d.warn+d.hold])-float(row.hit)
 if due<-.273:return
 var lock:=smoothstep(-.71,.13,due-float(row.after[1]))
 var end:=due-float(row.after[2])
 var salt:int=b.salt
 b.salt=id
 b.tint=SAP
 if end<1.12:Briar.roots(b,p,r*.97,due,lock,end,SLIM)
 var grip:=smoothstep(-.32,.18,due)*(1.-smoothstep(0.,.83,end))
 if t>=0. and grip>.001:
  var points:=caught(b,p,r*.85,id)
  for j in points.size():Briar.coil(b,p,points[j],r*.6,due-float(row.after[0]),lock,grip,j)
 b.tint=Color.WHITE
 b.salt=salt

static func caught(b,p:Vector3,r:float,id:int)->PackedVector3Array:
 if not held.has(id):
  if held.size()>15:held.erase(held.keys()[0])
  var out:=PackedVector3Array()
  for v in b.world.sim.closest(Vector2(p.x,p.z),r,HELD):out.append(b.on_ground(Vector3(v.x,0.,v.y))+UP*1.1)
  held[id]=out
 return held[id]
