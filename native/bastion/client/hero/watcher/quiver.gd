# The watcher's plain shots. The wooden arrow every archer shares gets a small arrow of light and a thread behind it.
extends RefCounted
const Kit=preload("res://hero/watcher/kit.gd")
const Ids=preload("res://identity.gd")
const LONG=1.5
const SPEED=34.
var seen:=-1
var shots:=[]

## Looks through the shots in the air once a step. A shot carries the number of the unit that loosed it.
func look(world,state:Dictionary)->bool:
 if int(state.step)==seen:return not shots.is_empty()
 seen=int(state.step)
 shots.clear()
 var own:=float(Ids.unit("ranger"))
 var rows:PackedFloat32Array=world.sim.batch(-1)
 for i in range(0,rows.size(),16):
  if rows[i+15]!=own:continue
  shots.append([Vector3(rows[i+3],rows[i+7],rows[i+11]),Vector3(rows[i],rows[i+4],rows[i+8]),rows[i+12]])
 return not shots.is_empty()

func draw(b,back:float)->void:
 for i in mini(shots.size(),8):
  var s:Array=shots[i]
  var past:Vector3=s[1]
  # A shot loosed this very step is still on the string.
  if past.length_squared()<.01:continue
  var at:Vector3=s[0]+past*back
  var way:=-past.normalized()
  b.distant=b.world.cam.position.distance_to(at)>39.
  Kit.put(b,"arrow",at-way*LONG*.55,Kit.along(way,LONG*.5,LONG),Color(1.1,back,i*7,.6),Kit.GOLD)
  # One step's way, so the thread never reaches back behind the bow.
  var half:=past.length()*.5
  Kit.put(b,"gleam",at-way*half,Kit.along(way,.3,half),Color(0.,0.,i*7,SPEED),Color(1.2,.85,.4,.4))
