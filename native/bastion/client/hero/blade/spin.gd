# Synchronize the swordsman's stance, sword and wind during the spin.
extends RefCounted
const SPEED=22.
const UNWIND=.3
## Bearing gained while the blade is drawn back: the turn starts from rest and reaches full speed at the release.
const WINDUP=1./3.
var wind:=preload("res://hero/blade/wind.gd").new()
var ids:=[]
var own:=0.
var clock:=0.
var place:=Vector2(INF,INF)
# Where the heroes of other seats turn at this step: x, z.
var others:=PackedVector2Array()
var seen:=-1
var begun:=-1
var base:=0.

# The twenty baked Spin samples, in world metres before the body's turn.
var tips:=PackedVector3Array()
var ahead:=0.

func trace(points:PackedVector3Array,size:float)->void:
 tips=points.slice(40,60)
 var mean:=Vector3.ZERO
 for i in tips.size():
  tips[i]*=size
  mean+=tips[i]
 ahead=atan2(mean.x,mean.z)

func frame(t:float)->float:
 return fposmod(3.+(t+.12)*22.,19.)

func tip(t:float)->Vector3:
 var at:=frame(t)
 var i:=floori(at)
 return tips[i].lerp(tips[i+1],at-i)

func turn(world,back:float)->void:
 var s:Dictionary=world.current
 var now:float=s.step-back
 clock=fposmod(now*.05*SPEED,TAU)
 var k:int=world.Ids.unit("blademaster")
 if ids.is_empty():
  for batch_id in world.squads:
   if str(batch_id).get_slice("|",1).trim_suffix("-mass").trim_suffix("-horizon") in ["blademaster",
    "blade-sword"]:ids.append(batch_id)
  for id in ids:world.squads[id].material_override.set_shader_parameter("whirls",true)
 place=Vector2(INF,INF)
 var h=s.leader
 if h!=null and h.id>0 and h.turn!=null and now<h.turn[2]+UNWIND*20.:
  own=bearing(h,now)
  var x:float=lerpf(h.x,h.prev[0],back)
  var z:float=lerpf(h.z,h.prev[1],back)
  place=Vector2(x,z)
 if seen!=int(s.step):
  seen=int(s.step)
  others.clear()
  var rows:PackedFloat32Array=world.sim.batch(k)
  wind.take(rows,seen)
  if not rows.is_empty():
   for i in range(0,rows.size(),16):
    var at:=Vector2(rows[i+3],rows[i+11])
    if rows[i+12]>=100. and (h==null or at.distance_squared_to(Vector2(h.x,h.z))>.05):others.append(at)
 # The instance itself stands at the step. The shader takes it back.
 var stand:=Vector4(INF,INF,own,clock) if place.x==INF else Vector4(h.x,h.z,own,clock)
 if stand.x==INF:stand=Vector4(1e6,1e6,0.,clock)
 for id in ids:
  if world.squads[id].visible:world.squads[id].material_override.set_shader_parameter("whirl",stand)

func bearing(h:Dictionary,now:float)->float:
 if begun!=int(h.turn[0]):
  begun=int(h.turn[0])
  base=h.yaw
 var a:float=(now-h.turn[0])*.05
 var free:float=(h.turn[1]-h.turn[0])*.05
 var stop:float=(h.turn[2]-h.turn[0])*.05
 if a<free:return base+SPEED*free*pow(maxf(a,0.)/free,3.)*WINDUP
 var at:float=base+SPEED*(free*WINDUP+minf(a,stop)-free)
 if a<=stop:return at
 # The last turn runs out in the direction he fights in.
 var left:=fposmod(h.yaw-at,TAU)
 if left<1.4:left+=TAU
 var u:=clampf((a-stop)/UNWIND,0.,1.)
 return at+left*(1.-pow(1.-u,maxf(1.,SPEED*UNWIND/left)))
